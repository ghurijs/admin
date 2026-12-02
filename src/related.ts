// Related-object add / change / delete / view links beside FK and M2M widgets, and the popup protocol
// (Django's RelatedFieldWidgetWrapper, IS_POPUP_VAR / TO_FIELD_VAR and admin/popup_response.html).
import { SuspiciousOperation } from '@ghuri/core'
import type { ModelClass } from '@ghuri/orm'
import { CASCADE } from '@ghuri/orm'
import type { Context } from 'hono'
import { IS_POPUP_VAR, TO_FIELD_VAR } from './changelist'
import type { FormDataLike, FormField } from './forms'
import type { AdminSite } from './site'
import { quote } from './utils'

/** Placeholder for the selected value in `*UrlTemplate` (Django's `__fk__`). Replace it with `quote(value)`. */
export const RELATED_PK_PLACEHOLDER = '__fk__'

/** `type` of the `postMessage` a popup sends back to its opener / parent frame. */
export const POPUP_RESPONSE_MESSAGE = 'ghuri:admin:popup-response'

/** Widgets that get related-object links (raw id widgets have their own lookup link, as in Django). */
export const RELATED_LINK_WIDGETS = new Set([
  'select',
  'select-multiple',
  'filter-horizontal',
  'filter-vertical',
  'autocomplete',
  'autocomplete-multiple',
])

/**
 * Related-object links for one FK / M2M form field, on `field.meta.related` (Django's RelatedFieldWidgetWrapper
 * context). URLs are plain (they work as ordinary links without JavaScript); open them in a popup, iframe or
 * drawer by appending `popupQuery`.
 */
export interface RelatedWidgetInfo {
  /** The related model's app label / model name / verbose name. */
  appLabel: string
  modelName: string
  verboseName: string
  /** The related field the widget's values refer to (`_to_field`). */
  toField: string
  /** Several values (M2M): only "add" is offered, as in Django. */
  multiple: boolean
  canAdd: boolean
  canChange: boolean
  canDelete: boolean
  canView: boolean
  /** Add page of the related model (null when `canAdd` is false). */
  addUrl: string | null
  /** Change page with `RELATED_PK_PLACEHOLDER` for the selected value (also the "view" link, as in Django). */
  changeUrlTemplate: string | null
  /** Delete page with `RELATED_PK_PLACEHOLDER`. */
  deleteUrlTemplate: string | null
  /** Query string that turns a link into its popup form: `_to_field=<toField>&_popup=1`. */
  popupQuery: string
}

/** What a popup reports back after saving or deleting (Django's `popup_response_data`). */
export interface PopupResponse {
  action: 'add' | 'change' | 'delete'
  /** The object's `toField` value; for `change`, the value before saving (the id the opener knows). */
  value: string
  /** The object's label (`String(obj)`). */
  obj: string
  /** `change` only: the value after saving (differs from `value` when the to-field was edited). */
  newValue?: string
}

/** A `_to_field` that no registered relation targets (Django's `DisallowedModelAdminToField`, a 400). */
export class DisallowedModelAdminToField extends SuspiciousOperation {}

/** Whether the request runs in a related-object popup (`_popup` in POST or GET). */
export function isPopupRequest(c: Context, data?: FormDataLike): boolean {
  if (data?.has(IS_POPUP_VAR)) return true
  return new URL(c.req.url).searchParams.has(IS_POPUP_VAR)
}

/** The `_to_field` of the request (POST first, as Django), or null. */
export function requestToField(c: Context, data?: FormDataLike): string | null {
  const v = data?.get(TO_FIELD_VAR) ?? new URL(c.req.url).searchParams.get(TO_FIELD_VAR)
  return v === null || v === undefined || v === '' ? null : String(v)
}

/**
 * Django's `ModelAdmin.to_field_allowed`: the primary key, or a field that a FK / M2M of a model registered on
 * `site` (or one of its inlines) points at.
 */
export function toFieldAllowed(site: AdminSite, model: ModelClass, toField: string): boolean {
  const meta = model._meta
  const field = meta.getForwardField(toField) as any
  if (!field) return false
  if (field === meta.pk || field.primaryKey) return true
  const registered = new Set<ModelClass>()
  for (const [m, admin] of site.registry) {
    registered.add(m)
    for (const inline of admin.inlines) {
      const inst = new inline(m, site)
      registered.add(inst.model)
    }
  }
  for (const m of registered) {
    for (const f of m._meta.fields as any[]) {
      if (!f.isRelation || f.relatedModel !== model) continue
      const target = f.manyToMany ? meta.pk : f.targetField
      if (target?.name === toField) return true
    }
  }
  return false
}

type RelatedPerms = { add: boolean; change: boolean; delete: boolean; view: boolean }
const permCache = new WeakMap<object, Map<ModelClass, RelatedPerms | null>>()

async function relatedPerms(c: Context, site: AdminSite, model: ModelClass): Promise<RelatedPerms | null> {
  let cache = permCache.get(c)
  if (!cache) {
    cache = new Map()
    permCache.set(c, cache)
  }
  if (cache.has(model)) return cache.get(model) ?? null
  const admin = site.getModelAdmin(model)
  const perms = admin
    ? {
        add: await admin.hasAddPermission(c),
        change: await admin.hasChangePermission(c),
        delete: await admin.hasDeletePermission(c),
        view: await admin.hasViewPermission(c),
      }
    : null
  cache.set(model, perms)
  return perms
}

/** Build `field.meta.related` for a FK / M2M form field, or null when no link applies. */
export async function relatedWidgetInfo(
  c: Context,
  site: AdminSite,
  field: FormField,
): Promise<RelatedWidgetInfo | null> {
  const mf = field.modelField as any
  if (!mf?.isRelation || !RELATED_LINK_WIDGETS.has(field.widget) || field.disabled) return null
  const rel: ModelClass = mf.relatedModel
  const perms = await relatedPerms(c, site, rel)
  if (!perms) return null
  const multiple = field.multiple
  const cascade = !mf.manyToMany && mf.onDelete === CASCADE
  const canAdd = perms.add && field.canAddRelated !== false
  const canChange = !multiple && perms.change && field.canChangeRelated !== false
  // Django: no delete link for multiple values or CASCADE foreign keys (cascading deletes would surprise).
  const canDelete = !multiple && !cascade && perms.delete && field.canDeleteRelated !== false
  const canView = !multiple && perms.view && field.canViewRelated !== false
  if (!canAdd && !canChange && !canDelete && !canView) return null
  const info = `${rel._meta.appLabel}_${rel._meta.modelName}`
  const toField = String(mf.manyToMany ? rel._meta.pk.name : (mf.targetField?.name ?? rel._meta.pk.name))
  const tpl = (view: string) => site.tryReverse(`${info}_${view}`, { object_id: RELATED_PK_PLACEHOLDER })
  const changeUrlTemplate = canChange || canView ? tpl('change') : null
  const deleteUrlTemplate = canDelete ? tpl('delete') : null
  return {
    appLabel: rel._meta.appLabel,
    modelName: rel._meta.modelName,
    verboseName: rel._meta.verboseName,
    toField,
    multiple,
    canAdd,
    canChange,
    canDelete,
    canView,
    addUrl: canAdd ? site.tryReverse(`${info}_add`) : null,
    changeUrlTemplate,
    deleteUrlTemplate,
    popupQuery: new URLSearchParams({ [TO_FIELD_VAR]: toField, [IS_POPUP_VAR]: '1' }).toString(),
  }
}

/** Fill a `*UrlTemplate` with a selected value (null when the template or the value is missing). */
export function fillRelatedUrl(template: string | null, value: unknown): string | null {
  if (!template || value === null || value === undefined || value === '' || Array.isArray(value)) return null
  return template.replace(RELATED_PK_PLACEHOLDER, quote(value))
}

/** Titles of the related links (Django's wording). */
export function relatedLinkTitles(verboseName: string) {
  return {
    change: `Change selected ${verboseName}`,
    add: `Add another ${verboseName}`,
    delete: `Delete selected ${verboseName}`,
    view: `View selected ${verboseName}`,
  }
}
