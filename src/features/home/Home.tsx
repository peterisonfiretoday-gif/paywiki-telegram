import { Suspense, use, useCallback, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useCatalog, useData } from '@/lib/data'
import { searchCorpus } from '@/lib/search'
import { useScheme } from '@/lib/theme'
import { isoDate, shortDate } from '@/lib/format'
import type { Country } from '@/lib/types'
import { haptic } from '@/tg/telegram'
import { Card, Chip, EventRow, Flag, ListRow, LogoTile, MonoLabel, Page, Rail, SearchInput, Segmented, StatStrip, TextLink } from '@/ui'
import { Globe, loadGeo } from '@/features/map/Globe'
import { buildMarkets, fillFor } from '@/features/map/mapData'

const BROWSE = [
  { label: 'Methods', to: '/payment-methods' },
  { label: 'Banks', to: '/banks' },
  { label: 'Currencies', to: '/currencies' },
  { label: 'Countries', to: '/countries' },
  { label: 'Map', to: '/map' },
  { label: 'News', to: '/news' },
  { label: 'Calendar', to: '/calendar' },
  { label: 'Status', to: '/status' },
]

const KIND = { method: 'Method', bank: 'Bank', currency: 'Currency', country: 'Country' } as const

function HomeSection({ kicker, title, aside, link, children }: { kicker: string; title: React.ReactNode; aside?: React.ReactNode; link?: { to: string; label: string }; children: React.ReactNode }) {
  return (
    <section className="border-t border-border py-6">
      <div className="mb-3.5 space-y-1.5">
        <MonoLabel className="block">{kicker}</MonoLabel>
        <h2 className="text-[22px] font-semibold tracking-[-0.025em] leading-[1.12]">{title}</h2>
        {aside && <p className="font-serif text-[15.5px] leading-[1.45] text-foreground/75">{aside}</p>}
      </div>
      {children}
      {link && (
        <div className="mt-3.5 text-[14px]">
          <TextLink to={link.to} arrow>
            {link.label}
          </TextLink>
        </div>
      )}
    </section>
  )
}

function HomeSearch() {
  const catalog = useCatalog()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const response = useMemo(() => (q.trim().length >= 2 ? searchCorpus(catalog, q) : null), [catalog, q])
  const go = () => q.trim() && navigate(`/search?q=${encodeURIComponent(q.trim())}`)
  return (
    <div>
      <SearchInput value={q} onChange={setQ} onSubmit={go} placeholder="Search methods, banks, countries" />
      {response && (
        <div className="mt-1.5 overflow-hidden rounded-[4px] border border-border bg-card">
          {response.results.length === 0 ? (
            <p className="px-3 py-3 text-[13.5px] text-muted-foreground">No matches.</p>
          ) : (
            <>
              {response.results.slice(0, 5).map((r) => (
                <Link key={r.type + r.id} to={r.path} className="press flex items-center justify-between gap-3 border-b border-border px-3 py-2.5" onClick={() => haptic.tap()}>
                  <span className="min-w-0 truncate text-[14.5px]">{r.title}</span>
                  <MonoLabel className="shrink-0 !text-[10px]">{KIND[r.type]}</MonoLabel>
                </Link>
              ))}
              <button type="button" onClick={go} className="press block w-full px-3 py-2.5 text-left font-mono text-[11px] uppercase tracking-[0.08em] text-accent">
                {response.facets.all} {response.facets.all === 1 ? 'entry matches' : 'entries match'} · search to see all
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}

function MapPreview() {
  const catalog = useCatalog()
  const features = use(loadGeo(import.meta.env.BASE_URL))
  const theme = useScheme()
  const navigate = useNavigate()
  const [mode, setMode] = useState<'coverage' | 'method'>('coverage')
  const markets = useMemo(() => buildMarkets(catalog.countries), [catalog])
  const maxMethods = useMemo(() => Math.max(1, ...catalog.countries.map((c) => c.methodCount)), [catalog])
  const fill = useCallback((iso2: string) => fillFor(markets.get(iso2), mode === 'coverage' ? 'methods' : 'type', theme, maxMethods), [markets, mode, theme, maxMethods])
  return (
    <div>
      <Segmented
        value={mode}
        onChange={setMode}
        ariaLabel="Map mode"
        options={[
          { value: 'coverage', label: 'Coverage' },
          { value: 'method', label: 'By type' },
        ]}
      />
      <button
        type="button"
        aria-label="Open the map"
        onClick={() => {
          haptic.tap()
          navigate('/map')
        }}
        className="relative mt-3 block w-full overflow-hidden rounded-[4px] border border-border"
        style={{ background: theme === 'dark' ? '#07090c' : '#eef2f4' }}
      >
        <span className="mx-auto block aspect-[4/3] w-full max-w-[420px]">
          <Globe features={features} theme={theme} fill={fill} interactive={false} spin />
        </span>
        <span className="absolute bottom-2.5 right-2.5 rounded-[3px] border border-border bg-card/95 px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-accent">Open the map →</span>
      </button>
    </div>
  )
}

export default function Home() {
  const catalog = useCatalog()
  const meta = useData('meta')
  const news = useData('news')
  const events = useData('events')
  const [countrySort, setCountrySort] = useState<'size' | 'methods'>('size')

  const latest = useMemo(() => [...news].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5), [news])
  const [lead, ...restNews] = latest
  const topCountries = useMemo(() => {
    const key = (c: Country) => (countrySort === 'size' ? (c.spend ?? 0) : c.methodCount)
    return [...catalog.countries].sort((a, b) => key(b) - key(a) || a.name.localeCompare(b.name)).slice(0, 6)
  }, [catalog, countrySort])
  const topMethods = useMemo(() => [...catalog.liveMethods].sort((a, b) => (a.popularityRank ?? 1e9) - (b.popularityRank ?? 1e9)).slice(0, 10), [catalog])
  const topBanks = useMemo(() => [...catalog.banks].sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0)).slice(0, 10), [catalog])
  const topCurrencies = useMemo(() => [...catalog.currencies].sort((a, b) => b.methodCount - a.methodCount).slice(0, 10), [catalog])
  const upcoming = useMemo(() => {
    const now = Date.now()
    return events.filter((e) => new Date(e.endDate ?? e.date).getTime() >= now).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4)
  }, [events])
  const currentCurrencies = meta.currencies.current

  return (
    <Page>
      <header className="pt-6 pb-5">
        <h1 className="text-[32px] font-semibold tracking-[-0.035em] leading-[1.04] text-balance">The reference layer for online payments</h1>
        <p className="mt-3 font-serif text-[17px] leading-[1.45] text-foreground/80 text-pretty">
          Methods, banks, currencies and the news that moves them — what an online merchant needs to decide where money can go.
        </p>
        <div className="mt-4">
          <HomeSearch />
        </div>
        <div className="mt-3.5 flex items-center gap-2">
          <MonoLabel className="shrink-0">Browse</MonoLabel>
          <Rail className="!mx-0 flex-1 !px-0 -mr-4 pr-4">
            {BROWSE.map((b) => (
              <Chip key={b.to} to={b.to}>
                {b.label}
              </Chip>
            ))}
          </Rail>
        </div>
      </header>

      <StatStrip
        className="mb-6"
        stats={[
          { label: 'Payment methods', value: catalog.liveMethods.length, to: '/payment-methods' },
          { label: 'Banks', value: catalog.banks.length, to: '/banks' },
          { label: 'Sovereign states', value: meta.countries.sovereign, to: '/countries' },
          { label: 'Currencies', value: currentCurrencies, to: '/currencies' },
        ]}
      />

      <HomeSection kicker="01 — news" title="Latest industry news" link={{ to: '/news', label: 'View all news' }}>
        {!lead ? (
          <p className="border-t border-border py-5 font-mono text-[13px] text-muted-foreground">No published news yet.</p>
        ) : (
          <Card>
            <Link to={`/news/${lead.slug}`} className="press block px-3 py-3.5">
              <span className="block font-mono text-meta uppercase tracking-[0.12em] text-accent">{lead.changeType}</span>
              <span className="mt-1.5 block text-[18px] font-semibold leading-[1.25] tracking-[-0.015em]">{lead.title}</span>
              {lead.standfirst && <span className="mt-1.5 block font-serif text-[14.5px] leading-snug text-muted-foreground line-clamp-3">{lead.standfirst}</span>}
              <span className="mt-2 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">{isoDate(lead.createdAt)}{lead.region ? ` · ${lead.region}` : ''}</span>
            </Link>
            {restNews.map((n) => (
              <Link key={n.id} to={`/news/${n.slug}`} className="press flex gap-3 px-3 py-3">
                <span className="w-[74px] shrink-0 pt-0.5 font-mono text-[10.5px] uppercase tracking-[0.06em] text-muted-foreground">
                  {shortDate(n.createdAt).replace(/ \d{4}$/, '')}
                  <br />
                  <span className="text-accent">{n.changeType}</span>
                </span>
                <span className="min-w-0 flex-1 text-[14.5px] font-medium leading-snug line-clamp-3">{n.title}</span>
              </Link>
            ))}
          </Card>
        )}
      </HomeSection>

      <HomeSection
        kicker="02 — countries"
        title={`${catalog.countries.length} market reports`}
        aside={`What each country spends online, how it pays, and which of the ${catalog.liveMethods.length} methods a merchant has to support to reach it. Reports cover ${meta.countries.note}.`}
        link={{ to: '/countries', label: `All ${catalog.countries.length} market reports` }}
      >
        <Segmented
          className="mb-3"
          value={countrySort}
          onChange={setCountrySort}
          ariaLabel="Sort countries"
          options={[
            { value: 'size', label: 'Size' },
            { value: 'methods', label: 'Methods' },
          ]}
        />
        <Card>
          {topCountries.map((c, i) => (
            <ListRow
              key={c.iso2}
              to={`/countries/${c.slug}`}
              leading={
                <span className="flex items-center gap-2.5">
                  <span className="w-4 font-mono text-[11px] text-muted-foreground">{String(i + 1).padStart(2, '0')}</span>
                  <Flag iso2={c.iso2} size={28} />
                </span>
              }
              title={c.name}
              meta={[c.spendLabel !== '—' ? c.spendLabel : null, c.topName ? `${c.topName} ${c.topShare ?? ''}`.trim() : null, `${c.methodCount} methods`].filter(Boolean).join(' · ')}
            />
          ))}
        </Card>
      </HomeSection>

      <HomeSection
        kicker="03 — the corpus"
        title="Methods, banks and currencies"
        aside="Each index links to the others: a method to the markets it reaches, a bank to the methods it issues, a currency to the methods that settle in it."
      >
        <div className="space-y-4">
          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <MonoLabel>Methods · {catalog.liveMethods.length}</MonoLabel>
              <TextLink to="/payment-methods" className="text-[13px]" arrow>
                All methods
              </TextLink>
            </div>
            <Rail>
              {topMethods.map((m) => (
                <Link key={m.id} to={`/payment-methods/${m.slug}`} className="press flex w-[104px] shrink-0 flex-col items-center gap-2 rounded-[4px] border border-border bg-card px-2 py-3 text-center">
                  <LogoTile src={m.icon} name={m.name} size={48} />
                  <span className="text-[12.5px] leading-tight line-clamp-2">{m.name}</span>
                </Link>
              ))}
            </Rail>
          </div>
          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <MonoLabel>Banks · By name and BIC · {catalog.banks.length}</MonoLabel>
              <TextLink to="/banks" className="text-[13px]" arrow>
                All banks
              </TextLink>
            </div>
            <Rail>
              {topBanks.map((b) => (
                <Link key={b.id} to={`/banks/${b.slug}`} className="press flex w-[104px] shrink-0 flex-col items-center gap-2 rounded-[4px] border border-border bg-card px-2 py-3 text-center">
                  <LogoTile src={b.icon} name={b.name} size={48} />
                  <span className="text-[12.5px] leading-tight line-clamp-2">{b.name}</span>
                </Link>
              ))}
            </Rail>
          </div>
          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <MonoLabel>Currencies · ISO 4217 · {currentCurrencies}</MonoLabel>
              <TextLink to="/currencies" className="text-[13px]" arrow>
                All currencies
              </TextLink>
            </div>
            <Rail>
              {topCurrencies.map((c) => (
                <Link key={c.code} to={`/currencies/${c.code}`} className="press flex w-[92px] shrink-0 flex-col gap-1 rounded-[4px] border border-border bg-card px-2.5 py-2.5">
                  <span className="font-mono text-[15px] font-semibold tracking-[0.02em]">{c.code}</span>
                  <span className="text-[11.5px] leading-tight text-muted-foreground line-clamp-2">{c.name}</span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-muted-foreground">{c.methodCount} methods</span>
                </Link>
              ))}
            </Rail>
          </div>
        </div>
      </HomeSection>

      <HomeSection kicker="04 — the map" title="Where the world pays" aside="How many methods a market supports, or which payment type leads each market.">
        <Suspense fallback={<div className="skeleton aspect-[4/3] w-full" />}>
          <MapPreview />
        </Suspense>
      </HomeSection>

      <HomeSection
        kicker="05 — calendar"
        title="Industry events and key dates"
        aside="Conferences, developer days and industry meetings a reader can attend. Third-party events, listed with venue, format and admission — never endorsed."
        link={{ to: '/calendar', label: 'Open the calendar' }}
      >
        {upcoming.length ? (
          <Card>
            {upcoming.map((e) => (
              <EventRow key={e.id} event={e} />
            ))}
          </Card>
        ) : (
          <p className="font-mono text-[13px] text-muted-foreground">Nothing in this stream yet.</p>
        )}
      </HomeSection>

      <footer className="border-t border-border pt-5 text-[12.5px] leading-relaxed text-muted-foreground">
        <p>
          {meta.source === 'live' ? (
            <>
              Live from the pay.wiki database: {meta.catalogue.methods} methods, {meta.catalogue.banks} banks and {meta.catalogue.news} news items. Countries,
              currencies, the glossary, MCC codes and the calendar are a snapshot of {shortDate(meta.snapshotAt)}.
            </>
          ) : (
            <>
              Prototype with sample data: {meta.sample.methods} of {meta.catalogue.methods} methods, {meta.sample.banks} of {meta.catalogue.banks} banks and{' '}
              {meta.sample.news} of {meta.catalogue.news} news items, as of {shortDate(meta.snapshotAt)}. Nothing here talks to the live database.
            </>
          )}
        </p>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          <TextLink to="/about">About</TextLink>
          <TextLink to="/methodology">Data &amp; methodology</TextLink>
          <TextLink to="/faq">Help &amp; FAQ</TextLink>
          <TextLink to="/menu">Everything else</TextLink>
        </p>
      </footer>
    </Page>
  )
}
