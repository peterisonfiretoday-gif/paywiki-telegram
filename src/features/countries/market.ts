/** Country market helpers, ported from the site's lib/countryMarket.ts, lib/formatMetrics.ts and lib/countryMarketFacets.ts. */
import type { CountryInsights } from '@/lib/types'

export const MARKET_REGIONS = ['Europe', 'Asia-Pacific', 'Middle East & North Africa', 'Latin America', 'Africa', 'North America'] as const

export const MARKET_SIZE_BUCKETS = [
  { key: 'over_500', label: 'Over $500 bn' },
  { key: '100_500', label: '$100–500 bn' },
  { key: '10_100', label: '$10–100 bn' },
  { key: 'under_10', label: 'Under $10 bn' },
] as const

export const DOMINANT_METHODS = [
  { key: 'digital_wallet', label: 'Digital wallet' },
  { key: 'cards', label: 'Cards' },
  { key: 'bank_transfer', label: 'Bank transfer' },
  { key: 'cash_on_delivery', label: 'Cash on delivery' },
] as const

const MIX_VARS = ['var(--mix-0)', 'var(--mix-1)', 'var(--mix-2)', 'var(--mix-3)', 'var(--mix-4)', 'var(--mix-5)', 'var(--mix-6)', 'var(--mix-7)']
export function mixBarColor(index: number): string {
  return MIX_VARS[index % MIX_VARS.length]
}

function trimTrailingZeros(value: string): string {
  return value.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
}

/** Normalise display values like "1423.0M" → "1.423B" when ≥ 1000M. */
function formatMetricValue(value: string): string {
  const trimmed = value.trim()
  const millionMatch = trimmed.match(/^(~?)([\d,.]+)\s*M$/i)
  if (!millionMatch) return value
  const prefix = millionMatch[1]
  const millions = Number.parseFloat(millionMatch[2].replace(/,/g, ''))
  if (!Number.isFinite(millions) || millions < 1000) return value
  const billions = millions / 1000
  const formatted = billions >= 10 ? trimTrailingZeros(billions.toFixed(1)) : trimTrailingZeros(billions.toFixed(3))
  return `${prefix}${formatted}B`
}

/** Parse compact stats like "42M", "$9B", "~$0.6B (2024 est.)". Null for percentages. */
export function parseCompactMetric(raw: string | null | undefined): number | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed || /^n\/?a$/i.test(trimmed)) return null
  const beforeParen = trimmed.split('(')[0]?.trim() ?? trimmed
  if (/%/.test(beforeParen) && !/[mbk]/i.test(beforeParen)) return null
  const match = beforeParen.replace(/,/g, '').match(/([\d]+(?:\.\d+)?)\s*(trillion|tn|t|billion|bn|b|million|mn|m|thousand|k)?/i)
  if (!match) return null
  const n = Number.parseFloat(match[1])
  if (!Number.isFinite(n)) return null
  const unit = (match[2] ?? '').toLowerCase()
  if (unit.startsWith('tr') || unit === 'tn' || unit === 't') return n * 1e12
  if (unit.startsWith('b')) return n * 1e9
  if (unit.startsWith('m')) return n * 1e6
  if (unit.startsWith('k') || unit.startsWith('th')) return n * 1e3
  return n
}

/** Market-size dollars: `$3.51 tn`, `$195 bn`, `$14 bn`. */
export function formatMarketUsd(value: number): string {
  if (!Number.isFinite(value) || value < 0) return '—'
  if (value >= 1e12) {
    const tn = value / 1e12
    return `$${trimTrailingZeros(tn.toFixed(tn >= 10 ? 1 : 2))} tn`
  }
  if (value >= 1e9) {
    const bn = value / 1e9
    return `$${trimTrailingZeros(bn.toFixed(bn >= 100 ? 0 : 1))} bn`
  }
  if (value >= 1e6) {
    const m = value / 1e6
    return `$${trimTrailingZeros(m.toFixed(m >= 10 ? 0 : 1))} m`
  }
  return `$${Math.round(value).toLocaleString('en-US')}`
}

/** Country-page stat, or null when the tile should not render. */
export function displayCountryStat(value: string | null | undefined): string | null {
  if (value == null) return null
  const trimmed = value.trim()
  if (!trimmed || !/\d/.test(trimmed)) return null
  const formatted = formatMetricValue(trimmed)
  if (!/\d/.test(formatted)) return null
  const dollars = parseCompactMetric(value)
  if (dollars != null && /\$/.test(value)) {
    if (!Number.isFinite(dollars) || dollars <= 0) return null
    const market = formatMarketUsd(dollars)
    return /\d/.test(market) ? market : null
  }
  const stripped = formatted.replace(/\s*\([^)]*\)\s*$/, '').trim()
  if (!stripped || !/\d/.test(stripped)) return null
  return stripped
}

export function findKpi(insights: CountryInsights | null | undefined, match: (label: string) => boolean) {
  if (!insights) return null
  return insights.kpis.find((k) => match(k.label.trim().toLowerCase())) ?? null
}

/** "(2024 est.)" → "2024e"; "(2025)" → "2025". */
export function kpiYearLabel(value: string | null | undefined): string | null {
  if (!value) return null
  const match = value.match(/\((\d{4})(?:\s*est\.?)?\)/i)
  if (!match) return null
  return /est/i.test(value) ? `${match[1]}e` : match[1]
}

export function formatShare(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—'
  return `${Number.isInteger(value) ? String(value) : value.toFixed(1)}%`
}

export interface InsightSource {
  name?: string
  title?: string
  url?: string
  publisher?: string
}
export function insightSources(insights: CountryInsights | null | undefined): InsightSource[] {
  const list = insights?.sources
  return Array.isArray(list) ? (list as InsightSource[]) : []
}

export interface CrossBorder {
  shoppersPercent?: number | null
  sharePercent?: number | null
  valueUsd?: string | null
}
export function crossBorderOf(insights: CountryInsights | null | undefined): CrossBorder | null {
  const cb = insights?.crossBorder
  return cb && typeof cb === 'object' ? (cb as CrossBorder) : null
}
