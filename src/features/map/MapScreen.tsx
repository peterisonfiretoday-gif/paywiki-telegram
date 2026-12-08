import { use, useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { LocateFixed, X } from 'lucide-react'
import { useCatalog } from '@/lib/data'
import { useScheme } from '@/lib/theme'
import { cx } from '@/lib/format'
import type { Bank, Country, Method } from '@/lib/types'
import { haptic, locate } from '@/tg/telegram'
import { Card, Empty, Flag, ListRow, LoadMore, LogoTile, MonoLabel, Page, SearchInput, Segmented, toast } from '@/ui'
import { Globe, loadGeo } from './Globe'
import { CountrySheet } from './CountrySheet'
import { MIX_TYPES, PALETTES, buildMarkets, fillFor, mixLabel, money, type ColorBy, type MixType } from './mapData'

type Tab = 'countries' | 'methods' | 'banks'
const PAGE = 30

function nearest(countries: Country[], lat: number, lng: number): Country | null {
  let best: Country | null = null
  let bestD = Infinity
  for (const c of countries) {
    if (!c.ll) continue
    const d = (c.ll[0] - lat) ** 2 + (((c.ll[1] - lng + 540) % 360) - 180) ** 2
    if (d < bestD) {
      bestD = d
      best = c
    }
  }
  return best
}

export default function MapScreen() {
  const catalog = useCatalog()
  const features = use(loadGeo(import.meta.env.BASE_URL))
  const theme = useScheme()
  const palette = PALETTES[theme]
  const [params, setParams] = useSearchParams()
  const selectedIso = params.get('country')
  const [by, setBy] = useState<ColorBy>('type')
  const [tab, setTab] = useState<Tab>('countries')
  const [q, setQ] = useState('')
  const [shown, setShown] = useState(PAGE)
  const [highlight, setHighlight] = useState<{ kind: 'method' | 'bank'; name: string; codes: Set<string> } | null>(null)
  const [typeFilter, setTypeFilter] = useState<MixType | null>(null)

  const markets = useMemo(() => buildMarkets(catalog.countries), [catalog])
  const maxMethods = useMemo(() => Math.max(1, ...catalog.countries.map((c) => c.methodCount)), [catalog])
  const selected = selectedIso ? (markets.get(selectedIso) ?? null) : null

  const select = useCallback(
    (iso2: string | null) => {
      if (iso2 && !markets.has(iso2)) return
      haptic.select()
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (iso2) next.set('country', iso2)
          else next.delete('country')
          return next
        },
        { replace: true, preventScrollReset: true },
      )
    },
    [markets, setParams],
  )

  const fill = useCallback(
    (iso2: string) => {
      const m = markets.get(iso2)
      if (highlight) return highlight.codes.has(iso2) ? palette.signal : palette.base
      if (typeFilter && by === 'type') return m?.lead === typeFilter ? palette.types[typeFilter] : palette.base
      return fillFor(m, by, theme, maxMethods)
    },
    [markets, highlight, typeFilter, by, theme, maxMethods, palette],
  )

  const focus = useMemo<[number, number] | null>(() => {
    const ll = selected?.country.ll
    return ll ? [ll[1], ll[0]] : null
  }, [selected])

  const needle = q.trim().toLowerCase()
  const countryRows = useMemo(() => {
    let rows = catalog.countries.filter((c) => !needle || c.name.toLowerCase().includes(needle) || c.iso2.toLowerCase() === needle)
    if (typeFilter) rows = rows.filter((c) => markets.get(c.iso2)?.lead === typeFilter)
    const key = (c: Country) => (by === 'methods' ? c.methodCount : by === 'ecom' ? (c.spend ?? 0) : (c.spend ?? 0) * 1e-6 + c.methodCount)
    return [...rows].sort((a, b) => key(b) - key(a) || a.name.localeCompare(b.name))
  }, [catalog, needle, by, typeFilter, markets])
  const methodRows = useMemo(
    () => catalog.liveMethods.filter((m) => !needle || m.name.toLowerCase().includes(needle)).sort((a, b) => (a.popularityRank ?? 1e9) - (b.popularityRank ?? 1e9)),
    [catalog, needle],
  )
  const bankRows = useMemo(
    () => catalog.banks.filter((b) => !needle || b.name.toLowerCase().includes(needle)).sort((a, b) => (b.totalAssetsUsdBn ?? 0) - (a.totalAssetsUsdBn ?? 0)),
    [catalog, needle],
  )

  const showMethod = (m: Method) => {
    haptic.select()
    setHighlight({ kind: 'method', name: m.name, codes: new Set(m.iso2) })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const showBank = (b: Bank) => {
    haptic.select()
    setHighlight({ kind: 'bank', name: b.name, codes: new Set(b.countries.length ? b.countries : b.countryCode ? [b.countryCode] : []) })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const leadCounts = useMemo(() => {
    const n = new Map<MixType, number>()
    for (const m of markets.values()) if (m.lead) n.set(m.lead, (n.get(m.lead) ?? 0) + 1)
    return n
  }, [markets])

  return (
    <Page>
      <header className="pt-4 pb-3">
        <h1 className="text-[26px] font-semibold tracking-[-0.03em] leading-[1.1]">Where the world pays</h1>
        <p className="mt-1.5 font-serif text-[15.5px] leading-[1.4] text-foreground/75">Payment methods, payment mix and market size for every market. Pick a country to see what to offer at checkout.</p>
      </header>

      <div className="flex items-center justify-between gap-2 pb-2.5">
        <Segmented
          ariaLabel="Colour by"
          value={by}
          onChange={(v) => {
            setBy(v)
            setTypeFilter(null)
          }}
          options={[
            { value: 'type', label: 'Type' },
            { value: 'methods', label: 'Methods' },
            { value: 'ecom', label: 'E-com' },
          ]}
        />
        <button
          type="button"
          aria-label="Find my market"
          className="flex h-9 items-center gap-1.5 rounded-[3px] border border-border px-2.5 text-[12.5px] text-foreground/85 active:bg-secondary"
          onClick={async () => {
            haptic.tap()
            const pos = await locate()
            if (!pos) return toast('Location is not available')
            const c = nearest(catalog.countries, pos.lat, pos.lng)
            if (c) select(c.iso2)
          }}
        >
          <LocateFixed className="h-4 w-4" aria-hidden />
          My market
        </button>
      </div>

      <div className="relative -mx-4 overflow-hidden border-y border-border" style={{ background: theme === 'dark' ? '#07090c' : '#eef2f4' }}>
        <div className="mx-auto aspect-square w-full max-w-[520px]">
          <Globe features={features} theme={theme} fill={fill} selected={selectedIso} onSelect={select} focus={focus} />
        </div>
        {highlight && (
          <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2 rounded-[3px] border border-border bg-card/95 px-3 py-2 text-[13px]">
            <span className="min-w-0 truncate">
              <b className="font-medium">{highlight.name}</b> · {highlight.codes.size} {highlight.codes.size === 1 ? 'country' : 'countries'}
            </span>
            <button type="button" aria-label="Clear" className="-mr-1 flex h-7 w-7 items-center justify-center text-muted-foreground" onClick={() => setHighlight(null)}>
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        )}
      </div>

      {/* Legend: for "Type" each swatch also filters the globe and the list. */}
      <div className="py-3">
        {highlight ? (
          <p className="text-[12.5px] text-muted-foreground">
            <i className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: palette.signal }} />
            Countries where {highlight.name} is listed. Drag to turn, pinch to zoom, tap a country.
          </p>
        ) : by === 'type' ? (
          <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 no-scrollbar">
            {MIX_TYPES.filter((t) => leadCounts.has(t)).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={typeFilter === t}
                onClick={() => {
                  haptic.select()
                  setTypeFilter(typeFilter === t ? null : t)
                }}
                className={cx('inline-flex shrink-0 items-center gap-1.5 rounded-[3px] border px-2 py-1.5 text-[12.5px]', typeFilter === t ? 'border-foreground' : 'border-border')}
              >
                <i className="inline-block h-2 w-2 rounded-full" style={{ background: palette.types[t] }} />
                {mixLabel(t)}
                <span className="font-mono text-[11px] text-muted-foreground">{leadCounts.get(t)}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-2.5 text-[12px] text-muted-foreground">
            <span className="font-mono">{by === 'methods' ? '1' : '$200M'}</span>
            <span className="h-2 flex-1 rounded-[2px]" style={{ background: `linear-gradient(90deg, ${palette.ramps[by].join(',')})` }} />
            <span className="font-mono">{by === 'methods' ? `${maxMethods} methods` : '$2.6T'}</span>
          </div>
        )}
      </div>

      <div className="space-y-2.5 border-t border-border pt-3">
        <Segmented
          full
          ariaLabel="List"
          value={tab}
          onChange={(v) => {
            setTab(v)
            setShown(PAGE)
            setQ('')
          }}
          options={[
            { value: 'countries', label: 'Countries' },
            { value: 'methods', label: 'Methods' },
            { value: 'banks', label: 'Banks' },
          ]}
        />
        <SearchInput value={q} onChange={(v) => { setQ(v); setShown(PAGE) }} placeholder={tab === 'countries' ? 'Find a country' : tab === 'methods' ? 'Find a method' : 'Find a bank'} />
      </div>

      <div className="pt-3">
        {tab === 'countries' &&
          (countryRows.length ? (
            <>
              <MonoLabel className="mb-2 block">
                {countryRows.length} markets{typeFilter ? ` · largest type ${mixLabel(typeFilter)}` : ''}
              </MonoLabel>
              <Card>
                {countryRows.slice(0, shown).map((c) => {
                  const m = markets.get(c.iso2)
                  return (
                    <ListRow
                      key={c.iso2}
                      onClick={() => select(c.iso2)}
                      leading={<Flag iso2={c.iso2} size={30} />}
                      title={c.name}
                      meta={[m?.lead ? `${mixLabel(m.lead)} ${m.mix[0].value}%` : null, `${c.methodCount} methods`, c.spend ? money(c.spend) : null].filter(Boolean).join(' · ')}
                      trailing={m?.lead ? <i className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: palette.types[m.lead] }} /> : undefined}
                      chevron={false}
                    />
                  )
                })}
              </Card>
              <LoadMore shown={Math.min(shown, countryRows.length)} total={countryRows.length} onMore={() => setShown((n) => n + PAGE)} />
            </>
          ) : (
            <Empty title="No matches." />
          ))}
        {tab === 'methods' &&
          (methodRows.length ? (
            <>
              <MonoLabel className="mb-2 block">Tap a method to light up where it is listed</MonoLabel>
              <Card>
                {methodRows.slice(0, shown).map((m) => (
                  <ListRow
                    key={m.id}
                    onClick={() => showMethod(m)}
                    leading={<LogoTile src={m.icon} name={m.name} />}
                    title={m.name}
                    meta={`${m.worldwide ? 'Worldwide' : m.region} · ${m.iso2.length} ${m.iso2.length === 1 ? 'country' : 'countries'}`}
                    chevron={false}
                  />
                ))}
              </Card>
              <LoadMore shown={Math.min(shown, methodRows.length)} total={methodRows.length} onMore={() => setShown((n) => n + PAGE)} />
            </>
          ) : (
            <Empty title="No matches." />
          ))}
        {tab === 'banks' &&
          (bankRows.length ? (
            <>
              <MonoLabel className="mb-2 block">Tap a bank to light up its markets</MonoLabel>
              <Card>
                {bankRows.slice(0, shown).map((b) => (
                  <ListRow
                    key={b.id}
                    onClick={() => showBank(b)}
                    leading={<LogoTile src={b.icon} name={b.name} />}
                    title={b.name}
                    meta={[b.countryCode, b.totalAssetsUsdBn != null ? money(b.totalAssetsUsdBn * 1e9) : null, `${Math.max(b.countries.length, 1)} ${b.countries.length > 1 ? 'markets' : 'market'}`].filter(Boolean).join(' · ')}
                    chevron={false}
                  />
                ))}
              </Card>
              <LoadMore shown={Math.min(shown, bankRows.length)} total={bankRows.length} onMore={() => setShown((n) => n + PAGE)} />
            </>
          ) : (
            <Empty title="No matches." />
          ))}
      </div>

      <p className="mt-5 text-[12px] leading-relaxed text-muted-foreground">Country shapes: amCharts geodata (free licence, attribution). Shares are type-level public figures; borders follow the pay.wiki map.</p>

      <CountrySheet market={selected} catalog={catalog} theme={theme} onClose={() => select(null)} onCountry={select} />
    </Page>
  )
}
