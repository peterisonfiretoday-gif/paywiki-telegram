import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Share2 } from 'lucide-react'
import { useCatalog, useData } from '@/lib/data'
import { STATE_LABEL, monitoredFor, typeLabel } from '@/lib/domain'
import { selfTermsForMethod } from '@/lib/glossaryLink'
import { compact, isoDate } from '@/lib/format'
import type { Bank, Method } from '@/lib/types'
import { haptic, share, useBottomActions } from '@/tg/telegram'
import { NotFound } from '@/app/Shell'
import {
  AddToCartButton,
  BankRow,
  Card,
  CountryChips,
  Crumbs,
  ExtLink,
  FollowButton,
  GlossaryProse,
  KeyValue,
  LogoTile,
  MonoLabel,
  NewsRow,
  Note,
  Page,
  Section,
  SourceNote,
  Sources,
  StatStrip,
  StatusChip,
  TextLink,
  toast,
  ListRow,
} from '@/ui'

function Currencies({ codes }: { codes: string[] }) {
  const [all, setAll] = useState(false)
  if (!codes.length) return null
  const shown = all ? codes : codes.slice(0, 6)
  return (
    <span>
      {shown.map((c, i) => (
        <span key={c}>
          {i > 0 && ', '}
          <Link to={`/currencies/${c}`} className="font-mono text-[13px] text-accent">
            {c}
          </Link>
        </span>
      ))}
      {codes.length > 6 && (
        <button type="button" className="ml-1.5 text-[13px] text-muted-foreground underline decoration-dotted" onClick={() => setAll((v) => !v)}>
          {all ? 'less' : `+${codes.length - 6} more`}
        </button>
      )}
    </span>
  )
}

export default function MethodDetail() {
  const { slug = '' } = useParams()
  const catalog = useCatalog()
  const status = useData('status')
  const news = useData('news')
  const navigate = useNavigate()
  const method = catalog.methodBySlug.get(slug)

  const monitored = method ? monitoredFor(status, 'method', method.slug) : null
  const methodNews = useMemo(() => (method ? news.filter((n) => n.methodIds.includes(method.id)).slice(0, 4) : []), [news, method])
  const banks = useMemo(() => (method ? method.bankIds.map((id) => catalog.bankById.get(id)).filter((b): b is Bank => !!b) : []), [method, catalog])
  const related = useMemo(() => (method ? method.related.map((s) => catalog.methodBySlug.get(s)).filter((m): m is Method => !!m).slice(0, 3) : []), [method, catalog])
  const exclude = useMemo(() => selfTermsForMethod(slug), [slug])

  const canRequestFlow = !!method && method.orderable && !!method.flow
  useBottomActions(canRequestFlow ? { text: 'Request this flow', onClick: () => navigate(`/flows?method=${method!.id}`) } : null)

  if (!method) return <NotFound />

  const metaLine = [method.category, typeLabel(method.type), method.region].filter(Boolean)

  return (
    <Page>
      <Crumbs items={[{ label: 'Methods', to: '/payment-methods' }, { label: method.name }]} />

      <header className="pt-4 pb-4">
        <div className="flex items-start gap-3.5">
          <LogoTile src={method.icon} name={method.name} size={64} />
          <div className="min-w-0 flex-1">
            <h1 className="text-[26px] font-semibold tracking-[-0.03em] leading-[1.1] text-balance">{method.name}</h1>
            {method.rebrandedFrom && <p className="mt-0.5 text-[13.5px] text-muted-foreground">Rebranded from {method.rebrandedFrom}</p>}
            <p className="mt-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground leading-relaxed">{metaLine.join(' · ')}</p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {method.discontinued ? (
            <StatusChip tone="solid">Discontinued</StatusChip>
          ) : monitored ? (
            <Link to={`/status/method/${monitored.slug}`}>
              <StatusChip tone={monitored.state === 'ok' ? 'neutral' : 'accent'}>
                <span className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full ${monitored.state === 'ok' ? 'bg-accent' : 'bg-destructive'}`} />
                {STATE_LABEL[monitored.state]}
              </StatusChip>
            </Link>
          ) : (
            method.statusLabel !== 'Active' && <StatusChip>{method.statusLabel}</StatusChip>
          )}
          {method.review && <StatusChip>{method.review}</StatusChip>}
          <span className="font-mono text-[11px] text-muted-foreground">
            Revised {isoDate(method.updatedAt)} · {method.sources.length} {method.sources.length === 1 ? 'source' : 'sources'}
          </span>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <FollowButton kind="methods" id={method.id} name={method.name} href={`/payment-methods/${method.slug}`} />
          <AddToCartButton method={method} catalog={catalog} />
          <button
            type="button"
            aria-label="Share"
            className="ml-auto flex h-10 w-10 items-center justify-center rounded-[3px] border border-border text-foreground/80 active:bg-secondary"
            onClick={async () => {
              haptic.tap()
              const r = await share(`/payment-methods/${method.slug}`, `${method.name} on pay.wiki`)
              if (r === 'copied') toast('Link copied')
            }}
          >
            <Share2 className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </header>

      {method.discontinued && (
        <Note className="mb-4">
          This payment method is no longer available.
          {method.lifecycleEvent && <> {method.lifecycleEvent}</>}
          {method.successor && (
            <>
              {' '}
              Replaced by <TextLink to={`/payment-methods/${method.successor.slug}`}>{method.successor.name}</TextLink>.
            </>
          )}
        </Note>
      )}

      <StatStrip
        className="mb-1"
        stats={[
          { label: method.customersUnit ? 'Customers' : 'Customers', value: method.customers != null ? compact(method.customers) : null, hint: method.customersUnit },
          { label: 'Monthly active', value: method.mau != null ? compact(method.mau) : null },
          { label: 'Countries', value: method.iso2.length || null, hint: method.iso2.length ? <a href="#countries" onClick={(e) => { e.preventDefault(); document.getElementById('countries')?.scrollIntoView({ behavior: 'smooth' }) }} className="text-accent">See the list ↓</a> : null },
          { label: 'Currencies', value: method.currencies.length || null },
          { label: 'Sources', value: method.sources.length || null },
        ]}
      />

      <Section title="About" className="border-t-0">
        <GlossaryProse text={method.description} exclude={exclude} />
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[14px]">
          {method.website && <ExtLink href={method.website}>Official site</ExtLink>}
          {method.compare.map((c) => (
            <TextLink key={c.slug} to={`/compare/${c.slug}`} arrow>
              Compare with {c.otherName}
            </TextLink>
          ))}
        </div>
      </Section>

      <Section id="countries" title="Countries" label={method.iso2.length ? `${method.iso2.length} listed` : undefined}>
        {method.iso2.length ? <CountryChips codes={method.iso2} catalog={catalog} /> : <p className="text-[14px] text-muted-foreground">No country coverage listed yet.</p>}
      </Section>

      {banks.length > 0 && (
        <Section title="Supporting banks" action={banks.length > 6 ? <TextLink to={`/banks?method=${method.id}`} arrow>All {banks.length} banks</TextLink> : undefined}>
          <Card>
            {banks.slice(0, 6).map((b) => (
              <BankRow key={b.id} bank={b} catalog={catalog} />
            ))}
          </Card>
        </Section>
      )}

      {methodNews.length > 0 && (
        <Section title="News">
          <Card>
            {methodNews.map((n) => (
              <NewsRow key={n.id} item={n} />
            ))}
          </Card>
        </Section>
      )}

      {related.length > 0 && (
        <Section title="Related methods">
          <Card>
            {related.map((m) => (
              <ListRow
                key={m.id}
                to={`/payment-methods/${m.slug}`}
                leading={<LogoTile src={m.icon} name={m.name} />}
                title={m.name}
                meta={`${typeLabel(m.type)} · ${m.iso2.length} ${m.iso2.length === 1 ? 'country' : 'countries'}`}
              />
            ))}
          </Card>
        </Section>
      )}

      <Section title="At a glance">
        <KeyValue
          rows={[
            { label: 'Category', value: method.category },
            { label: 'Lifecycle', value: method.statusLabel },
            { label: 'Classification', value: method.review },
            {
              label: 'Successor',
              value: method.successor ? <TextLink to={`/payment-methods/${method.successor.slug}`}>{method.successor.name}</TextLink> : method.successorText,
            },
            { label: 'Currencies', value: method.currencies.length ? <Currencies codes={method.currencies} /> : null },
            { label: 'Type', value: typeLabel(method.type) },
            { label: 'Region', value: method.region },
          ]}
        />
      </Section>

      {method.supportContacts && (method.supportContacts.business || method.supportContacts.technical) && (
        <Section title="Support contacts">
          <KeyValue
            rows={[
              { label: 'Business', value: method.supportContacts.business ? <TextLink to={`mailto:${method.supportContacts.business}`}>{method.supportContacts.business}</TextLink> : null },
              { label: 'Technical', value: method.supportContacts.technical ? <TextLink to={`mailto:${method.supportContacts.technical}`}>{method.supportContacts.technical}</TextLink> : null },
            ]}
          />
        </Section>
      )}

      {method.sources.length > 0 && (
        <Section title="Sources">
          <Sources items={method.sources} />
        </Section>
      )}

      <MonoLabel className="sr-only">Notes</MonoLabel>
      <SourceNote logos />
    </Page>
  )
}
