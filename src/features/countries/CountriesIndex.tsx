import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import { useCatalog, useData } from '@/lib/data'
import { useListParams } from '@/lib/useListParams'
import type { Country } from '@/lib/types'
import { ActiveFilters, Card, Empty, FacetSheet, FilterButton, Flag, LoadMore, MonoLabel, Page, PageHeader, SearchInput, Segmented, countActive, type Facet } from '@/ui'
import { DOMINANT_METHODS, MARKET_REGIONS, MARKET_SIZE_BUCKETS, formatMarketUsd } from './market'

const FACET_KEYS = ['region', 'size', 'dominant'] as const
const PAGE = 48
type SortMode = 'market' | 'methods' | 'az'

function CountryIndexRow({ c }: { c: Country }) {
  const share = c.topShare && c.topShare !== '—' ? ` ${c.topShare}` : ''
  return (
    <Link to={`/countries/${c.slug}`} className="press flex items-center gap-3 px-3 py-3">
      <Flag iso2={c.iso2} size={30} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 truncate text-[15px] font-medium leading-snug">{c.name}</span>
          <span className="shrink-0 font-mono text-[12.5px]">{c.spendLabel}</span>
        </span>
        <span className="mt-1 block font-mono text-[11px] tracking-[0.04em] text-muted-foreground line-clamp-1">
          {c.iso2 || '—'} · {c.currencyCode ?? '—'}
          {c.topName ? ` · ${c.topName}${share}` : ''} · {c.methodCount} methods
        </span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/70" aria-hidden />
    </Link>
  )
}

export default function CountriesIndex() {
  const catalog = useCatalog()
  const meta = useData('meta')
  const { q, sort, values, setQ, setSort, setValues } = useListParams(FACET_KEYS)
  const [sheet, setSheet] = useState(false)
  const [shown, setShown] = useState(PAGE)
  const rows = catalog.countries
  const order: SortMode = sort === 'methods' || sort === 'az' ? sort : 'market'

  const facets = useMemo<Facet[]>(() => {
    const count = (pick: (c: Country) => string | null) => {
      const map = new Map<string, number>()
      for (const c of rows) {
        const k = pick(c)
        if (k) map.set(k, (map.get(k) ?? 0) + 1)
      }
      return map
    }
    const regions = count((c) => c.region)
    const sizes = count((c) => c.sizeKey)
    const dominant = count((c) => c.dominantKey)
    const regionOptions = MARKET_REGIONS.filter((r) => regions.get(r)).map((r) => ({ value: r as string, label: r as string, count: regions.get(r) }))
    if (regions.get('Other')) regionOptions.push({ value: 'Other', label: 'Other', count: regions.get('Other') })
    return [
      { key: 'region', label: 'Region', single: true, options: regionOptions },
      { key: 'size', label: 'Market size', single: true, options: MARKET_SIZE_BUCKETS.filter((b) => sizes.get(b.key)).map((b) => ({ value: b.key, label: b.label, count: sizes.get(b.key) })) },
      { key: 'dominant', label: 'Largest payment type', single: true, options: DOMINANT_METHODS.filter((d) => dominant.get(d.key)).map((d) => ({ value: d.key, label: d.label, count: dominant.get(d.key) })) },
    ]
  }, [rows])

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const region = values.region?.[0]
    const size = values.size?.[0]
    const dominant = values.dominant?.[0]
    const list = rows.filter((r) => {
      if (region && r.region !== region) return false
      if (size && r.sizeKey !== size) return false
      if (dominant && r.dominantKey !== dominant) return false
      if (!needle) return true
      return r.name.toLowerCase().includes(needle) || r.iso2.toLowerCase().includes(needle) || (r.currencyCode ?? '').toLowerCase().includes(needle) || (r.topName ?? '').toLowerCase().includes(needle)
    })
    const byName = (a: Country, b: Country) => a.name.localeCompare(b.name)
    if (order === 'az') return list.sort(byName)
    if (order === 'methods') return list.sort((a, b) => b.methodCount - a.methodCount || byName(a, b))
    // Size: unknown spend sorts last.
    return list.sort((a, b) => (a.spend == null ? (b.spend == null ? byName(a, b) : 1) : b.spend == null ? -1 : b.spend - a.spend || byName(a, b)))
  }, [rows, q, values, order])

  const visible = filtered.slice(0, shown)
  const covered = filtered.reduce((sum, r) => sum + (r.spend ?? 0), 0)
  const active = countActive(values)

  return (
    <Page>
      <PageHeader
        eyebrow="Market reports"
        title="Countries"
        intro={`${rows.length.toLocaleString('en-US')} market reports — what each country spends online, how it pays, and which of the ${catalog.liveMethods.length.toLocaleString('en-US')} methods a merchant has to support to reach it.`}
      >
        {meta.countries.note && <p className="font-mono text-meta text-muted-foreground">This list covers {meta.countries.note}.</p>}
      </PageHeader>

      <div className="sticky z-30 -mx-4 space-y-2.5 border-b border-border bg-background/95 px-4 py-2.5 backdrop-blur-sm" style={{ top: 'calc(var(--header-h) + var(--safe-top))' }}>
        <SearchInput
          value={q}
          onChange={(v) => {
            setQ(v)
            setShown(PAGE)
          }}
          placeholder={`Filter ${rows.length.toLocaleString('en-US')} countries`}
        />
        <div className="flex items-center justify-between gap-2">
          <FilterButton active={active} onClick={() => setSheet(true)} />
          <Segmented
            ariaLabel="Sort"
            value={order}
            onChange={(v) => {
              setSort(v === 'market' ? null : v)
              setShown(PAGE)
            }}
            options={[
              { value: 'market', label: 'Size' },
              { value: 'methods', label: 'Methods' },
              { value: 'az', label: 'A–Z' },
            ]}
          />
        </div>
        <ActiveFilters facets={facets} values={values} onChange={setValues} />
      </div>

      <div className="py-3">
        <MonoLabel>
          {filtered.length.toLocaleString('en-US')} of {rows.length.toLocaleString('en-US')} countries
          {covered > 0 ? ` · ${formatMarketUsd(covered)} covered` : ''}
        </MonoLabel>
      </div>

      {filtered.length === 0 ? (
        <Empty title="No countries match.">Loosen a filter or clear the search.</Empty>
      ) : (
        <Card>
          {visible.map((c) => (
            <CountryIndexRow key={c.slug} c={c} />
          ))}
        </Card>
      )}

      <LoadMore shown={visible.length} total={filtered.length} onMore={() => setShown((n) => n + PAGE)} />

      <FacetSheet
        open={sheet}
        onClose={() => setSheet(false)}
        facets={facets}
        values={values}
        onChange={(v) => {
          setValues(v)
          setShown(PAGE)
        }}
        resultCount={filtered.length}
        noun="countries"
      />
    </Page>
  )
}
