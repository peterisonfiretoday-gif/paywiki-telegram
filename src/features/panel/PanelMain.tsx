import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Star } from 'lucide-react'
import { useCatalog, useData } from '@/lib/data'
import type { Bank } from '@/lib/types'
import { cx } from '@/lib/format'
import { toggleFavourite, usePref, useStore } from '@/lib/store'
import { haptic } from '@/tg/telegram'
import { Button, Chip, Crumbs, Flag, LogoTile, Note, Page, Rail, SearchInput, Segmented, TextLink } from '@/ui'
import { SAMPLE_NOTE, marketData, type MarketData } from './adoption'
import { PANEL_FORMATS, coveredBy, formatShareValue, rankToTarget, thinCoverageNote } from './logic'
import { marketNameMap } from './Markets'
import { Bar, Legend, PANEL_CRUMBS } from './parts'
import { BankSheet, CountrySheet } from './CountrySheet'
import { usePanel } from './state'

type Lens = 'methods' | 'banks'
type Sort = 'By weight' | 'By coverage' | 'Map' | 'Methods'
const SORTS: Sort[] = ['By weight', 'By coverage', 'Map', 'Methods']

function Stat({ value, label, accent }: { value: string; label: string; accent?: boolean }) {
  return (
    <div className="-mb-px -mr-px flex flex-col gap-2 border-b border-r border-border px-3 py-3.5">
      <div className={cx('text-[24px] font-semibold leading-none tracking-[-0.03em] tabular-nums', accent ? 'text-accent' : 'text-foreground')}>{value}</div>
      <div className="font-mono text-[10.5px] uppercase leading-normal tracking-[0.08em] text-muted-foreground">{label}</div>
    </div>
  )
}

function CountryCard({
  market,
  weight,
  listed,
  cartIds,
  favourite,
  onOpen,
}: {
  market: MarketData
  weight: number
  listed: Set<string>
  cartIds: Set<string>
  favourite: boolean
  onOpen: () => void
}) {
  const covered = coveredBy(market.rows, listed)
  const shown = market.rows.slice(0, 5)
  const max = shown[0]?.share || 1
  const missing = market.rows.find((r) => !listed.has(r.id))
  const covNote = missing ? `Adding ${missing.name} would lift this to ${(covered + missing.share).toFixed(1)}%` : 'All major methods listed'
  const thin = thinCoverageNote(market.totalAdoption, market.awaitingData)
  return (
    <div className="flex min-w-0 flex-col gap-4 rounded-[4px] border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <button type="button" onClick={onOpen} className="flex min-w-0 flex-col gap-1 text-left">
          <span className="flex items-center gap-2.5">
            <Flag iso2={market.code} size={24} />
            <span className="truncate text-[20px] font-semibold tracking-[-0.025em]">{market.name}</span>
          </span>
          <span className="font-mono text-meta text-muted-foreground">
            {market.code} · weight {weight}%
          </span>
        </button>
        <button
          type="button"
          aria-pressed={favourite}
          aria-label="Favourite market"
          onClick={() => {
            haptic.impact('light')
            toggleFavourite('countries', market.code)
          }}
          className={cx('flex h-9 w-9 flex-none items-center justify-center rounded-[3px] border border-border', favourite ? 'text-accent' : 'text-muted-foreground')}
        >
          <Star className="h-4 w-4" fill={favourite ? 'currentColor' : 'none'} aria-hidden />
        </button>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <span className="text-[13px] text-muted-foreground">Covered by your methods</span>
          {market.awaitingData ? (
            <span className="text-[15px] text-muted-foreground">Awaiting data</span>
          ) : (
            <span className="text-[22px] font-semibold tracking-[-0.03em] text-accent">~{covered.toFixed(1)}%</span>
          )}
        </div>
        {market.awaitingData ? (
          <div className="font-mono text-meta text-muted-foreground">No adoption figures for this market yet. Coverage counts as 0.</div>
        ) : (
          <>
            <Bar value={covered} className="h-[10px]" />
            <div className="font-mono text-meta text-muted-foreground">{covNote}</div>
            {thin && <div className="font-mono text-meta text-muted-foreground">{thin}</div>}
          </>
        )}
      </div>

      {!market.awaitingData && (
        <div className="flex flex-col gap-2.5 border-t border-border/60 pt-3.5">
          <div className="flex items-baseline justify-between">
            <span className="text-[14px] font-semibold tracking-[-0.015em]">Top methods</span>
            <span className="font-mono text-meta text-muted-foreground">share of online spend</span>
          </div>
          {shown.map((row) => {
            const isListed = listed.has(row.id)
            const status = isListed ? '' : cartIds.has(row.id) ? 'in cart' : 'not listed'
            return (
              <div key={row.id} className="grid grid-cols-[28px_minmax(0,1fr)_50px] items-center gap-2.5">
                <LogoTile src={row.method.icon} name={row.name} size={28} />
                <div className="flex min-w-0 flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2 text-[13px]">
                    <span className={cx('truncate', isListed ? 'text-foreground' : 'text-muted-foreground')}>{row.name}</span>
                    {status && <span className="shrink-0 font-mono text-[10.5px] uppercase tracking-[0.06em] text-muted-foreground">{status}</span>}
                  </div>
                  <Bar value={Math.max(row.share, max * 0.015)} max={max} dim={!isListed} className="h-1.5" />
                </div>
                <div className="text-right font-mono text-[12px] text-muted-foreground" title="Estimate: no published figure exists for this method here">
                  ~{formatShareValue(row.share)}
                </div>
              </div>
            )
          })}
          {market.rows.length > 5 && <div className="font-mono text-meta text-muted-foreground">+{market.rows.length - 5} more · select methods to see all</div>}
        </div>
      )}

      <button type="button" onClick={onOpen} className="flex min-h-9 items-center justify-between gap-3 border-t border-border/60 pt-3 text-left">
        <span className="shrink-0 whitespace-nowrap font-mono text-meta text-accent">Select methods →</span>
        <span className="text-right font-mono text-meta text-muted-foreground">
          {market.awaitingData ? 'awaiting data' : `${market.rows.length} methods live · ${market.rows.length} estimated`}
        </span>
      </button>
    </div>
  )
}

function BankCard({ market, weight, banks, listedN, onOpen }: { market: MarketData; weight: number; banks: Bank[]; listedN: number; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="press flex min-w-0 flex-col gap-4 rounded-[4px] border border-border bg-card p-4 text-left">
      <span className="flex min-w-0 flex-col gap-1">
        <span className="flex items-center gap-2.5">
          <Flag iso2={market.code} size={24} />
          <span className="truncate text-[20px] font-semibold tracking-[-0.025em]">{market.name}</span>
        </span>
        <span className="font-mono text-meta text-muted-foreground">
          {market.code} · weight {weight}%
        </span>
      </span>
      <span className="flex flex-col gap-2">
        <span className="flex items-baseline justify-between">
          <span className="text-[13px] text-muted-foreground">Covered by your banks</span>
          <span className="text-[15px] text-muted-foreground">Awaiting data</span>
        </span>
        <span className="font-mono text-meta text-muted-foreground">No published per-bank figures for this country yet. Coverage counts as 0.</span>
      </span>
      <span className="flex items-center justify-between gap-3 border-t border-border/60 pt-3">
        <span className="shrink-0 whitespace-nowrap font-mono text-meta text-accent">Select banks →</span>
        <span className="text-right font-mono text-meta text-muted-foreground">
          {banks.length} {banks.length === 1 ? 'bank' : 'banks'} in the sample · {listedN} listed
        </span>
      </span>
    </button>
  )
}

export default function PanelMain() {
  const catalog = useCatalog()
  const content = useData('content')
  const { panel, period, spec, weights, listedIn, listedFor } = usePanel()
  const profileCompany = useStore((s) => s.profile.company)
  const cart = useStore((s) => s.cart)
  const favCountries = useStore((s) => s.favourites.countries)
  const [lens, setLens] = usePref<Lens>('panel.lens', 'methods')
  const [sort, setSort] = usePref<Sort>('panel.sort', 'By weight')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<string | null>(null)

  const names = useMemo(() => marketNameMap(content), [content])
  const markets = useMemo(() => panel.markets.map((m) => marketData(catalog, m.code, names.get(m.code)?.name)), [panel.markets, catalog, names])
  const cartIds = useMemo(() => new Set(cart.map((c) => c.methodId)), [cart])
  const companyLabel = panel.application?.businessName || profileCompany || 'your store'

  const coverage = useMemo(() => Object.fromEntries(markets.map((m) => [m.code, coveredBy(m.rows, listedFor(m.code))])), [markets, listedFor])

  const stats = useMemo(() => {
    const reach = markets.reduce((sum, m) => sum + ((weights[m.code] ?? 0) * coverage[m.code]) / 100, 0)
    const inTargets = new Set(markets.flatMap((m) => m.rows.filter((r) => listedFor(m.code).has(r.id)).map((r) => r.id)))
    let gap = 0
    let gapName = '—'
    for (const m of markets) {
      if (m.awaitingData) continue
      const g = Math.max(0, 100 - coverage[m.code])
      if (g > gap) {
        gap = g
        gapName = m.name
      }
    }
    return { reach, methods: inTargets.size, gap, gapName }
  }, [markets, weights, coverage, listedFor])

  const sorted = useMemo(() => {
    const list = [...markets]
    // By coverage: lowest first — where the work is.
    if (sort === 'By coverage') list.sort((a, b) => coverage[a.code] - coverage[b.code])
    else list.sort((a, b) => (weights[b.code] ?? 0) - (weights[a.code] ?? 0))
    const q = query.trim().toLowerCase()
    return q ? list.filter((m) => m.name.toLowerCase().includes(q) || m.code.toLowerCase().includes(q)) : list
  }, [markets, sort, coverage, weights, query])

  const targets = useMemo(() => rankToTarget(markets.map((m) => ({ code: m.code, weight: weights[m.code] ?? 0, rows: m.rows })), listedFor), [markets, weights, listedFor])

  const banksFor = (m: MarketData): Bank[] => (m.country?.banks ?? []).map((id) => catalog.bankById.get(id)).filter((b): b is Bank => !!b)
  const listedBanksInTargets = new Set(markets.flatMap((m) => banksFor(m).filter((b) => panel.listedBanks.includes(b.id)).map((b) => b.id))).size

  const weightEntries = [...panel.markets].sort((a, b) => b.weight - a.weight)
  const cap = spec.cap
  const slotsFree = Math.max(0, cap - panel.markets.length)
  const openMarket = open ? markets.find((m) => m.code === open) : null

  return (
    <Page>
      <Crumbs items={PANEL_CRUMBS} />

      <header className="space-y-3 pt-5 pb-5">
        <div className="font-mono text-meta uppercase leading-relaxed tracking-[0.14em] text-accent">
          Product growth panel · {spec.label}
          {period.daysLeft != null ? ` · ${period.daysLeft} ${period.daysLeft === 1 ? 'day' : 'days'} left` : ''} · {companyLabel}
        </div>
        <h1 className="text-[30px] font-semibold leading-[1.03] tracking-[-0.035em] text-pretty">
          {lens === 'banks' ? 'Where the banks sit, and how much of the system you reach.' : 'Where your shoppers pay, and how much of it you reach.'}
        </h1>
        <p className="font-serif text-[16px] leading-[1.5] text-muted-foreground text-pretty">
          {lens === 'banks'
            ? `For each of your ${markets.length} target markets: the share of banking-system assets held by the banks you have listed, and the banks that would close the gap. Open a country to mark the banks you work with.`
            : `For each of your ${markets.length} target markets: the share of online spend carried by the methods you have listed, and the methods that would close the gap. Open a country to pick the methods you want to add.`}
        </p>
      </header>

      <div className="flex flex-col gap-3 border-t border-border py-4">
        <div className="flex items-baseline justify-between">
          <span className="font-mono text-meta uppercase tracking-[0.12em] text-muted-foreground">Marketing weight</span>
          <Link to="/account/growth-panel" className="font-mono text-meta text-accent">
            Preferences →
          </Link>
        </div>
        <div className="flex h-[10px] gap-0.5">
          {weightEntries.map((m, i) => (
            <div key={m.code} className="h-full bg-accent" style={{ width: `${m.weight}%`, opacity: Math.max(0.2, 1 - i * 0.16) }} />
          ))}
        </div>
        <div className="flex flex-wrap gap-x-3.5 gap-y-1.5">
          {weightEntries.map((m) => (
            <div key={m.code} className="flex items-center gap-1.5 text-[12.5px]">
              <Flag iso2={m.code} size={16} />
              <span className="text-muted-foreground">{names.get(m.code)?.name ?? m.code}</span>
              <span className="font-mono text-meta text-muted-foreground">{m.weight}%</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 overflow-hidden rounded-[4px] border border-border bg-card">
        <Stat
          accent
          value={lens === 'banks' ? '0.0%' : `~${stats.reach.toFixed(1)}%`}
          label={lens === 'banks' ? 'weighted reach · your listed banks' : stats.reach >= 0.05 ? `weighted reach · your listed methods · ${stats.reach.toFixed(1)} from estimates` : 'weighted reach · your listed methods'}
        />
        <Stat value={String(markets.length)} label={`target countries · ${spec.label}`} />
        <Stat value={String(lens === 'banks' ? listedBanksInTargets : stats.methods)} label={lens === 'banks' ? 'distinct banks listed' : 'distinct methods listed'} />
        <Stat value={lens === 'banks' ? '0%' : `${stats.gap.toFixed(0)}%`} label={`largest gap · ${lens === 'banks' ? '—' : stats.gapName}`} />
      </div>

      <Note className="mt-4">{SAMPLE_NOTE}</Note>

      <div className="space-y-2.5 py-4">
        <Segmented
          ariaLabel="Lens"
          full
          value={lens}
          onChange={setLens}
          options={[
            { value: 'methods', label: 'Methods' },
            { value: 'banks', label: 'Banks' },
          ]}
        />
        <Rail>
          {SORTS.map((s) => (
            <Chip key={s} active={sort === s} onClick={() => setSort(s)}>
              {s === 'Methods' ? (lens === 'banks' ? 'Banks to target' : 'Methods to target') : s}
            </Chip>
          ))}
        </Rail>
        <Legend estimates={lens === 'methods'} />
      </div>

      {sort === 'Methods' ? (
        <div className="flex flex-col gap-4 pb-2">
          <p className="font-serif text-[16px] leading-[1.5] text-muted-foreground">
            {lens === 'banks'
              ? 'Ranked by the weighted asset share you would gain by listing the bank. Indicative deposit and loan shares stay out of this ranking.'
              : 'Ranked by the weighted reach you would gain by listing the method.'}
          </p>
          {lens === 'banks' ? (
            <p className="font-serif text-[16px] leading-[1.5] text-muted-foreground">Every bank with an asset share is already listed, or these markets are still awaiting data.</p>
          ) : targets.length === 0 ? (
            <p className="font-serif text-[16px] leading-[1.5] text-muted-foreground">Every method with a published share is already listed, or these markets are still awaiting data.</p>
          ) : (
            <div className="overflow-hidden rounded-[3px] border border-border bg-card">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-b border-border px-3 py-2.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">
                <span>Method</span>
                <span>Reach if listed</span>
              </div>
              {targets.map((t, i) => {
                const method = catalog.methodById.get(t.id)
                return (
                  <Link key={t.id} to={method ? `/payment-methods/${method.slug}` : '#'} className="press grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border/70 px-3 py-3 last:border-0">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="w-5 shrink-0 font-mono text-meta text-muted-foreground">{i + 1}</span>
                      {method && <LogoTile src={method.icon} name={t.name} size={28} />}
                      <span className="truncate text-[14px] font-medium">{t.name}</span>
                    </span>
                    <span className="font-mono text-[13px] text-accent">~+{t.reachGain.toFixed(1)} pp</span>
                  </Link>
                )
              })}
              <p className="border-t border-border px-3 py-3 font-mono text-meta leading-[1.6] text-muted-foreground">
                Reach is the weighted gain across your markets, in percentage points.
              </p>
            </div>
          )}
        </div>
      ) : sort === 'Map' ? (
        <div className="flex flex-col gap-3 pb-2">
          <div className="overflow-hidden rounded-[4px] border border-border bg-card">
            <div className="flex items-baseline justify-between border-b border-border px-3 py-2.5">
              <span className="font-mono text-meta uppercase tracking-[0.12em] text-muted-foreground">{lens === 'banks' ? 'Tap a market to select banks' : 'Tap a market to select methods'}</span>
              <span className="font-mono text-meta text-accent">{lens === 'banks' ? '0.0%' : `~${stats.reach.toFixed(1)}%`}</span>
            </div>
            {sorted.map((m) => {
              const cov = coverage[m.code]
              const missing = m.rows.find((r) => !listedFor(m.code).has(r.id))
              const note =
                lens === 'banks' || m.awaitingData ? 'Awaiting data' : missing ? `Gap: ${missing.name} · ${missing.share.toFixed(0)}% not listed` : 'All major methods listed'
              return (
                <button key={m.code} type="button" onClick={() => setOpen(m.code)} className="press flex w-full flex-col gap-2 border-b border-border/70 px-3 py-3 text-left last:border-0">
                  <span className="flex items-center justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-2">
                      <Flag iso2={m.code} size={18} />
                      <span className="truncate text-[14px] font-medium">{m.name}</span>
                      <span className="shrink-0 font-mono text-meta text-muted-foreground">{weights[m.code] ?? 0}%</span>
                    </span>
                    <span className="shrink-0 font-mono text-[13px] text-accent">{lens === 'banks' || m.awaitingData ? '—' : `~${cov.toFixed(1)}%`}</span>
                  </span>
                  <Bar value={lens === 'banks' ? 0 : cov} className="h-1.5" />
                  <span className="font-mono text-meta text-muted-foreground">{note}</span>
                </button>
              )
            })}
          </div>
          <p className="font-mono text-meta leading-[1.7] text-muted-foreground">coverage = share of online spend carried by the methods you list, from each country report</p>
          <div>
            <Button variant="ink" to="/map">
              Open the globe
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4 pb-2">
          {markets.length > 12 && <SearchInput value={query} onChange={setQuery} placeholder="Search your markets" />}
          {sorted.length === 0 && <p className="font-mono text-meta text-muted-foreground">No markets match.</p>}
          {sorted.map((m) =>
            lens === 'banks' ? (
              <BankCard key={m.code} market={m} weight={weights[m.code] ?? 0} banks={banksFor(m)} listedN={banksFor(m).filter((b) => panel.listedBanks.includes(b.id)).length} onOpen={() => setOpen(m.code)} />
            ) : (
              <CountryCard
                key={m.code}
                market={m}
                weight={weights[m.code] ?? 0}
                listed={listedFor(m.code)}
                cartIds={cartIds}
                favourite={favCountries.some((f) => f.id === m.code)}
                onOpen={() => setOpen(m.code)}
              />
            ),
          )}
          <div className="flex flex-col items-start gap-3 rounded-[4px] border border-dashed border-border p-5">
            <div className="font-mono text-meta uppercase tracking-[0.12em] text-muted-foreground">
              {slotsFree > 0 ? `${slotsFree} of ${cap} slots free` : `${spec.label} · ${panel.markets.length} markets`}
            </div>
            <div className="text-[17px] font-semibold tracking-[-0.02em] text-pretty">{slotsFree > 0 ? 'Add a market, or change the weighting.' : 'Change the weighting any time.'}</div>
            <div className="font-serif text-[15px] leading-[1.5] text-muted-foreground text-pretty">
              {PANEL_FORMATS[panel.format].locked ? 'Markets stay once added. Weights stay editable.' : 'You can change the selection on Global. Weights stay editable.'}
            </div>
            <Button variant="ink" to="/account/growth-panel">
              Growth preferences
            </Button>
          </div>
        </div>
      )}

      <p className="mt-5 border-t border-border pt-4 text-[12.5px] leading-relaxed text-muted-foreground">
        Source: pay.wiki country reports; the split per method is generated for this prototype. <TextLink to="/pricing">Compare formats</TextLink>
      </p>

      {openMarket &&
        (lens === 'banks' ? (
          <BankSheet name={openMarket.name} code={openMarket.code} weight={weights[openMarket.code] ?? 0} banks={banksFor(openMarket)} listed={panel.listedBanks} onClose={() => setOpen(null)} />
        ) : (
          <CountrySheet
            market={openMarket}
            markets={markets}
            weight={weights[openMarket.code] ?? 0}
            listed={listedFor(openMarket.code)}
            listedIn={listedIn}
            catalog={catalog}
            onClose={() => setOpen(null)}
          />
        ))}
    </Page>
  )
}
