import { useDeferredValue, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useCatalog } from '@/lib/data'
import { markTerms, searchCorpus, type SearchResult, type SearchResultType } from '@/lib/search'
import { usePref } from '@/lib/store'
import { haptic } from '@/tg/telegram'
import { Card, Chip, Empty, Flag, LoadMore, LogoTile, MonoLabel, Page, Rail, SearchInput, StatusChip } from '@/ui'

const KIND: Record<SearchResultType, string> = { method: 'Method', bank: 'Bank', currency: 'Currency', country: 'Country' }
const FACETS: { key: SearchResultType | 'all'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'method', label: 'Methods' },
  { key: 'bank', label: 'Banks' },
  { key: 'currency', label: 'Currencies' },
  { key: 'country', label: 'Countries' },
]
const PAGE = 30

function Leading({ r }: { r: SearchResult }) {
  if (r.type === 'country') return <Flag iso2={r.iso2} size={30} />
  if (r.type === 'currency')
    return <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[3px] border border-border bg-card font-mono text-[11px] text-foreground/80">{r.id}</span>
  return <LogoTile src={r.icon} name={r.title} />
}

function Marked({ text, terms }: { text: string; terms: string[] }) {
  return (
    <>
      {markTerms(text, terms).map((p, i) =>
        p.hit ? (
          <mark key={i} className="bg-accent/20 text-inherit">
            {p.text}
          </mark>
        ) : (
          p.text
        ),
      )}
    </>
  )
}

function ResultRow({ r, onOpen }: { r: SearchResult; onOpen: () => void }) {
  return (
    <Link to={r.path} onClick={onOpen} className="press flex items-center gap-3 px-3 py-3">
      <Leading r={r} />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium leading-snug line-clamp-1">
          <Marked text={r.title} terms={r.matchedTerms} />
        </span>
        <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground line-clamp-2">
          <Marked text={r.snippet} terms={r.matchedTerms} />
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <MonoLabel className="!text-[10px]">{KIND[r.type]}</MonoLabel>
        {r.discontinued && <StatusChip className="!text-[10.5px]">Discontinued</StatusChip>}
      </span>
    </Link>
  )
}

export default function SearchScreen() {
  const catalog = useCatalog()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const type = (params.get('type') as SearchResultType | 'all' | null) ?? 'all'
  const deferred = useDeferredValue(q)
  const [recent, setRecent] = usePref<string[]>('search.recent', [])
  const [shown, setShown] = useState(PAGE)

  const set = (patch: Record<string, string | null>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const [k, v] of Object.entries(patch)) v ? next.set(k, v) : next.delete(k)
        return next
      },
      { replace: true, preventScrollReset: true },
    )

  const response = useMemo(() => searchCorpus(catalog, deferred, type), [catalog, deferred, type])
  const remember = () => {
    const term = q.trim()
    if (term.length >= 2) setRecent([term, ...recent.filter((r) => r.toLowerCase() !== term.toLowerCase())].slice(0, 8))
  }
  const rest = response.bestMatch ? response.results.filter((r) => r !== response.bestMatch) : response.results
  const popular = useMemo(() => [...catalog.liveMethods].sort((a, b) => (a.popularityRank ?? 1e9) - (b.popularityRank ?? 1e9)).slice(0, 8), [catalog])

  return (
    <Page>
      <div className="sticky z-30 -mx-4 space-y-2.5 border-b border-border bg-background/95 px-4 py-3 backdrop-blur-sm" style={{ top: 'calc(var(--header-h) + var(--safe-top))' }}>
        <SearchInput
          autoFocus={!q}
          value={q}
          onChange={(v) => {
            set({ q: v || null })
            setShown(PAGE)
          }}
          onSubmit={remember}
          placeholder="Search methods, banks, countries"
        />
        {q.trim() && (
          <Rail>
            {FACETS.map((f) => (
              <Chip key={f.key} active={type === f.key} count={response.facets[f.key]} onClick={() => set({ type: f.key === 'all' ? null : f.key })}>
                {f.label}
              </Chip>
            ))}
          </Rail>
        )}
      </div>

      {!q.trim() ? (
        <div className="space-y-6 pt-5">
          {recent.length > 0 && (
            <section>
              <div className="mb-2.5 flex items-baseline justify-between">
                <MonoLabel>Recent searches</MonoLabel>
                <button type="button" className="text-[13px] text-muted-foreground" onClick={() => setRecent([])}>
                  Clear
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {recent.map((r) => (
                  <Chip key={r} onClick={() => set({ q: r })}>
                    {r}
                  </Chip>
                ))}
              </div>
            </section>
          )}
          <section>
            <MonoLabel className="mb-2.5 block">Most looked-up methods</MonoLabel>
            <div className="flex flex-wrap gap-1.5">
              {popular.map((m) => (
                <Chip key={m.id} to={`/payment-methods/${m.slug}`}>
                  {m.name}
                </Chip>
              ))}
            </div>
          </section>
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            Search covers {catalog.methods.length} methods, {catalog.banks.length} banks, {catalog.countries.length} countries and {catalog.currencies.length} currencies in this sample. Try a name, an ISO code, a BIC or a currency
            symbol.
          </p>
        </div>
      ) : response.results.length === 0 ? (
        <div className="pt-6">
          <Empty title="No matches.">Check the spelling, or try a shorter name, an ISO code or a currency code.</Empty>
        </div>
      ) : (
        <div className="pt-4">
          {response.bestMatch && (
            <div className="mb-4">
              <MonoLabel className="mb-2 block text-accent">Best match</MonoLabel>
              <Card className="border-accent/50">
                <ResultRow r={response.bestMatch} onOpen={remember} />
              </Card>
            </div>
          )}
          {rest.length > 0 && (
            <>
              <MonoLabel className="mb-2 block">
                {response.results.length} {response.results.length === 1 ? 'entry matches' : 'entries match'}
              </MonoLabel>
              <Card>
                {rest.slice(0, shown).map((r) => (
                  <ResultRow key={r.type + r.id} r={r} onOpen={() => { haptic.tap(); remember() }} />
                ))}
              </Card>
              <LoadMore shown={Math.min(shown, rest.length)} total={rest.length} onMore={() => setShown((n) => n + PAGE)} />
            </>
          )}
        </div>
      )}
    </Page>
  )
}
