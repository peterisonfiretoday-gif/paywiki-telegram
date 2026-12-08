import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router'
import type { Catalog } from '@/lib/data'
import { useData } from '@/lib/data'
import { STATE_LABEL } from '@/lib/domain'
import { isoDate, plural, rate, shortDate } from '@/lib/format'
import type { Bank, Method } from '@/lib/types'
import { Button, Flag, FollowButton, LogoTile, MonoLabel, Sheet, TextLink } from '@/ui'
import { CATEGORY_PLURAL, PALETTES, mixLabel, money, type GlobeTheme, type MarketView } from './mapData'

function Tile({ label, aside, children }: { label: React.ReactNode; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-[4px] border border-border bg-card p-3">
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <MonoLabel>{label}</MonoLabel>
        {aside && <MonoLabel className="shrink-0">{aside}</MonoLabel>}
      </div>
      {children}
    </section>
  )
}

/** The map's country drawer: what to offer at checkout in this market, on one sheet. */
export function CountrySheet({ market, catalog, theme, onClose, onCountry }: { market: MarketView | null; catalog: Catalog; theme: GlobeTheme; onClose: () => void; onCountry: (iso2: string) => void }) {
  const navigate = useNavigate()
  const news = useData('news')
  const events = useData('events')
  const status = useData('status')
  const rates = useData('rates')
  const palette = PALETTES[theme]
  const c = market?.country

  const detail = useMemo(() => {
    if (!c) return null
    const methods = c.methods.map((id) => catalog.methodById.get(id)).filter((m): m is Method => !!m && !m.discontinued)
    const local = methods.filter((m) => !m.worldwide && m.iso2.length <= 8)
    const byCat = new Map<string, Method[]>()
    for (const m of methods) byCat.set(m.category, [...(byCat.get(m.category) ?? []), m])
    const groups = [...byCat].sort((a, b) => b[1].length - a[1].length)
    const banks = c.banks.map((id) => catalog.bankById.get(id)).filter((b): b is Bank => !!b)
    const now = Date.now()
    return {
      methods,
      local,
      groups,
      banks,
      stories: news.filter((n) => n.countryCodes.includes(c.iso2)).slice(0, 3),
      issues: status.entities.filter((e) => e.country === c.iso2 && e.state !== 'ok' && e.state !== 'unknown'),
      upcoming: events.filter((e) => e.country === c.iso2 && new Date(e.date).getTime() >= now).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3),
    }
  }, [c, catalog, news, events, status])

  if (!market || !c || !detail) return null
  const lead = market.mix[0]
  const leadColor = lead ? palette.types[lead.type] : palette.signal
  const kpis = [c.spend ? { label: 'B2C e-commerce', value: money(c.spend) } : null, ...(c.insights?.kpis ?? []).filter((k) => !/e-commerce/i.test(k.label))].filter(
    (k): k is { label: string; value: string } => !!k,
  )
  const notes = (c.insights?.takeaways ?? []).slice(0, 3)
  const schemes = (Array.isArray(c.insights?.schemes) ? (c.insights!.schemes as { label: string; value: number }[]) : []).filter((s) => s.value > 0)
  const cross = c.insights?.crossBorder as { shoppersPercent?: number; sharePercent?: number; valueUsd?: string } | null | undefined
  const crossFacts = cross
    ? ([
        cross.valueUsd ? ['Cross-border spend', cross.valueUsd] : null,
        cross.sharePercent != null ? ['Share of e-commerce', `${cross.sharePercent}%`] : null,
        cross.shoppersPercent != null ? ['Shoppers buying abroad', `${cross.shoppersPercent}%`] : null,
      ].filter(Boolean) as string[][])
    : []
  const fx = c.currencyCode && c.currencyCode !== 'USD' ? rates.USD[c.currencyCode] : null
  const localFirst = detail.local.slice(0, 2).map((m) => m.name)

  return (
    <Sheet
      open
      onClose={onClose}
      tall
      title={
        <span className="flex items-center gap-2.5">
          <Flag iso2={c.iso2} size={26} />
          <span className="min-w-0">
            <span className="block leading-tight">{c.name}</span>
            <span className="block font-mono text-[10.5px] font-normal uppercase tracking-[0.08em] text-muted-foreground">
              {c.region}
              {c.currencies.length > 0 && ` · ${c.currencies.join(', ')}`}
            </span>
          </span>
        </span>
      }
      footer={
        <div className="flex gap-2">
          <FollowButton kind="countries" id={c.iso2} name={c.name} href={`/countries/${c.slug}`} compact />
          <Button variant="primary" size="lg" full onClick={() => navigate(`/countries/${c.slug}`)}>
            Open market report →
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        {lead && (
          <span className="inline-flex items-center gap-2 rounded-[3px] border border-border px-2 py-1 font-mono text-[11px] uppercase tracking-[0.06em]">
            <i className="inline-block h-2 w-2 rounded-full" style={{ background: leadColor }} />
            Largest type: {mixLabel(lead.type)}, {lead.value}%
          </span>
        )}
        <p className="font-serif text-[17px] leading-[1.45] text-foreground/90">
          {lead ? (
            <>
              <span style={{ color: leadColor }}>{mixLabel(lead.type)}</span> {['Card', 'E-wallet', 'Bank transfer'].includes(lead.type) ? 'are' : 'is'} the largest part of the payment mix, at {lead.value}%.
            </>
          ) : (
            <>{plural(detail.methods.length, 'payment method')} available.</>
          )}
          {localFirst.length > 0 && ` Local methods to look at first: ${localFirst.join(' and ')}.`}
        </p>

        {kpis.length > 0 && (
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[4px] border border-border bg-border">
            {kpis.map((k) => (
              <div key={k.label} className="bg-card px-3 py-2.5">
                <MonoLabel className="block !text-[10px]">{k.label}</MonoLabel>
                <b className="mt-1 block text-[15px] font-semibold tracking-[-0.01em]">{k.value}</b>
              </div>
            ))}
          </div>
        )}

        {notes.length > 0 && (
          <Tile label="Market notes">
            <ul className="space-y-2">
              {notes.map((n, i) => (
                <li key={i} className="flex gap-2 text-[13.5px] leading-snug text-foreground/85">
                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-accent" />
                  {n}
                </li>
              ))}
            </ul>
          </Tile>
        )}

        {fx != null && c.currencyCode && (
          <Tile label={<Link to={`/currencies/${c.currencyCode}`}>{catalog.currencyByCode.get(c.currencyCode)?.name ?? c.currencyCode}</Link>} aside="per US$1">
            <div className="flex items-baseline justify-between">
              <b className="text-[20px] font-semibold tracking-[-0.02em] tabular-nums">
                {rate(fx)} <span className="font-mono text-[12px] font-normal text-muted-foreground">{c.currencyCode}</span>
              </b>
              <span className="font-mono text-[10.5px] text-muted-foreground">{shortDate(rates.rateDate)} · Frankfurter</span>
            </div>
          </Tile>
        )}

        {market.mix.length > 0 && (
          <Tile label="Payment mix" aside="share of e-commerce">
            <div className="flex h-2.5 overflow-hidden rounded-[2px]">
              {market.mix.map((row) => (
                <i key={row.type} style={{ background: palette.types[row.type], width: `${row.value}%` }} title={`${mixLabel(row.type)} ${row.value}%`} />
              ))}
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5">
              {market.mix.map((row) => (
                <span key={row.type} className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <i className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: palette.types[row.type] }} />
                    <span className="truncate">{mixLabel(row.type)}</span>
                  </span>
                  <span className="font-mono text-[12px] text-muted-foreground">{row.value}%</span>
                </span>
              ))}
            </div>
          </Tile>
        )}

        {detail.methods.length > 0 && (
          <Tile
            label={
              <>
                Methods available · <b className="text-foreground">{detail.methods.length}</b>
              </>
            }
            aside={`${detail.local.length} local`}
          >
            <div className="space-y-3">
              {detail.groups.map(([cat, list]) => (
                <div key={cat}>
                  <div className="mb-1.5 text-[12px] text-muted-foreground">
                    {CATEGORY_PLURAL[cat] ?? cat} · {list.length}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {list.map((m) => (
                      <Link
                        key={m.id}
                        to={`/payment-methods/${m.slug}`}
                        className={`press inline-flex items-center gap-1.5 rounded-[3px] border py-1 pl-1 pr-2 text-[12.5px] ${!m.worldwide && m.iso2.length <= 8 ? 'border-accent/50' : 'border-border'}`}
                      >
                        <LogoTile src={m.icon} name={m.name} size={22} className="border-0" />
                        {m.name}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-3 border-t border-border pt-2.5 text-[12.5px] leading-snug text-muted-foreground">
              Method-by-method shares are available in the <TextLink to="/product-growth-panel">Growth Panel</TextLink>.
            </p>
          </Tile>
        )}

        {schemes.length > 0 && (
          <Tile label="Card schemes" aside="share of cards">
            <div className="space-y-2">
              {schemes.map((s) => (
                <div key={s.label} className="flex items-center gap-2.5 text-[13px]">
                  <span className="w-[110px] shrink-0 truncate">{s.label}</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-[2px] bg-secondary">
                    <i className="block h-full" style={{ width: `${Math.min(100, s.value)}%`, background: palette.types.Card }} />
                  </span>
                  <span className="w-9 shrink-0 text-right font-mono text-[12px] text-muted-foreground">{s.value}%</span>
                </div>
              ))}
            </div>
          </Tile>
        )}

        {detail.stories.length > 0 && (
          <Tile label="In the news" aside={<Link to="/news">All news</Link>}>
            <ul className="divide-y divide-border">
              {detail.stories.map((n) => (
                <li key={n.id}>
                  <Link to={`/news/${n.slug}`} className="press block py-2 first:pt-0 last:pb-0">
                    <span className="block font-mono text-[10.5px] uppercase tracking-[0.06em] text-muted-foreground">
                      {isoDate(n.createdAt)} · {n.changeType}
                    </span>
                    <span className="mt-0.5 block text-[13.5px] font-medium leading-snug line-clamp-2">{n.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Tile>
        )}

        {detail.issues.length > 0 && (
          <Tile label="Live status" aside={<Link to="/status">All systems</Link>}>
            <ul className="space-y-2">
              {detail.issues.map((e) => (
                <li key={e.id}>
                  <Link to={`/status/${e.kind}/${e.slug}`} className="flex items-center gap-2 text-[13.5px]">
                    <i className="inline-block h-2 w-2 rounded-full bg-destructive" />
                    <span className="min-w-0 flex-1 truncate">{e.name}</span>
                    <span className="font-mono text-[11px] text-muted-foreground">{STATE_LABEL[e.state]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Tile>
        )}

        {detail.banks.length > 0 && (
          <Tile
            label={
              <>
                Banks · <b className="text-foreground">{c.bankCount}</b> tracked
              </>
            }
            aside="by assets"
          >
            <ul className="space-y-2">
              {detail.banks.slice(0, 5).map((b) => (
                <li key={b.id}>
                  <Link to={`/banks/${b.slug}`} className="flex items-center gap-2.5 text-[13.5px]">
                    <LogoTile src={b.icon} name={b.name} size={26} />
                    <span className="min-w-0 flex-1 truncate">{b.name}</span>
                    {b.totalAssetsUsdBn != null && <span className="font-mono text-[11px] text-muted-foreground">{money(b.totalAssetsUsdBn * 1e9)}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </Tile>
        )}

        {crossFacts.length > 0 && (
          <Tile label="Cross-border">
            <dl className="space-y-1.5">
              {crossFacts.map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between text-[13.5px]">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </Tile>
        )}

        {detail.upcoming.length > 0 && (
          <Tile label="Upcoming events" aside={<Link to="/calendar">Calendar</Link>}>
            <ul className="space-y-2">
              {detail.upcoming.map((e) => (
                <li key={e.id}>
                  <Link to={`/calendar?event=${e.id}`} className="flex items-baseline gap-2.5 text-[13.5px]">
                    <span className="w-[74px] shrink-0 font-mono text-[11px] text-muted-foreground">{isoDate(e.date)}</span>
                    <span className="min-w-0 flex-1 leading-snug">{e.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Tile>
        )}

        {c.peers.length > 0 && (
          <Tile label="Similar markets">
            <div className="flex flex-wrap gap-1.5">
              {c.peers.map((p) => {
                const peer = catalog.countryBySlug.get(p.slug)
                return (
                  <button key={p.slug} type="button" onClick={() => peer && onCountry(peer.iso2)} className="press inline-flex items-center gap-1.5 rounded-[3px] border border-border px-2 py-1.5 text-[13px]">
                    <Flag iso2={peer?.iso2} size={16} />
                    {p.name}
                  </button>
                )
              })}
            </div>
          </Tile>
        )}
      </div>
    </Sheet>
  )
}
