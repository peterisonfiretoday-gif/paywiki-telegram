import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import { useCatalog, useData } from '@/lib/data'
import { useListParams } from '@/lib/useListParams'
import { shortDate } from '@/lib/format'
import type { Currency } from '@/lib/types'
import { openExternal } from '@/tg/telegram'
import { ActiveFilters, Card, Empty, FacetSheet, FilterButton, LoadMore, MonoLabel, Page, PageHeader, SearchInput, Segmented, countActive, type Facet } from '@/ui'
import { EXCHANGE_RATE_CREDIT_URL, formerOf } from './former'

const FACET_KEYS = ['region'] as const
const PAGE = 48

function CurrencyRow({ c }: { c: Currency }) {
  return (
    <Link to={`/currencies/${c.code}`} className="press flex items-center gap-3 px-3 py-3">
      <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-[3px] border border-border bg-background">
        <span className="max-w-[40px] truncate text-[15px] font-semibold leading-none">{c.symbol ?? c.code.slice(0, 1)}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium leading-snug line-clamp-1">
          {c.name}
          {formerOf(c) && <span className="ml-2 font-mono text-[11px] font-normal text-muted-foreground">former</span>}
        </span>
        <span className="mt-1 block font-mono text-[11px] tracking-[0.04em] text-muted-foreground line-clamp-1">
          {c.code} · {c.symbol ?? '—'} · {c.region} · {c.methodCount} methods
        </span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/70" aria-hidden />
    </Link>
  )
}

export default function CurrenciesIndex() {
  const catalog = useCatalog()
  const meta = useData('meta')
  const rates = useData('rates')
  const { q, sort, values, setQ, setSort, setValues } = useListParams(FACET_KEYS)
  const [sheet, setSheet] = useState(false)
  const [shown, setShown] = useState(PAGE)
  const currencies = catalog.currencies
  const order = sort === 'az' ? 'az' : 'methods'

  const currentCount = currencies.filter((c) => !formerOf(c)).length
  const formerCount = currencies.length - currentCount

  const facets = useMemo<Facet[]>(() => {
    const map = new Map<string, number>()
    for (const c of currencies) if (c.region && c.region !== '—') map.set(c.region, (map.get(c.region) ?? 0) + 1)
    return [
      {
        key: 'region',
        label: 'Region',
        single: true,
        options: [...map].map(([value, count]) => ({ value, label: value, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
      },
    ]
  }, [currencies])

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const region = values.region?.[0]
    const list = currencies.filter((c) => {
      if (region && c.region !== region) return false
      if (!needle) return true
      return c.code.toLowerCase().includes(needle) || c.name.toLowerCase().includes(needle) || (c.symbol ?? '').toLowerCase().includes(needle)
    })
    if (order === 'az') return list.sort((a, b) => a.name.localeCompare(b.name))
    return list.sort((a, b) => b.methodCount - a.methodCount || a.name.localeCompare(b.name))
  }, [currencies, q, values, order])

  const visible = filtered.slice(0, shown)
  const active = countActive(values)

  return (
    <Page>
      <PageHeader
        eyebrow="The corpus"
        title="Currencies"
        intro={`${currentCount.toLocaleString('en-US')} currencies · ${meta.countries.sovereign.toLocaleString('en-US')} states — ISO 4217 codes and the methods that settle in each.${
          formerCount > 0 ? ` ${formerCount} former ${formerCount === 1 ? 'currency is' : 'currencies are'} kept for reference.` : ''
        }`}
      >
        {rates.fetchedAt && (
          <p className="font-mono text-meta text-muted-foreground">
            Rates as of {shortDate(rates.fetchedAt)} ·{' '}
            <a
              href={EXCHANGE_RATE_CREDIT_URL}
              className="underline underline-offset-2"
              onClick={(e) => {
                e.preventDefault()
                openExternal(EXCHANGE_RATE_CREDIT_URL)
              }}
            >
              Frankfurter
            </a>
          </p>
        )}
      </PageHeader>

      <div className="sticky z-30 -mx-4 space-y-2.5 border-b border-border bg-background/95 px-4 py-2.5 backdrop-blur-sm" style={{ top: 'calc(var(--header-h) + var(--safe-top))' }}>
        <SearchInput
          value={q}
          onChange={(v) => {
            setQ(v)
            setShown(PAGE)
          }}
          placeholder={`Filter ${currencies.length.toLocaleString('en-US')} currencies`}
        />
        <div className="flex items-center justify-between gap-2">
          <FilterButton active={active} onClick={() => setSheet(true)} label="Region" />
          <Segmented
            ariaLabel="Sort"
            value={order}
            onChange={(v) => {
              setSort(v === 'methods' ? null : v)
              setShown(PAGE)
            }}
            options={[
              { value: 'methods', label: 'Methods' },
              { value: 'az', label: 'A–Z' },
            ]}
          />
        </div>
        <ActiveFilters facets={facets} values={values} onChange={setValues} />
      </div>

      <div className="py-3">
        <MonoLabel>
          {filtered.length.toLocaleString('en-US')} of {currencies.length.toLocaleString('en-US')}
        </MonoLabel>
      </div>

      {filtered.length === 0 ? (
        <Empty title="No currencies match.">Loosen the filter or clear the search.</Empty>
      ) : (
        <Card>
          {visible.map((c) => (
            <CurrencyRow key={c.code} c={c} />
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
        noun="currencies"
      />
    </Page>
  )
}
