import { path } from '@ghuri/core'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  AdminSite,
  admin,
  type FormField,
  ModelAdmin,
  type PopupResponse,
  type RelatedFieldWidgetWrapperProps,
} from '../src/index'
import { Post, Publisher, Tag } from './blog/models'
import { type AdminTestSetup, setupAdmin, urls } from './helpers'

// A second site: Post with `canAddRelated: false` for every FK (Django: a RelatedFieldWidgetWrapper kwarg).
const rsite = new AdminSite({ name: 'rsite' })
class NoAddPostAdmin extends ModelAdmin<Post> {
  override fields = ['title', 'slug', 'publisher', 'tags']
  override formfieldOverrides = { ForeignKey: { canAddRelated: false } }
  override formfieldForDbField(c: any, dbField: any): FormField | null {
    const ff = super.formfieldForDbField(c, dbField)
    if (ff && dbField.name === 'tags') ff.canAddRelated = false
    return ff
  }
}
rsite.register(Post, NoAddPostAdmin)
rsite.register(Publisher)
rsite.register(Tag)

let s: AdminTestSetup
beforeAll(async () => {
  s = await setupAdmin({ urls: [...urls, path('r/', rsite.urls)] })
})
afterAll(async () => {
  await s?.db.teardown()
})
beforeEach(async () => {
  await s.flush()
})
afterEach(() => {
  admin.site.theme = null
})

const text = async (url: string) => (await s.client.get(url)).text()
const decode = (v: string) =>
  v
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
function popupResponse(html: string): PopupResponse {
  const m = html.match(/id="ghuri-admin-popup-response"[^>]*data-popup-response="([^"]*)"/)
  if (!m) throw new Error(`no popup response in: ${html.slice(0, 300)}`)
  return JSON.parse(decode(m[1]))
}
/** The `.related-widget-wrapper` that holds the widget with this id. */
function wrapperOf(html: string, id: string): string | null {
  const start = html.indexOf(`id="${id}"`)
  if (start < 0) return null
  const open = html.lastIndexOf('<div class="related-widget-wrapper"', start)
  const before = html.lastIndexOf('<div class="form-row', start)
  if (open < 0 || open < before) return null
  const end = html.indexOf('</span></div>', start)
  return html.slice(open, end + 13)
}

describe('related-object links', () => {
  it('shows add / change / delete / view links when the related admin grants them', async () => {
    await s.superuser()
    const add = await text('/admin/blog/post/add/')
    const publisher = wrapperOf(add, 'id_publisher')!
    expect(publisher).toContain('data-popup-query="_to_field=id&amp;_popup=1"')
    expect(publisher).toContain(
      '<a class="related-widget-wrapper-link add-related" id="add_id_publisher" href="/admin/blog/publisher/add/"',
    )
    // Nothing selected yet: change / delete / view carry a template but no href.
    expect(publisher).toContain(
      'class="related-widget-wrapper-link change-related" id="change_id_publisher" data-href-template="/admin/blog/publisher/__fk__/change/" aria-disabled="true" title="Change selected publisher"',
    )
    expect(publisher).toContain('data-href-template="/admin/blog/publisher/__fk__/delete/"') // PROTECT, not CASCADE
    expect(publisher).toContain('id="view_id_publisher"')
    // M2M (filter_horizontal): add only, as in Django.
    const tags = wrapperOf(add, 'id_tags')!
    expect(tags).toContain('add-related')
    expect(tags).not.toContain('change-related')
    expect(tags).not.toContain('view-related')
    // Autocomplete widgets get the links too.
    expect(wrapperOf(add, 'id_category')).toContain('/admin/blog/category/add/')
    // The inline's FK to the parent is not a widget; the comment admin's raw id field keeps its lookup link.
    expect(await text('/admin/blog/comment/add/')).not.toContain('add_id_post')
  })

  it('fills the change / delete / view links with the selected value', async () => {
    await s.superuser()
    const pub = await Publisher.objects.create({ name: 'Acme/Books' })
    const p = await Post.objects.create({ title: 'P', slug: 'p', publisher: pub } as any)
    const change = await text(`/admin/blog/post/${p.pk}/change/`)
    const w = wrapperOf(change, 'id_publisher')!
    expect(w).toContain(`id="change_id_publisher" href="/admin/blog/publisher/${pub.pk}/change/"`)
    expect(w).toContain(`id="delete_id_publisher" href="/admin/blog/publisher/${pub.pk}/delete/"`)
    expect(w).toContain(`id="view_id_publisher" href="/admin/blog/publisher/${pub.pk}/change/"`)
  })

  it('checks the related admin’s permissions for each link', async () => {
    await s.staff(['blog.add_post', 'blog.view_publisher', 'blog.add_tag'])
    const add = await text('/admin/blog/post/add/')
    const publisher = wrapperOf(add, 'id_publisher')!
    expect(publisher).toContain('view-related')
    expect(publisher).not.toContain('add-related')
    expect(publisher).not.toContain('change-related')
    expect(publisher).not.toContain('delete-related')
    expect(wrapperOf(add, 'id_tags')).toContain('add-related')
    expect(wrapperOf(add, 'id_category')).toBeNull() // no category permission: no wrapper at all
  })

  it('honours canAddRelated / canChangeRelated / canDeleteRelated / canViewRelated', async () => {
    await s.superuser()
    const add = await text('/r/blog/post/add/')
    const publisher = wrapperOf(add, 'id_publisher')!
    expect(publisher).not.toContain('add-related')
    expect(publisher).toContain('change-related')
    expect(wrapperOf(add, 'id_tags')).toBeNull() // tags only had "add"
  })

  it('lets a theme render the links (RelatedFieldWidgetWrapper props)', async () => {
    const seen: RelatedFieldWidgetWrapperProps[] = []
    admin.site.theme = {
      RelatedFieldWidgetWrapper: (p: RelatedFieldWidgetWrapperProps) => {
        seen.push(p)
        return (
          <div class="drawer-field" data-add={p.related.addUrl ?? ''} data-change={p.changeUrl ?? ''}>
            {p.children}
          </div>
        )
      },
    }
    await s.superuser()
    const pub = await Publisher.objects.create({ name: 'Acme' })
    const p = await Post.objects.create({ title: 'P', slug: 'p', publisher: pub } as any)
    const body = await text(`/admin/blog/post/${p.pk}/change/`)
    expect(body).toContain(
      `<div class="drawer-field" data-add="/admin/blog/publisher/add/" data-change="/admin/blog/publisher/${pub.pk}/change/"><select name="publisher" id="id_publisher"`,
    )
    const info = seen.find((x) => x.field.name === 'publisher')!.related
    expect(info).toMatchObject({
      appLabel: 'blog',
      modelName: 'publisher',
      verboseName: 'publisher',
      toField: 'id',
      multiple: false,
      canAdd: true,
      canChange: true,
      canDelete: true,
      canView: true,
      changeUrlTemplate: '/admin/blog/publisher/__fk__/change/',
      deleteUrlTemplate: '/admin/blog/publisher/__fk__/delete/',
      popupQuery: '_to_field=id&_popup=1',
    })
  })
})

describe('related-object popups', () => {
  it('renders the add page without the site chrome and keeps _popup through the post', async () => {
    await s.superuser()
    const page = await text('/admin/blog/publisher/add/?_to_field=id&_popup=1')
    expect(page).toContain('<body class="app-blog model-publisher change-form popup"')
    expect(page).not.toContain('id="header"')
    expect(page).not.toContain('class="breadcrumbs"')
    expect(page).not.toContain('id="nav-sidebar"')
    expect(page).toContain(
      '<input type="hidden" name="_popup" value="1"/><input type="hidden" name="_to_field" value="id"/>',
    )
    expect(page).toContain('name="_save"')
    expect(page).not.toContain('name="_addanother"')
    expect(page).not.toContain('name="_continue"')
    expect(page).toContain('action="/admin/blog/publisher/add/?_to_field=id&amp;_popup=1"')
  })

  it('answers an add with the popup response page', async () => {
    await s.superuser()
    const res = await s.client.post('/admin/blog/publisher/add/', {
      form: { name: 'New <house>', _popup: '1', _to_field: 'id', _save: 'Save' },
    })
    expect(res.status).toBe(200)
    const html = await res.text()
    const pub = await Publisher.objects.get({ name: 'New <house>' })
    expect(popupResponse(html)).toEqual({ action: 'add', value: String(pub.pk), obj: 'New <house>' })
    expect(html).toContain('<title>Popup closing…</title>')
    expect(html).toMatch(/src="\/admin\/static\/popup_response.js\?v=[^"]+"/)
    // No "was added successfully" message is queued for the opener's next page.
    expect(await text('/admin/')).not.toContain('was added successfully')
  })

  it('lets its own origin frame a popup page, and only a popup page', async () => {
    await s.superuser()
    const popup = await s.client.get('/admin/blog/publisher/add/?_to_field=id&_popup=1')
    expect(popup.headers.get('X-Frame-Options')).toBe('SAMEORIGIN')
    const saved = await s.client.post('/admin/blog/publisher/add/?_to_field=id&_popup=1', {
      form: { name: 'Framed', _popup: '1', _save: 'Save' },
    })
    expect(saved.headers.get('X-Frame-Options')).toBe('SAMEORIGIN')
    const page = await s.client.get('/admin/blog/publisher/add/')
    expect(page.headers.get('X-Frame-Options')).not.toBe('SAMEORIGIN')
  })

  it('answers a change with the old value, the new value and the label', async () => {
    await s.superuser()
    const pub = await Publisher.objects.create({ name: 'Old' })
    const res = await s.client.post(`/admin/blog/publisher/${pub.pk}/change/?_popup=1`, {
      form: { name: 'Renamed', _popup: '1', _save: 'Save' },
    })
    expect(popupResponse(await res.text())).toEqual({
      action: 'change',
      value: String(pub.pk),
      obj: 'Renamed',
      newValue: String(pub.pk),
    })
  })

  it('answers a delete from the popup', async () => {
    await s.superuser()
    const pub = await Publisher.objects.create({ name: 'Gone' })
    const confirm = await text(`/admin/blog/publisher/${pub.pk}/delete/?_popup=1`)
    expect(confirm).toContain('<input type="hidden" name="_popup" value="1"/>')
    expect(confirm).not.toContain('id="header"')
    const res = await s.client.post(`/admin/blog/publisher/${pub.pk}/delete/?_popup=1`, {
      form: { post: 'yes', _popup: '1' },
    })
    expect(popupResponse(await res.text())).toEqual({ action: 'delete', value: String(pub.pk), obj: 'Gone' })
    expect(await Publisher.objects.filter({ pk: pub.pk }).exists()).toBe(false)
  })

  it('refuses a _to_field that no relation targets (400)', async () => {
    await s.superuser()
    expect((await s.client.get('/admin/blog/publisher/add/?_to_field=name&_popup=1')).status).toBe(400)
    expect((await s.client.get('/admin/blog/publisher/add/?_to_field=nope&_popup=1')).status).toBe(400)
    expect((await s.client.get('/admin/blog/publisher/add/?_to_field=id&_popup=1')).status).toBe(200)
  })

  it('still needs the add / change permission in a popup', async () => {
    await s.staff(['blog.view_publisher'])
    expect((await s.client.get('/admin/blog/publisher/add/?_popup=1')).status).toBe(403)
    const res = await s.client.post('/admin/blog/publisher/add/', { form: { name: 'x', _popup: '1' } })
    expect(res.status).toBe(403)
  })

  it('serves popup_response.js', async () => {
    const js = await s.client.get('/admin/static/popup_response.js')
    expect(js.headers.get('content-type')).toContain('javascript')
    const body = await js.text()
    expect(body).toContain("type: 'ghuri:admin:popup-response'")
    expect(body).toContain('window.parent.postMessage(msg, origin)')
  })
})
