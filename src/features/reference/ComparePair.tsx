import { type ReactNode, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useCatalog, useData } from '@/lib/data'
import { STATE_LABEL, monitoredFor, stateTone } from '@/lib/domain'
import type { CapabilityKey, Method, StatusData } from '@/lib/types'
import type { Catalog } from '@/lib/data'
import { NotFound } from '@/app/Shell'
import { Button, CountryChips, Crumbs, Empty, LogoTile, Page, Section, SourceNote, StatusChip, TextLink } from '@/ui'

const CAPABILITIES: { key: CapabilityKey; label: string; term: string }[] = [
  { key: 'recurring', label: 'Recurring payments', term: 'recurring-payment' },
  { key: 'refunds', label: 'Refunds', term: 'refund' },
  { key: 'chargebacks', label: 'Chargebacks', term: 'chargeback' },
  { key: 'payouts', label: 'Payouts', term: 'payout' },
]

function formatCount(n: number): string {
  return n >= 1_000_000_000 ? `${(n / 1e9).toFixed(1).replace(/\.0$/, '')} billion` : n >= 1_000_000 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, '')} million` : n.toLocaleString('en-GB')
}

/** Factual differences only, from the rows below. Never a ranking or a recommendation. */
function differences(a: Method, b: Method, shared: string[], catalog: Catalog): string[] {
  const out: string[] = []
  if (a.category && b.category && a.category !== b.category) out.push(`${a.name} is listed as ${a.category}; ${b.name} as ${b.category}.`)
  const ca = a.iso2.length
  const cb = b.iso2.length
  if (ca && cb) {
    out.push(
      shared.length === ca && ca === cb
        ? `Both are listed in the same ${ca === 1 ? 'country' : `${ca} countries`}${ca === 1 ? `, ${catalog.countryByIso2.get(shared[0])?.name ?? shared[0]}` : ''}.`
        : `${a.name} is listed in ${ca} ${ca === 1 ? 'country' : 'countries'} and ${b.name} in ${cb}; they overlap in ${shared.length}.`,
    )
  }
  const diffs = CAPABILITIES.filter(({ key }) => {
    const x = a.capabilities[key]
    const y = b.capabilities[key]
    return x && y && x !== y && x !== 'Unknown' && y !== 'Unknown'
  }).map(({ key, label }) => `${label.toLowerCase()}: ${a.name} ${a.capabilities[key]}, ${b.name} ${b.capabilities[key]}`)
  if (diffs.length) out.push(`They differ on ${diffs.join('; ')}.`)
  return out
}

function CurrencyList({ codes }: { codes: string[] }) {
  const [all, setAll] = useState(false)
  if (!codes.length) return <>—</>
  const shown = all ? codes : codes.slice(0, 8)
  return (
    <>
      {shown.join(', ')}
      {codes.length > 8 && (
        <button type="button" className="ml-1 text-muted-foreground underline decoration-dotted" onClick={() => setAll((v) => !v)}>
          {all ? 'less' : `+${codes.length - 8} more`}
        </button>
      )}
    </>
  )
}

function customers(m: Method): ReactNode {
  if (!m.customers) return '—'
  return `${formatCount(m.customers)}${m.customersUnit && m.customersUnit !== 'people' ? ` ${m.customersUnit}` : ''}`
}

function liveStatus(status: StatusData, m: Method): ReactNode {
  const e = monitoredFor(status, 'method', m.slug)
  if (!e) return 'Not monitored'
  return (
    <Link to={`/status/method/${e.slug}`}>
      <StatusChip tone={stateTone(e.state)} className="font-sans">
        {STATE_LABEL[e.state]}
      </StatusChip>
    </Link>
  )
}

export default function ComparePair() {
  const { pair = '' } = useParams()
  const pairs = useData('compare')
  const status = useData('status')
  const catalog = useCatalog()
  const entry = pairs.find((p) => p.slug === pair)
  if (!entry) return <NotFound />

  const a = catalog.methodBySlug.get(entry.a)
  const b = catalog.methodBySlug.get(entry.b)
  const title = `${entry.aName} vs ${entry.bName}`

  if (!entry.available || !a || !b) {
    return (
      <Page>
        <Crumbs items={[{ label: 'Compare', to: '/compare' }, { label: title }]} />
        <div className="pt-8">
          <Empty title={title} action={<Button variant="outline" to="/compare">All comparisons</Button>}>
            This comparison needs both entries, and one of them is not part of this sample.
          </Empty>
        </div>
      </Page>
    )
  }

  const shared = a.iso2.filter((c) => b.iso2.includes(c))
  const sharedCurrencies = a.currencies.filter((c) => b.currencies.includes(c))
  const others = pairs.filter((p) => p.slug !== pair)

  const rows: { label: ReactNode; a: ReactNode; b: ReactNode }[] = [
    { label: 'Type', a: a.category ?? '—', b: b.category ?? '—' },
    { label: 'Market status', a: a.statusLabel, b: b.statusLabel },
    { label: 'Countries listed', a: a.iso2.length || '—', b: b.iso2.length || '—' },
    { label: 'Currencies', a: <CurrencyList codes={a.currencies} />, b: <CurrencyList codes={b.currencies} /> },
    ...CAPABILITIES.map(({ key, label, term }) => ({
      label: (
        <Link to={`/glossary/${term}`} className="underline decoration-dotted underline-offset-[3px] active:text-accent">
          {label}
        </Link>
      ),
      a: a.capabilities[key] ?? '—',
      b: b.capabilities[key] ?? '—',
    })),
    { label: 'Redirects the shopper', a: a.hasRedirect ? 'Yes' : 'No', b: b.hasRedirect ? 'Yes' : 'No' },
    { label: 'Customers', a: customers(a), b: customers(b) },
    { label: 'Live status', a: liveStatus(status, a), b: liveStatus(status, b) },
  ]

  return (
    <Page>
      <Crumbs items={[{ label: 'Compare', to: '/compare' }, { label: title }]} />

      <header className="space-y-4 pb-5 pt-4">
        <p className="font-mono text-meta text-muted-foreground">Payment method comparison</p>
        <h1 className="space-y-2 text-[26px] font-semibold leading-[1.1] tracking-[-0.03em]">
          {[a, b].map((m, i) => (
            <span key={m.id} className="flex items-center gap-3">
              <LogoTile src={m.icon} name={m.name} size={44} />
              <Link to={`/payment-methods/${m.slug}`} className="min-w-0 active:text-accent">
                {m.name}
              </Link>
              {i === 0 && <span className="font-mono text-[16px] font-normal text-muted-foreground">vs</span>}
            </span>
          ))}
        </h1>
        <ul className="space-y-1.5 font-serif text-[16.5px] leading-[1.5] text-foreground/85">
          {differences(a, b, shared, catalog).map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      </header>

      <Section title="Side by side">
        <div role="table" className="border-y border-border text-[13.5px]">
          <div role="row" className="grid grid-cols-[30%_1fr_1fr] gap-x-2.5 border-b border-border py-2.5">
            <span role="columnheader" className="font-mono text-[11px] uppercase tracking-wide text-muted-foreground">
              Fact
            </span>
            <span role="columnheader" className="min-w-0 break-words font-semibold leading-snug">
              {a.name}
            </span>
            <span role="columnheader" className="min-w-0 break-words font-semibold leading-snug">
              {b.name}
            </span>
          </div>
          <div className="divide-y divide-border">
            {rows.map((r, i) => (
              <div key={i} role="row" className="grid grid-cols-[30%_1fr_1fr] items-start gap-x-2.5 py-2.5">
                <span role="rowheader" className="min-w-0 leading-snug text-muted-foreground">
                  {r.label}
                </span>
                <span role="cell" className="min-w-0 break-words font-mono text-[12.5px] leading-snug">
                  {r.a}
                </span>
                <span role="cell" className="min-w-0 break-words font-mono text-[12.5px] leading-snug">
                  {r.b}
                </span>
              </div>
            ))}
          </div>
        </div>
        <p className="mt-3 text-[12.5px] leading-relaxed text-muted-foreground">
          Capabilities: Yes = generally available; Partial = available with a real limit; No = not supported; Unknown = no public source either way. Customer figures carry their source on each method&apos;s page.
        </p>
      </Section>

      {shared.length > 0 && (
        <Section title="Where both are listed" label={`${shared.length} ${shared.length === 1 ? 'country' : 'countries'}`}>
          <CountryChips codes={shared} catalog={catalog} limit={14} />
          {sharedCurrencies.length > 0 && <p className="mt-3 text-[13px] text-muted-foreground">Shared currencies: {sharedCurrencies.join(', ')}.</p>}
        </Section>
      )}

      <Section label="Full entries">
        <ul className="space-y-2.5 text-[14.5px]">
          {[a, b].map((m) => (
            <li key={m.id}>
              <TextLink to={`/payment-methods/${m.slug}`} arrow>
                {m.name} on pay.wiki
              </TextLink>
            </li>
          ))}
        </ul>
      </Section>

      <Section label="Other comparisons">
        <ul className="space-y-2.5 text-[14.5px]">
          {others.map((p) => (
            <li key={p.slug}>
              <TextLink to={`/compare/${p.slug}`}>
                {p.aName} vs {p.bName}
              </TextLink>
            </li>
          ))}
        </ul>
      </Section>

      <SourceNote />
    </Page>
  )
}
