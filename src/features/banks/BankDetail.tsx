import { useMemo } from 'react'
import { Link, useParams } from 'react-router'
import { Share2 } from 'lucide-react'
import { useCatalog, useData } from '@/lib/data'
import { STATE_LABEL, monitoredFor } from '@/lib/domain'
import { assetsUsdBn } from '@/lib/format'
import type { Country, Method } from '@/lib/types'
import { haptic, share } from '@/tg/telegram'
import { NotFound } from '@/app/Shell'
import {
  Card,
  Crumbs,
  ExtLink,
  Flag,
  FollowButton,
  KeyValue,
  ListRow,
  LogoTile,
  MethodRow,
  Page,
  Section,
  SourceNote,
  StatStrip,
  StatusChip,
  TextLink,
  toast,
} from '@/ui'

const REACH_LIMIT = 12

export default function BankDetail() {
  const { slug = '' } = useParams()
  const catalog = useCatalog()
  const status = useData('status')
  const bank = catalog.bankBySlug.get(slug) ?? catalog.bankById.get(slug)

  const methods = useMemo(() => (bank ? bank.methodIds.map((id) => catalog.methodById.get(id)).filter((m): m is Method => !!m) : []), [bank, catalog])
  const markets = useMemo(() => {
    if (!bank) return []
    const codes = bank.countries.length ? bank.countries : bank.countryCode ? [bank.countryCode] : []
    return [...new Set(codes.map((c) => c.toUpperCase()))].map((iso2) => ({ iso2, country: catalog.countryByIso2.get(iso2) as Country | undefined }))
  }, [bank, catalog])

  if (!bank) return <NotFound />

  const monitored = monitoredFor(status, 'bank', bank.slug)
  const role = bank.roleLabel || '—'
  const dash = (v: string | number | null | undefined) => (v == null || v === '' ? '—' : String(v))

  return (
    <Page>
      <Crumbs items={[{ label: 'Banks', to: '/banks' }, { label: bank.name }]} />

      <header className="pt-4 pb-4">
        <div className="flex items-start gap-3.5">
          <LogoTile src={bank.icon} name={bank.name} size={64} />
          <div className="min-w-0 flex-1">
            <h1 className="text-[26px] font-semibold tracking-[-0.03em] leading-[1.1] text-balance">{bank.name}</h1>
            {bank.headquarters && <p className="mt-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground leading-relaxed">{bank.headquarters}</p>}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {monitored && (
            <Link to={`/status/bank/${monitored.slug}`}>
              <StatusChip tone={monitored.state === 'ok' ? 'neutral' : 'accent'}>
                <span className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full ${monitored.state === 'ok' ? 'bg-accent' : 'bg-destructive'}`} />
                {STATE_LABEL[monitored.state]}
              </StatusChip>
            </Link>
          )}
          {bank.swiftCode && <StatusChip className="font-mono">{bank.swiftCode}</StatusChip>}
          <StatusChip className="capitalize">{role}</StatusChip>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <FollowButton kind="banks" id={bank.id} name={bank.name} href={`/banks/${bank.slug}`} />
          <button
            type="button"
            aria-label="Share"
            className="ml-auto flex h-10 w-10 items-center justify-center rounded-[3px] border border-border text-foreground/80 active:bg-secondary"
            onClick={async () => {
              haptic.tap()
              const r = await share(`/banks/${bank.slug}`, `${bank.name} on pay.wiki`)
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
          { label: 'Founded', value: dash(bank.foundedYear) },
          { label: 'Assets', value: assetsUsdBn(bank.totalAssetsUsdBn) },
          { label: 'BIC', value: <span className="font-mono text-[17px] tracking-normal">{dash(bank.swiftCode)}</span> },
          { label: 'Markets', value: dash(markets.length || null) },
        ]}
      />

      <Section title="About" className="border-t-0">
        <p className="font-serif text-[16px] leading-[1.6] text-foreground/85">{bank.description?.trim() || 'Description pending.'}</p>
        {(bank.website || bank.sourceUrl) && (
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[14px]">
            {bank.website && <ExtLink href={bank.website}>Official site</ExtLink>}
            {bank.sourceUrl && <ExtLink href={bank.sourceUrl}>Source</ExtLink>}
          </div>
        )}
      </Section>

      <Section
        title="Methods issued"
        action={methods.length > 3 ? <TextLink to={`/payment-methods?bank=${bank.id}`} arrow>All {methods.length} methods</TextLink> : undefined}
      >
        {methods.length === 0 ? (
          <p className="font-mono text-[13px] text-muted-foreground">No linked methods yet.</p>
        ) : (
          <Card>
            {methods.slice(0, 3).map((m) => (
              <MethodRow key={m.id} method={m} />
            ))}
          </Card>
        )}
      </Section>

      <Section title="Reach" label={markets.length ? 'Market · Role · Methods' : undefined}>
        {markets.length === 0 ? (
          <p className="font-mono text-[13px] text-muted-foreground">No markets listed.</p>
        ) : (
          <Card>
            {markets.slice(0, REACH_LIMIT).map(({ iso2, country }) => (
              <ListRow
                key={iso2}
                to={country ? `/countries/${country.slug}` : undefined}
                leading={<Flag iso2={iso2} size={26} />}
                title={country?.name ?? iso2}
                meta={<span className="capitalize">{role}</span>}
                trailing={<span className="font-mono text-[12px] text-muted-foreground">{methods.length || '—'}</span>}
              />
            ))}
          </Card>
        )}
      </Section>

      <Section title="At a glance">
        <KeyValue
          rows={[
            { label: 'Founded', value: <span className="font-mono text-[13px]">{dash(bank.foundedYear)}</span> },
            { label: 'Headquarters', value: dash(bank.headquarters) },
            { label: 'Assets', value: <span className="font-mono text-[13px]">{assetsUsdBn(bank.totalAssetsUsdBn)}</span> },
            { label: 'BIC', value: <span className="font-mono text-[13px]">{dash(bank.swiftCode)}</span> },
            { label: 'Parent', value: dash(bank.parentGroup) },
            { label: 'Status', value: <span className="capitalize">{bank.regulatoryStatus ? bank.regulatoryStatus.replace(/_/g, ' ') : '—'}</span> },
            { label: 'Role', value: <span className="capitalize">{role}</span> },
            { label: 'Data as of', value: bank.totalAssetsUsdBn != null && bank.dataAsOf ? <span className="font-mono text-[13px]">{bank.dataAsOf}</span> : null },
          ]}
        />
      </Section>

      <SourceNote logos />
    </Page>
  )
}
