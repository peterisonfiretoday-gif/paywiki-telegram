import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import type { FacetValues } from '@/ui/Sheet'

/**
 * List state lives in the URL (?q=…&sort=…&country=BR,AR), like on the site. Back restores the
 * exact list the reader left, and a filtered list can be shared as a link.
 */
export function useListParams(facetKeys: readonly string[]) {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const sort = params.get('sort')
  const values = useMemo(() => {
    const out: FacetValues = {}
    for (const k of facetKeys) {
      const raw = params.get(k)
      if (raw) out[k] = raw.split(',').filter(Boolean)
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, facetKeys.join('|')])

  const update = useCallback(
    (patch: Record<string, string | null>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [k, v] of Object.entries(patch)) {
            if (v == null || v === '') next.delete(k)
            else next.set(k, v)
          }
          return next
        },
        { replace: true, preventScrollReset: true },
      )
    },
    [setParams],
  )

  const setValues = useCallback(
    (next: FacetValues) => {
      const patch: Record<string, string | null> = {}
      for (const k of facetKeys) patch[k] = next[k]?.length ? next[k].join(',') : null
      update(patch)
    },
    [facetKeys, update],
  )

  return {
    q,
    sort,
    values,
    params,
    setQ: (v: string) => update({ q: v || null }),
    setSort: (v: string | null) => update({ sort: v }),
    setValues,
    setParam: (k: string, v: string | null) => update({ [k]: v }),
  }
}
