import { path } from '@ghuri/core'
import type { Context } from 'hono'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { AdminSite, action, ModelAdmin, type ObjectAction } from '../src/index'
import { Post } from './blog/models'
import { type AdminTestSetup, setupAdmin, urls } from './helpers'

const exportJson = action(
  { description: 'Export as JSON', icon: 'download' },
  async (_ma, _c, id: string) => {
    return new Response(JSON.stringify({ id }), { headers: { 'Content-Type': 'application/json' } })
  },
)

const asite = new AdminSite({ name: 'asite' })
class ActPostAdmin extends ModelAdmin<Post> {
  override fields = ['title', 'slug']
  override searchFields = ['title']
  override actionsRow = ['publish', exportJson, 'archive']
  override actionsDetail = ['publish', 'sendTestEmail']
  override actionsSubmitLine = ['publishAfterSave']

  @action({ description: 'Publish now', permissions: ['change'], primary: true, icon: 'rocket' })
  async publish(_c: Context, id: string) {
    await Post.objects.filter({ pk: id }).update({ published: true })
  }

  @action({ description: 'Archive', permissions: ['delete'], confirm: 'Archive this post?' })
  async archive(c: Context, id: string) {
    await Post.objects.filter({ pk: id }).update({ status: 'draft' })
    await this.messageUser(c, 'Archived.')
  }

  @action({ description: 'Send test email', confirm: true })
  async sendTestEmail(c: Context, _id: string) {
    await this.messageUser(c, 'Test email sent.')
  }

  @action({ description: 'Save and publish', permissions: ['change'] })
  async publishAfterSave(_c: Context, obj: Post) {
    obj.published = true
    await obj.save()
  }
}
asite.register(Post, ActPostAdmin)

let s: AdminTestSetup
beforeAll(async () => {
  s = await setupAdmin({ urls: [...urls, path('a/', asite.urls)] })
})
afterAll(async () => {
  await s?.db.teardown()
})
beforeEach(async () => {
  await s.flush()
})

const text = async (url: string) => (await s.client.get(url)).text()
const post = () => Post.objects.create({ title: 'Launch notes', slug: 'launch' })

describe('row actions (actionsRow)', () => {
  it('renders the permitted actions in each row', async () => {
    await s.superuser()
    const p = await post()
    const body = await text('/a/blog/post/?q=Launch')
    expect(body).toContain('<th scope="col" class="column-actions">')
    const filters = encodeURIComponent('q=Launch')
    expect(body).toContain(
      `<button type="submit" formaction="/a/blog/post/${p.pk}/actions/publish/?_from=row&amp;_changelist_filters=${filters}" formmethod="post" formnovalidate="" class="button row-action default" name="_row_action" value="publish">Publish now</button>`,
    )
    expect(body).toContain('value="export_as_json"') // arrow function: a slug of the description
    expect(body).toContain('data-confirm="Archive this post?">Archive</button>')
  })

  it('offers each action only with its permission', async () => {
    await s.staff(['blog.view_post'])
    await post()
    const body = await text('/a/blog/post/')
    expect(body).toContain('value="export_as_json"')
    expect(body).not.toContain('value="publish"')
    expect(body).not.toContain('value="archive"')
    await s.staff(['blog.change_post'], 'editor')
    const editor = await text('/a/blog/post/')
    expect(editor).toContain('value="publish"')
    expect(editor).not.toContain('value="archive"')
  })

  it('runs an action, then redirects back to the changelist with a message', async () => {
    await s.superuser()
    const p = await post()
    const res = await s.client.post(
      `/a/blog/post/${p.pk}/actions/publish/?_from=row&_changelist_filters=q%3DLaunch`,
    )
    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe('/a/blog/post/?q=Launch')
    expect((await Post.objects.get({ pk: p.pk })).published).toBe(true)
    expect(await text('/a/blog/post/')).toContain('“Publish now” was run on the post “Launch notes”.')
  })

  it('returns the action’s own Response', async () => {
    await s.superuser()
    const p = await post()
    const res = await s.client.post(`/a/blog/post/${p.pk}/actions/export_as_json/`)
    expect(res.headers.get('content-type')).toContain('application/json')
    expect(await res.json()).toEqual({ id: String(p.pk) })
  })

  it('asks for confirmation without JavaScript, then runs on _confirmed', async () => {
    await s.superuser()
    const p = await post()
    const ask = await s.client.post(`/a/blog/post/${p.pk}/actions/archive/?_from=row`)
    expect(ask.status).toBe(200)
    const page = await ask.text()
    expect(page).toContain('<p>Archive this post?</p>')
    expect(page).toContain('<input type="hidden" name="_confirmed" value="1"/>')
    expect(page).toContain(`action="/a/blog/post/${p.pk}/actions/archive/?_from=row"`)
    const done = await s.client.post(`/a/blog/post/${p.pk}/actions/archive/?_from=row`, {
      form: { _confirmed: '1' },
    })
    expect(done.status).toBe(302)
    const list = await text('/a/blog/post/')
    expect(list).toContain('Archived.')
    expect(list).not.toContain('was run on') // the action queued its own message
  })

  it('refuses GET, unknown actions, missing permissions and missing CSRF', async () => {
    await s.staff(['blog.view_post'])
    const p = await post()
    expect((await s.client.get(`/a/blog/post/${p.pk}/actions/publish/`)).status).toBe(405)
    expect((await s.client.post(`/a/blog/post/${p.pk}/actions/nope/`)).status).toBe(404)
    expect((await s.client.post(`/a/blog/post/${p.pk}/actions/publish/`)).status).toBe(403)
    expect((await Post.objects.get({ pk: p.pk })).published).toBe(false)
    expect(
      (await s.client.post(`/a/blog/post/${p.pk}/actions/export_as_json/`, { csrf: false })).status,
    ).toBe(403)
  })
})

describe('detail and submit-line actions', () => {
  it('renders detail actions in the object tools and runs them back to the change page', async () => {
    await s.superuser()
    const p = await post()
    const page = await text(`/a/blog/post/${p.pk}/change/`)
    expect(page).toContain(
      `<form method="post" action="/a/blog/post/${p.pk}/actions/publish/?_from=detail" class="object-action">`,
    )
    expect(page).toContain('class="object-action-button default">Publish now</button>')
    expect(page).toContain('data-confirm="Are you sure you want to run “Send test email”?"')
    expect(await text('/a/blog/post/add/')).not.toContain('object-action')
    const res = await s.client.post(`/a/blog/post/${p.pk}/actions/sendTestEmail/?_from=detail`, {
      form: { _confirmed: '1' },
    })
    expect(res.headers.get('location')).toBe(`/a/blog/post/${p.pk}/change/`)
    expect(await text(`/a/blog/post/${p.pk}/change/`)).toContain('Test email sent.')
  })

  it('saves, then runs a submit-line action', async () => {
    await s.superuser()
    const p = await post()
    const page = await text(`/a/blog/post/${p.pk}/change/`)
    expect(page).toContain(
      '<button type="submit" name="_submit_action" value="publishAfterSave" class="button">Save and publish</button>',
    )
    const res = await s.client.post(`/a/blog/post/${p.pk}/change/`, {
      form: { title: 'Renamed', slug: 'launch', _submit_action: 'publishAfterSave' },
    })
    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe(`/a/blog/post/${p.pk}/change/`)
    const saved = await Post.objects.get({ pk: p.pk })
    expect(saved.title).toBe('Renamed')
    expect(saved.published).toBe(true)
    expect(await text(`/a/blog/post/${p.pk}/change/`)).toContain(
      'The post “Renamed” was changed successfully.',
    )
    const bad = await s.client.post(`/a/blog/post/${p.pk}/change/`, {
      form: { title: 'X', slug: 'launch', _submit_action: 'nope' },
    })
    expect(bad.status).toBe(403)
    expect((await Post.objects.get({ pk: p.pk })).title).toBe('Renamed')
  })

  it('hands the resolved actions to themes', async () => {
    let row: ObjectAction[] | undefined
    let detail: ObjectAction[] | undefined
    asite.theme = {
      ChangeListPage: (p) => {
        row = p.rows[0]?.actions
        return <p>list</p>
      },
      ChangeFormPage: (p) => {
        detail = p.detailActions
        return <p>form</p>
      },
    }
    try {
      await s.superuser()
      const p = await post()
      await text('/a/blog/post/')
      await text(`/a/blog/post/${p.pk}/change/`)
      expect(row?.map((a) => a.name)).toEqual(['publish', 'export_as_json', 'archive'])
      expect(row?.[0]).toEqual({
        name: 'publish',
        description: 'Publish now',
        confirm: null,
        primary: true,
        icon: 'rocket',
        url: `/a/blog/post/${p.pk}/actions/publish/?_from=row`,
      })
      expect(row?.[1].icon).toBe('download')
      expect(detail?.map((a) => a.name)).toEqual(['publish', 'sendTestEmail'])
    } finally {
      asite.theme = null
    }
  })
})
