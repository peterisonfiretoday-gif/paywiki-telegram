/** Rules and labels copied from the site's lib/outage (display.ts, uptime.ts, functions.ts, providers.ts). */
import type { EntityState, Incident, StatusData } from '@/lib/types'

export type Tier = Incident['tier']

export const FUNCTION_LABELS: Record<string, string> = {
  cards: 'card payments',
  transfers: 'transfers',
  atm: 'ATM withdrawals',
  login: 'sign-in',
  app: 'app',
  online_payments: 'online payments',
  payouts: 'payouts',
  website: 'website',
  support: 'support',
  other: 'other services',
}

/** The choices on the report form, in the site's order. */
export const REPORT_CHOICES = ['cards', 'transfers', 'login', 'app', 'atm', 'online_payments', 'website', 'other'] as const

/** One report per service per half hour is kept. */
export const REPORT_WINDOW_MS = 30 * 60_000

export function stateDotClass(state: EntityState | Tier | 'resolved'): string {
  switch (state) {
    case 'ok':
    case 'resolved':
      return 'bg-accent'
    case 'possible':
      return 'bg-muted-foreground/50'
    case 'likely':
      return 'bg-foreground'
    case 'confirmed':
      return 'bg-destructive'
    default:
      return 'bg-border'
  }
}

export function tierChipClass(tier: Tier, status: Incident['status']): string {
  if (status === 'resolved') return 'border-border text-muted-foreground'
  if (tier === 'confirmed') return 'border-destructive text-destructive'
  if (tier === 'likely') return 'border-foreground bg-foreground text-background'
  return 'border-border text-muted-foreground border-dashed'
}

export function entityPath(kind: string, slug: string): string {
  return `/status/${kind === 'bank' ? 'banks' : 'payment-methods'}/${slug}`
}

export function kindFromSegment(segment: string | undefined): 'bank' | 'method' | null {
  if (segment === 'banks' || segment === 'bank') return 'bank'
  if (segment === 'payment-methods' || segment === 'method') return 'method'
  return null
}

export function stateRank(state: EntityState): number {
  return { confirmed: 4, likely: 3, possible: 2, unknown: 1, ok: 0 }[state]
}

// ── uptime (lib/outage/uptime.ts) ────────────────────────────────────────────────────────────────

const DOWNTIME_TIERS: ReadonlySet<Tier> = new Set<Tier>(['confirmed', 'likely'])
const DAY = 86_400_000

export interface UptimeWindow {
  days: number
  /** 0–100, or null when monitoring has not covered the whole window. */
  percent: number | null
  downtimeMinutes: number
}

/**
 * Share of time without a confirmed or likely incident. `monitoredSince` is when pay.wiki started
 * watching the service; a window that starts before it has no figure.
 */
export function uptimeWindows(
  incidents: Pick<Incident, 'tier' | 'startedAt' | 'resolvedAt'>[],
  now: number,
  monitoredSince: number | null,
  windows: number[] = [30, 60, 90],
): UptimeWindow[] {
  return windows.map((days) => {
    const start = now - days * DAY
    const intervals = incidents
      .filter((i) => DOWNTIME_TIERS.has(i.tier))
      .map((i) => [Math.max(Date.parse(i.startedAt), start), Math.min(i.resolvedAt ? Date.parse(i.resolvedAt) : now, now)] as const)
      .filter(([from, to]) => Number.isFinite(from) && Number.isFinite(to) && to > from)
      .sort((a, b) => a[0] - b[0])
    let down = 0
    let curFrom = -Infinity
    let curTo = -Infinity
    for (const [from, to] of intervals) {
      if (from > curTo) {
        if (curTo > curFrom) down += curTo - curFrom
        curFrom = from
        curTo = to
      } else if (to > curTo) {
        curTo = to
      }
    }
    if (curTo > curFrom) down += curTo - curFrom
    const covered = monitoredSince != null && monitoredSince <= start
    const percent = covered ? Math.max(0, 100 - (down / (days * DAY)) * 100) : null
    return { days, percent, downtimeMinutes: Math.round(down / 60_000) }
  })
}

/** "99.95%"; two decimals, but never rounds a real outage up to 100.00%. */
export function formatUptime(percent: number): string {
  if (percent >= 100) return '100%'
  return `${(Math.floor(percent * 100) / 100).toFixed(2)}%`
}

/** 90 days, one cell each: the worst incident tier that touched the day. */
export function historyCells(incidents: Pick<Incident, 'tier' | 'startedAt' | 'resolvedAt'>[], now: number, days = 90): (Tier | 'ok')[] {
  const rank: Record<Tier, number> = { possible: 1, likely: 2, confirmed: 3 }
  const cells: (Tier | 'ok')[] = []
  for (let d = days - 1; d >= 0; d -= 1) {
    const dayStart = new Date(now - d * DAY)
    dayStart.setUTCHours(0, 0, 0, 0)
    const dayEnd = dayStart.getTime() + DAY
    let worst: Tier | 'ok' = 'ok'
    for (const i of incidents) {
      const from = Date.parse(i.startedAt)
      const to = i.resolvedAt ? Date.parse(i.resolvedAt) : now
      if (from < dayEnd && to >= dayStart.getTime() && (worst === 'ok' || rank[i.tier] > rank[worst])) worst = i.tier
    }
    cells.push(worst)
  }
  return cells
}

// ── payment providers (lib/outage/providers.ts + seed, checked 2026-11-26) ───────────────────────

export const PROVIDER_KIND_LABEL: Record<string, string> = {
  processor: 'Payment processor',
  'open-banking': 'Open banking provider',
}

/** Which providers the site polls, and since when. From the site's seed files, not from the database. */
const MONITORED_SINCE: Record<string, string> = {
  worldpay: '2026-11-27',
  gocardless: '2026-10-27',
  truelayer: '2026-10-27',
  plaid: '2026-10-27',
  tink: '2026-10-27',
}

const GAPS: Record<string, string> = {
  stripe: "Stripe's status page has no machine-readable feed pay.wiki can read yet.",
  adyen: "Adyen's status page is published as a web page only, with no feed pay.wiki can read yet.",
  checkout: "Checkout.com's status page refuses automated requests.",
}

export interface Provider {
  key: string
  name: string
  kind: string
  statusUrl: string | null
  monitored: boolean
  monitoredSince: string | null
  gap: string | null
}

export function providersOf(status: StatusData): Provider[] {
  return status.providers
    .map((p) => {
      const monitored = p.key in MONITORED_SINCE
      return {
        ...p,
        monitored,
        monitoredSince: monitored ? MONITORED_SINCE[p.key] : null,
        gap: monitored ? null : (GAPS[p.key] ?? 'No feed pay.wiki can read yet.'),
      }
    })
    .sort((a, b) => Number(b.monitored) - Number(a.monitored) || a.name.localeCompare(b.name))
}

// ── incidents ────────────────────────────────────────────────────────────────────────────────────

/** Incidents an upstream failure caused, by the parent incident's id. */
export function childrenByParent(incidents: Incident[]): Map<string, Incident[]> {
  const out = new Map<string, Incident[]>()
  for (const i of incidents) {
    if (!i.parentId) continue
    const list = out.get(i.parentId)
    if (list) list.push(i)
    else out.set(i.parentId, [i])
  }
  return out
}

export function byStartedDesc(a: Incident, b: Incident): number {
  return Date.parse(b.startedAt) - Date.parse(a.startedAt)
}

/** The provider's own incidents: read from its status page, not tied to one covered service. */
export function upstreamIncidents(status: StatusData, key: string): Incident[] {
  return status.incidents.filter((i) => i.upstreamKey === key && !i.entityId).sort(byStartedDesc)
}

/** The first incident in the sample: days before it are outside what the sample can show. */
export function sampleStart(status: StatusData): string | null {
  let min: string | null = null
  for (const i of status.incidents) if (!min || i.startedAt < min) min = i.startedAt
  return min
}
