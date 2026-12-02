import { path } from '@ghuri/core'
import type { TestBackend } from '@ghuri/orm/testing'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  AdminSite,
  type ChangeListFilterView,
  DateRangeFilter,
  ModelAdmin,
  MultipleChoicesFilter,
  MultipleRelatedFilter,
  NumericRangeFilter,
} from '../src/index'
import { Category, Post, Tag } from './blog/models'
import { type AdminTestSetup, setupAdmin, urls } from './helpers'

const fsite = new AdminSite({ name: 'fsite' })
class FilterPostAdmin extends ModelAdmin<Post> {
  override listDisplay = ['title', 'views']
  override ordering = ['title']
  override listPerPage = 2
  override searchFields = ['title']
  override listFilter: any = [
    ['createdAt', DateRangeFilter],
    ['views', NumericRangeFilter],
    ['status', MultipleChoicesFilter],
    ['tags', MultipleRelatedFilter],
    ['category', MultipleRelatedFilter],
  ]
}
fsite.register(Post, FilterPostAdmin)

const BACKENDS: TestBackend[] = ['sqlite', 'pglite', 'd1']

describe.each(BACKENDS)('range and multiple-choice filters on %s', (using) => {
  let s: AdminTestSetup
  let ts: Tag
  let cf: Tag
  beforeAll(async () => {
    s = await setupAdmin({ using, urls: [...urls, path('f/', fsite.urls)] })
  })
  afterAll(async () => {
    await s?.db.teardown()
  })
  beforeEach(async () => {
    await s.flush()
    await s.superuser()
    const news = await Category.objects.create({ name: 'News' })
    ts = await Tag.objects.create({ name: 'TypeScript' })
    cf = await Tag.objects.create({ name: 'Cloudflare' })
    const a = await Post.objects.create({
      title: 'A',
      slug: 'a',
      status: 'draft',
      views: 50,
      category: news,
      createdAt: new Date('2026-12-01T10:00:00Z'),
    } as any)
    const b = await Post.objects.create({
      title: 'B',
      slug: 'b',
      status: 'published',
      views: 150,
      createdAt: new Date('2026-12-15T22:00:00Z'),
    } as any)
    const c = await Post.objects.create({
      title: 'C',
      slug: 'c',
      status: 'published',
      views: 300,
      createdAt: new Date('2026-12-20T10:00:00Z'),
    } as any)
    await (a as any).tags.add(ts)
    await (b as any).tags.add(ts, cf)
    await (c as any).tags.add(cf)
  })

  const titles = async (qs: string) => {
    const body = await (await s.client.get(`/f/blog/post/${qs}`)).text()
    const all = [...body.matchAll(/<th class="field-title"><a href="[^"]*">([^<]*)<\/a><\/th>/g)].map(
      (m) => m[1],
    )
    return { body, titles: all }
  }

  it('filters by a custom date range, both ends inclusive', async () => {
    const { titles: t, body } = await titles('?createdAt__from=2026-12-01&createdAt__to=2026-12-15')
    expect(t).toEqual(['A', 'B'])
    expect(body).toContain('<input type="date" name="createdAt__from" value="2026-12-01"/>')
    // The presets are the date filter's, unchanged.
    for (const preset of ['Any date', 'Today', 'Past 7 days', 'This month', 'This year'])
      expect(body).toContain(`>${preset}</a>`)
    expect((await titles('?createdAt__from=2026-12-16')).titles).toEqual(['C'])
  })

  it('filters by at least / at most', async () => {
    expect((await titles('?views__gte=100')).titles).toEqual(['B', 'C'])
    expect((await titles('?views__lte=150')).titles).toEqual(['A', 'B'])
    expect((await titles('?views__gte=100&views__lte=200')).titles).toEqual(['B'])
  })

  it('filters by several choices or related objects at once, with counts', async () => {
    const { titles: t, body } = await titles('?status__in=draft&status__in=published&o=1')
    expect(t).toEqual(['A', 'B'])
    expect(body).toContain(
      '<input type="checkbox" name="status__in" value="draft" checked=""/> Draft<span class="count"> (1)</span>',
    )
    expect(body).toContain('value="published" checked=""/> Published<span class="count"> (2)</span>')
    expect((await titles(`?tags__id__in=${ts.pk}`)).titles).toEqual(['A', 'B'])
    const both = await titles(`?tags__id__in=${ts.pk},${cf.pk}`)
    expect(both.titles).toEqual(['A', 'B']) // page 1 of 2: B appears once (distinct)
    expect(both.body).toContain('3 posts')
    expect(both.body).toContain(`value="${cf.pk}" checked=""/> Cloudflare<span class="count"> (2)</span>`)
  })

  it('keeps the filters through paging and sorting', async () => {
    const { body } = await titles(`?tags__id__in=${ts.pk}&tags__id__in=${cf.pk}&views__gte=10`)
    const page2 = body.match(/<a href="(\?[^"]*p=2[^"]*)"/)![1].replace(/&amp;/g, '&')
    const params = new URLSearchParams(page2)
    expect(params.getAll('tags__id__in')).toEqual([String(ts.pk), String(cf.pk)])
    expect(params.get('views__gte')).toBe('10')
    expect((await titles(page2)).titles).toEqual(['C'])
    const sort = body.match(/<a href="(\?[^"]*o=[^"]*)">Views<\/a>/)![1].replace(/&amp;/g, '&')
    expect(new URLSearchParams(sort).get('views__gte')).toBe('10')
    // Each filter's form carries the rest of the query as hidden fields, minus the page.
    expect(body).toContain('<input type="hidden" name="views__gte" value="10"/>')
  })

  it('ignores bad input with a message', async () => {
    const bad = await s.client.get('/f/blog/post/?createdAt__from=2026-13-40&views__gte=abc&status__in=bogus')
    expect(bad.status).toBe(200)
    const body = await bad.text()
    expect(body).toContain('3 posts')
    expect(body).toContain('Created at: “2026-13-40” is not a valid date. Enter dates as YYYY-MM-DD.')
    expect(body).toContain('Views: “abc” is not a valid value. Enter a whole number.')
    expect(body).toContain('Status: Select a valid choice. “bogus” is not one of the available choices.')
    expect(body).toContain('<input type="date" name="createdAt__from" value="2026-13-40"/>')
    const reversed = await (
      await s.client.get('/f/blog/post/?createdAt__from=2026-12-20&createdAt__to=2026-12-01')
    ).text()
    expect(reversed).toContain('The start date must not be after the end date.')
    expect(reversed).toContain('3 posts')
    expect((await titles('?views__gte=200&views__lte=100')).body).toContain(
      '“At least” must not be greater than “At most”.',
    )
  })

  it('hands themes the filter forms', async () => {
    let filters: ChangeListFilterView[] = []
    fsite.theme = {
      ChangeListPage: (p) => {
        filters = p.filters
        return <p>list</p>
      },
    }
    try {
      await s.client.get(`/f/blog/post/?q=x&views__gte=100&status__in=draft`)
      const views = filters.find((f) => f.title === 'views')!
      expect(views.form).toMatchObject({
        kind: 'numeric-range',
        hidden: [
          ['q', 'x'],
          ['status__in', 'draft'],
        ],
        inputs: [
          {
            name: 'views__gte',
            label: 'At least',
            type: 'number',
            value: '100',
            placeholder: 'no limit',
            step: '1',
          },
          {
            name: 'views__lte',
            label: 'At most',
            type: 'number',
            value: '',
            placeholder: 'no limit',
            step: '1',
          },
        ],
        clearQueryString: '?q=x&status__in=draft',
        errors: [],
        active: true,
      })
      const status = filters.find((f) => f.title === 'status')!.form!
      expect(status.kind).toBe('multiple')
      expect(status.name).toBe('status__in')
      expect(status.options).toEqual([
        { value: 'draft', label: 'Draft', selected: true, count: 1 },
        { value: 'published', label: 'Published', selected: false, count: 2 },
      ])
      expect(filters.find((f) => f.title === 'created at')!.form!.kind).toBe('date-range')
      expect(filters.find((f) => f.title === 'category')!.form!.options.map((o) => o.label)).toEqual(['News'])
    } finally {
      fsite.theme = null
    }
  })
})
