import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useData } from '@/lib/data'
import type { EntityState, Incident } from '@/lib/types'
import { utcStamp } from '@/lib/format'
import { NotFound } from '@/app/Shell'
import { Crumbs, ExtLink, LoadMore, Page } from '@/ui'
import { Block, Faq, HistoryStrip, IncidentLine, Lines, SampleHistoryNote, ShareButton, SnapshotLine, StateChip, UptimeGrid } from './bits'
import { PROVIDER_KIND_LABEL, providersOf, upstreamIncidents, uptimeWindows, type Provider } from './model'

/** Worst open incident decides the state; a monitored provider with none is operational. */
function providerState(p: Provider, open: Incident[]): EntityState {
  if (!p.monitored) return 'unknown'
  if (open.some((i) => i.tier === 'confirmed')) return 'confirmed'
  if (open.some((i) => i.tier === 'likely')) return 'likely'
  if (open.length) return 'possible'
  return 'ok'
}

function answer(p: Provider, state: EntityState, open: Incident[], started: boolean): string {
  if (p.monitored && !started) return `pay.wiki starts reading ${p.name}'s status page on ${p.monitoredSince}. Until then, check ${p.name}'s own status page.`
  if (!p.monitored) return `pay.wiki does not monitor ${p.name} yet. ${p.gap ?? ''} Check ${p.name}'s own status page.`.trim()
  if (state === 'ok') return `No. ${p.name}'s own status page lists no open incident.`
  const list = open.map((i) => i.title.replace(`${p.name}: `, '')).join('; ')
  return `${p.name} reports ${open.length === 1 ? 'an open incident' : `${open.length} open incidents`}: ${list}. Incidents often affect one product or region.`
}

export default function StatusProvider() {
  const { key = '' } = useParams()
  const status = useData('status')
  const providers = useMemo(() => providersOf(status), [status])
  const p = providers.find((x) => x.key === key)
  const incidents = useMemo(() => (p?.monitored ? upstreamIncidents(status, key) : []), [status, key, p])
  const [shown, setShown] = useState(6)

  if (!p) return <NotFound />

  // "Now" is the moment of the snapshot, so the page reads as it did then.
  const now = Date.parse(status.asOf)
  const open = incidents.filter((i) => i.status !== 'resolved')
  const monitoredSince = p.monitoredSince ? Date.parse(`${p.monitoredSince}T00:00:00Z`) : null
  const started = monitoredSince == null || now >= monitoredSince
  const state = started ? providerState(p, open) : 'unknown'
  const uptime = uptimeWindows(incidents, now, monitoredSince)
  const text = answer(p, state, open, started)
  const faq = [
    { q: `Is ${p.name} down right now?`, a: text },
    {
      q: `How does pay.wiki check ${p.name}?`,
      a: p.monitored
        ? `It reads ${p.name}'s official status page every few minutes and mirrors each incident ${p.name} posts there. pay.wiki adds no incidents of its own for ${p.name}.`
        : `It cannot yet: ${p.gap ?? 'no readable feed is available.'}`,
    },
    { q: `Which services on pay.wiki depend on ${p.name}?`, a: 'None recorded yet.' },
  ]

  return (
    <Page>
      <Crumbs items={[{ label: 'Service status', to: '/status' }, { label: 'Payment providers', to: '/status?view=providers' }, { label: p.name }]} />

      <header className="space-y-3.5 pt-4 pb-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <StateChip state={state} />
          <span className="font-mono text-[12px] text-muted-foreground">{PROVIDER_KIND_LABEL[p.kind] ?? p.kind}</span>
        </div>
        <div className="flex items-start gap-3">
          <h1 className="min-w-0 flex-1 text-[26px] font-semibold tracking-[-0.03em] leading-[1.1] text-balance">{p.name}</h1>
          <ShareButton path={`/status/providers/${p.key}`} text={`Is ${p.name} down? — pay.wiki status`} />
        </div>
        <p className="text-[15px] leading-relaxed">{text}</p>
        <SnapshotLine status={status} />
      </header>

      <Block label="Source">
        {p.statusUrl ? (
          <ExtLink href={p.statusUrl} className="break-all text-[14px]">
            {p.statusUrl.replace(/^https?:\/\//, '')}
          </ExtLink>
        ) : (
          <p className="text-[13px] text-muted-foreground">No public status page known.</p>
        )}
        {!p.monitored && <p className="text-[12px] leading-relaxed text-muted-foreground">{p.gap}</p>}
      </Block>

      {p.monitored && (
        <Block label="Last 90 days">
          <HistoryStrip incidents={incidents} now={now} />
          <UptimeGrid windows={uptime} />
          <p className="text-[12px] leading-relaxed text-muted-foreground">
            Share of time with no incident open on {p.name}&apos;s status page. Most incidents affect one product or region, so this is not the share of time {p.name} was down.
            {monitoredSince != null && uptime.some((w) => w.percent == null) && (
              <> Monitoring began {utcStamp(new Date(monitoredSince).toISOString()).slice(0, 10)}, so longer windows have no figure yet.</>
            )}
          </p>
          <SampleHistoryNote status={status} />
          {incidents.length > 0 && (
            <>
              <Lines>
                {incidents.slice(0, shown).map((i) => (
                  <IncidentLine key={i.id} incident={i} />
                ))}
              </Lines>
              <LoadMore shown={Math.min(shown, incidents.length)} total={incidents.length} onMore={() => setShown((n) => n + 12)} />
            </>
          )}
        </Block>
      )}

      <Block label={`Services on pay.wiki that depend on ${p.name}`}>
        <p className="text-[14px] text-muted-foreground">None recorded yet.</p>
        <p className="text-[12px] leading-relaxed text-muted-foreground">
          Confirmed dependencies cite a public source; inferred ones are assumptions from the service&apos;s market and type.
        </p>
        <p className="text-[12px] leading-relaxed text-muted-foreground">Sample data: dependency records are not part of this build.</p>
      </Block>

      <Faq items={faq} />

      <Block label="Other providers">
        <ul className="space-y-1 text-[14px]">
          {providers
            .filter((o) => o.key !== p.key)
            .map((o) => (
              <li key={o.key} className="flex min-h-9 items-center">
                <Link to={`/status/providers/${o.key}`} className="text-accent">
                  {o.name}
                </Link>
                {!o.monitored && <span className="ml-2 font-mono text-[11px] text-muted-foreground">not monitored</span>}
              </li>
            ))}
        </ul>
      </Block>
    </Page>
  )
}
