/**
 * Corpus search across methods, banks, currencies and countries — a port of the site's
 * lib/wikiSearch.ts (same tiers, same tie-breaks), running over the bundled sample.
 *
 * name / alias: exact 100 · starts with the query 90 · query at a word start 75 ·
 *   every query word starts a word 65 · query inside a word 50 ·
 *   at least half the query words 20 + 5 each (max 35)
 * prose: the whole query as words 45 · every query word as a whole word 30 · otherwise no match
 */
import type { Catalog } from './data'

export type SearchResultType = 'method' | 'bank' | 'currency' | 'country'

export interface SearchResult {
  type: SearchResultType
  id: string
  title: string
  snippet: string
  path: string
  score: number
  matchedTerms: string[]
  icon?: string | null
  iso2?: string | null
  discontinued?: boolean
}

export interface SearchResponse {
  query: string
  results: SearchResult[]
  facets: Record<SearchResultType | 'all', number>
  bestMatch: SearchResult | null
}

const WORD_SPLIT = /[^\p{L}\p{N}]+/u
export const MAX_QUERY_TERMS = 8
const MAX_LENGTH = 200

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
function normalise(text: string): string {
  return text.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim()
}
function wordsOf(text: string): string[] {
  return text.split(WORD_SPLIT).filter(Boolean)
}

interface PreparedQuery {
  text: string
  tokens: string[]
  wordStart: RegExp
  phrase: RegExp
}
function prepareQuery(query: string): PreparedQuery {
  const text = normalise(query)
  const escaped = escapeRegExp(text)
  return {
    text,
    tokens: wordsOf(text).slice(0, MAX_QUERY_TERMS),
    wordStart: new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}`, 'u'),
    phrase: new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}($|[^\\p{L}\\p{N}])`, 'u'),
  }
}

function namePoints(query: PreparedQuery, name: string): number {
  const q = query.text
  const h = normalise(name)
  if (!q || !h) return 0
  if (h === q) return 100
  if (h.startsWith(q)) return 90
  const tokens = query.tokens
  if (tokens.length === 0) return h.includes(q) ? 50 : 0
  if (query.wordStart.test(h)) return 75
  const words = wordsOf(h)
  const hits = tokens.filter((t) => words.some((w) => w.startsWith(t))).length
  if (hits === tokens.length) return 65
  if (h.includes(q)) return 50
  return hits > 0 && hits >= Math.ceil(tokens.length / 2) ? Math.min(35, 20 + hits * 5) : 0
}

function textPoints(query: PreparedQuery, text: string): number {
  const h = normalise(text)
  if (!query.text || !h) return 0
  const tokens = query.tokens
  if (tokens.length === 0) return 0
  const words = new Set(wordsOf(h))
  if (tokens.every((t) => words.has(t))) return query.phrase.test(h) ? 45 : 30
  return 0
}

/** "Instant Credit Transfer (SEPA Inst)" gives "SEPA Inst"; "ABA Bank App / ABA Pay" gives both halves. */
export function nameAliases(name: string): string[] {
  const aliases = new Set<string>()
  for (const match of name.matchAll(/\(([^)]+)\)/g)) aliases.add(match[1].trim())
  const bare = name.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim()
  if (bare && bare !== name) aliases.add(bare)
  if (bare.includes('/')) for (const part of bare.split('/')) aliases.add(part.trim())
  aliases.delete('')
  return [...aliases]
}

function scoreNameOrAlias(query: PreparedQuery, name: string, extra: (string | null | undefined)[] = []): number {
  let best = namePoints(query, name)
  for (const alias of [...nameAliases(name), ...extra]) {
    if (!alias) continue
    best = Math.max(best, namePoints(query, alias) - 2)
  }
  return best
}

function termsFor(query: string): string[] {
  return query.trim().toLowerCase().split(/\s+/).filter((t) => t.length > 1).slice(0, MAX_QUERY_TERMS)
}

export function searchCorpus(catalog: Catalog, query: string, type: SearchResultType | 'all' = 'all'): SearchResponse {
  const q = query.slice(0, MAX_LENGTH).trim().split(/\s+/).slice(0, MAX_QUERY_TERMS).join(' ')
  const empty = { method: 0, bank: 0, currency: 0, country: 0, all: 0 }
  if (!q) return { query: q, results: [], facets: empty, bestMatch: null }
  const matchedTerms = termsFor(q)
  const prepared = prepareQuery(q)
  const results: SearchResult[] = []

  for (const m of catalog.methods) {
    const score = Math.max(scoreNameOrAlias(prepared, m.name, [m.rebrandedFrom]), textPoints(prepared, m.description))
    if (score <= 0) continue
    results.push({ type: 'method', id: m.id, title: m.name, snippet: m.description.slice(0, 140), path: `/payment-methods/${m.slug}`, score, matchedTerms, icon: m.icon, discontinued: m.discontinued })
  }
  for (const c of catalog.currencies) {
    const score = Math.max(namePoints(prepared, c.code) * 1.1, scoreNameOrAlias(prepared, c.name), (c.symbol ? namePoints(prepared, c.symbol) : 0) * 0.8)
    if (score <= 0) continue
    results.push({ type: 'currency', id: c.code, title: c.name, snippet: `${c.code}${c.symbol ? ` · ${c.symbol}` : ''}`, path: `/currencies/${c.code}`, score, matchedTerms })
  }
  for (const c of catalog.countries) {
    const score = Math.max(scoreNameOrAlias(prepared, c.name), namePoints(prepared, c.iso2) * 1.05)
    if (score <= 0) continue
    results.push({ type: 'country', id: c.iso2, title: c.name, snippet: `ISO ${c.iso2}`, path: `/countries/${c.slug}`, score, matchedTerms, iso2: c.iso2 })
  }
  for (const b of catalog.banks) {
    const score = Math.max(scoreNameOrAlias(prepared, b.name), (b.swiftCode ? namePoints(prepared, b.swiftCode) : 0) * 1.05, (b.headquarters ? textPoints(prepared, b.headquarters) : 0) * 0.8)
    if (score <= 0) continue
    results.push({ type: 'bank', id: b.id, title: b.name, snippet: [b.swiftCode, b.headquarters].filter(Boolean).join(' · ') || 'Bank', path: `/banks/${b.slug}`, score, matchedTerms, icon: b.icon })
  }

  results.sort((a, b) => b.score - a.score || Number(!!a.discontinued) - Number(!!b.discontinued) || a.title.localeCompare(b.title))
  const facets = {
    method: results.filter((r) => r.type === 'method').length,
    bank: results.filter((r) => r.type === 'bank').length,
    currency: results.filter((r) => r.type === 'currency').length,
    country: results.filter((r) => r.type === 'country').length,
    all: results.length,
  }
  const filtered = type === 'all' ? results : results.filter((r) => r.type === type)
  // Best match only when clearly ahead of #2.
  let bestMatch: SearchResult | null = null
  if (filtered.length >= 1) {
    const [top, second] = filtered
    if (!second || top.score - second.score >= 15) bestMatch = top
  }
  return { query: q, results: filtered, facets, bestMatch }
}

export function markTerms(text: string, terms: string[]): { text: string; hit: boolean }[] {
  const pattern = terms.map(escapeRegExp).join('|')
  if (!pattern) return [{ text, hit: false }]
  const parts: { text: string; hit: boolean }[] = []
  let last = 0
  const re = new RegExp(`(${pattern})`, 'ig')
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index), hit: false })
    parts.push({ text: m[0], hit: true })
    last = m.index + m[0].length
  }
  if (last < text.length) parts.push({ text: text.slice(last), hit: false })
  return parts.length ? parts : [{ text, hit: false }]
}
