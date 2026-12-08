import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ChevronRight, LayoutGrid, List } from 'lucide-react'
import { useCatalog } from '@/lib/data'
import { useListParams } from '@/lib/useListParams'
import { getState, setState, usePref, useStore } from '@/lib/store'
import { cx } from '@/lib/format'
import type { Method } from '@/lib/types'
import { haptic, useBottomActions } from '@/tg/telegram'
import {
  ActiveFilters,
  AddToCartButton,
  Chip,
  Crumbs,
  FacetSheet,
  FilterButton,
  LogoTile,
  MonoLabel,
  Page,
  PageHeader,
  SearchInput,
  Section,
  Segmented,
  countActive,
  type Facet,
  type FacetValues,
} from '@/ui'
import { SHOP_PAGE, catalogCurrency, catalogGeo, categoryLabel, countryName, methodCountries, methodCurrencies, shopSteps } from './shopLib'

const FACET_KEYS = ['country', 'currency', 'category'] as const

function countBy(items: Method[], keys: (m: Method) => string[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const it of items) for (const k of keys(it)) out.set(k, (out.get(k) ?? 0) + 1)
  return out
}

export default function ShopScreen() {
  const catalog = useCatalog()
  const navigate = useNavigate()
  const { q, sort, values, setQ, setSort, setValues, params } = useListParams(FACET_KEYS)
  const [view, setView] = usePref<'list' | 'grid'>('shop.view', 'list')
  const [sheet, setSheet] = useState(false)
  const [shown, setShown] = useState(SHOP_PAGE)
  const cartCount = useStore((s) => s.cart.length)
  const historyCount = useStore((s) => s.inquiries.length)
  const order = sort === 'kind' ? 'kind' : 'az'
  const mcc = (params.get('mcc') ?? '').replace(/\D/g, '').slice(0, 4)

  // Closed, winding-down and never-launched methods cannot be ordered.
  const pool = useMemo(() => catalog.liveMethods.filter((m) => m.orderable), [catalog])

  // Arriving from an MCC page: carry the code into the business details of the inquiry.
  useEffect(() => {
    if (mcc.length !== 4) return
    const current = getState().business
    if (current?.mcc === mcc) return
    setState({
      business: {
        businessType: '',
        website: '',
        registrationCountry: '',
        monthlyVolumeEur: '',
        averageTicketEur: '',
        notes: '',
        shareConsent: false,
        ...current,
        mcc,
      },
    })
  }, [mcc])

  const facets = useMemo<Facet[]>(() => {
    const countries = countBy(pool, methodCountries)
    const currencies = countBy(pool, methodCurrencies)
    const categories = countBy(pool, (m) => [categoryLabel(m)])
    return [
      {
        key: 'country',
        label: 'Country',
        options: [...countries].map(([iso2, count]) => ({ value: iso2, label: countryName(catalog, iso2), count })).sort((a, b) => a.label.localeCompare(b.label)),
      },
      {
        key: 'currency',
        label: 'Currency',
        single: true,
        options: [...currencies].sort((a, b) => a[0].localeCompare(b[0])).map(([value, count]) => ({ value, label: value, count })),
      },
      {
        key: 'category',
        label: 'Category',
        options: [...categories].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([value, count]) => ({ value, label: value, count })),
      },
    ]
  }, [pool, catalog])

  const filter = useMemo(() => {
    return (query: string, v: FacetValues) => {
      const needle = query.trim().toLowerCase()
      const countries = v.country ?? []
      const currency = v.currency?.[0] ?? ''
      const categories = v.category ?? []
      const rows = pool.filter((m) => {
        if (categories.length && !categories.includes(categoryLabel(m))) return false
        if (countries.length && !countries.some((c) => m.iso2.includes(c))) return false
        if (currency && !m.currencies.includes(currency)) return false
        if (!needle) return true
        const haystack = [m.name, categoryLabel(m), m.blurb, catalogGeo(catalog, m), m.currencies.join(' '), m.iso2.map((c) => countryName(catalog, c)).join(' '), m.sectors.join(' ')]
          .join(' ')
          .toLowerCase()
        return haystack.includes(needle)
      })
      // While searching, methods whose name matches come before those matched by country, currency or description.
      const byName = (m: Method) => (needle && !m.name.toLowerCase().includes(needle) ? 1 : 0)
      rows.sort((a, b) => byName(a) - byName(b) || (order === 'kind' ? categoryLabel(a).localeCompare(categoryLabel(b)) : 0) || a.name.localeCompare(b.name))
      return rows
    }
  }, [pool, catalog, order])

  const rows = useMemo(() => filter(q, values), [filter, q, values])
  const active = countActive(values)
  const filtersOn = Boolean(q.trim() || active)

  // When nothing matches, say which single filter to drop to get results back (as on the site).
  const emptyHint = useMemo(() => {
    if (rows.length > 0) return null
    const without = (key: string) => {
      const next = { ...values }
      delete next[key]
      return next
    }
    const drops: { label: string; n: number }[] = []
    if (values.currency?.length) drops.push({ label: 'the currency filter', n: filter(q, without('currency')).length })
    if (values.country?.length) drops.push({ label: 'the country filter', n: filter(q, without('country')).length })
    if (values.category?.length) drops.push({ label: 'the category filter', n: filter(q, without('category')).length })
    if (q.trim()) drops.push({ label: 'the search term', n: filter('', values).length })
    drops.sort((a, b) => b.n - a.n)
    const best = drops.find((d) => d.n > 0)
    return best ? `Drop ${best.label} to see ${best.n} ${best.n === 1 ? 'method' : 'methods'}.` : 'Nothing in the catalog matches that combination yet.'
  }, [rows.length, filter, q, values])

  const visible = rows.slice(0, shown)
  const reset = () => setShown(SHOP_PAGE)

  useBottomActions(cartCount > 0 ? { text: `Review cart · ${cartCount}`, onClick: () => navigate('/cart') } : null)

  return (
    <Page>
      <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Shop' }]} />
      <PageHeader
        title="Shop"
        intro="The shop builds an integration inquiry: add the payment methods you want quoted to a cart, then send them as one request."
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <MonoLabel>{pool.length.toLocaleString('en-US')} methods in the catalog</MonoLabel>
          {mcc.length === 4 && <Chip to={`/mcc/${mcc}`}>For MCC {mcc}</Chip>}
        </div>
      </PageHeader>

      {historyCount > 0 && (
        <Link to="/shop/inquiries" className="press mb-3 flex items-center justify-between gap-3 rounded-[4px] border border-border bg-card px-3 py-3">
          <span className="text-[14px] font-medium">Inquiry History</span>
          <span className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
            {historyCount} {historyCount === 1 ? 'inquiry' : 'inquiries'}
            <ChevronRight className="h-4 w-4" aria-hidden />
          </span>
        </Link>
      )}

      <div className="sticky z-30 -mx-4 space-y-2.5 border-b border-border bg-background/95 px-4 py-2.5 backdrop-blur-sm" style={{ top: 'calc(var(--header-h) + var(--safe-top))' }}>
        <SearchInput
          value={q}
          onChange={(v) => {
            setQ(v)
            reset()
          }}
          placeholder={`Filter ${pool.length.toLocaleString('en-US')} methods`}
        />
        <div className="flex items-center justify-between gap-2">
          <FilterButton active={active} onClick={() => setSheet(true)} />
          <div className="flex items-center gap-2">
            <Segmented
              ariaLabel="Sort"
              value={order}
              onChange={(v) => {
                setSort(v === 'az' ? null : v)
                reset()
              }}
              options={[
                { value: 'az', label: 'A–Z' },
                { value: 'kind', label: 'By type' },
              ]}
            />
            <div className="inline-flex overflow-hidden rounded-[3px] border border-border" role="group" aria-label="View">
              {(['list', 'grid'] as const).map((v, i) => {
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
        <ActiveFilters
          facets={facets}
          values={values}
          onChange={(v) => {
            setValues(v)
            reset()
          }}
        />
      </div>

      <div className="flex items-baseline justify-end py-3">
        <MonoLabel>
          {Math.min(shown, rows.length).toLocaleString('en-US')} of {(filtersOn ? rows.length : pool.length).toLocaleString('en-US')}
        </MonoLabel>
      </div>

      <div className="overflow-hidden rounded-[4px] border border-border bg-card">
        {rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2.5 px-5 py-10 text-center">
            <div className="text-[14.5px]">No methods match {filtersOn ? 'those filters' : 'the catalog'}.</div>
            <div className="max-w-sm text-[13px] leading-relaxed text-muted-foreground">{emptyHint}</div>
            <button
              type="button"
              onClick={() => {
                setQ('')
                setValues({})
                reset()
              }}
              className="mt-1.5 min-h-10 rounded-[3px] border border-dashed border-border px-3.5 text-[12.5px] text-muted-foreground"
            >
              Clear all filters
            </button>
          </div>
        ) : view === 'grid' ? (
          <div className="grid grid-cols-2 gap-2.5 p-2.5">
            {visible.map((m) => (
              <div key={m.id} className="flex min-w-0 flex-col gap-2.5 rounded-[4px] border border-border bg-background/40 p-3">
                <Link to={`/payment-methods/${m.slug}`} className="flex min-w-0 items-center gap-2.5">
                  <LogoTile src={m.icon} name={m.name} size={36} />
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-medium tracking-[-0.01em]">{m.name}</span>
                    <span className="mt-0.5 block font-mono text-[10.5px] uppercase tracking-[0.06em] text-muted-foreground line-clamp-2">{categoryLabel(m)}</span>
                  </span>
                </Link>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-[2px] bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">{catalogGeo(catalog, m)}</span>
                  <span className="rounded-[2px] border border-border px-1.5 py-0.5 font-mono text-[11px] tracking-[0.04em] text-muted-foreground">{catalogCurrency(m)}</span>
                </div>
                <div className="mt-auto">
                  <AddToCartButton method={m} catalog={catalog} size="sm" full />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="divide-y divide-border">
            {visible.map((m) => {
              const sectors = m.sectors.slice(0, 2)
              return (
                <div key={m.id} className="grid grid-cols-[40px_minmax(0,1fr)_auto] items-start gap-3 px-3 py-3.5">
                  <Link to={`/payment-methods/${m.slug}`} aria-hidden tabIndex={-1}>
                    <LogoTile src={m.icon} name={m.name} size={40} />
                  </Link>
                  <div className="min-w-0">
                    <Link to={`/payment-methods/${m.slug}`} className="block truncate text-[15px] font-medium tracking-[-0.01em] active:text-accent">
                      {m.name}
                    </Link>
                    <div className="mt-1 font-mono text-[10.5px] uppercase leading-relaxed tracking-[0.06em] text-muted-foreground">
                      {categoryLabel(m)} · {catalogGeo(catalog, m)} · {catalogCurrency(m)}
                    </div>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground line-clamp-2">{m.blurb}</p>
                    {sectors.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {sectors.map((s) => (
                          <span key={s} className="rounded-[2px] bg-secondary px-1.5 py-0.5 font-mono text-[11px] capitalize text-muted-foreground">
                            {String(s).replace(/_/g, ' ')}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <AddToCartButton method={m} catalog={catalog} size="sm" />
                </div>
              )
            })}
          </div>
        )}
        {shown < rows.length && (
          <button
            type="button"
            onClick={() => setShown((n) => Math.min(n + SHOP_PAGE, rows.length))}
            className="w-full border-t border-border py-4 font-mono text-[12px] uppercase tracking-[0.1em] text-accent active:bg-secondary"
          >
            load {Math.min(SHOP_PAGE, rows.length - shown)} more of {pool.length.toLocaleString('en-US')}
          </button>
        )}
      </div>

      <Section label="How the shop works" className="mt-6">
        <ol className="space-y-4">
          {shopSteps(pool.length).map((step, i) => (
            <li key={step.title} className="grid grid-cols-[28px_1fr] gap-3">
              <span className="pt-0.5 font-mono text-[12px] text-muted-foreground">{String(i + 1).padStart(2, '0')}</span>
              <div className="space-y-1">
                <h3 className="text-[15px] font-semibold">{step.title}</h3>
                <p className="text-[14px] leading-relaxed text-muted-foreground">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <FacetSheet
        open={sheet}
        onClose={() => setSheet(false)}
        facets={facets}
        values={values}
        onChange={(v) => {
          setValues(v)
          reset()
        }}
        resultCount={rows.length}
        noun="methods"
      />
    </Page>
  )
}
