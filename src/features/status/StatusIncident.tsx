import { useMemo } from 'react'
import { Link, useParams } from 'react-router'
import { useData } from '@/lib/data'
import { openExternal } from '@/tg/telegram'
import { NotFound } from '@/app/Shell'
import { Crumbs, Page, TextLink } from '@/ui'
import { Block, FunctionList, ShareButton, SnapshotLine, StateDot, TierChip, UtcTime } from './bits'
import { entityPath } from './model'

export default function StatusIncident() {
  const { id = '' } = useParams()
  const status = useData('status')
  const incident = status.incidents.find((i) => i.id === id)
  const children = useMemo(() => status.incidents.filter((i) => i.parentId === id), [status, id])

  if (!incident) return <NotFound />

  const parent = incident.parentId ? status.incidents.find((i) => i.id === incident.parentId) : undefined
  const provider = incident.upstreamKey ? status.providers.find((p) => p.key === incident.upstreamKey) : undefined
  const sources = Array.from(new Set(incident.sourceUrls))
  const hasFunctions = incident.affectedFunctions.some((f) => f !== 'other')

  // The sample carries the incident's own timestamps, not the text of each update.
  const timeline = [
    { at: incident.startedAt, kind: 'opened' },
    incident.lastSignalAt && incident.lastSignalAt !== incident.startedAt && incident.lastSignalAt !== incident.resolvedAt ? { at: incident.lastSignalAt, kind: 'last signal' } : null,
    incident.resolvedAt ? { at: incident.resolvedAt, kind: 'resolved' } : null,
  ].filter((t): t is { at: string; kind: string } => !!t)

  return (
    <Page>
      <Crumbs items={[{ label: 'Service status', to: '/status' }, { label: incident.title }]} />

      <header className="space-y-3.5 pt-4 pb-5">
        <div className="flex flex-wrap items-center gap-2">
          <TierChip tier={incident.tier} status={incident.status} />
          {incident.causeConfidence && <span className="font-mono text-[11px] uppercase tracking-wide text-muted-foreground">cause {incident.causeConfidence}</span>}
        </div>
        <div className="flex items-start gap-3">
          <h1 className="min-w-0 flex-1 text-[24px] font-semibold tracking-[-0.03em] leading-[1.15] text-balance">{incident.title}</h1>
          <ShareButton path={`/status/incidents/${incident.id}`} text={`${incident.title} — pay.wiki status`} />
        </div>
        <dl className="grid grid-cols-[104px_minmax(0,1fr)] gap-x-4 gap-y-1.5 font-mono text-[12px]">
          <dt className="text-muted-foreground">Started</dt>
          <dd>
            <UtcTime iso={incident.startedAt} />
          </dd>
          <dt className="text-muted-foreground">{incident.resolvedAt ? 'Resolved' : 'Last signal'}</dt>
          <dd>
            <UtcTime iso={incident.resolvedAt ?? incident.lastSignalAt} />
          </dd>
          {incident.entity && (
            <>
              <dt className="text-muted-foreground">Service</dt>
              <dd>
                <Link to={entityPath(incident.entity.kind, incident.entity.slug)} className="text-accent">
                  {incident.entity.name}
                </Link>
              </dd>
            </>
          )}
          {incident.upstreamName && !incident.entity && (
            <>
              <dt className="text-muted-foreground">Upstream</dt>
              <dd>
                {provider ? (
                  <Link to={`/status/providers/${provider.key}`} className="text-accent">
                    {incident.upstreamName}
                  </Link>
                ) : (
                  incident.upstreamName
                )}
              </dd>
            </>
          )}
          {hasFunctions && (
            <>
              <dt className="text-muted-foreground">Affected</dt>
              <dd>
                <FunctionList functions={incident.affectedFunctions} />
              </dd>
            </>
          )}
          {incident.regions.length > 0 && (
            <>
              <dt className="text-muted-foreground">Regions</dt>
              <dd>{incident.regions.join(', ')}</dd>
            </>
          )}
        </dl>
        {incident.causeText && <p className="text-[15px] leading-relaxed">{incident.causeText}</p>}
        {parent && (
          <p className="text-[14px]">
            Part of <TextLink to={`/status/incidents/${parent.id}`}>{parent.title}</TextLink>.
          </p>
        )}
        <SnapshotLine status={status} />
      </header>

      {children.length > 0 && (
        <Block label="Linked services">
          <div className="divide-y divide-border overflow-hidden rounded-[3px] border border-border bg-card">
            {children.map((child) => (
              <Link key={child.id} to={`/status/incidents/${child.id}`} className="press flex items-start gap-3 px-3 py-2.5 text-[14px] leading-snug">
                <StateDot state={child.status === 'resolved' ? 'resolved' : child.tier} className="mt-[5px]" />
                <span className="min-w-0 flex-1">
                  <span className="block">{child.title}</span>
                  <span className="mt-0.5 block font-mono text-[11px] text-muted-foreground">
                    {child.causeConfidence ?? ''} · {child.status}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </Block>
      )}

      <Block label="Timeline">
        <ol className="relative space-y-4 border-l border-border pl-5">
          {timeline.map((u) => (
            <li key={`${u.at}-${u.kind}`} className="relative">
              <span className="absolute -left-[24.5px] top-1 h-2 w-2 rounded-full bg-border" aria-hidden />
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-wide text-muted-foreground">
                <UtcTime iso={u.at} />
                <span>{u.kind}</span>
              </div>
            </li>
          ))}
        </ol>
        <p className="text-[12px] leading-relaxed text-muted-foreground">Sample data: the written updates for each step are not part of this build; the times are the incident&apos;s own.</p>
      </Block>

      {sources.length > 0 && (
        <Block label="Sources">
          <ul className="space-y-2 text-[14px]">
            {sources.map((url) => (
              <li key={url}>
                <a
                  href={url}
                  className="break-all text-accent"
                  onClick={(e) => {
                    e.preventDefault()
                    openExternal(url)
                  }}
                >
                  {url.length > 96 ? `${url.slice(0, 96)}…` : url}
                </a>
              </li>
            ))}
          </ul>
          <p className="text-[12px] leading-relaxed text-muted-foreground">
            Summaries are written by pay.wiki from the linked sources; wording is neutral unless an official source confirms the issue.
          </p>
        </Block>
      )}
    </Page>
  )
}
