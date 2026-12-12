/** Minimal read-only client for the Supabase Data API (PostgREST). GET only, no writes. */
import { PUBLISHABLE_KEY, SUPABASE_URL } from './config'

const PAGE = 1000
const TIMEOUT_MS = 12_000

export interface Query {
  schema?: 'public' | 'outage'
  table: string
  select: string
  /** Extra PostgREST params, e.g. { status: 'eq.published', order: 'published_at.desc' }. */
  params?: Record<string, string>
  /** Stop after this many rows (default: everything). */
  max?: number
}

async function getPage<T>(q: Query, offset: number, limit: number): Promise<T[]> {
  const url = new URL(`${SUPABASE_URL}/rest/v1/${q.table}`)
  url.searchParams.set('select', q.select)
  for (const [k, v] of Object.entries(q.params ?? {})) url.searchParams.set(k, v)
  url.searchParams.set('offset', String(offset))
  url.searchParams.set('limit', String(limit))
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    const r = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        apikey: PUBLISHABLE_KEY,
        Accept: 'application/json',
        ...(q.schema && q.schema !== 'public' ? { 'Accept-Profile': q.schema } : {}),
      },
    })
    if (!r.ok) throw new Error(`${q.schema ?? 'public'}.${q.table}: HTTP ${r.status}`)
    return (await r.json()) as T[]
  } finally {
    clearTimeout(timer)
  }
}

/** Every row of a query, paged by 1000 (the API's row cap). */
export async function select<T>(q: Query): Promise<T[]> {
  const out: T[] = []
  const max = q.max ?? Infinity
  for (let offset = 0; offset < max; offset += PAGE) {
    const limit = Math.min(PAGE, max - offset)
    const rows = await getPage<T>(q, offset, limit)
    out.push(...rows)
    if (rows.length < limit) break
  }
  return out
}
