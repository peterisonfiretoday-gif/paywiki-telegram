import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Star } from 'lucide-react'
import type { Catalog } from '@/lib/data'
import type { Bank } from '@/lib/types'
import { cx } from '@/lib/format'
import { toggleFavourite, useStore } from '@/lib/store'
import { haptic } from '@/tg/telegram'
import { AddToCartButton, Button, Checkbox, Chip, Flag, LogoTile, SearchInput, Sheet, toast } from '@/ui'
import type { MarketData, MethodShare } from './adoption'
import { coveredBy, formatShareValue, thinCoverageNote, unmappedShare } from './logic'
import { Bar } from './parts'
import { removeMethodFromCountry, setMethodCountries, toggleListedBank } from './state'

type DrawerSort = 'By share' | 'Not listed'

/** "Countries where you accept this method": which target markets a listed method counts for. */
function CoveragePicker({
  row,
  options,
  initial,
  onClose,
}: {
  row: MethodShare
  options: { code: string; name: string }[]
  initial: string[]
  onClose: () => void
}) {
  const [codes, setCodes] = useState<string[]>(initial)
  const all = options.map((o) => o.code)
  return (
    <Sheet
      open
      onClose={onClose}
      title={row.name}
      footer={
        <div className="space-y-2.5">
          <p className="text-[12.5px] leading-snug text-muted-foreground">Coverage for each market only counts methods you list for that country.</p>
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-meta text-muted-foreground">
              {codes.length} {codes.length === 1 ? 'country' : 'countries'}
            </span>
            <Button
              variant="outline"
              onClick={() => {
                setMethodCountries(row.id, codes)
                haptic.success()
                toast(codes.length ? `${row.name} listed in ${codes.length} ${codes.length === 1 ? 'market' : 'markets'}` : `${row.name} no longer listed`)
                onClose()
              }}
            >
              Update coverage
            </Button>
          </div>
        </div>
      }
    >
      <p className="mb-3 font-serif text-[15px] leading-snug text-muted-foreground">Countries where you accept this method</p>
      <div className="mb-3 flex items-baseline justify-between">
        <span className="font-mono text-meta uppercase tracking-[0.12em] text-muted-foreground">{options.length > 1 ? 'Countries to include' : 'Country'}</span>
        {options.length > 1 && (
          <button type="button" className="font-mono text-meta text-accent" onClick={() => setCodes(codes.length === all.length ? [] : all)}>
            {codes.length === all.length ? 'clear' : 'select all'}
          </button>
        )}
      </div>
      <div className="space-y-3.5">
        {options.map((o) => (
          <Checkbox key={o.code} checked={codes.includes(o.code)} onChange={() => setCodes((l) => (l.includes(o.code) ? l.filter((c) => c !== o.code) : [...l, o.code]))}>
            <span className="inline-flex items-center gap-2">
              <Flag iso2={o.code} size={18} />
              {o.name}
              <span className="font-mono text-meta text-muted-foreground">{o.code}</span>
            </span>
          </Checkbox>
        ))}
      </div>
    </Sheet>
  )
}

/** Every method in one target market: share, listed toggle, favourite, inquiry cart. */
export function CountrySheet({
  market,
  markets,
  weight,
  listed,
  listedIn,
  catalog,
  onClose,
}: {
  market: MarketData
  /** All target markets, to offer the coverage picker. */
  markets: MarketData[]
  weight: number
  listed: Set<string>
  listedIn: Record<string, string[]>
  catalog: Catalog
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const [favOnly, setFavOnly] = useState(false)
  const [sort, setSort] = useState<DrawerSort>('By share')
  const [picking, setPicking] = useState<MethodShare | null>(null)
  const favourites = useStore((s) => s.favourites.methods)
  const cart = useStore((s) => s.cart)
  const favIds = useMemo(() => new Set(favourites.map((f) => f.id)), [favourites])
  const cartIds = useMemo(() => new Set(cart.map((c) => c.methodId)), [cart])

  const covered = coveredBy(market.rows, listed)
  const cartRows = market.rows.filter((r) => cartIds.has(r.id) && !listed.has(r.id))
  const lift = cartRows.reduce((s, r) => s + r.share, 0)
  const favN = market.rows.filter((r) => favIds.has(r.id)).length
  const max = market.rows[0]?.share || 1
  const thin = thinCoverageNote(market.totalAdoption, market.awaitingData)

  const list = useMemo(() => {
    const needle = query.trim().toLowerCase()
    let rows = market.rows.filter((r) => (!needle || r.name.toLowerCase().includes(needle)) && (!favOnly || favIds.has(r.id)))
    if (sort === 'Not listed') rows = [...rows].sort((a, b) => Number(listed.has(a.id)) - Number(listed.has(b.id)) || b.share - a.share)
    return rows
  }, [market, query, favOnly, favIds, sort, listed])

  const optionsFor = (row: MethodShare) => markets.filter((m) => m.rows.some((r) => r.id === row.id)).map((m) => ({ code: m.code, name: m.name }))

  const toggleListed = (row: MethodShare) => {
    if (listed.has(row.id)) {
      removeMethodFromCountry(row.id, market.code, markets.map((m) => m.code))
      haptic.impact('light')
      toast(`${row.name} no longer listed in ${market.name}`)
      return
    }
    const options = optionsFor(row)
    if (options.length > 1) setPicking(row)
    else {
      setMethodCountries(row.id, [...new Set([...(listedIn[row.id] ?? []), market.code])])
      haptic.success()
      toast(`${row.name} listed in ${market.name}`)
    }
  }

  return (
    <>
      <Sheet
        open
        onClose={onClose}
        tall
        title={
          <span className="inline-flex items-center gap-2.5">
            <Flag iso2={market.code} size={22} />
            {market.name}
            <span className="font-mono text-meta font-normal text-muted-foreground">weight {weight}%</span>
          </span>
        }
        footer={
          <div className="flex items-center justify-between gap-3">
            {market.country ? (
              <Link to={`/countries/${market.country.slug}`} className="min-w-0 text-[13px] font-medium text-accent">
                Open the {market.name} country page →
              </Link>
            ) : (
              <span />
            )}
            <Button variant="ink" to="/cart" className="shrink-0">
              View cart
              <span className="font-mono text-meta opacity-80">{cart.length}</span>
            </Button>
          </div>
        }
      >
        <div className="-mx-4 -mt-4 grid grid-cols-2 gap-4 border-b border-border bg-muted/40 px-4 py-4">
          <div className="flex flex-col gap-1.5">
            <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground">Covered by your methods</span>
            <span className="text-[26px] font-semibold leading-none tracking-[-0.03em] text-accent">~{covered.toFixed(1)}%</span>
            <span className="font-mono text-[11px] text-muted-foreground">{unmappedShare(market.totalAdoption).toFixed(1)}% other / not broken out</span>
            {covered > 0 && <span className="font-mono text-[11px] text-muted-foreground">{covered.toFixed(1)} points rest on estimates</span>}
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground">In cart · favourites</span>
            <span className="text-[26px] font-semibold leading-none tracking-[-0.03em]">
              {cartRows.length} · {favN}
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">{lift ? `cart lifts coverage to ${(covered + lift).toFixed(1)}%` : 'add a method to see the lift'}</span>
          </div>
        </div>
        {thin && <p className="pt-3 font-mono text-meta text-muted-foreground">{thin}</p>}

        <div className="space-y-2.5 py-4">
          <SearchInput value={query} onChange={setQuery} placeholder="Search payment methods" />
          <div className="flex flex-wrap gap-1.5">
            <Chip active={favOnly} onClick={() => setFavOnly((v) => !v)}>
              ☆ favourites
            </Chip>
            {(['By share', 'Not listed'] as DrawerSort[]).map((s) => (
              <Chip key={s} active={sort === s} onClick={() => setSort(s)}>
                {s}
              </Chip>
            ))}
          </div>
        </div>

        {market.awaitingData ? (
          <p className="border-t border-border py-6 font-mono text-meta text-muted-foreground">No adoption figures for this market yet. Coverage counts as 0.</p>
        ) : list.length === 0 ? (
          <p className="border-t border-border py-6 font-mono text-meta text-muted-foreground">No methods match.</p>
        ) : (
          <ul className="divide-y divide-border border-t border-border">
            {list.map((row) => {
              const isListed = listed.has(row.id)
              const fav = favIds.has(row.id)
              return (
                <li key={row.id} className="py-3.5">
                  <div className="flex items-start gap-3">
                    <Link to={`/payment-methods/${row.method.slug}`} aria-label={row.name}>
                      <LogoTile src={row.method.icon} name={row.name} size={36} />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className={cx('truncate text-[14.5px] font-medium', !isListed && 'text-foreground/80')}>{row.name}</span>
                        <span className="shrink-0 font-mono text-[13px] text-muted-foreground" title="Estimate: no published figure exists for this method here">
                          ~{formatShareValue(row.share)}
                        </span>
                      </div>
                      <Bar value={row.share} max={max} dim={!isListed} className="mt-1.5 h-1.5" />
                      <div className="mt-1.5 font-mono text-[10.5px] uppercase tracking-[0.06em] text-muted-foreground">
                        Estimate · sample · {isListed ? 'listed by you' : cartIds.has(row.id) ? 'in cart' : 'not listed'}
                      </div>
                    </div>
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 pl-[48px]">
                    <button
                      type="button"
                      aria-pressed={fav}
                      aria-label={fav ? `Remove ${row.name} from favourites` : `Favourite ${row.name}`}
                      onClick={() => {
                        const r = toggleFavourite('methods', row.id)
                        haptic.impact('light')
                        if (r === 'full') toast('You can follow up to 200 methods.')
                      }}
                      className={cx('inline-flex h-8 w-9 items-center justify-center rounded-[3px] border', fav ? 'border-accent text-accent' : 'border-border text-muted-foreground')}
                    >
                      <Star className="h-4 w-4" fill={fav ? 'currentColor' : 'none'} aria-hidden />
                    </button>
                    <button
                      type="button"
                      aria-pressed={isListed}
                      onClick={() => toggleListed(row)}
                      className={cx(
                        'inline-flex min-h-8 items-center rounded-[3px] border px-2.5 text-[12px]',
                        isListed ? 'border-accent bg-accent/10 text-accent' : 'border-border text-foreground active:bg-secondary',
                      )}
                    >
                      {isListed ? 'Listed ✓' : 'Add'}
                    </button>
                    {isListed && optionsFor(row).length > 1 && (
                      <button type="button" onClick={() => setPicking(row)} className="inline-flex min-h-8 items-center rounded-[3px] border border-border px-2.5 text-[12px] text-foreground active:bg-secondary">
                        Countries
                      </button>
                    )}
                    {row.method.orderable && (
                      <span className="ml-auto inline-flex items-center gap-2">
                        <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">cart</span>
                        <AddToCartButton method={row.method} catalog={catalog} size="sm" />
                      </span>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        {market.withoutShare.length > 0 && (
          <div className="border-t border-border pt-4">
            <div className="font-mono text-meta uppercase tracking-[0.12em] text-muted-foreground">Listed for the country, no share · {market.withoutShare.length}</div>
            <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1.5 text-[13px]">
              {market.withoutShare.map((m) => (
                <Link key={m.id} to={`/payment-methods/${m.slug}`} className="text-foreground/80 active:text-accent">
                  {m.name}
                </Link>
              ))}
            </div>
          </div>
        )}
      </Sheet>
      {picking && (
        <CoveragePicker
          key={picking.id}
          row={picking}
          options={optionsFor(picking)}
          initial={(listedIn[picking.id] ?? []).length ? [...new Set([...listedIn[picking.id], market.code])] : optionsFor(picking).map((o) => o.code)}
          onClose={() => setPicking(null)}
        />
      )}
    </>
  )
}

/** Banks lens: the banks the sample knows for a market. The sample carries no per-bank shares. */
export function BankSheet({ name, code, weight, banks, listed, onClose }: { name: string; code: string; weight: number; banks: Bank[]; listed: string[]; onClose: () => void }) {
  const favourites = useStore((s) => s.favourites.banks)
  const favN = banks.filter((b) => favourites.some((f) => f.id === b.id)).length
  const listedN = banks.filter((b) => listed.includes(b.id)).length
  return (
    <Sheet
      open
      onClose={onClose}
      tall
      title={
        <span className="inline-flex items-center gap-2.5">
          <Flag iso2={code} size={22} />
          {name}
          <span className="font-mono text-meta font-normal text-muted-foreground">weight {weight}%</span>
        </span>
      }
    >
      <div className="-mx-4 -mt-4 grid grid-cols-2 gap-4 border-b border-border bg-muted/40 px-4 py-4">
        <div className="flex flex-col gap-1.5">
          <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground">Covered by your banks</span>
          <span className="text-[26px] font-semibold leading-none tracking-[-0.03em] text-accent">—</span>
          <span className="font-mono text-[11px] text-muted-foreground [overflow-wrap:anywhere]">No published per-bank figures for this country yet</span>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground">Listed · favourites</span>
          <span className="text-[26px] font-semibold leading-none tracking-[-0.03em]">
            {listedN} · {favN}
          </span>
        </div>
      </div>
      {banks.length === 0 ? (
        <p className="py-6 font-mono text-meta text-muted-foreground">No banks match.</p>
      ) : (
        <ul className="divide-y divide-border">
          {banks.map((b) => {
            const on = listed.includes(b.id)
            return (
              <li key={b.id} className="flex items-center gap-3 py-3">
                <Link to={`/banks/${b.slug}`} aria-label={b.name}>
                  <LogoTile src={b.icon} name={b.name} size={36} />
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14.5px] font-medium">{b.name}</div>
                  <div className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-muted-foreground">share — · {on ? 'listed by you' : 'not listed'}</div>
                </div>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    haptic.impact('light')
                    toggleListedBank(b.id)
                  }}
                  className={cx('inline-flex min-h-8 items-center rounded-[3px] border px-2.5 text-[12px]', on ? 'border-accent bg-accent/10 text-accent' : 'border-border text-foreground active:bg-secondary')}
                >
                  {on ? 'Listed ✓' : 'Add'}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Sheet>
  )
}
