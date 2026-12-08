/** Glossary auto-linking, ported from the site's lib/glossary/linking.ts. */
import type { Glossary } from './types'

export type Segment = string | { text: string; slug: string; term: string }
interface LinkPattern {
  slug: string
  term: string
  pattern: string
  caseSensitive: boolean
}

function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const compiledFor = new WeakMap<Glossary, { re: RegExp; byKey: Map<string, LinkPattern> }>()

function matcher(glossary: Glossary) {
  const hit = compiledFor.get(glossary)
  if (hit) return hit
  const file = glossary.linkIndex as { terms: Record<string, string>; patterns: [string, string, 0 | 1][] }
  const byKey = new Map<string, LinkPattern>()
  const parts: string[] = []
  for (const [slug, pattern, cs] of file.patterns) {
    const p: LinkPattern = { slug, term: file.terms[slug], pattern, caseSensitive: cs === 1 }
    byKey.set(p.caseSensitive ? `cs:${p.pattern}` : `ci:${p.pattern.toLowerCase()}`, p)
    // Case-insensitive names may take a plural "s"; abbreviations match exactly.
    parts.push(p.caseSensitive ? escape(p.pattern) : `${escape(p.pattern)}s?`)
  }
  // Word boundaries that also respect "+" and hyphens inside terms (Interchange++, 3-D Secure).
  const re = new RegExp(`(?<![\\w-])(?:${parts.join('|')})(?![\\w-])`, 'gi')
  const out = { re, byKey }
  compiledFor.set(glossary, out)
  return out
}

/**
 * Splits each text into plain strings and term links. Only the first mention of a term across all
 * texts is linked, in the order given, and at most `max` terms in total.
 */
export function linkGlossary(glossary: Glossary, texts: string[], options: { exclude?: Iterable<string>; max?: number } = {}): Segment[][] {
  const { re, byKey } = matcher(glossary)
  const lookup = (found: string): LinkPattern | null => {
    const exact = byKey.get(`cs:${found}`)
    if (exact) return exact
    const lower = found.toLowerCase()
    return byKey.get(`ci:${lower}`) ?? (lower.endsWith('s') ? (byKey.get(`ci:${lower.slice(0, -1)}`) ?? null) : null)
  }
  const used = new Set<string>(options.exclude ?? [])
  const max = options.max ?? 8
  let count = 0
  return texts.map((text) => {
    const out: Segment[] = []
    let last = 0
    re.lastIndex = 0
    for (let m = re.exec(text); m; m = re.exec(text)) {
      const p = lookup(m[0])
      if (!p || used.has(p.slug) || count >= max) continue
      if (p.caseSensitive && m[0] !== p.pattern) continue
      used.add(p.slug)
      count += 1
      if (m.index > last) out.push(text.slice(last, m.index))
      out.push({ text: m[0], slug: p.slug, term: p.term })
      last = m.index + m[0].length
    }
    if (last < text.length) out.push(text.slice(last))
    return out
  })
}

/** Payment-method pages whose subject has its own glossary entry: never link the page to itself. */
const METHOD_TERMS: Record<string, string> = {
  pix: 'pix',
  'upi-unified-payments-interface': 'upi',
  'boleto-bancario': 'boleto',
  'sepa-direct-debit': 'sepa-direct-debit',
  'instant-credit-transfer-sepa-inst': 'sepa-instant-credit-transfer',
  'faster-payments-service': 'faster-payments',
  fednow: 'fednow',
  'ach-transfers-e-checks': 'ach',
}
export function selfTermsForMethod(slug: string | null | undefined): string[] {
  const t = slug ? METHOD_TERMS[slug] : undefined
  return t ? [t] : []
}
