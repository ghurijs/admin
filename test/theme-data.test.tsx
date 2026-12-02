import { path } from '@ghuri/core'
import { FileExtensionValidator } from '@ghuri/storage'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  type AdminContext,
  AdminSite,
  admin,
  defaultTheme,
  type FileWidgetInfo,
  InlineModelAdmin,
  ModelAdmin,
  type ResultRow,
  type WidgetProps,
} from '../src/index'
import { Attachment, Category, Post } from './blog/models'
import { type AdminTestSetup, setupAdmin, urls } from './helpers'

class OpsCategoryAdmin extends ModelAdmin<Category> {
  override searchFields = ['name']
  /** An option a skin might read (e.g. an icon name). */
  icon = 'folder'
}
const ops = new AdminSite({ name: 'opsdata' })
ops.register(Category, OpsCategoryAdmin)

let s: AdminTestSetup
beforeAll(async () => {
  s = await setupAdmin({ urls: [...urls, path('ops/', ops.urls)] })
})
afterAll(async () => {
  await s?.db.teardown()
})
beforeEach(async () => {
  await s.flush()
})
afterEach(() => {
  admin.site.theme = null
  ops.theme = null
})

describe('row delete URL', () => {
  it('is the delete page with the preserved filters, or null without delete permission', async () => {
    let rows: ResultRow[] = []
    admin.site.theme = {
      ChangeListPage: (p) => {
        rows = p.rows
        return <p>list</p>
      },
    }
    await s.superuser()
    const p = await Post.objects.create({ title: 'Launch notes', slug: 'launch' })
    await s.client.get('/admin/blog/post/?q=Launch')
    expect(rows[0].deleteUrl).toBe(`/admin/blog/post/${p.pk}/delete/?_changelist_filters=q%3DLaunch`)
    await s.staff(['blog.view_post', 'blog.change_post'])
    await s.client.get('/admin/blog/post/')
    expect(rows[0].deleteUrl).toBeNull()
  })

  it('leaves the default changelist unchanged', async () => {
    await s.superuser()
    await Post.objects.create({ title: 'Launch notes', slug: 'launch' })
    expect(await (await s.client.get('/admin/blog/post/')).text()).not.toContain('/delete/')
  })
})

describe('file field limits', () => {
  it('exposes what the field declares: accept and FileExtensionValidator extensions', () => {
    const real = Attachment._meta.getForwardField('file') as any
    const field = Object.create(real)
    field.options = { ...real.options, accept: '.pdf,image/*' }
    field.validators = [
      new FileExtensionValidator(['pdf', 'PNG', 'jpg']),
      new FileExtensionValidator(['pdf', 'png']),
    ]
    const ma = admin.site.getModelAdmin(Attachment)!
    const ff = ma.formfieldForDbField({} as any, field)!
    expect(ff.meta.file).toEqual({
      accept: '.pdf,image/*',
      allowedExtensions: ['pdf', 'png'],
    } satisfies FileWidgetInfo)
    expect(ff.attrs.accept).toBe('.pdf,image/*')
  })

  it('reports no limits for a plain FileField', async () => {
    let file: unknown
    admin.site.theme = {
      Widget: (p: WidgetProps) => {
        if (p.field.name === 'file') file = p.field.meta.file
        return <defaultTheme.Widget {...p} />
      },
    }
    await s.superuser()
    await s.client.get('/admin/blog/attachment/add/')
    expect(file).toEqual({ accept: null, allowedExtensions: null })
  })
})

describe('the admin site and ModelAdmin from theme components', () => {
  it('puts the site on AdminContext and the ModelAdmin on every admin form', async () => {
    let ctx: AdminContext | undefined
    const widgetAdmins = new Map<string, unknown>()
    ops.theme = {
      ChangeFormPage: (p) => {
        ctx = p.ctx
        return <defaultTheme.ChangeFormPage {...p} />
      },
      Widget: (p: WidgetProps) => {
        widgetAdmins.set(p.field.name, p.form.modelAdmin)
        return <defaultTheme.Widget {...p} />
      },
    }
    await s.superuser()
    await s.client.get('/ops/blog/category/add/')
    expect(ctx?.site).toBe(ops)
    const ma = widgetAdmins.get('name') as OpsCategoryAdmin
    expect(ma).toBeInstanceOf(OpsCategoryAdmin)
    expect(ma.adminSite).toBe(ops)
    expect(ma.icon).toBe('folder')
    expect(ctx!.site.getModelAdmin(Category)).toBe(ma)
  })

  it('gives inline rows their inline admin, and listEditable rows their ModelAdmin', async () => {
    const admins = new Map<string, unknown>()
    admin.site.theme = {
      Widget: (p: WidgetProps) => {
        admins.set(p.field.name, p.form.modelAdmin)
        return <defaultTheme.Widget {...p} />
      },
    }
    await s.superuser()
    await s.client.get('/admin/blog/post/add/')
    expect(admins.get('text')).toBeInstanceOf(InlineModelAdmin) // a CommentInline row
    expect(admins.get('title')).toBe(admin.site.getModelAdmin(Post))
    await s.client.get('/admin/blog/comment/')
    expect((admins.get('approved') as ModelAdmin).adminSite).toBe(admin.site)
  })

  it('passes the site to the context-less pages', async () => {
    let site: unknown
    admin.site.theme = {
      AutocompleteResults: (p) => {
        site = p.site
        return <ul></ul>
      },
    }
    await s.superuser()
    await Category.objects.create({ name: 'News' })
    const res = await s.client.get(
      '/admin/autocomplete/?app_label=blog&model_name=post&field_name=category&term=N',
      {
        headers: { 'HX-Request': 'true' },
      },
    )
    expect(res.status).toBe(200)
    expect(site).toBe(admin.site)
  })
})
