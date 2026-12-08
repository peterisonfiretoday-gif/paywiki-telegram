/** Rules copied from the site's lib modules (capabilities, list ranking, status labels). */
import type { CapabilityKey, EntityState, Method, StatusData } from './types'

// ── capabilities (lib/capabilities.ts) ───────────────────────────────────────────────────────────

export type CapabilityFilterKey = 'recurring' | 'refunds' | 'payouts' | 'no-chargebacks'

export const CAPABILITY_FILTERS: { key: CapabilityFilterKey; label: string; short: string }[] = [
  { key: 'recurring', label: 'Supports subscriptions', short: 'subscriptions' },
  { key: 'refunds', label: 'Supports refunds', short: 'refunds' },
  { key: 'payouts', label: 'Supports payouts', short: 'payouts' },
  { key: 'no-chargebacks', label: 'No chargebacks', short: 'chargebacks' },
]

export const CAPABILITY_NOTE = 'Limited counts as supported. Not documented is never counted as no.'

/** "Supports …" matches Yes or Partial. "No chargebacks" matches No only. Unknown never matches. */
export function matchesCapability(m: Method, key: CapabilityFilterKey): boolean {
  if (key === 'no-chargebacks') return m.capabilities.chargebacks === 'No'
  const v = m.capabilities[key]
  return v === 'Yes' || v === 'Partial'
}

/** Active "Supports …" filters this method meets only with a limit (Partial). */
export function limitedCapabilities(m: Method, keys: readonly string[]): string[] {
  return CAPABILITY_FILTERS.filter((f) => f.key !== 'no-chargebacks' && keys.includes(f.key) && m.capabilities[f.key as CapabilityKey] === 'Partial').map((f) => f.short)
}

export const CAPABILITY_ROWS: { key: CapabilityKey; label: string }[] = [
  { key: 'recurring', label: 'Recurring payments' },
  { key: 'refunds', label: 'Refunds' },
  { key: 'chargebacks', label: 'Chargebacks' },
  { key: 'payouts', label: 'Payouts' },
]

export function capabilityText(v: string | null | undefined): string {
  if (!v) return 'Not documented'
  if (v === 'Partial') return 'Limited'
  if (v === 'Unknown') return 'Not documented'
  return v
}

// ── name-tier ranking for list filters (methods, banks) ──────────────────────────────────────────

/** 0 name prefix · 1 word prefix · 2 name contains · 3 alias · 4 description only · -1 no match. */
export function nameTier(name: string, haystack: string, aliases: (string | null | undefined)[], q: string): number {
  const n = name.toLowerCase()
  if (n.startsWith(q)) return 0
  if (n.split(/[\s\-/().,]+/).some((w) => w.startsWith(q))) return 1
  if (n.includes(q)) return 2
  if (aliases.some((a) => a && a.toLowerCase().includes(q))) return 3
  if (haystack.includes(q)) return 4
  return -1
}

// ── live status (lib/outage/display.ts) ──────────────────────────────────────────────────────────

export const STATE_LABEL: Record<EntityState, string> = {
  ok: 'Operational',
  possible: 'Possible issues',
  likely: 'Likely issues',
  confirmed: 'Confirmed issues',
  unknown: 'Unknown',
}

export const TIER_LABEL = { possible: 'Possible', likely: 'Likely', confirmed: 'Confirmed' } as const
export const INCIDENT_STATUS_LABEL = { open: 'Open', monitoring: 'Monitoring', resolved: 'Resolved' } as const

export function stateTone(state: EntityState): 'neutral' | 'accent' | 'solid' | 'warn' {
  if (state === 'ok') return 'neutral'
  if (state === 'confirmed') return 'solid'
  if (state === 'unknown') return 'neutral'
  return 'accent'
}

/** The monitored entity behind a catalogue method or bank, if it is one of the monitored services. */
export function monitoredFor(status: StatusData, kind: 'method' | 'bank', slug: string) {
  return status.entities.find((e) => e.kind === kind && (e.catalogueSlug === slug || e.slug === slug)) ?? null
}

// ── misc labels ──────────────────────────────────────────────────────────────────────────────────

export const BUSINESS_TYPES = [
  'Retail',
  'E-commerce',
  'Services',
  'Food & Beverage',
  'Healthcare',
  'Education',
  'Technology',
  'Finance',
  'Real Estate',
  'Entertainment',
  'Travel & Tourism',
  'Manufacturing',
  'Consulting',
  'Other',
] as const

export const VOLUME_BANDS = ['< €10k', '€10k–100k', '€100k–1M', '€1M–10M', '> €10M'] as const

export const PANEL_FORMATS = [
  { key: 'trial', label: 'Free trial', cap: 3, price: 'Free', locked: true, days: 7, open: true, blurb: '3 markets, 7 days from approval.' },
  { key: 'starter', label: 'Starter', cap: 5, price: 'Opening soon', locked: true, days: null, open: false, blurb: 'Up to 5 markets.' },
  { key: 'growth', label: 'Growth', cap: 50, price: 'Opening soon', locked: true, days: null, open: false, blurb: 'Up to 50 markets.' },
  { key: 'global', label: 'Global', cap: 250, price: 'Opening soon', locked: false, days: null, open: false, blurb: 'Every country. Markets can be changed at any time.' },
] as const

/** Display name for the type facet: the site title-cases the short use-case keys. */
export function typeLabel(type: string): string {
  if (!type) return 'Other'
  if (type === 'p2p') return 'P2P'
  return type.charAt(0).toUpperCase() + type.slice(1)
}
