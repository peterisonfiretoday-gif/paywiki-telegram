import { useMemo, useState } from 'react'
import { useCatalog, useData } from '@/lib/data'
import { useListParams } from '@/lib/useListParams'
import { usePref, useStore } from '@/lib/store'
import type { NewsItem } from '@/lib/types'
import { ActiveFilters, Button, FacetSheet, FilterButton, MonoLabel, Page, PageHeader, SearchInput, Segmented, TextLink, countActive, type Facet } from '@/ui'
import { NEWS_CHANGE_TYPES, NEWS_PAGE_SIZE, NEWS_REGIONS, newsMonthKey, newsReasons, newsYear, sortNews, type SortMode } from './lib'
import { BecauseYouFollow, IndexRow, LeadBlock } from './parts'

const FACET_KEYS = ['type', 'region', 'year'] as const

interface MonthGroup {
  month: string
  lead: NewsItem | null
  rows: NewsItem[]
}

export default function NewsIndex() {
  const news = useData('news')
  const catalog = useCatalog()
  const favourites = useStore((s) => s.favourites)
  const { q, sort: sortParam, values, setQ, setSort, setValues, params, setParam } = useListParams(FACET_KEYS)
  const [savedView, setSavedView] = usePref<'all' | 'following'>('news.view', 'all')
  const [sheet, setSheet] = useState(false)
  const [visible, setVisible] = useState(NEWS_PAGE_SIZE)

  const viewParam = params.get('view')
  const view: 'all' | 'following' = viewParam === 'following' || viewParam === 'all' ? viewParam : savedView
  const sort: SortMode = sortParam === 'oldest' || sortParam === 'importance' ? sortParam : 'newest'
  const total = news.length

  const reasons = useMemo(() => newsReasons(news, favourites, catalog), [news, favourites, catalog])

  const chooseView = (next: 'all' | 'following') => {
    setSavedView(next)
    setParam('view', next === 'following' ? 'following' : null)
    setVisible(NEWS_PAGE_SIZE)
  }

  const facets = useMemo<Facet[]>(() => {
    const years = [...new Set(news.map((n) => newsYear(n.createdAt)).filter((y): y is number => y != null))].sort((a, b) => b - a)
    return [
      {
        key: 'type',
        label: 'Type',
        single: true,
        options: NEWS_CHANGE_TYPES.map((t) => ({ value: t, label: t, count: news.filter((n) => n.changeType === t).length })),
      },
      { key: 'region', label: 'Region', single: true, options: NEWS_REGIONS.map((r) => ({ value: r, label: r })) },
      { key: 'year', label: 'Year', single: true, options: years.map((y) => ({ value: String(y), label: String(y) })) },
    ]
  }, [news])

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const type = values.type?.[0]
    const region = values.region?.[0]
    const year = values.year?.[0]
    const list = news.filter((n) => {
      if (type && n.changeType !== type) return false
      if (region && n.region !== region) return false
      if (year && String(newsYear(n.createdAt)) !== year) return false
      if (view === 'following' && !reasons.has(n.id)) return false
      if (!needle) return true
      return (
        n.title.toLowerCase().includes(needle) ||
        (n.standfirst ?? '').toLowerCase().includes(needle) ||
        n.changeType.toLowerCase().includes(needle) ||
        n.chips.join(' ').toLowerCase().includes(needle)
      )
    })
    return sortNews(list, sort)
  }, [news, q, values, view, reasons, sort])

  // One lead per month (the first story of the month in the current order), the rest as rows.
  const grouped = useMemo<MonthGroup[]>(() => {
    const map = new Map<string, NewsItem[]>()
    for (const n of filtered) {
      const key = newsMonthKey(n.createdAt)
      map.set(key, [...(map.get(key) ?? []), n])
    }
    return [...map.entries()].map(([month, list]) => ({ month, lead: list[0] ?? null, rows: list.slice(1) }))
  }, [filtered])

  const { shownGroups, groupedShown } = useMemo(() => {
    let count = 0
    const shown: MonthGroup[] = []
    for (const g of grouped) {
      if (count >= visible) break
      const size = (g.lead ? 1 : 0) + g.rows.length
      const remaining = visible - count
      if (size <= remaining) {
        shown.push(g)
        count += size
      } else {
        const rows = g.rows.slice(0, remaining - 1)
        shown.push({ month: g.month, lead: g.lead, rows })
        count += 1 + rows.length
        break
      }
    }
    return { shownGroups: shown, groupedShown: count }
  }, [grouped, visible])

  const importanceShown = sort === 'importance' ? filtered.slice(0, visible) : []
  const shownCount = sort === 'importance' ? importanceShown.length : groupedShown
  const active = countActive(values)
  const reset = () => setVisible(NEWS_PAGE_SIZE)

  return (
    <Page>
      <PageHeader title="News" intro="Every change that alters what a merchant must support — scheme rules, licences, launches, withdrawals — dated and sourced.">
        <div className="space-y-2 pt-1">
          <Segmented
            ariaLabel="News view"
            full
            value={view}
            onChange={chooseView}
            options={[
              { value: 'all', label: 'All news' },
              { value: 'following', label: `Following · ${reasons.size}` },
            ]}
          />
          <p className="text-[13px] text-muted-foreground">
            Methods {favourites.methods.length} · Banks {favourites.banks.length} · Countries {favourites.countries.length}{' '}
            <TextLink to="/account/favourites" className="ml-1 font-medium">
              Edit
            </TextLink>
          </p>
        </div>
      </PageHeader>

      <div className="sticky z-30 -mx-4 space-y-2.5 border-b border-border bg-background/95 px-4 py-2.5 backdrop-blur-sm" style={{ top: 'calc(var(--header-h) + var(--safe-top))' }}>
        <SearchInput
          value={q}
          onChange={(v) => {
            setQ(v)
            reset()
          }}
          placeholder={`Filter ${total} items`}
        />
        <div className="flex items-center justify-between gap-2">
          <FilterButton active={active} onClick={() => setSheet(true)} />
          <Segmented
            ariaLabel="Sort"
            className="[&>button]:px-2.5"
            value={sort}
            onChange={(v) => {
              setSort(v === 'newest' ? null : v)
              reset()
            }}
            options={[
              { value: 'newest', label: 'Newest' },
              { value: 'oldest', label: 'Oldest' },
              { value: 'importance', label: 'Importance' },
            ]}
          />
        </div>
        <ActiveFilters
          facets={facets}
          values={values}
          onChange={(v) => {
            setValues(v)
            reset()
          }}
        />
      </div>

      {view === 'following' && filtered.length === 0 ? (
        <div className="my-8 rounded-[3px] border border-dashed border-border px-5 py-8 text-center">
          <h3 className="text-[16px] font-semibold">Nothing new about what you follow</h3>
          <p className="mx-auto mt-2 max-w-md text-[13px] text-muted-foreground text-pretty">
            No published articles mention your favourites. Follow more, or read everything.
            {favourites.methods.length + favourites.banks.length + favourites.countries.length === 0 && ' Use Follow on a method, bank or country page to build this view.'}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2.5">
            <Button variant="primary" onClick={() => chooseView('all')}>
              Show all news
            </Button>
            <Button variant="ink" to="/account/favourites">
              Edit favourites
            </Button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <p className="py-12 font-mono text-[14px] text-muted-foreground">No items match.</p>
      ) : sort === 'importance' ? (
        <section className="pt-4">
          {importanceShown[0] && <LeadBlock item={importanceShown[0]} reasons={reasons.get(importanceShown[0].id)} eager />}
          {importanceShown.length > 1 && (
            <ul>
              {importanceShown.slice(1).map((n) => (
                <IndexRow key={n.id} item={n}>
                  <BecauseYouFollow reasons={reasons.get(n.id)} />
                </IndexRow>
              ))}
            </ul>
          )}
        </section>
      ) : (
        shownGroups.map(({ month, lead, rows }, index) => (
          <section key={month}>
            <div className="pt-5 pb-2.5">
              <MonoLabel>{month}</MonoLabel>
            </div>
            {lead && <LeadBlock item={lead} reasons={reasons.get(lead.id)} eager={index === 0} />}
            {rows.length > 0 && (
              <ul>
                {rows.map((n) => (
                  <IndexRow key={n.id} item={n}>
                    <BecauseYouFollow reasons={reasons.get(n.id)} />
                  </IndexRow>
                ))}
              </ul>
            )}
          </section>
        ))
      )}

      {filtered.length > 0 && (
        <div className="pt-5">
          {shownCount < filtered.length && (
            <Button variant="ink" full onClick={() => setVisible((v) => v + NEWS_PAGE_SIZE)}>
              Load More
            </Button>
          )}
          <p className="pt-3 text-center font-mono text-meta tabular-nums text-muted-foreground">
            Showing {shownCount} of {filtered.length}
          </p>
        </div>
      )}

      <FacetSheet
        open={sheet}
        onClose={() => setSheet(false)}
        facets={facets}
        values={values}
        onChange={(v) => {
          setValues(v)
          reset()
        }}
        resultCount={filtered.length}
        noun="items"
      />
    </Page>
  )
}
