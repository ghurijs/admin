// Admin themes: the seam that lets a separate package replace the admin's look (Django's template loader
// overriding `admin/*.html`, translated to a registry of Hono JSX components plus static files).
import { ImproperlyConfigured } from '@ghuri/core'
import type { FC } from 'hono/jsx'
import { ADMIN_CSS } from './static/css'
import { ADMIN_JS } from './static/js'
import { POPUP_RESPONSE_JS } from './static/popup'
import {
  type AppListProps,
  type BreadcrumbsProps,
  AppList as DefaultAppList,
  Breadcrumbs as DefaultBreadcrumbs,
  MessageList as DefaultMessageList,
  Page as DefaultPage,
  type MessageListProps,
  type PageProps,
} from './templates/base'
import {
  type ChangeFormPageProps,
  ChangeFormPage as DefaultChangeFormPage,
  Fieldset as DefaultFieldset,
  InlineFormset as DefaultInlineFormset,
  SubmitRow as DefaultSubmitRow,
  type FieldsetProps,
  type InlineFormsetProps,
  type SubmitRowProps,
} from './templates/changeform'
import { type ChangeListPageProps, ChangeListPage as DefaultChangeListPage } from './templates/changelist'
import {
  type ActionConfirmationPageProps,
  type AppIndexPageProps,
  type AutocompleteResultsProps,
  type DatabaseErrorPageProps,
  ActionConfirmationPage as DefaultActionConfirmationPage,
  AppIndexPage as DefaultAppIndexPage,
  AutocompleteResults as DefaultAutocompleteResults,
  DatabaseErrorPage as DefaultDatabaseErrorPage,
  DeleteConfirmationPage as DefaultDeleteConfirmationPage,
  DeleteSelectedConfirmationPage as DefaultDeleteSelectedConfirmationPage,
  HistoryPage as DefaultHistoryPage,
  IndexPage as DefaultIndexPage,
  LoggedOutPage as DefaultLoggedOutPage,
  LoginPage as DefaultLoginPage,
  MessagePage as DefaultMessagePage,
  PasswordChangeDonePage as DefaultPasswordChangeDonePage,
  PasswordFormPage as DefaultPasswordFormPage,
  PopupResponsePage as DefaultPopupResponsePage,
  type DeleteConfirmationPageProps,
  type HistoryPageProps,
  type IndexPageProps,
  type LoggedOutPageProps,
  type LoginPageProps,
  type MessagePageProps,
  type PasswordChangeDonePageProps,
  type PasswordFormPageProps,
  type PopupResponsePageProps,
} from './templates/pages'
import {
  ErrorList as DefaultErrorList,
  RelatedFieldWidgetWrapper as DefaultRelatedFieldWidgetWrapper,
  Widget as DefaultWidget,
  type ErrorListProps,
  type RelatedFieldWidgetWrapperProps,
  type WidgetProps,
} from './templates/widgets'

/** A themable admin component: a (sync) Hono JSX function component. */
export type AdminComponent<P> = FC<P>

/**
 * A file served under the admin's static URL (`<admin>/static/<name>`): text, bytes, or either with an
 * explicit `contentType` (otherwise derived from the file extension).
 */
export type AdminStaticFile = string | Uint8Array | { body: string | Uint8Array; contentType?: string }

/**
 * Everything the admin renders, swappable as one object. Every page component receives `ctx`
 * (`AdminContext`), whose `ctx.theme` is the active theme: compose through it (`<ctx.theme.Page …>`)
 * so a partial theme's overrides reach the pages it does not replace.
 */
export interface AdminTheme {
  /** Informational name (`'default'` for the built-in Django look). */
  name: string

  // ---- layout (Django's base.html / base_site.html and its includes) ----
  /** Full HTML page: `<head>`, header, breadcrumbs, nav sidebar, messages and the content block. */
  Page: AdminComponent<PageProps>
  Breadcrumbs: AdminComponent<BreadcrumbsProps>
  MessageList: AdminComponent<MessageListProps>
  /** The app/model list (index, app index and the nav sidebar). */
  AppList: AdminComponent<AppListProps>

  // ---- AdminSite pages ----
  IndexPage: AdminComponent<IndexPageProps>
  AppIndexPage: AdminComponent<AppIndexPageProps>
  LoginPage: AdminComponent<LoginPageProps>
  LoggedOutPage: AdminComponent<LoggedOutPageProps>
  /** Password change (AdminSite) and the user "change password" form (UserAdmin). */
  PasswordFormPage: AdminComponent<PasswordFormPageProps>
  PasswordChangeDonePage: AdminComponent<PasswordChangeDonePageProps>
  /** A titled page with free content (base of the done/error pages). */
  MessagePage: AdminComponent<MessagePageProps>
  DatabaseErrorPage: AdminComponent<DatabaseErrorPageProps>
  /** htmx fragment of the autocomplete endpoint. */
  AutocompleteResults: AdminComponent<AutocompleteResultsProps>
  /** What a related-object popup (`_popup=1`) answers with after saving or deleting. */
  PopupResponsePage: AdminComponent<PopupResponsePageProps>

  // ---- ModelAdmin pages ----
  ChangeListPage: AdminComponent<ChangeListPageProps>
  ChangeFormPage: AdminComponent<ChangeFormPageProps>
  DeleteConfirmationPage: AdminComponent<DeleteConfirmationPageProps>
  /** The `delete_selected` action's confirmation (same props, `bulk: true`). */
  DeleteSelectedConfirmationPage: AdminComponent<DeleteConfirmationPageProps>
  HistoryPage: AdminComponent<HistoryPageProps>
  /** Confirmation of a row / detail action with `confirm`, when JavaScript did not ask already. */
  ActionConfirmationPage: AdminComponent<ActionConfirmationPageProps>

  // ---- form fragments ----
  Fieldset: AdminComponent<FieldsetProps>
  /** One inline formset (tabular or stacked, by `inline.kind`). */
  InlineFormset: AdminComponent<InlineFormsetProps>
  SubmitRow: AdminComponent<SubmitRowProps>
  /** One form field's input(s), also used for `listEditable` cells. */
  Widget: AdminComponent<WidgetProps>
  ErrorList: AdminComponent<ErrorListProps>
  /** Add / change / delete / view links beside a FK or M2M widget (`field.meta.related`). */
  RelatedFieldWidgetWrapper: AdminComponent<RelatedFieldWidgetWrapperProps>

  /**
   * Files served at `<admin>/static/<name>` (the default theme serves `admin.css` and `admin.js`).
   * Names may contain `/` (`fonts/inter.woff2`).
   */
  static: Record<string, AdminStaticFile>
}

/** A partial theme: anything left out falls back to `base` (the default theme unless `createTheme` says otherwise). */
export type AdminThemeOverrides = Partial<Omit<AdminTheme, 'static'>> & {
  /** Added / replaced files; `null` removes a file of the base theme. */
  static?: Record<string, AdminStaticFile | null>
}

/** The built-in Django-look theme. */
export const defaultTheme: AdminTheme = Object.freeze({
  name: 'default',
  Page: DefaultPage,
  Breadcrumbs: DefaultBreadcrumbs,
  MessageList: DefaultMessageList,
  AppList: DefaultAppList,
  IndexPage: DefaultIndexPage,
  AppIndexPage: DefaultAppIndexPage,
  LoginPage: DefaultLoginPage,
  LoggedOutPage: DefaultLoggedOutPage,
  PasswordFormPage: DefaultPasswordFormPage,
  PasswordChangeDonePage: DefaultPasswordChangeDonePage,
  MessagePage: DefaultMessagePage,
  DatabaseErrorPage: DefaultDatabaseErrorPage,
  AutocompleteResults: DefaultAutocompleteResults,
  PopupResponsePage: DefaultPopupResponsePage,
  ChangeListPage: DefaultChangeListPage,
  ChangeFormPage: DefaultChangeFormPage,
  DeleteConfirmationPage: DefaultDeleteConfirmationPage,
  DeleteSelectedConfirmationPage: DefaultDeleteSelectedConfirmationPage,
  HistoryPage: DefaultHistoryPage,
  ActionConfirmationPage: DefaultActionConfirmationPage,
  Fieldset: DefaultFieldset,
  InlineFormset: DefaultInlineFormset,
  SubmitRow: DefaultSubmitRow,
  Widget: DefaultWidget,
  ErrorList: DefaultErrorList,
  RelatedFieldWidgetWrapper: DefaultRelatedFieldWidgetWrapper,
  static: Object.freeze({
    'admin.css': ADMIN_CSS,
    'admin.js': ADMIN_JS,
    'popup_response.js': POPUP_RESPONSE_JS,
  }) as Record<string, AdminStaticFile>,
})

const COMPONENT_KEYS = new Set(Object.keys(defaultTheme).filter((k) => k !== 'name' && k !== 'static'))

/**
 * Build a complete theme from overrides; every component and file not given comes from `base`.
 *
 * ```tsx
 * export const compactTheme = createTheme({
 *   name: 'compact',
 *   Page: CompactPage,
 *   static: { 'compact.css': COMPACT_CSS },
 * })
 * ```
 */
export function createTheme(overrides: AdminThemeOverrides, base: AdminTheme = defaultTheme): AdminTheme {
  if (!overrides || typeof overrides !== 'object') {
    throw new ImproperlyConfigured('An admin theme must be an object of components.')
  }
  const theme: Record<string, unknown> = { ...base, name: overrides.name ?? base.name }
  for (const [key, value] of Object.entries(overrides)) {
    if (key === 'name' || key === 'static' || value === undefined) continue
    if (!COMPONENT_KEYS.has(key)) {
      throw new ImproperlyConfigured(
        `Unknown admin theme component '${key}'. Valid components: ${[...COMPONENT_KEYS].join(', ')}.`,
      )
    }
    if (typeof value !== 'function') {
      throw new ImproperlyConfigured(`Admin theme component '${key}' must be a function component.`)
    }
    theme[key] = value
  }
  const files: Record<string, AdminStaticFile> = { ...base.static }
  for (const [name, file] of Object.entries(overrides.static ?? {})) {
    if (file === null) delete files[name]
    else files[name] = file
  }
  theme.static = Object.freeze(files)
  const full = Object.freeze(theme) as unknown as AdminTheme
  complete.add(full)
  return full
}

/** Themes built by `createTheme` (already complete: never merged again). */
const complete = new WeakSet<object>([defaultTheme])
const resolved = new WeakMap<object, AdminTheme>()

/** A full theme for `theme` (merging a partial theme onto the default theme; cached per object). */
export function resolveTheme(theme: AdminTheme | AdminThemeOverrides): AdminTheme {
  if (complete.has(theme)) return theme as AdminTheme
  let full = resolved.get(theme)
  if (!full) {
    full = createTheme(theme)
    resolved.set(theme, full)
  }
  return full
}

const THEME_KEY = Symbol.for('ghuri.admin.theme')

/**
 * Install the theme every `AdminSite` without a theme of its own uses (`null` restores the default theme).
 * A skin package calls this from its `AppConfig.ready()`, so it only needs to be in `INSTALLED_APPS`.
 */
export function setAdminTheme(theme: AdminTheme | AdminThemeOverrides | null): void {
  ;(globalThis as any)[THEME_KEY] = theme ? resolveTheme(theme) : null
}

/** The theme installed with `setAdminTheme` (the default theme when none is). */
export function getAdminTheme(): AdminTheme {
  return ((globalThis as any)[THEME_KEY] as AdminTheme | null | undefined) ?? defaultTheme
}

// ---- static files ---------------------------------------------------------------------------------

const CONTENT_TYPES: Record<string, string> = {
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  json: 'application/json',
  map: 'application/json',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  ico: 'image/x-icon',
  woff: 'font/woff',
  woff2: 'font/woff2',
  ttf: 'font/ttf',
  otf: 'font/otf',
  txt: 'text/plain; charset=utf-8',
  html: 'text/html; charset=utf-8',
}

export function staticBody(file: AdminStaticFile): string | Uint8Array {
  return typeof file === 'string' || file instanceof Uint8Array ? file : file.body
}

export function staticContentType(name: string, file: AdminStaticFile): string {
  if (typeof file === 'object' && !(file instanceof Uint8Array) && file.contentType) return file.contentType
  const ext = name.slice(name.lastIndexOf('.') + 1).toLowerCase()
  return CONTENT_TYPES[ext] ?? 'application/octet-stream'
}

export function hashString(s: string): string {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}

function hashBytes(b: Uint8Array): string {
  let h = 5381
  for (let i = 0; i < b.length; i++) h = ((h << 5) + h + b[i]) | 0
  return (h >>> 0).toString(36)
}

const hashes = new Map<string | Uint8Array, string>()

/** Content hash of a static file (cached). */
export function staticHash(file: AdminStaticFile): string {
  const body = staticBody(file)
  let h = hashes.get(body)
  if (h === undefined) {
    h = typeof body === 'string' ? hashString(body) : hashBytes(body)
    hashes.set(body, h)
  }
  return h
}
