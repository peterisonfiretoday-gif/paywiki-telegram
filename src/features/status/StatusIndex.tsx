import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import { useCatalog, useData } from '@/lib/data'
import { STATE_LABEL } from '@/lib/domain'
import { useListParams } from '@/lib/useListParams'
import { cx, hostname } from '@/lib/format'
import type { StatusEntity } from '@/lib/types'
import { haptic } from '@/tg/telegram'
import {
  ActiveFilters,
  Card,
  ExtLink,
  FacetSheet,
  FilterButton,
  LoadMore,
  LogoTile,
  MonoLabel,
  Page,
  PageHeader,
  SearchInput,
  Segmented,
  countActive,
  type Facet,
} from '@/ui'
import { IncidentRow, SnapshotLine, StateDot } from './bits'
import { PROVIDER_KIND_LABEL, byStartedDesc, childrenByParent, entityPath, providersOf, stateRank } from './model'

const FACET_KEYS = ['kind', 'state', 'category', 'country'] as const
const FEED_PAGE = 12
const GRID_PAGE = 24

type View = 'feed' | 'services' | 'providers'
const VIEWS: { value: View; label: string }[] = [
  { value: 'feed', label: 'Live feed' },
  { value: 'services', label: 'Monitored services' },
  { value: 'providers', label: 'Payment providers' },
]

/** Section tabs: mono labels with an accent underline, so the one filled control stays the feed switch. */
function Tabs({ value, onChange }: { value: View; onChange: (v: View) => void }) {
  return (
    <div role="tablist" aria-label="Status sections" className="-mx-4 flex gap-4 overflow-x-auto border-b border-border px-4 no-scrollbar">
      {VIEWS.map((v) => (
        <button
          key={v.value}
          type="button"
          role="tab"
          aria-selected={value === v.value}
          onClick={() => {
            if (value !== v.value) {
              haptic.select()
              onChange(v.value)
            }
          }}
          className={cx(
            '-mb-px min-h-11 shrink-0 whitespace-nowrap border-b-2 font-mono text-[11px] uppercase tracking-[0.05em]',
            value === v.value ? 'border-accent text-foreground' : 'border-transparent text-muted-foreground',
          )}
        >
          {v.label}
        </button>
      ))}
    </div>
  )
}

export default function StatusIndex() {
  const status = useData('status')
  const catalog = useCatalog()
  const { q, values, setQ, setValues, params, setParam } = useListParams(FACET_KEYS)
  const [sheet, setSheet] = useState(false)
  const [feedShown, setFeedShown] = useState(FEED_PAGE)
  const [gridShown, setGridShown] = useState(GRID_PAGE)

  const rawView = params.get('view')
  const view: View = rawView === 'services' || rawView === 'providers' ? rawView : 'feed'
  const feedMode = params.get('feed') === 'open' ? 'open' : 'all'

  const linked = useMemo(() => childrenByParent(status.incidents), [status])
  const top = useMemo(() => status.incidents.filter((i) => !i.parentId).sort(byStartedDesc), [status])
  const open = useMemo(() => top.filter((i) => i.status !== 'resolved'), [top])
  const feed = feedMode === 'open' ? open : top
  const providers = useMemo(() => providersOf(status), [status])

  const countryName = (code: string) => catalog.countryByIso2.get(code)?.name ?? code

  const facets = useMemo<Facet[]>(() => {
    const count = <T,>(items: T[], key: (item: T) => string | null) => {
      const out = new Map<string, number>()
      for (const it of items) {
        const k = key(it)
        if (k) out.set(k, (out.get(k) ?? 0) + 1)
      }
      return out
    }
    const pool = status.entities
    const kinds = count(pool, (e) => e.kind)
    const states = count(pool, (e) => e.state)
    const categories = count(pool, (e) => e.category)
    const countries = count(pool, (e) => e.country)
    return [
      {
        key: 'kind',
        label: 'Type',
        single: true,
        options: [
          { value: 'bank', label: 'Banks', count: kinds.get('bank') ?? 0 },
          { value: 'method', label: 'Payment methods', count: kinds.get('method') ?? 0 },
        ],
      },
      {
        key: 'state',
        label: 'Status',
        options: [...states]
          .sort((a, b) => stateRank(b[0] as StatusEntity['state']) - stateRank(a[0] as StatusEntity['state']))
          .map(([value, n]) => ({ value, label: STATE_LABEL[value as StatusEntity['state']], count: n })),
      },
      { key: 'category', label: 'Method type', options: [...categories].sort((a, b) => a[0].localeCompare(b[0])).map(([value, n]) => ({ value, label: value, count: n })) },
      {
        key: 'country',
        label: 'Country',
        options: [...countries].map(([value, n]) => ({ value, label: countryName(value), count: n })).sort((a, b) => a.label.localeCompare(b.label)),
      },
    ]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, catalog])

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const want = (k: string) => values[k] ?? []
    return status.entities
      .filter(
        (e) =>
          (!want('kind').length || want('kind').includes(e.kind)) &&
          (!want('state').length || want('state').includes(e.state)) &&
          (!want('category').length || (!!e.category && want('category').includes(e.category))) &&
          (!want('country').length || (!!e.country && want('country').includes(e.country))) &&
          (!needle || e.name.toLowerCase().includes(needle)),
      )
      .sort((a, b) => stateRank(b.state) - stateRank(a.state) || a.name.localeCompare(b.name))
  }, [status, q, values])
  const issues = rows.filter((r) => r.state !== 'ok' && r.state !== 'unknown').length
  const active = countActive(values)

  return (
    <Page>
      <PageHeader
        title="Service status"
        intro="Incidents affecting the banks and payment methods on pay.wiki, from their own status pages, upstream providers, reachability checks and user reports. When one upstream failure takes several services down, it shows as one incident with the affected services linked."
      >
        <p className="font-mono text-[12px] leading-relaxed text-muted-foreground">
          {open.length === 0 ? 'No open incidents.' : `${open.length} open ${open.length === 1 ? 'incident' : 'incidents'}.`} Times are UTC.{' '}
          <ExtLink href="https://pay.wiki/status/feed.xml" className="border-0">
            RSS
          </ExtLink>
        </p>
        <SnapshotLine status={status} />
      </PageHeader>

      <div className="sticky z-30 -mx-4 bg-background/95 px-4 backdrop-blur-sm" style={{ top: 'calc(var(--header-h) + var(--safe-top))' }}>
        <Tabs
          value={view}
          onChange={(v) => {
            setParam('view', v === 'feed' ? null : v)
            window.scrollTo({ top: 0 })
          }}
        />
      </div>

      {view === 'feed' && (
        <section className="pt-4" aria-label="Live feed">
          <div className="mb-3 flex items-center justify-between gap-3">
            <Segmented
              ariaLabel="Incidents"
              value={feedMode}
              onChange={(v) => {
                setParam('feed', v === 'open' ? 'open' : null)
                setFeedShown(FEED_PAGE)
              }}
              options={[
                { value: 'all', label: `All ${top.length}` },
                { value: 'open', label: `Open ${open.length}` },
              ]}
            />
          </div>
          {feed.length === 0 ? (
            <p className="py-6 text-[14px] text-muted-foreground">{feedMode === 'open' ? 'No open incidents.' : 'No incidents recorded yet.'}</p>
          ) : (
            <Card>
              {feed.slice(0, feedShown).map((incident) => (
                <IncidentRow key={incident.id} incident={incident} linked={linked.get(incident.id) ?? []} />
              ))}
            </Card>
          )}
          <LoadMore shown={Math.min(feedShown, feed.length)} total={feed.length} onMore={() => setFeedShown((n) => n + FEED_PAGE)} />
        </section>
      )}

      {view === 'services' && (
        <section className="space-y-3 pt-4" aria-label="Monitored services">
          <SearchInput
            value={q}
            onChange={(v) => {
              setQ(v)
              setGridShown(GRID_PAGE)
            }}
            placeholder={`Filter ${status.entities.length} services`}
          />
          <div className="flex items-center justify-between gap-3">
            <FilterButton active={active} onClick={() => setSheet(true)} />
            <span className="font-mono text-[12px] text-muted-foreground">
              {rows.length} monitored · {issues} with issues
            </span>
          </div>
          <ActiveFilters facets={facets} values={values} onChange={setValues} />
          {rows.length === 0 ? (
            <p className="py-4 text-[14px] text-muted-foreground">Nothing monitored matches these filters.</p>
          ) : (
            <Card>
              {rows.slice(0, gridShown).map((e) => (
                <Link key={e.id} to={entityPath(e.kind, e.slug)} className="press flex items-center gap-3 px-3 py-2.5">
                  <LogoTile src={e.icon} name={e.name} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium leading-snug">{e.name}</span>
                    <span className="mt-0.5 block truncate font-mono text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
                      {[e.kind === 'bank' ? 'Bank' : e.category, e.country].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5 font-mono text-[11px] uppercase tracking-wide text-muted-foreground">
                    <StateDot state={e.state} />
                    {e.state !== 'ok' && <span className="text-foreground">{STATE_LABEL[e.state]}</span>}
                    <span className="sr-only">{STATE_LABEL[e.state]}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/70" aria-hidden />
                </Link>
              ))}
            </Card>
          )}
          <LoadMore shown={Math.min(gridShown, rows.length)} total={rows.length} onMore={() => setGridShown((n) => n + GRID_PAGE)} />
          <p className="text-[12px] leading-relaxed text-muted-foreground">
            Only services with a usable signal source appear here. Confirmed means the service&apos;s own status page says so; likely means two independent signals agree; possible is a single signal.
          </p>
          <FacetSheet
            open={sheet}
            onClose={() => setSheet(false)}
            facets={facets}
            values={values}
            onChange={(v) => {
              setValues(v)
              setGridShown(GRID_PAGE)
            }}
            resultCount={rows.length}
            noun="services"
          />
        </section>
      )}

      {view === 'providers' && (
        <section id="providers" className="space-y-3 pt-4" aria-label="Payment providers">
          <MonoLabel className="sr-only">Payment providers</MonoLabel>
          <Card>
            {providers.map((p) => (
              <Link key={p.key} to={`/status/providers/${p.key}`} className="press flex items-center gap-3 px-3 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold leading-snug">{p.name}</span>
                  <span className="mt-0.5 block font-mono text-[11px] text-muted-foreground">
                    {PROVIDER_KIND_LABEL[p.kind] ?? p.kind}
                    {p.monitored ? '' : ' · not monitored'}
                  </span>
                  {p.statusUrl && <span className="mt-0.5 block truncate font-mono text-[11px] text-muted-foreground/80">{hostname(p.statusUrl)}</span>}
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/70" aria-hidden />
              </Link>
            ))}
          </Card>
          <p className="text-[12px] leading-relaxed text-muted-foreground">
            Read from each provider&apos;s own status page. When a bank or method on pay.wiki depends on one, its incidents can be linked as a suspected cause.
          </p>
        </section>
      )}
    </Page>
  )
}
