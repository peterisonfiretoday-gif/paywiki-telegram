import { use, useMemo, useState } from 'react'
import { useParams } from 'react-router'
import { Share2, ChevronDown } from 'lucide-react'
import { loadDenominations, useCatalog, useData } from '@/lib/data'
import { cx, rate, shortDate } from '@/lib/format'
import type { DenominationBundle } from '@/lib/types'
import { haptic, share } from '@/tg/telegram'
import { NotFound } from '@/app/Shell'
import { BankRow, Card, CountryChips, Crumbs, KeyValue, ListRow, LogoTile, MonoLabel, Page, Section, SourceNote, Sources, StatStrip, StatusChip, TextLink, toast } from '@/ui'
import { EXCHANGE_RATE_CREDIT, EXCHANGE_RATE_CREDIT_URL, ISO_4217_URL, formerOf, longDate } from './former'

type Denomination = DenominationBundle['denominations'][number]

function DenominationGroup({ title, items }: { title?: string; items: Denomination[] }) {
  return (
    <div>
      {title && <MonoLabel className="mb-2 block">{title} · {items.length}</MonoLabel>}
      <ul className="grid grid-cols-2 gap-2">
        {items.map((item, i) => (
          <li key={`${item.type}-${item.slug}-${item.status}-${i}`} className="min-w-0 space-y-1.5 rounded-[4px] border border-border bg-card p-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="font-mono text-[14px] font-semibold">{item.denomination}</p>
              {item.status !== 'Current' && <StatusChip>{item.status}</StatusChip>}
            </div>
            {item.notes && <p className="text-[12px] leading-snug text-muted-foreground line-clamp-2">{item.notes}</p>}
          </li>
        ))}
      </ul>
    </div>
  )
}

// One promise per code: `use` needs the same promise on every render.
const denominationCache = new Map<string, Promise<DenominationBundle | null>>()
function denominationsFor(code: string): Promise<DenominationBundle | null> {
  let p = denominationCache.get(code)
  if (!p) {
    p = loadDenominations(code)
    denominationCache.set(code, p)
  }
  return p
}

function Denominations({ code, withdrawn }: { code: string; withdrawn: boolean }) {
  const bundle = use(denominationsFor(code))
  const [open, setOpen] = useState(false)
  if (!bundle) return null
  const current = bundle.denominations.filter((d) => d.status === 'Current')
  const notes = current.filter((d) => d.type === 'Note')
  const coins = current.filter((d) => d.type === 'Coin')
  const other = bundle.denominations.filter((d) => d.status !== 'Current')
  if (!notes.length && !coins.length && !other.length) return null
  return (
    <Section id="denominations" title="Denominations">
      <p className="-mt-1 mb-4 text-[13.5px] text-muted-foreground">{withdrawn ? 'Notes and coins before the changeover.' : 'Current notes and coins.'}</p>
      <div className="space-y-5">
        {notes.length > 0 && <DenominationGroup title="Banknotes" items={notes} />}
        {coins.length > 0 && <DenominationGroup title="Coins" items={coins} />}
        {other.length > 0 && (
          <div className="rounded-[4px] border border-border bg-card">
            <button
              type="button"
              aria-expanded={open}
              className="flex min-h-11 w-full items-center justify-between gap-3 px-3 text-left text-[14px] font-medium"
              onClick={() => {
                haptic.select()
                setOpen((v) => !v)
              }}
            >
              Other statuses ({other.length})
              <ChevronDown className={cx('h-4 w-4 text-muted-foreground transition-transform', open && 'rotate-180')} aria-hidden />
            </button>
            {open && (
              <div className="border-t border-border p-3">
                <DenominationGroup items={other} />
              </div>
            )}
          </div>
        )}
      </div>
    </Section>
  )
}

export default function CurrencyDetail() {
  const { code: raw = '' } = useParams()
  const code = raw.toUpperCase()
  const catalog = useCatalog()
  const rates = useData('rates')
  const currency = catalog.currencyByCode.get(code)

  const methods = useMemo(
    () => catalog.liveMethods.filter((m) => m.currencies.includes(code)).sort((a, b) => (a.popularityRank ?? 1e9) - (b.popularityRank ?? 1e9) || a.name.localeCompare(b.name)),
    [catalog, code],
  )
  const banks = useMemo(
    () => catalog.banks.filter((b) => b.currencies.some((c) => c.toUpperCase() === code)).sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0) || a.name.localeCompare(b.name)),
    [catalog, code],
  )

  if (!currency) return <NotFound />

  const former = formerOf(currency)
  const successor = former ? catalog.currencyByCode.get(former.replacedBy) : undefined
  const pairs = (['USD', 'EUR'] as const)
    // "1 EUR = 1.000 EUR" says nothing: drop the row for the page's own currency.
    .filter((base) => base !== code)
    .map((base) => ({ base, label: base === 'USD' ? 'US Dollar' : 'Euro', value: rates[base]?.[code] ?? null }))
  const sources = [{ label: 'ISO 4217 currency code list', url: ISO_4217_URL }, ...(former ? former.sources : [{ label: EXCHANGE_RATE_CREDIT, url: EXCHANGE_RATE_CREDIT_URL }])]
  const mono = (v: React.ReactNode) => <span className="font-mono text-[13px]">{v}</span>

  return (
    <Page>
      <Crumbs items={[{ label: 'Currencies', to: '/currencies' }, { label: currency.code }]} />

      <header className="pt-4 pb-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-[72px] w-[72px] shrink-0 flex-col items-center justify-center gap-1 rounded-[4px] border border-border bg-secondary/30">
            <span className="max-w-[64px] truncate text-[26px] font-semibold leading-none tracking-tight">{currency.symbol ?? currency.code.slice(0, 1)}</span>
            <span className="font-mono text-[11px] text-muted-foreground">{currency.code}</span>
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-[26px] font-semibold tracking-[-0.03em] leading-[1.1] text-balance">{currency.name}</h1>
            <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">
              {sources.length} {sources.length === 1 ? 'source' : 'sources'}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <StatusChip className="font-mono">{currency.code}</StatusChip>
              {former && <StatusChip tone="solid">Former currency</StatusChip>}
              {currency.symbol && <StatusChip className="font-mono">{currency.symbol}</StatusChip>}
            </div>
          </div>
          <button
            type="button"
            aria-label="Share"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[3px] border border-border text-foreground/80 active:bg-secondary"
            onClick={async () => {
              haptic.tap()
              const r = await share(`/currencies/${currency.code}`, `${currency.name} (${currency.code}) on pay.wiki`)
              if (r === 'copied') toast('Link copied')
            }}
          >
            <Share2 className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </header>

      <StatStrip
        className="mb-1"
        stats={[
          { label: 'Code', value: <span className="font-mono">{currency.code}</span> },
          { label: 'Numeric', value: <span className="font-mono">{currency.numericCode ?? '—'}</span> },
          { label: 'Symbol', value: <span className="font-mono">{currency.symbol ?? '—'}</span> },
          { label: 'Decimals', value: <span className="font-mono">{String(currency.decimals)}</span> },
        ]}
      />

      <Section id="about" title="About" className="border-t-0">
        <p className="font-serif text-[16px] leading-[1.6] text-foreground/85">
          {former ? (
            <>
              {currency.name} ({currency.code}) is a former currency. {former.note} It has no live exchange rate.
            </>
          ) : (
            <>
              {currency.name} ({currency.code}) is an ISO 4217 fiat currency{currency.numericCode ? ` with numeric code ${currency.numericCode}` : ''}. Registry facts sit above; USD and EUR baselines are live market
              rates, not settlement quotes.
            </>
          )}
        </p>
        {currency.countries.length > 0 && (
          <div className="mt-4">
            <MonoLabel className="mb-2 block">Used in · {currency.countries.length}</MonoLabel>
            <CountryChips codes={currency.countries.map((c) => c.iso2)} catalog={catalog} limit={12} />
          </div>
        )}
      </Section>

      <Denominations code={currency.code} withdrawn={!!former} />

      {former ? (
        <Section id="successor" title={`Replaced by ${successor?.name ?? former.replacedBy}`}>
          <p className="text-[14.5px] leading-relaxed text-muted-foreground">
            Methods and banks that settled in {currency.code} now settle in {former.replacedBy}. 1 {former.replacedBy} = {former.conversionRate} {currency.code}, fixed on {longDate(former.replacedOn)}.
          </p>
          <ul className="mt-3 space-y-2.5 text-[14px]">
            <li>
              <TextLink to={`/currencies/${former.replacedBy}`} arrow>
                {successor?.name ?? former.replacedBy} ({former.replacedBy})
              </TextLink>
            </li>
            <li>
              <TextLink to={`/payment-methods?currency=${former.replacedBy}`} arrow>
                Methods settling in {former.replacedBy}
              </TextLink>
            </li>
            <li>
              <TextLink to={`/banks?currency=${former.replacedBy}`} arrow>
                Banks supporting {former.replacedBy}
              </TextLink>
            </li>
          </ul>
        </Section>
      ) : (
        <>
          <Section id="rates" title="Exchange rates" action={rates.fetchedAt ? <span className="font-mono text-meta text-muted-foreground">As of {shortDate(rates.fetchedAt)}</span> : undefined}>
            <p className="-mt-1 mb-3 text-[13px] text-muted-foreground">Baselines versus USD and EUR — how many {code} per one unit of base.</p>
            <div className="divide-y divide-border rounded-[4px] border border-border bg-card">
              {pairs.map((p) => (
                <div key={p.base} className="space-y-1.5 px-3 py-3.5">
                  <MonoLabel className="block">{p.label}</MonoLabel>
                  {p.value != null ? (
                    <p className="font-mono text-[19px] font-semibold leading-none tracking-[-0.02em] tabular-nums">
                      1 {p.base} = {rate(p.value)} {code}
                    </p>
                  ) : (
                    <p className="font-mono text-[13px] text-muted-foreground">Unavailable</p>
                  )}
                </div>
              ))}
            </div>
            <p className="mt-3 text-[12px] text-muted-foreground">
              <TextLink to={EXCHANGE_RATE_CREDIT_URL} className="!border-b-0 !text-muted-foreground underline underline-offset-2">
                {EXCHANGE_RATE_CREDIT}
              </TextLink>
            </p>
          </Section>

          <Section id="methods" title={`Methods settling in ${currency.code}`}>
            {methods.length === 0 ? (
              <p className="font-mono text-[13px] text-muted-foreground">No methods linked yet.</p>
            ) : (
              <Card>
                {methods.slice(0, 6).map((m) => (
                  <ListRow
                    key={m.id}
                    to={`/payment-methods/${m.slug}`}
                    leading={<LogoTile src={m.icon} name={m.name} size={36} />}
                    title={m.name}
                    meta={<span className="capitalize">{(m.useCases?.[0] || '').replace(/_/g, ' ') || '—'}</span>}
                  />
                ))}
              </Card>
            )}
            {methods.length > 6 && (
              <p className="mt-3 text-[13.5px]">
                <TextLink to={`/payment-methods?currency=${currency.code}`} arrow>
                  All {methods.length} methods settling in {currency.code}
                </TextLink>
              </p>
            )}
          </Section>

          <Section id="banks" title={`Banks supporting ${currency.code}`}>
            {banks.length === 0 ? (
              <p className="font-mono text-[13px] text-muted-foreground">No banks linked yet.</p>
            ) : (
              <Card>
                {banks.slice(0, 6).map((b) => (
                  <BankRow key={b.id} bank={b} catalog={catalog} />
                ))}
              </Card>
            )}
            {banks.length > 6 && (
              <p className="mt-3 text-[13.5px]">
                <TextLink to={`/banks?currency=${currency.code}`} arrow>
                  All {banks.length} banks supporting {currency.code}
                </TextLink>
              </p>
            )}
          </Section>
        </>
      )}

      <Section title="At a glance">
        <KeyValue
          rows={[
            { label: 'ISO alpha', value: mono(currency.code) },
            { label: 'ISO numeric', value: mono(currency.numericCode ?? '—') },
            { label: 'Symbol', value: mono(currency.symbol ?? '—') },
            { label: 'Minor unit', value: mono(String(currency.decimals)) },
            ...(former
              ? [
                  { label: 'Status', value: mono('Former currency') },
                  {
                    label: 'Replaced by',
                    value: (
                      <TextLink to={`/currencies/${former.replacedBy}`} className="font-mono text-[13px]">
                        {successor ? `${successor.name} (${former.replacedBy})` : former.replacedBy}
                      </TextLink>
                    ),
                  },
                  { label: 'Replaced on', value: mono(longDate(former.replacedOn)) },
                  { label: 'Conversion', value: mono(`1 ${former.replacedBy} = ${former.conversionRate} ${currency.code} (fixed)`) },
                ]
              : pairs.map((p) => ({ label: `vs ${p.base}`, value: mono(p.value != null ? `1 ${p.base} = ${rate(p.value)} ${currency.code}` : '—') }))),
          ]}
        />
      </Section>

      <Section title="Sources">
        <Sources items={sources} />
      </Section>

      <SourceNote />
    </Page>
  )
}
