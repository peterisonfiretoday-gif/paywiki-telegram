/** Map colours and public payment-mix rules, copied from the site's globe (globeData.ts, globePayload.ts). */
import type { Country, Method } from '@/lib/types'

export const MIX_TYPES = ['Card', 'E-wallet', 'Bank transfer', 'Cash', 'BNPL', 'Mobile money'] as const
export type MixType = (typeof MIX_TYPES)[number] | 'Other'
export type GlobeTheme = 'dark' | 'light'
export type ColorBy = 'type' | 'methods' | 'ecom'

export const PALETTES = {
  dark: {
    types: { Card: '#5ab8f0', 'E-wallet': '#3ddc97', 'Bank transfer': '#a98bf5', Cash: '#f5b54a', BNPL: '#f27ba6', 'Mobile money': '#ff8a5b', Other: '#8a94a3' } as Record<MixType, string>,
    base: '#161d25',
    signal: '#25a0c3',
    ocean: '#0c1722',
    border: '#4b5866',
    selected: '#ffffff',
    halo: 'rgba(37,160,195,0.20)',
    graticule: 'rgba(159,179,196,0.10)',
    ramps: { methods: ['#0f2a2a', '#16544b', '#239a74', '#5fe3ae', '#c8ffe6'], ecom: ['#191b3a', '#2c3a86', '#5160d6', '#8f8cff', '#e1d9ff'] },
  },
  light: {
    types: { Card: '#1c75b8', 'E-wallet': '#0b8458', 'Bank transfer': '#6d4fd1', Cash: '#a5630a', BNPL: '#c23a6e', 'Mobile money': '#c4501f', Other: '#66707f' } as Record<MixType, string>,
    base: '#e3e8ec',
    signal: '#0b7c8b',
    ocean: '#d3e0e7',
    border: '#ffffff',
    selected: '#14191f',
    halo: 'rgba(11,124,139,0.14)',
    graticule: 'rgba(20,25,31,0.06)',
    ramps: { methods: ['#d7ece4', '#a3d8c3', '#5fb998', '#22906c', '#0b5c45'], ecom: ['#e4e5f6', '#bfc2ee', '#9093e0', '#5f61c9', '#2f3096'] },
  },
} as const

const MIX_RULES: [RegExp, MixType][] = [
  [/cash|\bcod\b|voucher|\boxxo\b|konbini/, 'Cash'],
  [/bnpl|buy now|instal|pay later/, 'BNPL'],
  [/mobile money|carrier|\bussd\b/, 'Mobile money'],
  [/wallet|\bupi\b|mobile pay|\bqr\b/, 'E-wallet'],
  [/card|credit|debit|visa|mastercard|\bamex\b/, 'Card'],
  [/bank|transfer|a2a|account|sepa|\bach\b|\bpix\b|\bblik\b|open banking|wire|giro|\bfpx\b|\brtp\b/, 'Bank transfer'],
]
export function mixType(label: string): MixType {
  const n = label.toLowerCase()
  return MIX_RULES.find(([re]) => re.test(n))?.[1] ?? 'Other'
}

/** Type-level payment mix: the only shares the public map shows (method-level shares are Growth Panel data). */
export function publicMix(country: Country): { type: MixType; value: number }[] {
  const sums = new Map<MixType, number>()
  for (const item of country.insights?.mix ?? []) {
    if (!(item.value > 0)) continue
    const type = mixType(item.label)
    sums.set(type, (sums.get(type) ?? 0) + item.value)
  }
  return [...sums]
    .map(([type, value]) => ({ type, value: Math.round(value) }))
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value)
}

const MIX_PLURALS: Partial<Record<MixType, string>> = { Card: 'Cards', 'E-wallet': 'E-wallets', 'Bank transfer': 'Bank transfers' }
export const mixLabel = (type: MixType) => MIX_PLURALS[type] ?? type

const CATEGORY_TYPE: Record<string, MixType> = {
  'Digital / mobile wallet': 'E-wallet',
  'QR payment scheme': 'E-wallet',
  'Neobank / fintech account': 'E-wallet',
  'A2A / bank transfer / RTP': 'Bank transfer',
  'Rail / switch (infrastructure)': 'Bank transfer',
  'Card network / scheme': 'Card',
  'Cash / voucher / OTC': 'Cash',
  BNPL: 'BNPL',
  'Mobile money / carrier billing': 'Mobile money',
}
export const methodMixType = (m: Method): MixType => CATEGORY_TYPE[m.category] ?? 'Other'

export const CATEGORY_PLURAL: Record<string, string> = {
  'Digital / mobile wallet': 'Wallets',
  'A2A / bank transfer / RTP': 'Bank transfers',
  'Card network / scheme': 'Card schemes',
  'Mobile money / carrier billing': 'Mobile money',
  BNPL: 'BNPL',
  'QR payment scheme': 'QR schemes',
  'Neobank / fintech account': 'Neobanks',
  'Rail / switch (infrastructure)': 'Payment rails',
  'Cash / voucher / OTC': 'Cash & vouchers',
  'Bill payment / biller scheme': 'Bill payment',
  Aggregator: 'Aggregators',
  'Crypto / CBDC': 'Crypto & CBDC',
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const lerpHex = (a: string, b: string, t: number) => {
  const pa = Number.parseInt(a.slice(1), 16)
  const pb = Number.parseInt(b.slice(1), 16)
  const ch = (s: number) => Math.round(((pa >> s) & 255) + (((pb >> s) & 255) - ((pa >> s) & 255)) * t)
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`
}
export function ramp(stops: readonly string[], t: number): string {
  const x = clamp(t, 0, 1) * (stops.length - 1)
  const i = Math.min(stops.length - 2, Math.floor(x))
  return lerpHex(stops[i], stops[i + 1], x - i)
}
/** Log scale from $200M to $2.6T. */
export const ecomScale = (usd: number) => (Math.log10(usd / 1e9) + 0.7) / (Math.log10(2600) + 0.7)

/** $76B, $2.6T, $480M. Input in US$. */
export function money(usd: number): string {
  const bn = usd / 1e9
  if (bn >= 1000) return `$${(bn / 1000).toFixed(bn >= 10000 ? 0 : 1)}T`
  if (bn >= 1) return `$${bn >= 100 ? Math.round(bn) : bn.toFixed(bn < 10 ? 1 : 0)}B`
  return `$${Math.round(bn * 1000)}M`
}

export interface MarketView {
  country: Country
  mix: { type: MixType; value: number }[]
  lead: MixType | null
}

export function buildMarkets(countries: Country[]): Map<string, MarketView> {
  const out = new Map<string, MarketView>()
  for (const c of countries) {
    const mix = publicMix(c)
    out.set(c.iso2, { country: c, mix, lead: mix[0]?.type ?? null })
  }
  return out
}

export function fillFor(market: MarketView | undefined, by: ColorBy, theme: GlobeTheme, maxMethods: number): string {
  const p = PALETTES[theme]
  if (!market) return p.base
  if (by === 'type') return market.lead ? p.types[market.lead] : p.base
  if (by === 'methods') return market.country.methodCount > 0 ? ramp(p.ramps.methods, market.country.methodCount / maxMethods) : p.base
  return market.country.spend ? ramp(p.ramps.ecom, ecomScale(market.country.spend)) : p.base
}
