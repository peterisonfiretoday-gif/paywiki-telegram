import { useMemo, useState } from 'react'
import { LayoutGrid, List } from 'lucide-react'
import { useCatalog } from '@/lib/data'
import { useListParams } from '@/lib/useListParams'
import { usePref } from '@/lib/store'
import { CAPABILITY_FILTERS, CAPABILITY_NOTE, matchesCapability, nameTier, typeLabel, type CapabilityFilterKey } from '@/lib/domain'
import { continentName, cx } from '@/lib/format'
import type { Method } from '@/lib/types'
import { haptic } from '@/tg/telegram'
import {
  ActiveFilters,
  Card,
  Empty,
  FacetSheet,
  FilterButton,
  LoadMore,
  MethodCard,
  MethodRow,
  MonoLabel,
  Page,
  PageHeader,
  SearchInput,
  Segmented,
  countActive,
  type Facet,
} from '@/ui'

const FACET_KEYS = ['type', 'status', 'cap', 'region', 'country', 'currency', 'bank'] as const
const PAGE = 42
const REGION_ORDER = ['Worldwide', 'Europe', 'Asia', 'North America', 'South America', 'Africa', 'Oceania']

function countBy<T>(items: T[], keys: (item: T) => string[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const it of items) for (const k of keys(it)) out.set(k, (out.get(k) ?? 0) + 1)
  return out
}

function regionsOf(m: Method): string[] {
  return m.worldwide ? ['Worldwide'] : m.continents.map(continentName)
}

export default function MethodsIndex() {
  const catalog = useCatalog()
  const { q, sort, values, setQ, setSort, setValues, params, setParam } = useListParams(FACET_KEYS)
  const [view, setView] = usePref<'grid' | 'list'>('methods.view', 'grid')
  const [sheet, setSheet] = useState(false)
  const [shown, setShown] = useState(PAGE)
  const alsoDescription = params.get('desc') === '1'
  const showDiscontinued = params.get('discontinued') === '1' || (values.status ?? []).includes('Discontinued')
  const order = sort === 'popularity' ? 'popularity' : 'az'

  const live = catalog.liveMethods
  const discontinuedCount = catalog.methods.length - live.length

  const facets = useMemo<Facet[]>(() => {
    const pool = catalog.methods
    const types = countBy(pool, (m) => [typeLabel(m.type)])
    const statuses = countBy(pool, (m) => [m.statusLabel])
    const regions = countBy(pool, regionsOf)
    const countries = countBy(pool, (m) => m.iso2)
    const currencies = countBy(pool, (m) => m.currencies)
    const banks = countBy(pool, (m) => m.bankIds)
    const byCount = (a: [string, number], b: [string, number]) => b[1] - a[1] || a[0].localeCompare(b[0])
    return [
      { key: 'type', label: 'Type', options: [...types].sort(byCount).map(([value, count]) => ({ value, label: value, count })) },
      { key: 'status', label: 'Status', options: [...statuses].sort(byCount).map(([value, count]) => ({ value, label: value, count })) },
      {
        key: 'cap',
        label: 'Capabilities',
        note: CAPABILITY_NOTE,
        options: CAPABILITY_FILTERS.map((f) => ({ value: f.key, label: f.label, count: live.filter((m) => matchesCapability(m, f.key)).length })),
      },
      {
        key: 'region',
        label: 'Region',
        options: REGION_ORDER.filter((r) => regions.has(r)).map((value) => ({ value, label: value, count: regions.get(value) })),
      },
      {
        key: 'country',
        label: 'Country',
        options: [...countries]
          .map(([iso2, count]) => ({ value: iso2, label: catalog.countryByIso2.get(iso2)?.name ?? iso2, count }))
          .sort((a, b) => a.label.localeCompare(b.label)),
      },
      { key: 'currency', label: 'Currency', options: [...currencies].sort((a, b) => a[0].localeCompare(b[0])).map(([value, count]) => ({ value, label: value, count })) },
      {
        key: 'bank',
        label: 'Bank',
        options: [...banks]
          .map(([id, count]) => ({ value: id, label: catalog.bankById.get(id)?.name ?? id, count }))
          .filter((o) => catalog.bankById.has(o.value))
          .sort((a, b) => a.label.localeCompare(b.label)),
      },
    ]
  }, [catalog, live])

  const { rows, hiddenDescription } = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const want = (k: string) => values[k] ?? []
    let pool = showDiscontinued ? catalog.methods : live
    pool = pool.filter(
      (m) =>
        (!want('type').length || want('type').includes(typeLabel(m.type))) &&
        (!want('status').length || want('status').includes(m.statusLabel)) &&
        want('cap').every((k) => matchesCapability(m, k as CapabilityFilterKey)) &&
        (!want('region').length || regionsOf(m).some((r) => want('region').includes(r))) &&
        (!want('country').length || want('country').some((c) => m.iso2.includes(c))) &&
        (!want('currency').length || want('currency').some((c) => m.currencies.includes(c))) &&
        (!want('bank').length || want('bank').some((b) => m.bankIds.includes(b))),
    )
    const sorter = (a: Method, b: Method) =>
      order === 'popularity' ? (a.popularityRank ?? 1e9) - (b.popularityRank ?? 1e9) || a.name.localeCompare(b.name) : a.name.localeCompare(b.name)
    if (!needle) return { rows: [...pool].sort(sorter), hiddenDescription: 0 }
    // Name matches rank first (prefix, word prefix, contains, alias); description-only matches stay behind a switch.
    const ranked = pool.map((m) => ({ m, tier: nameTier(m.name, m.search, [m.rebrandedFrom, m.slug.replace(/-/g, ' ')], needle) })).filter((r) => r.tier >= 0)
    const named = ranked.filter((r) => r.tier < 4)
    const described = ranked.filter((r) => r.tier === 4)
    const list = (alsoDescription ? ranked : named).sort((a, b) => a.tier - b.tier || sorter(a.m, b.m)).map((r) => r.m)
    return { rows: list, hiddenDescription: alsoDescription ? 0 : described.length }
  }, [catalog, live, q, values, order, showDiscontinued, alsoDescription])

  const visible = rows.slice(0, shown)
  const active = countActive(values)

  return (
    <Page>
      <PageHeader
        eyebrow="The corpus"
        title="Payment methods"
        intro={`${live.length} methods across the corpus — what each one is, who runs it, and where it is actually used.`}
      />

      <div className="sticky z-30 -mx-4 space-y-2.5 border-b border-border bg-background/95 px-4 py-2.5 backdrop-blur-sm" style={{ top: 'calc(var(--header-h) + var(--safe-top))' }}>
        <SearchInput
          value={q}
          onChange={(v) => {
            setQ(v)
            setShown(PAGE)
          }}
          placeholder={`Filter ${live.length} methods`}
        />
        <div className="flex items-center justify-between gap-2">
          <FilterButton active={active} onClick={() => setSheet(true)} />
          <div className="flex items-center gap-2">
            <Segmented
              ariaLabel="Sort"
              value={order}
              onChange={(v) => {
                setSort(v === 'az' ? null : v)
                setShown(PAGE)
              }}
              options={[
                { value: 'az', label: 'A–Z' },
                { value: 'popularity', label: 'Popularity' },
              ]}
            />
            <div className="inline-flex overflow-hidden rounded-[3px] border border-border" role="group" aria-label="View">
              {(['grid', 'list'] as const).map((v, i) => {
                const Icon = v === 'grid' ? LayoutGrid : List
                return (
                  <button
                    key={v}
                    type="button"
                    aria-label={v === 'grid' ? 'Grid' : 'List'}
                    aria-pressed={view === v}
                    onClick={() => {
                      haptic.select()
                      setView(v)
                    }}
                    className={cx('flex h-9 w-9 items-center justify-center', i > 0 && 'border-l border-border', view === v ? 'bg-secondary text-foreground' : 'text-muted-foreground')}
                  >
                    <Icon className="h-4 w-4" aria-hidden />
                  </button>
                )
              })}
            </div>
          </div>
        </div>
        <ActiveFilters facets={facets} values={values} onChange={setValues} />
      </div>

      <div className="flex items-baseline justify-between py-3">
        <MonoLabel>
          {rows.length} {rows.length === 1 ? 'method' : 'methods'}
          {q.trim() ? ` for “${q.trim()}”` : ''}
        </MonoLabel>
      </div>

      {rows.length === 0 ? (
        <Empty title="No methods match.">{active || q ? 'Loosen a filter or clear the search.' : 'Nothing listed yet.'}</Empty>
      ) : view === 'grid' ? (
        <div className="grid grid-cols-2 gap-2.5">
          {visible.map((m) => (
            <MethodCard key={m.id} method={m} capFilters={values.cap} />
          ))}
        </div>
      ) : (
        <Card>
          {visible.map((m) => (
            <MethodRow key={m.id} method={m} capFilters={values.cap} />
          ))}
        </Card>
      )}

      <LoadMore shown={visible.length} total={rows.length} onMore={() => setShown((n) => n + PAGE)} />

      <div className="mt-5 space-y-2 text-[13.5px]">
        {hiddenDescription > 0 && (
          <button type="button" className="block text-left text-accent" onClick={() => setParam('desc', '1')}>
            Also show {hiddenDescription} {hiddenDescription === 1 ? 'method' : 'methods'} that mention “{q.trim()}” in their description
          </button>
        )}
        {!showDiscontinued && discontinuedCount > 0 && (
          <button type="button" className="block text-left text-accent" onClick={() => setParam('discontinued', '1')}>
            Show {discontinuedCount} discontinued methods
          </button>
        )}
        {params.get('discontinued') === '1' && (
          <button type="button" className="block text-left text-accent" onClick={() => setParam('discontinued', null)}>
            Hide discontinued methods
          </button>
        )}
      </div>

      <FacetSheet open={sheet} onClose={() => setSheet(false)} facets={facets} values={values} onChange={(v) => { setValues(v); setShown(PAGE) }} resultCount={rows.length} noun="methods" />
    </Page>
  )
}
