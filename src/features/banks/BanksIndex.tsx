import { useMemo, useState } from 'react'
import { useCatalog } from '@/lib/data'
import { useListParams } from '@/lib/useListParams'
import { nameTier } from '@/lib/domain'
import type { Bank } from '@/lib/types'
import {
  ActiveFilters,
  BankRow,
  Card,
  Empty,
  FacetSheet,
  FilterButton,
  LoadMore,
  MonoLabel,
  Page,
  PageHeader,
  SearchInput,
  Segmented,
  countActive,
  type Facet,
} from '@/ui'

const FACET_KEYS = ['country', 'role', 'methods', 'currency', 'method'] as const
const PAGE = 42
/** The site's "Methods issued" buckets (lib/listFacets.ts). */
const METHOD_BUCKETS = [
  { key: '1+', label: '1+ methods', min: 1 },
  { key: '3+', label: '3+ methods', min: 3 },
  { key: '5+', label: '5+ methods', min: 5 },
] as const

type SortMode = 'az' | 'popularity' | 'size'

function tally(values: string[]): [string, number][] {
  const map = new Map<string, number>()
  for (const v of values) map.set(v, (map.get(v) ?? 0) + 1)
  return [...map].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
}

/** Unknown sizes sort last, as in the site's compareNumericDesc. */
function numericDesc(a: number | null, b: number | null) {
  if (a == null && b == null) return 0
  if (a == null) return 1
  if (b == null) return -1
  return b - a
}

export default function BanksIndex() {
  const catalog = useCatalog()
  const { q, sort, values, setQ, setSort, setValues, params, setParam } = useListParams(FACET_KEYS)
  const [sheet, setSheet] = useState(false)
  const [shown, setShown] = useState(PAGE)
  const banks = catalog.banks
  const order: SortMode = sort === 'popularity' || sort === 'size' ? sort : 'az'
  const needle = q.trim().toLowerCase()
  const alsoDescription = params.get('desc') === '1'

  const countryCount = useMemo(() => new Set(banks.flatMap((b) => b.countries)).size, [banks])

  const facets = useMemo<Facet[]>(() => {
    const out: Facet[] = [
      {
        key: 'country',
        label: 'Country',
        single: true,
        options: tally(banks.flatMap((b) => b.countries))
          .map(([value, count]) => ({ value, label: catalog.countryByIso2.get(value)?.name ?? value, count }))
          .sort((a, b) => (b.count ?? 0) - (a.count ?? 0) || a.label.localeCompare(b.label)),
      },
    ]
    const roles = tally(banks.flatMap((b) => b.roles))
    if (roles.length) out.push({ key: 'role', label: 'Role', single: true, options: roles.map(([value, count]) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1), count })) })
    const buckets = METHOD_BUCKETS.map((b) => ({ value: b.key, label: b.label, count: banks.filter((x) => x.methodIds.length >= b.min).length })).filter((o) => o.count > 0)
    if (buckets.length) out.push({ key: 'methods', label: 'Methods issued', single: true, options: buckets })
    const currencies = tally(banks.flatMap((b) => b.currencies.map((c) => c.toUpperCase())))
    if (currencies.length) out.push({ key: 'currency', label: 'Currency', single: true, options: currencies.map(([value, count]) => ({ value, label: value, count })) })
    const methods = tally(banks.flatMap((b) => b.methodIds))
      .filter(([id]) => catalog.methodById.has(id))
      .map(([value, count]) => ({ value, label: catalog.methodById.get(value)!.name, count }))
      .sort((a, b) => (b.count ?? 0) - (a.count ?? 0) || a.label.localeCompare(b.label))
    if (methods.length) out.push({ key: 'method', label: 'Method', single: true, options: methods })
    return out
  }, [banks, catalog])

  const { rows, hiddenDescription } = useMemo(() => {
    const want = (k: string) => values[k]?.[0] ?? null
    const min = METHOD_BUCKETS.find((b) => b.key === want('methods'))?.min ?? 0
    const pool = banks.filter(
      (b) =>
        (!want('country') || b.countries.includes(want('country')!.toUpperCase())) &&
        (!want('role') || b.roles.includes(want('role')!)) &&
        b.methodIds.length >= min &&
        (!want('currency') || b.currencies.includes(want('currency')!.toUpperCase())) &&
        (!want('method') || b.methodIds.includes(want('method')!)),
    )
    const byName = (a: Bank, b: Bank) => a.name.localeCompare(b.name)
    const sorter = (a: Bank, b: Bank) =>
      order === 'size' ? numericDesc(a.totalAssetsUsdBn, b.totalAssetsUsdBn) || byName(a, b) : order === 'popularity' ? (b.popularity ?? 0) - (a.popularity ?? 0) || byName(a, b) : byName(a, b)
    const list = [...pool].sort(sorter)
    if (!needle) return { rows: list, hiddenDescription: 0 }
    // Name, BIC, headquarters and slug first; descriptions only as a fallback.
    const ranked = list.map((b) => ({ b, tier: nameTier(b.name, b.search, [b.swiftCode, b.headquarters, b.slug.replace(/-/g, ' ')], needle) })).filter((r) => r.tier >= 0)
    const names = ranked.filter((r) => r.tier < 4).sort((x, y) => x.tier - y.tier)
    const descriptions = ranked.filter((r) => r.tier === 4)
    if (!names.length) return { rows: descriptions.map((r) => r.b), hiddenDescription: 0 }
    return {
      rows: (alsoDescription ? [...names, ...descriptions] : names).map((r) => r.b),
      hiddenDescription: alsoDescription ? 0 : descriptions.length,
    }
  }, [banks, values, order, needle, alsoDescription])

  const visible = rows.slice(0, shown)
  const active = countActive(values)
  const filtered = active > 0 || !!needle

  return (
    <Page>
      <PageHeader
        eyebrow="The corpus"
        title="Banks"
        intro={`${banks.length.toLocaleString('en-US')} banks${countryCount > 0 ? ` · ${countryCount.toLocaleString('en-US')} countries` : ''} — recognised by name and BIC, with the methods they issue.`}
      />

      <div className="sticky z-30 -mx-4 space-y-2.5 border-b border-border bg-background/95 px-4 py-2.5 backdrop-blur-sm" style={{ top: 'calc(var(--header-h) + var(--safe-top))' }}>
        <SearchInput
          value={q}
          onChange={(v) => {
            setQ(v)
            setParam('desc', null)
            setShown(PAGE)
          }}
          placeholder={`Filter ${banks.length.toLocaleString('en-US')} banks`}
        />
        <div className="flex items-center justify-between gap-2">
          <FilterButton active={active} onClick={() => setSheet(true)} />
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
              { value: 'size', label: 'Size' },
            ]}
          />
        </div>
        <ActiveFilters facets={facets} values={values} onChange={setValues} />
      </div>

      <div className="flex items-baseline justify-between py-3">
        <MonoLabel>
          {filtered ? `${rows.length.toLocaleString('en-US')} of ${banks.length.toLocaleString('en-US')} banks` : `${banks.length.toLocaleString('en-US')} banks`}
        </MonoLabel>
      </div>

      {rows.length === 0 ? (
        <Empty title="No banks match.">{filtered ? 'Loosen a filter or clear the search.' : 'Nothing listed yet.'}</Empty>
      ) : (
        <Card>
          {visible.map((b) => (
            <BankRow key={b.id} bank={b} catalog={catalog} />
          ))}
        </Card>
      )}

      {hiddenDescription > 0 && (
        <p className="mt-4 text-[13.5px] text-muted-foreground">
          Showing name matches only.{' '}
          <button type="button" className="text-left text-accent" onClick={() => setParam('desc', '1')}>
            Also show {hiddenDescription.toLocaleString('en-US')} banks that mention “{q.trim()}” in their description
          </button>
        </p>
      )}

      <LoadMore shown={visible.length} total={rows.length} onMore={() => setShown((n) => n + PAGE)} />

      <FacetSheet
        open={sheet}
        onClose={() => setSheet(false)}
        facets={facets}
        values={values}
        onChange={(v) => {
          setValues(v)
          setShown(PAGE)
        }}
        resultCount={rows.length}
        noun="banks"
      />
    </Page>
  )
}
