/** Panel rules ported from the site (lib/panelFormats.ts, lib/merchantMarkets.ts, lib/methodsToTarget.ts). */
import type { PanelFormatKey, PanelState } from '@/lib/store'

export const TRIAL_DAYS = 7
export const MAX_MERCHANT_COUNTRIES = 250

export const PANEL_FORMATS: Record<PanelFormatKey, { label: string; cap: number; rank: number; locked: boolean; blurb: string }> = {
  trial: { label: 'Free trial', cap: 3, rank: 0, locked: true, blurb: `3 markets for ${TRIAL_DAYS} days. Add markets until you reach 3; markets can't be removed.` },
  starter: { label: 'Starter', cap: 5, rank: 1, locked: true, blurb: "5 markets. Add markets until you reach 5; markets can't be removed." },
  growth: { label: 'Growth', cap: 50, rank: 2, locked: true, blurb: "50 markets. Add markets until you reach 50; markets can't be removed." },
  global: { label: 'Global', cap: MAX_MERCHANT_COUNTRIES, rank: 3, locked: false, blurb: 'Every country. Change your selection any time.' },
}

export interface PanelPeriod {
  endsAt: string | null
  ended: boolean
  /** Whole days left, rounded up (1 on the last day); null when there is no end. */
  daysLeft: number | null
}

export function panelPeriod(periodEndsAt: string | null | undefined, now: number = Date.now()): PanelPeriod {
  if (!periodEndsAt) return { endsAt: null, ended: false, daysLeft: null }
  const end = Date.parse(periodEndsAt)
  if (!Number.isFinite(end)) return { endsAt: null, ended: false, daysLeft: null }
  const ms = end - now
  if (ms <= 0) return { endsAt: periodEndsAt, ended: true, daysLeft: 0 }
  return { endsAt: periodEndsAt, ended: false, daysLeft: Math.ceil(ms / 86_400_000) }
}

/** The trial runs TRIAL_DAYS from approval; paid formats have no end in the prototype. */
export function periodFor(panel: PanelState): PanelPeriod {
  if (panel.format !== 'trial' || !panel.approvedAt) return { endsAt: null, ended: false, daysLeft: null }
  const start = Date.parse(panel.approvedAt)
  if (!Number.isFinite(start)) return { endsAt: null, ended: false, daysLeft: null }
  return panelPeriod(new Date(start + TRIAL_DAYS * 86_400_000).toISOString())
}

export type PanelView = 'none' | 'pending' | 'onboarding' | 'active' | 'ended'

/** The state the reader actually sees: the stored status, with the trial clock applied. */
export function panelView(panel: PanelState): PanelView {
  if (panel.status === 'none' || panel.status === 'pending') return panel.status
  if (panel.status === 'ended' || periodFor(panel).ended) return 'ended'
  if (panel.status === 'onboarding' || panel.markets.length === 0) return 'onboarding'
  return 'active'
}

export function endDateLabel(iso: string | null): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

// ── selection rules ──────────────────────────────────────────────────────────────────────────────

function isSubset(next: string[], previous: string[]): boolean {
  const have = new Set(previous)
  return next.every((code) => have.has(code))
}

export function selectionChangeAllowed(input: { format: PanelFormatKey; previous: string[]; next: string[] }): { ok: true } | { ok: false; reason: string } {
  const { format, previous, next } = input
  const { label, cap, locked } = PANEL_FORMATS[format]
  if (next.length > cap) return { ok: false, reason: `${label} allows at most ${cap} markets` }
  if (locked && previous.length > cap) {
    if (!isSubset(next, previous)) return { ok: false, reason: `Over the ${label} cap: remove markets, do not add` }
  } else if (locked && !isSubset(previous, next)) {
    return { ok: false, reason: `Markets cannot be removed on the ${label} format` }
  }
  return { ok: true }
}

/** Codes that cannot be removed. Empty on Global. */
export function lockedCodes(format: PanelFormatKey, previous: string[]): string[] {
  if (!PANEL_FORMATS[format].locked) return []
  if (previous.length > PANEL_FORMATS[format].cap) return []
  return [...previous]
}

// ── weights ──────────────────────────────────────────────────────────────────────────────────────

export function roundWeight(n: number): number {
  return Math.round(n * 100) / 100
}

/** Weights in percent, two decimals, summing to exactly 100.00. */
export function distributeEvenly(codes: string[]): Record<string, number> {
  const weights: Record<string, number> = {}
  const count = codes.length
  if (count === 0) return weights
  const totalHundredths = 10000
  const base = Math.floor(totalHundredths / count)
  let extra = totalHundredths - base * count
  for (const code of codes) {
    const hundredths = base + (extra > 0 ? 1 : 0)
    if (extra > 0) extra -= 1
    weights[code] = hundredths / 100
  }
  return weights
}

/** Sum of the given codes' weights, in percent (computed in integer hundredths). */
export function weightTotal(weights: Record<string, number>, codes: string[]): number {
  return codes.reduce((sum, code) => sum + Math.round((weights[code] ?? 0) * 100), 0) / 100
}

export function isWeightTotalValid(total: number): boolean {
  return Math.abs(total - 100) < 0.005
}

export function hasAtMostTwoDecimals(value: number): boolean {
  if (!Number.isFinite(value)) return false
  return Math.abs(value * 100 - Math.round(value * 100)) < 1e-6
}

export function weightsValid(weights: Record<string, number>, codes: string[]): boolean {
  if (codes.length === 0) return false
  if (!codes.every((c) => (weights[c] ?? 0) > 0 && hasAtMostTwoDecimals(weights[c] ?? 0))) return false
  return isWeightTotalValid(weightTotal(weights, codes))
}

// ── shares ───────────────────────────────────────────────────────────────────────────────────────

export function formatShareValue(percentage: number): string {
  if (percentage < 10) return `${percentage.toFixed(1)}%`
  return `${Math.round(percentage)}%`
}

/** Share of a country's online spend not covered by any row. */
export function unmappedShare(totalAdoption: number): number {
  return Math.max(0, 100 - totalAdoption)
}

export interface ShareRow {
  id: string
  name: string
  share: number
}

/** Coverage = Σ share of the rows the merchant has listed. */
export function coveredBy(rows: readonly ShareRow[], listed: ReadonlySet<string>): number {
  return rows.filter((r) => listed.has(r.id)).reduce((sum, r) => sum + r.share, 0)
}

export interface TargetRow {
  id: string
  name: string
  /** Percentage points of weighted reach gained by listing this method. */
  reachGain: number
}

/** Rank unlisted rows by the weighted reach they would add: reachGain += weight × share / 100. */
export function rankToTarget(markets: { code: string; weight: number; rows: readonly ShareRow[] }[], listedIn: (code: string) => ReadonlySet<string>): TargetRow[] {
  const gain = new Map<string, { name: string; reachGain: number }>()
  for (const market of markets) {
    const listed = listedIn(market.code)
    for (const row of market.rows) {
      if (listed.has(row.id)) continue
      if (!(row.share > 0)) continue
      const add = (market.weight * row.share) / 100
      const prev = gain.get(row.id)
      gain.set(row.id, { name: prev?.name || row.name, reachGain: (prev?.reachGain ?? 0) + add })
    }
  }
  return [...gain.entries()]
    .map(([id, row]) => ({ id, name: row.name, reachGain: row.reachGain }))
    .filter((row) => row.reachGain > 0)
    .sort((a, b) => b.reachGain - a.reachGain || a.name.localeCompare(b.name, 'en'))
}

export const THIN_COVERAGE_THRESHOLD = 50

export function thinCoverageNote(total: number, awaiting: boolean): string | null {
  if (awaiting) return null
  if (!(total > 0) || total >= THIN_COVERAGE_THRESHOLD) return null
  return `Thin data: the figures explain only ${Math.floor(total)}% of online spend in this market.`
}
