import { useMemo } from 'react'
import { Link, useParams } from 'react-router'
import { MapPin, Share2 } from 'lucide-react'
import { useCatalog } from '@/lib/data'
import type { Bank, CountryInsights, Method } from '@/lib/types'
import { haptic, openExternal, share } from '@/tg/telegram'
import { NotFound } from '@/app/Shell'
import { Button, Card, Chip, Crumbs, Flag, FollowButton, KeyValue, ListRow, LogoTile, MonoLabel, Page, Section, SourceNote, StatusChip, TextLink, toast } from '@/ui'
import { crossBorderOf, displayCountryStat, findKpi, formatShare, insightSources, kpiYearLabel, mixBarColor } from './market'

interface Stat {
  value: string
  label: string
}

/** Bordered tiles for a short list of figures (the site's stat grid). */
function StatTiles({ stats }: { stats: Stat[] }) {
  if (!stats.length) return null
  return (
    <div className="grid overflow-hidden rounded-[4px] border border-border bg-card" style={{ gridTemplateColumns: `repeat(${stats.length === 1 ? 1 : 2}, minmax(0, 1fr))` }}>
      {stats.map((s, i) => (
        <div key={s.label} className={`-mb-px -mr-px min-w-0 border-b border-r border-border px-3 py-3${stats.length > 1 && stats.length % 2 === 1 && i === stats.length - 1 ? ' col-span-2' : ''}`}>
          <div className="text-[22px] font-semibold tracking-[-0.03em] leading-none tabular-nums">{s.value}</div>
          <div className="mt-1.5 font-mono text-[10.5px] uppercase tracking-[0.1em] leading-tight text-muted-foreground">{s.label}</div>
        </div>
      ))}
    </div>
  )
}

function internetUsePercent(insights: CountryInsights | null): string | null {
  const kpi = findKpi(insights, (l) => l === 'online population')
  if (!kpi) return null
  const inParens = kpi.value.match(/\((~?\d+(?:\.\d+)?%)\)/)
  if (inParens) return inParens[1]
  return kpi.value.match(/(~?\d+(?:\.\d+)?%)/)?.[1] ?? null
}

function methodTypeLabel(m: Method): string {
  const raw = m.useCases?.[0] || m.category || m.sectors?.[0] || ''
  return raw.replace(/_/g, ' ') || '—'
}

export default function CountryDetail() {
  const { slug = '' } = useParams()
  const catalog = useCatalog()
  const country = catalog.countryBySlug.get(slug) ?? catalog.countryByIso2.get(slug.toUpperCase())

  const methods = useMemo(() => (country ? country.methods.map((id) => catalog.methodById.get(id)).filter((m): m is Method => !!m) : []), [country, catalog])
  const banks = useMemo(() => (country ? country.banks.map((id) => catalog.bankById.get(id)).filter((b): b is Bank => !!b) : []), [country, catalog])

  if (!country) return <NotFound />

  const insights = country.insights
  const currency = country.currencies[0] ? catalog.currencyByCode.get(country.currencies[0]) : undefined
  const currencyLabel = currency ? `${currency.code}${currency.symbol ? ` ${currency.symbol}` : ''}` : '—'
  const sources = insightSources(insights)
  const crossBorder = crossBorderOf(insights)

  const mix = [...(insights?.mix ?? [])].sort((a, b) => b.value - a.value)
  const mixTotal = mix.reduce((sum, item) => sum + item.value, 0)
  const spendKpi = findKpi(insights, (l) => l === 'b2c e-commerce')
  const mixYear = kpiYearLabel(spendKpi?.value)

  const methodsPreview = methods.slice(0, 8)
  const takeaways = insights?.takeaways ?? []
  const lede = takeaways[0] ?? null
  const behaviourCopy = takeaways.slice(1)

  const stats: Stat[] = []
  const pushStat = (value: string | null | undefined, label: string) => {
    const shown = displayCountryStat(value)
    if (shown) stats.push({ value: shown, label })
  }
  if (spendKpi) {
    const year = kpiYearLabel(spendKpi.value)
    pushStat(spendKpi.value, year ? `e-commerce spend · ${year}` : 'e-commerce spend')
  }
  const onlineKpi = findKpi(insights, (l) => l === 'online population')
  let onlineStatIsPercent = false
  if (onlineKpi) {
    const shown = displayCountryStat(onlineKpi.value)
    if (shown) {
      onlineStatIsPercent = /%/.test(shown) && !/\d\s*[mbk]\b/i.test(shown)
      stats.push({ value: shown, label: onlineStatIsPercent ? 'internet use' : 'online population' })
    }
  }
  const retailKpi = findKpi(insights, (l) => l.startsWith('e-commerce of'))
  if (retailKpi) pushStat(retailKpi.value, 'of total retail')
  if (crossBorder?.sharePercent != null) pushStat(`${crossBorder.sharePercent}%`, 'cross-border spend')
  const bankedKpi = findKpi(insights, (l) => l === 'banked population')
  if (bankedKpi) pushStat(bankedKpi.value, 'banked adults')
  const cardKpi = findKpi(insights, (l) => l === 'credit card population')
  if (cardKpi) pushStat(cardKpi.value, 'credit card population')

  const behaviourStats: Stat[] = []
  if (crossBorder?.shoppersPercent != null) behaviourStats.push({ value: `${crossBorder.shoppersPercent}%`, label: 'shoppers buying cross-border' })
  if (crossBorder?.valueUsd) {
    const shown = displayCountryStat(crossBorder.valueUsd)
    if (shown) behaviourStats.push({ value: shown, label: 'cross-border value' })
  }
  if (retailKpi) {
    const shown = displayCountryStat(retailKpi.value)
    if (shown) behaviourStats.push({ value: shown, label: 'e-commerce of retail' })
  }

  const popKpi = findKpi(insights, (l) => l === 'population')
  const population = popKpi ? displayCountryStat(popKpi.value) : null
  const net = internetUsePercent(insights)
  const banked = bankedKpi ? displayCountryStat(bankedKpi.value) : null
  const isoChip = [country.iso2, country.iso3, country.numeric].filter(Boolean).join(' · ')
  const mono = (v: string) => <span className="font-mono text-[13px]">{v}</span>

  return (
    <Page>
      <Crumbs items={[{ label: 'Countries', to: '/countries' }, { label: country.name }]} />

      <header className="pt-4 pb-4">
        <div className="flex items-start gap-3.5">
          <Flag iso2={country.iso2} size={64} className="mt-1 rounded-[3px]" />
          <div className="min-w-0 flex-1">
            <h1 className="text-[28px] font-semibold tracking-[-0.035em] leading-[1.05] text-balance">{country.name}</h1>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <StatusChip className="font-mono">{isoChip}</StatusChip>
              <StatusChip className="font-mono">{country.region}</StatusChip>
              {currency && (
                <Link to={`/currencies/${currency.code}`}>
                  <StatusChip tone="accent" className="font-mono">
                    {currencyLabel}
                  </StatusChip>
                </Link>
              )}
              <StatusChip className="font-mono">{country.methodCount} methods</StatusChip>
            </div>
            {sources.length > 0 && (
              <p className="mt-2 font-mono text-[11px] text-muted-foreground">
                {sources.length} {sources.length === 1 ? 'source' : 'sources'}
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <FollowButton kind="countries" id={country.iso2} name={country.name} href={`/countries/${country.slug}`} />
          <Button variant="ink" to={`/map?country=${country.iso2}`}>
            <MapPin className="h-4 w-4" aria-hidden />
            Open on the map
          </Button>
          <button
            type="button"
            aria-label="Share"
            className="ml-auto flex h-10 w-10 items-center justify-center rounded-[3px] border border-border text-foreground/80 active:bg-secondary"
            onClick={async () => {
              haptic.tap()
              const r = await share(`/countries/${country.slug}`, `${country.name} — payments market report on pay.wiki`)
              if (r === 'copied') toast('Link copied')
            }}
          >
            <Share2 className="h-4 w-4" aria-hidden />
          </button>
        </div>

        {lede && <p className="mt-4 font-serif text-[16.5px] leading-[1.5] text-foreground/85 text-pretty">{lede}</p>}
      </header>

      <StatTiles stats={stats} />

      {mix.length > 0 && (
        <Section id="mix" title="Payment mix" label={`share of e-commerce spend${mixYear ? ` · ${mixYear}` : ''}`} className={stats.length ? 'mt-5' : undefined}>
          <div className="flex h-8 overflow-hidden rounded-[3px] border border-border" role="img" aria-label={mix.map((m) => `${m.label} ${m.value}%`).join(', ')}>
            {mix.map((item, i) => (
              <div key={item.label} style={{ width: `${mixTotal > 0 ? (item.value / mixTotal) * 100 : 0}%`, background: mixBarColor(i) }} title={`${item.label} ${item.value}%`} />
            ))}
          </div>
          <div className="mt-3">
            <div className="flex justify-between border-b border-border py-2 font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground">
              <span>Category</span>
              <span>Share</span>
            </div>
            <ul>
              {mix.map((item, i) => (
                <li key={item.label} className="flex items-center gap-2.5 border-b border-border/80 py-2.5">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-[2px]" style={{ background: mixBarColor(i) }} />
                  <span className="min-w-0 truncate text-[14px] font-medium">{item.label}</span>
                  <span className="ml-auto font-mono text-[12.5px]">{formatShare(item.value)}</span>
                </li>
              ))}
            </ul>
          </div>
        </Section>
      )}

      <Section id="methods" title="Methods in use" label={methods.length > 0 ? `top ${methodsPreview.length} of ${methods.length}` : undefined} className={!mix.length && stats.length ? 'mt-5' : undefined}>
        {methodsPreview.length === 0 ? (
          <p className="text-[14px] leading-relaxed text-muted-foreground">No payment method in the pay.wiki catalogue lists {country.name} as a supported country yet.</p>
        ) : (
          <>
            <Card>
              {methodsPreview.map((m) => (
                <ListRow
                  key={m.id}
                  to={`/payment-methods/${m.slug}`}
                  leading={<LogoTile src={m.icon} name={m.name} size={36} />}
                  title={m.name}
                  meta={<span className="capitalize">{methodTypeLabel(m)}</span>}
                />
              ))}
            </Card>
            <p className="mt-3 text-[13.5px]">
              <TextLink to={`/payment-methods?country=${country.iso2}`} arrow>
                All {methods.length} methods in {country.name}
              </TextLink>
            </p>
          </>
        )}
      </Section>

      {(behaviourCopy.length > 0 || behaviourStats.length > 0) && (
        <Section id="behaviour" title="Checkout behaviour">
          {behaviourCopy.length > 0 && (
            <div className="space-y-3">
              {behaviourCopy.slice(0, 2).map((p) => (
                <p key={p} className="font-serif text-[16px] leading-[1.6] text-foreground/85 text-pretty">
                  {p}
                </p>
              ))}
            </div>
          )}
          {behaviourStats.length > 0 && (
            <div className={behaviourCopy.length ? 'mt-4' : undefined}>
              <StatTiles stats={behaviourStats} />
            </div>
          )}
        </Section>
      )}

      <Section id="facts" title="Facts">
        <KeyValue
          rows={[
            { label: 'ISO 3166', value: mono(isoChip) },
            { label: 'Region', value: mono(country.region) },
            { label: 'Population', value: population ? mono(population) : null },
            { label: 'Currency', value: currency ? <TextLink to={`/currencies/${currency.code}`} className="font-mono text-[13px]">{currencyLabel}</TextLink> : mono(currencyLabel) },
            { label: 'Internet use', value: net && !onlineStatIsPercent ? mono(net) : null },
            { label: 'Banked adults', value: banked ? mono(banked) : null },
            { label: 'Methods live', value: mono(String(country.methodCount)) },
            { label: 'Banks covered', value: country.bankCount ? mono(String(country.bankCount)) : null },
          ]}
        />
      </Section>

      {banks.length > 0 && (
        <Section id="banks" title={country.homeBanks ? 'Largest banks' : 'Banking groups present'}>
          {!country.homeBanks && (
            <p className="mb-3 text-[13px] leading-snug text-muted-foreground">Headquartered outside {country.name}. The catalogue has no bank headquartered here yet.</p>
          )}
          <Card>
            {banks.map((b) => (
              <ListRow
                key={b.id}
                to={`/banks/${b.slug}`}
                leading={<LogoTile src={b.icon} name={b.name} size={36} />}
                title={b.name}
                trailing={
                  b.roles.length ? (
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {b.roles.includes('issuer') && b.roles.includes('acquirer') ? 'both' : b.roles[0]}
                    </span>
                  ) : undefined
                }
              />
            ))}
          </Card>
          <p className="mt-3 text-[13.5px]">
            <TextLink to={`/banks?country=${country.iso2}`} arrow>
              All {country.bankCount} banks
            </TextLink>
          </p>
        </Section>
      )}

      {country.peers.length > 0 && (
        <Section title="Compare with">
          <div className="flex flex-wrap gap-1.5">
            {country.peers.map((p) => (
              <Chip key={p.slug} to={`/countries/${p.slug}`}>
                {p.name}
              </Chip>
            ))}
          </div>
        </Section>
      )}

      {sources.length > 0 && (
        <Section id="sources" title="Sources">
          <ul className="space-y-2.5 text-[13.5px] leading-snug">
            {sources.slice(0, 4).map((s, i) => {
              const text = `${s.title ?? s.name ?? s.url ?? ''}${s.publisher ? ` · ${s.publisher}` : ''}`
              return (
                <li key={s.url ?? i} className="flex gap-2.5">
                  <span className="shrink-0 pt-0.5 font-mono text-[11px] text-muted-foreground">{String(i + 1).padStart(2, '0')}</span>
                  {s.url ? (
                    <a
                      href={s.url}
                      className="min-w-0 break-words text-accent"
                      onClick={(e) => {
                        e.preventDefault()
                        openExternal(s.url!)
                      }}
                    >
                      {text}
                    </a>
                  ) : (
                    <span className="min-w-0 break-words text-muted-foreground">{text}</span>
                  )}
                </li>
              )
            })}
          </ul>
          {sources.length > 4 && <MonoLabel className="mt-3 block normal-case tracking-normal">{sources.length} sources in total</MonoLabel>}
        </Section>
      )}

      <div className="mb-5 space-y-2 rounded-[4px] border border-border bg-secondary/40 p-4">
        <div className="text-[14px] font-semibold">Something out of date?</div>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          {sources.length
            ? 'Every figure on this page carries a source. Corrections are reviewed within a week.'
            : 'This page has no sourced market figures yet. Sources and corrections are reviewed within a week.'}
        </p>
        <TextLink to="/contact" arrow className="text-[13px]">
          Edit this country
        </TextLink>
      </div>

      <SourceNote />
    </Page>
  )
}
