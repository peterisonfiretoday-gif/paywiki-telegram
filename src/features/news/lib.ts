/** News rules copied from the site's lib/newsWiki.ts and components/news/NewsWikiIndex.tsx. */
import type { Catalog } from '@/lib/data'
import type { Fav, FavKind } from '@/lib/store'
import type { NewsItem } from '@/lib/types'

export const NEWS_CHANGE_TYPES = ['Scheme', 'Regulation', 'Launch', 'Withdrawal', 'Incident'] as const
export const NEWS_REGIONS = ['Europe', 'Asia-Pacific', 'Americas', 'Africa'] as const
export const NEWS_PAGE_SIZE = 12

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** 07 Nov 2026 (en-GB, two-digit day, UTC), as the site prints news dates. */
export function formatNewsDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS_SHORT[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}

/** November 2026 */
export function newsMonthKey(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Unknown'
  return `${MONTHS_LONG[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}

export function newsYear(iso: string): number | null {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? null : d.getUTCFullYear()
}

export function newsTextMatches(a: string, b: string): boolean {
  return a.replace(/\s+/g, ' ').trim() === b.replace(/\s+/g, ' ').trim()
}

export type SortMode = 'newest' | 'oldest' | 'importance'

export function sortNews(list: NewsItem[], sort: SortMode): NewsItem[] {
  if (sort === 'importance') {
    return [...list].sort((a, b) => (b.importance !== a.importance ? b.importance - a.importance : Date.parse(b.createdAt) - Date.parse(a.createdAt)))
  }
  const dir = sort === 'oldest' ? 1 : -1
  return [...list].sort((a, b) => dir * (Date.parse(a.createdAt) - Date.parse(b.createdAt)))
}

// ── "Following": why a story is in the reader's feed ─────────────────────────────────────────────

export interface NewsReason {
  type: 'method' | 'country' | 'bank_via_method'
  id: string
  label: string
  via?: string
}

export function reasonLabel(reason: NewsReason): string {
  return reason.type === 'bank_via_method' ? `${reason.label} issues ${reason.via ?? 'a method'}` : reason.label
}

/**
 * Stories that touch what the reader follows: a followed method the story affects, a followed
 * country it names, or a followed bank that issues one of the affected methods.
 */
export function newsReasons(news: NewsItem[], favourites: Record<FavKind, Fav[]>, catalog: Catalog): Map<string, NewsReason[]> {
  const methodIds = new Set(favourites.methods.map((f) => f.id))
  const countryCodes = new Set(favourites.countries.map((f) => f.id))
  const banks = favourites.banks.map((f) => catalog.bankById.get(f.id)).filter((b) => !!b)
  const out = new Map<string, NewsReason[]>()
  if (!methodIds.size && !countryCodes.size && !banks.length) return out
  for (const item of news) {
    const reasons: NewsReason[] = []
    for (const id of item.methodIds) {
      if (methodIds.has(id)) reasons.push({ type: 'method', id, label: catalog.methodById.get(id)?.name ?? id })
    }
    for (const code of item.countryCodes) {
      if (countryCodes.has(code)) reasons.push({ type: 'country', id: code, label: catalog.countryByIso2.get(code)?.name ?? code })
    }
    for (const bank of banks) {
      const via = bank.methodIds.find((id) => item.methodIds.includes(id))
      if (via) reasons.push({ type: 'bank_via_method', id: bank.id, label: bank.name, via: catalog.methodById.get(via)?.name })
    }
    if (reasons.length) out.set(item.id, reasons)
  }
  return out
}
