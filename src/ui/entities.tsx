/** Rows, cards and actions for catalogue entities, shared by every feature. */
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Bookmark, BookmarkCheck, Check, Plus } from 'lucide-react'
import type { Bank, CalendarEvent, Country, Method, NewsItem } from '@/lib/types'
import type { Catalog } from '@/lib/data'
import { compact, countdown, cx, isoDate, shortDate } from '@/lib/format'
import { addToCart, removeFromCart, toggleFavourite, useStore, logActivity, FAVOURITES_CAP, type FavKind } from '@/lib/store'
import { haptic } from '@/tg/telegram'
import { limitedCapabilities, typeLabel } from '@/lib/domain'
import { Button, Flag, ListRow, LogoTile } from './basics'
import { Checkbox } from './forms'
import { Sheet } from './Sheet'
import { toast } from './toast'

// ── methods ──────────────────────────────────────────────────────────────────────────────────────

/** The mono meta line under a method: type · review badge · Discontinued · region · first currency. */
export function methodMeta(m: Method): string {
  return [typeLabel(m.type), m.review, m.discontinued ? 'Discontinued' : null, m.region, m.currencies[0]].filter(Boolean).join(' · ')
}

export function MethodRow({ method, capFilters, trailing, meta }: { method: Method; capFilters?: readonly string[]; trailing?: React.ReactNode; meta?: string }) {
  const limited = capFilters?.length ? limitedCapabilities(method, capFilters) : []
  return (
    <ListRow
      to={`/payment-methods/${method.slug}`}
      leading={<LogoTile src={method.icon} name={method.name} />}
      title={
        <>
          {method.name}
          {method.rebrandedFrom && <span className="font-normal text-muted-foreground"> (rebranded from {method.rebrandedFrom})</span>}
        </>
      }
      subtitle={limited.length ? `Limited ${limited.join(', ')}` : undefined}
      meta={meta ?? methodMeta(method)}
      trailing={trailing}
      chevron={!trailing}
    />
  )
}

export function MethodCard({ method, capFilters }: { method: Method; capFilters?: readonly string[] }) {
  const limited = capFilters?.length ? limitedCapabilities(method, capFilters) : []
  return (
    <Link to={`/payment-methods/${method.slug}`} className="press flex min-w-0 flex-col gap-2.5 rounded-[4px] border border-border bg-card p-3">
      <LogoTile src={method.icon} name={method.name} size={48} />
      <div className="min-w-0">
        <div className="text-[15px] font-medium leading-snug line-clamp-2">{method.name}</div>
        {method.rebrandedFrom && <div className="text-[12px] text-muted-foreground line-clamp-1">(rebranded from {method.rebrandedFrom})</div>}
      </div>
      <p className="font-serif text-[13.5px] leading-snug text-foreground/75 line-clamp-3">{method.blurb}</p>
      {limited.length > 0 && <p className="text-[12px] text-accent">Limited {limited.join(', ')}</p>}
      <div className="mt-auto font-mono text-[10.5px] uppercase tracking-[0.06em] text-muted-foreground line-clamp-2">{methodMeta(method)}</div>
    </Link>
  )
}

/** Small logo + name link, for dense lists (related methods, methods issued). */
export function MethodPill({ method }: { method: Method }) {
  return (
    <Link to={`/payment-methods/${method.slug}`} className="press inline-flex shrink-0 items-center gap-2 rounded-[3px] border border-border bg-card py-1 pl-1 pr-2.5">
      <LogoTile src={method.icon} name={method.name} size={26} className="border-0" />
      <span className="text-[13px] whitespace-nowrap">{method.name}</span>
    </Link>
  )
}

// ── banks ────────────────────────────────────────────────────────────────────────────────────────

export function BankRow({ bank, catalog }: { bank: Bank; catalog?: Catalog }) {
  const country = bank.countryCode && catalog ? catalog.countryByIso2.get(bank.countryCode)?.name : bank.countryCode
  return (
    <ListRow
      to={`/banks/${bank.slug}`}
      leading={<LogoTile src={bank.icon} name={bank.name} />}
      title={bank.name}
      meta={[country, bank.swiftCode, bank.roleLabel].filter(Boolean).join(' · ')}
    />
  )
}

// ── countries ────────────────────────────────────────────────────────────────────────────────────

export function CountryRow({ country, meta }: { country: Country; meta?: string }) {
  return (
    <ListRow
      to={`/countries/${country.slug}`}
      leading={<Flag iso2={country.iso2} size={30} />}
      title={country.name}
      meta={meta ?? [country.iso2, country.currencyCode, `${country.methodCount} methods`].filter(Boolean).join(' · ')}
    />
  )
}

/** Flag chips for a list of ISO2 codes, collapsed after `limit` with a "Show all" toggle. */
export function CountryChips({ codes, catalog, limit = 18 }: { codes: string[]; catalog: Catalog; limit?: number }) {
  const [all, setAll] = useState(false)
  const items = useMemo(
    () =>
      codes
        .map((c) => catalog.countryByIso2.get(c))
        .filter((c): c is Country => !!c)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [codes, catalog],
  )
  const shown = all ? items : items.slice(0, limit)
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {shown.map((c) => (
          <Link key={c.iso2} to={`/countries/${c.slug}`} className="press inline-flex items-center gap-1.5 rounded-[3px] border border-border bg-card px-2 py-1.5 text-[13px]">
            <Flag iso2={c.iso2} size={16} />
            {c.name}
          </Link>
        ))}
      </div>
      {items.length > limit && (
        <button type="button" className="mt-3 text-[13px] text-accent" onClick={() => setAll((v) => !v)}>
          {all ? 'Show fewer' : `Show all ${items.length} countries`}
        </button>
      )}
    </div>
  )
}

// ── news, events ─────────────────────────────────────────────────────────────────────────────────

export function NewsRow({ item, image }: { item: NewsItem; image?: boolean }) {
  const [failed, setFailed] = useState(false)
  return (
    <Link to={`/news/${item.slug}`} className="press flex gap-3 px-3 py-3">
      <span className="min-w-0 flex-1">
        <span className="block font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">
          {isoDate(item.createdAt)} · {item.changeType}
          {item.region ? ` · ${item.region}` : ''}
        </span>
        <span className="mt-1 block text-[15px] font-medium leading-snug line-clamp-3">{item.title}</span>
        {item.standfirst && <span className="mt-1 block font-serif text-[13.5px] leading-snug text-foreground/70 line-clamp-2">{item.standfirst}</span>}
      </span>
      {image && item.imageUrl && !failed && (
        <img src={item.imageUrl} alt="" loading="lazy" onError={() => setFailed(true)} className="h-[68px] w-[68px] shrink-0 rounded-[3px] border border-border object-cover" />
      )}
    </Link>
  )
}

export function EventRow({ event }: { event: CalendarEvent }) {
  const when = countdown(event.date)
  return (
    <Link to={`/calendar?event=${event.id}`} className="press flex items-start gap-3 px-3 py-3">
      <span className="flex w-[52px] shrink-0 flex-col items-center rounded-[3px] border border-border bg-background py-1.5">
        <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">{shortDate(event.date).split(' ')[1]}</span>
        <span className="text-[19px] font-semibold leading-none tracking-[-0.02em]">{new Date(event.date).getUTCDate()}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium leading-snug line-clamp-2">{event.title}</span>
        <span className="mt-1 block font-mono text-[10.5px] uppercase tracking-[0.06em] text-muted-foreground line-clamp-1">
          {[event.stream === 'key_date' ? event.keyDateType : event.format, event.place, when].filter(Boolean).join(' · ')}
        </span>
      </span>
    </Link>
  )
}

// ── follow ───────────────────────────────────────────────────────────────────────────────────────

/** Follow / Following toggle for a method, bank or country (the site's favourites). */
export function FollowButton({ kind, id, name, href, compact: small }: { kind: FavKind; id: string; name: string; href: string; compact?: boolean }) {
  const on = useStore((s) => s.favourites[kind].some((f) => f.id === id))
  const Icon = on ? BookmarkCheck : Bookmark
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `Unfollow ${name}` : `Follow ${name}`}
      onClick={() => {
        const r = toggleFavourite(kind, id)
        if (r === 'full') {
          haptic.warning()
          toast(`Favourites are full (${FAVOURITES_CAP}). Remove one first.`)
          return
        }
        haptic.impact('light')
        if (r === 'added') {
          toast(`Following ${name}`)
          logActivity('favourite', `Followed ${name}`, href)
        } else toast(`Unfollowed ${name}`)
      }}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 rounded-[3px] border text-[13px] min-h-10 transition-colors',
        small ? 'w-10' : 'px-3',
        on ? 'border-accent text-accent' : 'border-border text-foreground/85 active:bg-secondary',
      )}
    >
      <Icon className="h-4 w-4" aria-hidden />
      {!small && (on ? 'Following' : 'Follow')}
    </button>
  )
}

// ── inquiry cart ─────────────────────────────────────────────────────────────────────────────────

function MarketPicker({ method, catalog, open, onClose }: { method: Method; catalog: Catalog; open: boolean; onClose: () => void }) {
  const countries = useMemo(
    () =>
      method.iso2
        .map((c) => catalog.countryByIso2.get(c))
        .filter((c): c is Country => !!c)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [method, catalog],
  )
  const [keepCountries, setKeepCountries] = useState<string[]>(() => countries.map((c) => c.iso2))
  const [keepCurrencies, setKeepCurrencies] = useState<string[]>(() => method.currencies)
  const flip = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])
  const valid = (countries.length === 0 || keepCountries.length > 0) && (method.currencies.length === 0 || keepCurrencies.length > 0)
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Add ${method.name}`}
      footer={
        <div className="space-y-2.5">
          <p className="text-[12.5px] leading-snug text-muted-foreground">Only the markets and currencies you keep here are sent with the inquiry.</p>
          <Button
            variant="primary"
            size="lg"
            full
            disabled={!valid}
            onClick={() => {
              addToCart({ methodId: method.id, countries: keepCountries, currencies: keepCurrencies })
              haptic.success()
              toast(`${method.name} added to the inquiry cart`)
              onClose()
            }}
          >
            Add to cart
          </Button>
        </div>
      }
    >
      {countries.length > 0 && (
        <div className="mb-5">
          <div className="mb-2.5 flex items-baseline justify-between">
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">Markets · {keepCountries.length} of {countries.length}</span>
            <button type="button" className="text-[13px] text-accent" onClick={() => setKeepCountries(keepCountries.length === countries.length ? [] : countries.map((c) => c.iso2))}>
              {keepCountries.length === countries.length ? 'Clear' : 'Select all'}
            </button>
          </div>
          <div className="space-y-3">
            {countries.map((c) => (
              <Checkbox key={c.iso2} checked={keepCountries.includes(c.iso2)} onChange={() => setKeepCountries((l) => flip(l, c.iso2))}>
                <span className="inline-flex items-center gap-2">
                  <Flag iso2={c.iso2} size={18} />
                  {c.name}
                </span>
              </Checkbox>
            ))}
          </div>
        </div>
      )}
      {method.currencies.length > 0 && (
        <div>
          <div className="mb-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">Currencies · {keepCurrencies.length} of {method.currencies.length}</div>
          <div className="flex flex-wrap gap-1.5">
            {method.currencies.map((code) => {
              const on = keepCurrencies.includes(code)
              return (
                <button
                  key={code}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    haptic.select()
                    setKeepCurrencies((l) => flip(l, code))
                  }}
                  className={cx('inline-flex items-center gap-1 rounded-[3px] border px-2.5 py-1.5 font-mono text-[12.5px] min-h-9', on ? 'border-accent text-accent bg-accent/[0.07]' : 'border-border text-muted-foreground')}
                >
                  {on && <Check className="h-3.5 w-3.5" aria-hidden />}
                  {code}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </Sheet>
  )
}

/**
 * "+ Add" / "+ Add…" / "In cart": puts an orderable method in the inquiry cart. When the method
 * covers more than one country or currency, a sheet asks which ones to keep.
 */
export function AddToCartButton({ method, catalog, size = 'md', full }: { method: Method; catalog: Catalog; size?: 'sm' | 'md' | 'lg'; full?: boolean }) {
  const inCart = useStore((s) => s.cart.some((c) => c.methodId === method.id))
  const [picking, setPicking] = useState(false)
  if (!method.orderable) return null
  const needsPicker = method.iso2.length > 1 || method.currencies.length > 1
  if (inCart) {
    return (
      <Button
        variant="outline"
        size={size}
        full={full}
        ariaLabel={`${method.name} is in the cart. Remove`}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          removeFromCart(method.id)
          toast(`${method.name} removed from the cart`)
        }}
      >
        <Check className="h-4 w-4" aria-hidden />
        In cart
      </Button>
    )
  }
  return (
    <>
      <Button
        variant="ink"
        size={size}
        full={full}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          if (needsPicker) setPicking(true)
          else {
            addToCart({ methodId: method.id, countries: method.iso2, currencies: method.currencies })
            haptic.success()
            toast(`${method.name} added to the inquiry cart`)
          }
        }}
      >
        <Plus className="h-4 w-4" aria-hidden />
        {needsPicker ? 'Add…' : 'Add'}
      </Button>
      {picking && <MarketPicker method={method} catalog={catalog} open onClose={() => setPicking(false)} />}
    </>
  )
}

/** "9bn cards issued (not people)" style figure for a method. */
export function methodUsers(m: Method): string | null {
  if (m.customers == null && m.users == null) return null
  return compact(m.customers ?? m.users)
}
