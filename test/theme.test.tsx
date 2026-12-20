import { readFileSync } from 'node:fs'
import { ImproperlyConfigured, path } from '@ghuri/core'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  AdminSite,
  type AdminTheme,
  admin,
  createTheme,
  defaultTheme,
  type ErrorListProps,
  getAdminTheme,
  type IndexPageProps,
  ModelAdmin,
  type PageProps,
  register,
  setAdminTheme,
  VERSION,
  type WidgetProps,
} from '../src/index'
import { staticHash } from '../src/theme'
import { Category, Comment, Post, Tag } from './blog/models'
import { type AdminTestSetup, setupAdmin, urls } from './helpers'

// A tiny skin, written against the public API only: its own index page, error list and widget wrapper,
// a replacement admin.css plus extra files. Everything else falls back to the default theme.
const TinyIndex = ({ ctx }: IndexPageProps) => {
  const { Page } = ctx.theme
  return (
    <Page ctx={ctx} title={ctx.indexTitle}>
      <section data-theme="tiny">{ctx.availableApps.length} apps</section>
    </Page>
  )
}
const TinyErrors = ({ errors }: ErrorListProps) =>
  errors?.length ? (
    <ol class="tiny-errors">
      {errors.map((e) => (
        <li>{e}</li>
      ))}
    </ol>
  ) : null
const TinyWidget = (p: WidgetProps) => (
  <span class="tiny-widget">
    <defaultTheme.Widget {...p} />
  </span>
)
const FONT = new Uint8Array([0x77, 0x4f, 0x46, 0x32])

const tiny = createTheme({
  name: 'tiny',
  IndexPage: TinyIndex,
  ErrorList: TinyErrors,
  Widget: TinyWidget,
  DatabaseErrorPage: ({ ctx }) => <ctx.theme.MessagePage ctx={ctx} title="Tiny DB error" breadcrumbs={[]} />,
  static: {
    'admin.css': 'body{color:tomato}',
    'tiny.css': '.tiny{}',
    'fonts/tiny.woff2': FONT,
    'data.bin': { body: 'x', contentType: 'application/x-tiny' },
    'admin.js': null,
  },
})

// A second site with a different (partial, un-merged) theme: a bare Page layout.
const BarePage = (p: PageProps) => (
  <html lang="en">
    <body data-theme="bare">
      <h1>{p.heading === undefined ? p.title : p.heading}</h1>
      {p.children}
    </body>
  </html>
)
class BareSite extends AdminSite {
  override name = 'bare'
  override theme = { name: 'bare', Page: BarePage }
}
const bare = new BareSite()
register(Tag, { site: bare })(class extends ModelAdmin<Tag> {})
const plain = new AdminSite({ name: 'plain' })
register(Category, { site: plain })(class extends ModelAdmin<Category> {})

let s: AdminTestSetup
beforeAll(async () => {
  s = await setupAdmin({ urls: [...urls, path('bare/', bare.urls), path('plain/', plain.urls)] })
})
afterAll(async () => {
  await s?.db.teardown()
})
beforeEach(async () => {
  await s.flush()
})
afterEach(() => {
  admin.site.theme = null
  setAdminTheme(null)
})

const text = async (url: string) => (await s.client.get(url)).text()

describe('admin themes', () => {
  it('uses the default theme unless one is set', async () => {
    expect(admin.site.getTheme()).toBe(defaultTheme)
    expect(getAdminTheme()).toBe(defaultTheme)
    // The content's hash, not only the version: a changed file must not be served from the year-long cache.
    expect(admin.site.staticUrl('admin.css')).toBe(
      `/admin/static/admin.css?v=${VERSION}-${staticHash(defaultTheme.static['admin.css']!)}`,
    )
    expect(VERSION).toBe(JSON.parse(readFileSync('package.json', 'utf8')).version)
  })

  it('renders overridden components and falls back to the default for the rest', async () => {
    admin.site.theme = tiny
    await s.superuser()
    const index = await text('/admin/')
    expect(index).toContain('<section data-theme="tiny">')
    expect(index).toContain('<div id="site-name">') // default Page
    expect(index).not.toContain('recent-actions-module')

    const changelist = await text('/admin/blog/post/')
    expect(changelist).toContain('id="changelist"')
    expect(changelist).toContain('Select post to change')

    // Fragments resolve through ctx.theme inside the default pages.
    const add = await text('/admin/blog/post/add/')
    expect(add).toContain('<span class="tiny-widget"><input type="text" name="title"')
    const p = await Post.objects.create({ title: 'P', slug: 'p' })
    await Comment.objects.create({ post: p, author: 'a', text: 'b', approved: false } as any)
    expect(await text('/admin/blog/comment/')).toContain('class="tiny-widget"') // listEditable cell

    const err = await text('/admin/blog/post/?author__password__startswith=x&e=1')
    expect(err).toContain('<title>Tiny DB error')

    s.client.clearCookies()
    const login = await s.client.post('/admin/login/', { form: { username: 'nobody', password: 'x' } })
    const body = await login.text()
    expect(body).toContain('<ol class="tiny-errors"><li>Please enter the correct username')
    expect(body).not.toContain('class="errorlist')
  })

  it("serves the theme's static files", async () => {
    admin.site.theme = tiny
    const css = await s.client.get('/admin/static/admin.css')
    expect(await css.text()).toBe('body{color:tomato}')
    expect(css.headers.get('content-type')).toBe('text/css; charset=utf-8')
    const etag = css.headers.get('etag')!
    expect(etag).toMatch(new RegExp(`^"${VERSION}-`))
    const cached = await s.client.get('/admin/static/admin.css', { headers: { 'If-None-Match': etag } })
    expect(cached.status).toBe(304)
    expect(await text('/admin/static/tiny.css')).toBe('.tiny{}')
    const font = await s.client.get('/admin/static/fonts/tiny.woff2')
    expect(font.headers.get('content-type')).toBe('font/woff2')
    expect(new Uint8Array(await font.arrayBuffer())).toEqual(FONT)
    expect((await s.client.get('/admin/static/data.bin')).headers.get('content-type')).toBe(
      'application/x-tiny',
    )
    expect((await s.client.get('/admin/static/admin.js')).status).toBe(404) // removed with null
    // A changed file gets a new cache-busting URL; nested names reverse.
    expect(admin.site.staticUrl('admin.css')).toMatch(
      new RegExp(`^/admin/static/admin.css\\?v=${VERSION}-\\w+$`),
    )
    expect(admin.site.staticUrl('fonts/tiny.woff2')).toMatch(/^\/admin\/static\/fonts\/tiny.woff2\?v=/)

    admin.site.theme = null
    expect(await text('/admin/static/admin.css')).toContain('prefers-color-scheme: dark')
  })

  it('lets each AdminSite carry its own theme', async () => {
    admin.site.theme = tiny
    await s.superuser()
    const bareIndex = await text('/bare/')
    expect(bareIndex).toContain('<body data-theme="bare"><h1>Site administration</h1>')
    expect(bareIndex).toContain('recent-actions-module') // default IndexPage inside the bare Page
    expect(await text('/bare/blog/tag/')).toContain('id="changelist"')
    expect(await text('/admin/')).toContain('data-theme="tiny"')
    expect(await text('/plain/')).toContain('recent-actions-module')
    expect(await text('/plain/')).not.toContain('data-theme')
    // Partial themes keep the default static files.
    expect((await s.client.get('/bare/static/admin.js')).status).toBe(200)
  })

  it('installs a theme for every site without its own (setAdminTheme, e.g. from AppConfig.ready())', async () => {
    setAdminTheme({ name: 'global', IndexPage: TinyIndex })
    await s.superuser()
    expect(getAdminTheme().name).toBe('global')
    expect(await text('/plain/')).toContain('data-theme="tiny"')
    expect(await text('/admin/')).toContain('data-theme="tiny"')
    expect(await text('/bare/')).not.toContain('data-theme="tiny"') // has its own theme
    admin.site.theme = defaultTheme
    expect(await text('/admin/')).toContain('recent-actions-module')
  })

  it('validates themes', () => {
    expect(() => createTheme({ Pgae: BarePage } as any)).toThrow(ImproperlyConfigured)
    expect(() => createTheme({ Page: 'nope' } as any)).toThrow(/must be a function component/)
    const t: AdminTheme = createTheme({ name: 'child', Page: BarePage }, tiny)
    expect(t.IndexPage).toBe(TinyIndex)
    expect(t.Page).toBe(BarePage)
    expect(t.static['tiny.css']).toBe('.tiny{}')
    expect(Object.isFrozen(t)).toBe(true)
  })
})
