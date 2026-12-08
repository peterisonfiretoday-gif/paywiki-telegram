import { type ReactNode, useState } from 'react'
import { Link } from 'react-router'
import { ChevronDown, Share2 } from 'lucide-react'
import type { EntityState, Incident, StatusData } from '@/lib/types'
import { INCIDENT_STATUS_LABEL, STATE_LABEL, TIER_LABEL } from '@/lib/domain'
import { cx, utcStamp } from '@/lib/format'
import { haptic, share } from '@/tg/telegram'
import { MonoLabel, toast } from '@/ui'
import {
  FUNCTION_LABELS,
  entityPath,
  formatUptime,
  historyCells,
  sampleStart,
  stateDotClass,
  tierChipClass,
  type Tier,
  type UptimeWindow,
} from './model'

export function StateDot({ state, className }: { state: EntityState | Tier | 'resolved'; className?: string }) {
  return <span aria-hidden className={cx('inline-block h-2.5 w-2.5 shrink-0 rounded-full', stateDotClass(state), className)} />
}

export function TierChip({ tier, status }: { tier: Tier; status: Incident['status'] }) {
  return (
    <span className={cx('inline-flex shrink-0 items-center gap-1.5 rounded-[3px] border px-2 py-0.5 font-mono text-[11px] uppercase tracking-wide', tierChipClass(tier, status))}>
      <StateDot state={status === 'resolved' ? 'resolved' : tier} className="h-1.5 w-1.5" />
      {status === 'resolved' ? INCIDENT_STATUS_LABEL.resolved : `${TIER_LABEL[tier]}${status === 'monitoring' ? ' · monitoring' : ''}`}
    </span>
  )
}

export function StateChip({ state }: { state: EntityState }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-[3px] border border-border px-2 py-0.5 font-mono text-[11px] uppercase tracking-wide text-foreground">
      <StateDot state={state} className="h-1.5 w-1.5" />
      {STATE_LABEL[state]}
    </span>
  )
}

export function functionText(functions: readonly string[]): string {
  return functions
    .filter((f) => f !== 'other')
    .map((f) => FUNCTION_LABELS[f] ?? f)
    .join(' · ')
}

export function FunctionList({ functions }: { functions: readonly string[] }) {
  const text = functionText(functions)
  if (!text) return null
  return <span className="font-mono text-[12px] text-muted-foreground">{text}</span>
}

/** UTC in the text, the reader's local time as the title. */
export function UtcTime({ iso, className }: { iso: string | null | undefined; className?: string }) {
  if (!iso) return <span className={className}>—</span>
  const d = new Date(iso)
  const local = Number.isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
  return (
    <time dateTime={iso} title={local ? `${local} (local time)` : undefined} className={className}>
      {utcStamp(iso)}
    </time>
  )
}

/** The quiet line that says this is a frozen picture, in place of the site's "Live" indicator. */
export function SnapshotLine({ status, className }: { status: StatusData; className?: string }) {
  return (
    <p className={cx('flex items-center gap-2 font-mono text-[11px] uppercase tracking-wide text-muted-foreground', className)}>
      <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-border" aria-hidden />
      Sample snapshot · as of {utcStamp(status.asOf)}
    </p>
  )
}

/** One incident in the feed: chip, time, title, the service it hit, and the services linked to it. */
export function IncidentRow({ incident, linked }: { incident: Incident; linked: Incident[] }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex flex-col gap-1.5 px-3 py-3.5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <TierChip tier={incident.tier} status={incident.status} />
        <UtcTime iso={incident.startedAt} className="font-mono text-[12px] text-muted-foreground" />
        {incident.causeConfidence && <span className="font-mono text-[11px] text-muted-foreground">cause {incident.causeConfidence}</span>}
      </div>
      <Link to={`/status/incidents/${incident.id}`} className="text-[15px] font-semibold leading-snug active:text-accent">
        {incident.title}
      </Link>
      {(incident.entity || incident.affectedFunctions.some((f) => f !== 'other') || incident.regions.length > 0) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {incident.entity && (
            <Link to={entityPath(incident.entity.kind, incident.entity.slug)} className="font-mono text-[12px] text-accent">
              {incident.entity.name}
            </Link>
          )}
          <FunctionList functions={incident.affectedFunctions} />
          {incident.regions.length > 0 && <span className="font-mono text-[12px] text-muted-foreground">{incident.regions.join(', ')}</span>}
        </div>
      )}
      {!incident.entityId && incident.upstreamKey && linked.length === 0 && (
        <span className="font-mono text-[12px] text-muted-foreground">No covered service affected so far.</span>
      )}
      {linked.length > 0 && (
        <div className="mt-0.5">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => {
              haptic.tap()
              setOpen((v) => !v)
            }}
            className="inline-flex min-h-9 items-center gap-1 font-mono text-[12px] text-muted-foreground active:text-accent"
          >
            <ChevronDown className={cx('h-4 w-4 transition-transform', open && 'rotate-180')} aria-hidden />
            {linked.length} linked {linked.length === 1 ? 'service' : 'services'}
          </button>
          {open && (
            <ul className="mt-1 space-y-2 border-l border-border pl-3">
              {linked.map((child) => (
                <li key={child.id} className="flex items-start gap-2 text-[13px] leading-snug">
                  <StateDot state={child.status === 'resolved' ? 'resolved' : child.tier} className="mt-1" />
                  <Link to={`/status/incidents/${child.id}`} className="min-w-0 flex-1 active:text-accent">
                    {child.title}
                  </Link>
                  <span className="shrink-0 font-mono text-[11px] text-muted-foreground">{child.status}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

/** Compact incident line for the lists on entity and provider pages. */
export function IncidentLine({ incident }: { incident: Incident }) {
  return (
    <Link to={`/status/incidents/${incident.id}`} className="press flex items-start gap-3 px-3 py-2.5 text-[14px] leading-snug">
      <StateDot state={incident.status === 'resolved' ? 'resolved' : incident.tier} className="mt-[5px]" />
      <span className="min-w-0 flex-1">
        <span className="block">{incident.title}</span>
        <UtcTime iso={incident.startedAt} className="mt-0.5 block font-mono text-[12px] text-muted-foreground" />
      </span>
    </Link>
  )
}

/** 90 days, one cell each, coloured by the worst incident tier that touched the day. */
export function HistoryStrip({ incidents, now, days = 90 }: { incidents: Incident[]; now: number; days?: number }) {
  const cells = historyCells(incidents, now, days)
  const bad = cells.filter((c) => c !== 'ok').length
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[repeat(30,minmax(0,1fr))] gap-px" role="img" aria-label={`Last ${days} days, ${bad} with an incident`}>
        {cells.map((c, i) => (
          <span key={i} className={cx('h-5 rounded-[1px]', c === 'ok' ? 'bg-accent/30' : stateDotClass(c))} title={c === 'ok' ? 'No incident' : `${c} incident`} />
        ))}
      </div>
      <p className="font-mono text-[12px] text-muted-foreground">
        Last {days} days: {bad === 0 ? 'no incidents' : `${bad} ${bad === 1 ? 'day' : 'days'} with an incident`}
      </p>
    </div>
  )
}

export function UptimeGrid({ windows }: { windows: UptimeWindow[] }) {
  return (
    <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-[3px] border border-border bg-border">
      {windows.map((w) => (
        <div key={w.days} className="bg-background px-3 py-2.5">
          <dt className="font-mono text-[10.5px] uppercase tracking-wide text-muted-foreground leading-tight">Incident-free {w.days} d</dt>
          <dd className="mt-1 font-mono text-[18px] font-semibold">{w.percent == null ? '—' : formatUptime(w.percent)}</dd>
        </div>
      ))}
    </dl>
  )
}

/** What the bundled sample can and cannot show for the 90-day history. */
export function SampleHistoryNote({ status }: { status: StatusData }) {
  const first = sampleStart(status)
  return (
    <p className="text-[12px] leading-relaxed text-muted-foreground">
      Sample data: this build holds the {status.incidents.length} most recent incidents{first ? ` (from ${first.slice(0, 10)})` : ''}, so earlier days show as clear.
    </p>
  )
}

/** A block under a mono label, the page rhythm of the site's status pages. */
export function Block({ label, children, id }: { label: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="space-y-3 border-t border-border py-5 scroll-mt-16">
      <MonoLabel className="block">{label}</MonoLabel>
      {children}
    </section>
  )
}

export function Faq({ items }: { items: { q: string; a: string }[] }) {
  return (
    <Block label="Questions">
      <div className="space-y-4">
        {items.map((f) => (
          <div key={f.q} className="space-y-1.5">
            <h2 className="text-[16px] font-semibold leading-snug">{f.q}</h2>
            <p className="text-[14px] leading-relaxed text-foreground/85">{f.a}</p>
          </div>
        ))}
      </div>
    </Block>
  )
}

export function ShareButton({ path, text }: { path: string; text: string }) {
  return (
    <button
      type="button"
      aria-label="Share"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[3px] border border-border text-foreground/80 active:bg-secondary"
      onClick={async () => {
        haptic.tap()
        const r = await share(path, text)
        if (r === 'copied') toast('Link copied')
      }}
    >
      <Share2 className="h-4 w-4" aria-hidden />
    </button>
  )
}

/** List frame for IncidentLine rows. */
export function Lines({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-border overflow-hidden rounded-[3px] border border-border bg-card">{children}</div>
}
