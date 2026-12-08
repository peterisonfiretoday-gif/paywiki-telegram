/**
 * SAMPLE adoption shares for the prototype.
 *
 * The real per-method shares behind the Growth Panel are paid data and are not bundled here.
 * These figures are generated, on the device, from what the public sample does carry: each
 * country's type-level payment mix (country.insights.mix) is split across that country's methods
 * of the same type, ranked with home-market methods first, then by corpus popularity. The split is deterministic (it depends only on ids), so every device
 * shows the same numbers. Every figure is an estimate and is shown with the "~" marker.
 */
import type { Catalog } from '@/lib/data'
import type { Country, Method } from '@/lib/types'
import type { ShareRow } from './logic'

type Bucket = 'card' | 'a2a' | 'wallet' | 'mobile' | 'bnpl' | 'cash' | 'crypto' | 'other'

/** A mix label from a country report → the type bucket it describes. Order matters. */
function bucketOfLabel(label: string): Bucket {
  const l = label.toLowerCase()
  if (/cbdc|crypto/.test(l)) return 'crypto'
  if (/buy now|bnpl/.test(l)) return 'bnpl'
  if (/cash/.test(l)) return 'cash'
  if (/account-to-account|bank transfer|bank link|instant transfer|a2a/.test(l)) return 'a2a'
  if (/mobile money|remittance/.test(l)) return 'mobile'
  if (/card/.test(l)) return 'card'
  if (/wallet|digital|mobile|qr/.test(l)) return 'wallet'
  return 'other'
}

function bucketOfMethod(m: Method): Bucket {
  switch (m.category) {
    case 'Card network / scheme':
      return 'card'
    case 'A2A / bank transfer / RTP':
    case 'Rail / switch (infrastructure)':
    case 'Bill payment / biller scheme':
      return 'a2a'
    case 'Mobile money / carrier billing':
      return 'mobile'
    case 'BNPL':
      return 'bnpl'
    case 'Cash / voucher / OTC':
      return 'cash'
    case 'Crypto / CBDC':
      return 'crypto'
    default:
      return 'wallet'
  }
}

/** Part of a type's share that named methods carry; the rest stays "other / not broken out". */
const NAMED_PART: Record<Bucket, number> = { card: 0.92, a2a: 0.8, wallet: 0.85, mobile: 0.85, bnpl: 0.8, cash: 0.35, crypto: 0.6, other: 0 }
/** Where a method goes when its own type is missing from the country's mix. */
const FALLBACK: Partial<Record<Bucket, Bucket>> = { mobile: 'wallet', wallet: 'mobile' }
/** Each next-ranked method of a type takes this fraction of the one before it. */
const DECAY = 0.55

/**
 * Lower is stronger: home-market methods (listed in a handful of countries) first, then the two
 * global card schemes, then everything else; corpus popularity rank inside each tier.
 */
function rankKey(m: Method): number {
  const local = !m.worldwide && m.iso2.length <= 5
  const tier = local ? 0 : m.slug === 'visa' || m.slug === 'mastercard' ? 1 : 2
  return tier * 100000 + (m.popularityRank ?? 5000)
}

/** FNV-1a → [0, 1). Seeded only by ids. */
function unit(seed: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return ((h >>> 0) % 10000) / 10000
}

export interface MethodShare extends ShareRow {
  method: Method
}

export interface MarketData {
  code: string
  name: string
  /** The country page, when the sample has one. */
  country: Country | null
  /** Methods with a sample share, largest first. */
  rows: MethodShare[]
  /** Methods listed for the country that got no share (their type is absent from the mix). */
  withoutShare: Method[]
  totalAdoption: number
  /** True when the country has no payment mix to split (coverage counts as 0). */
  awaitingData: boolean
}

const cache = new WeakMap<Catalog, Map<string, MarketData>>()

export function marketData(catalog: Catalog, code: string, fallbackName?: string): MarketData {
  let byCode = cache.get(catalog)
  if (!byCode) {
    byCode = new Map()
    cache.set(catalog, byCode)
  }
  const hit = byCode.get(code)
  if (hit) return hit
  const out = build(catalog, code, fallbackName)
  byCode.set(code, out)
  return out
}

function build(catalog: Catalog, code: string, fallbackName?: string): MarketData {
  const country = catalog.countryByIso2.get(code) ?? null
  const name = country?.name ?? fallbackName ?? code
  const methods = (country?.methods ?? []).map((id) => catalog.methodById.get(id)).filter((m): m is Method => !!m && !m.discontinued)
  const mix = country?.insights?.mix ?? []
  if (!country || mix.length === 0 || methods.length === 0) {
    return { code, name, country, rows: [], withoutShare: methods, totalAdoption: 0, awaitingData: true }
  }

  // Type totals, scaled so the mix never exceeds 100.
  const raw = mix.reduce((s, e) => s + (e.value > 0 ? e.value : 0), 0)
  const scale = raw > 100 ? 100 / raw : 1
  const totals = new Map<Bucket, number>()
  for (const e of mix) {
    if (!(e.value > 0)) continue
    const b = bucketOfLabel(e.label)
    totals.set(b, (totals.get(b) ?? 0) + e.value * scale)
  }

  // Group the country's methods by type.
  const groups = new Map<Bucket, Method[]>()
  const withoutShare: Method[] = []
  for (const m of methods) {
    let b = bucketOfMethod(m)
    if (!totals.has(b)) {
      const alt = FALLBACK[b]
      if (alt && totals.has(alt)) b = alt
      else {
        withoutShare.push(m)
        continue
      }
    }
    groups.set(b, [...(groups.get(b) ?? []), m])
  }

  const rows: MethodShare[] = []
  for (const [bucket, list] of groups) {
    const pool = (totals.get(bucket) ?? 0) * NAMED_PART[bucket]
    if (!(pool > 0)) {
      withoutShare.push(...list)
      continue
    }
    // Rank inside a type: see rankKey.
    list.sort((x, y) => rankKey(x) - rankKey(y) || x.name.localeCompare(y.name, 'en'))
    // Geometric decay by rank, with a small id-seeded wobble so the split does not look ruled.
    const parts = list.map((m, i) => Math.pow(DECAY, i) * (0.94 + 0.12 * unit(`${m.id}:${code}`)))
    const sum = parts.reduce((s, p) => s + p, 0)
    list.forEach((m, i) => {
      // Rounded down to one decimal, so a type's methods never add up to more than its pool.
      const share = Math.floor(((pool * parts[i]) / sum) * 10) / 10
      if (share >= 0.1) rows.push({ id: m.id, name: m.name, share, method: m })
      else withoutShare.push(m)
    })
  }
  rows.sort((a, b) => b.share - a.share || a.name.localeCompare(b.name, 'en'))
  const totalAdoption = Math.round(rows.reduce((s, r) => s + r.share, 0) * 10) / 10
  return { code, name, country, rows, withoutShare, totalAdoption, awaitingData: rows.length === 0 }
}

export const SAMPLE_NOTE = 'Sample figures for the prototype. Real shares come with the live Growth Panel.'
