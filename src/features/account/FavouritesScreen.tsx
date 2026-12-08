import { useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Plus, X } from 'lucide-react'
import { useCatalog, useData } from '@/lib/data'
import { typeLabel } from '@/lib/domain'
import { FAVOURITES_CAP, setState, toggleFavourite, usePref, useStore, type Fav, type FavKind } from '@/lib/store'
import { haptic } from '@/tg/telegram'
import { Button, Card, Chip, Crumbs, Empty, Flag, LogoTile, MonoLabel, Page, PageHeader, Rail, SearchInput, Segmented, StatusChip, TextLink, toast } from '@/ui'
import { crumbs } from './shared'
import { UndoBar } from './UndoBar'

type Sort = 'recent' | 'az' | 'news'
const SORTS: { id: Sort; label: string }[] = [
  { id: 'recent', label: 'Recently added' },
  { id: 'az', label: 'A–Z' },
  { id: 'news', label: 'Most news' },
]
const NOUN: Record<FavKind, { one: string; many: string; index: string }> = {
  methods: { one: 'method', many: 'methods', index: '/payment-methods' },
  banks: { one: 'bank', many: 'banks', index: '/banks' },
  countries: { one: 'country', many: 'countries', index: '/countries' },
}

interface Row {
  id: string
  name: string
  href: string
  icon: string | null
  flag: string | null
  meta: string
  discontinued: boolean
  news: number
  at: string
}

export default function FavouritesScreen() {
  const catalog = useCatalog()
  const news = useData('news')
  const favourites = useStore((s) => s.favourites)
  const [tab, setTab] = usePref<FavKind>('favourites.tab', 'methods')
  const [sort, setSort] = usePref<Sort>('favourites.sort', 'recent')
  const [query, setQuery] = useState('')
  const [undo, setUndo] = useState<{ kind: FavKind; fav: Fav; index: number; name: string } | null>(null)
  const noun = NOUN[tab]

  // News in the last 30 days of the sample, per followed entity.
  const newsCount = useMemo(() => {
    const latest = news.reduce((max, n) => (n.createdAt > max ? n.createdAt : max), '')
    const since = latest ? new Date(Date.parse(latest) - 30 * 86_400_000).toISOString() : ''
    const recent = news.filter((n) => n.createdAt >= since)
    return (kind: FavKind, id: string): number => {
      if (kind === 'methods') return recent.filter((n) => n.methodIds.includes(id)).length
      if (kind === 'countries') return recent.filter((n) => n.countryCodes.includes(id)).length
      const methods = new Set(catalog.bankById.get(id)?.methodIds ?? [])
      return recent.filter((n) => n.methodIds.some((m) => methods.has(m))).length
    }
  }, [news, catalog])

  const describe = useCallback(
    (kind: FavKind, id: string, at: string): Row | null => {
      if (kind === 'methods') {
        const m = catalog.methodById.get(id)
        if (!m) return null
        return { id, name: m.name, href: `/payment-methods/${m.slug}`, icon: m.icon, flag: null, meta: `${typeLabel(m.type)} · ${m.iso2.length} ${m.iso2.length === 1 ? 'market' : 'markets'}`, discontinued: m.discontinued, news: newsCount(kind, id), at }
      }
      if (kind === 'banks') {
        const b = catalog.bankById.get(id)
        if (!b) return null
        const country = b.countryCode ? (catalog.countryByIso2.get(b.countryCode)?.name ?? b.countryCode) : null
        return { id, name: b.name, href: `/banks/${b.slug}`, icon: b.icon, flag: null, meta: [country, `${b.methodIds.length} methods`].filter(Boolean).join(' · '), discontinued: false, news: newsCount(kind, id), at }
      }
      const c = catalog.countryByIso2.get(id)
      if (!c) return null
      return { id, name: c.name, href: `/countries/${c.slug}`, icon: null, flag: c.iso2, meta: `${c.region} · ${c.methodCount} methods`, discontinued: false, news: newsCount(kind, id), at }
    },
    [catalog, newsCount],
  )

  const rows = useMemo(() => {
    const list = favourites[tab].map((f) => describe(tab, f.id, f.at)).filter((r): r is Row => !!r)
    if (sort === 'az') list.sort((a, b) => a.name.localeCompare(b.name))
    else if (sort === 'news') list.sort((a, b) => b.news - a.news || a.name.localeCompare(b.name))
    else list.sort((a, b) => b.at.localeCompare(a.at))
    return list
  }, [favourites, tab, sort, describe])

  const pool = tab === 'methods' ? catalog.liveMethods.length : tab === 'banks' ? catalog.banks.length : catalog.countries.length
  const full = favourites[tab].length >= FAVOURITES_CAP

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (needle.length < 2) return []
    const have = new Set(favourites[tab].map((f) => f.id))
    const source: { id: string; name: string }[] =
      tab === 'methods' ? catalog.liveMethods.map((m) => ({ id: m.id, name: m.name })) : tab === 'banks' ? catalog.banks.map((b) => ({ id: b.id, name: b.name })) : catalog.countries.map((c) => ({ id: c.iso2, name: c.name }))
    return source
      .filter((x) => !have.has(x.id) && x.name.toLowerCase().includes(needle))
      .sort((a, b) => Number(b.name.toLowerCase().startsWith(needle)) - Number(a.name.toLowerCase().startsWith(needle)) || a.name.localeCompare(b.name))
      .slice(0, 6)
      .map((x) => describe(tab, x.id, ''))
      .filter((r): r is Row => !!r)
  }, [query, tab, favourites, catalog, describe])

  const remove = (row: Row) => {
    const index = favourites[tab].findIndex((f) => f.id === row.id)
    if (index < 0) return
    const fav = favourites[tab][index]
    haptic.impact('light')
    toggleFavourite(tab, row.id)
    setUndo({ kind: tab, fav, index, name: row.name })
  }

  const restore = () => {
    if (!undo) return
    setState((s) => {
      if (s.favourites[undo.kind].some((f) => f.id === undo.fav.id)) return {}
      const list = [...s.favourites[undo.kind]]
      list.splice(Math.min(undo.index, list.length), 0, undo.fav)
      return { favourites: { ...s.favourites, [undo.kind]: list } }
    })
    haptic.success()
    setUndo(null)
  }
  const clearUndo = useCallback(() => setUndo(null), [])

  const follow = (row: Row) => {
    const result = toggleFavourite(tab, row.id)
    if (result === 'full') {
      haptic.warning()
      toast(`You can follow up to ${FAVOURITES_CAP} ${noun.many}.`)
      return
    }
    haptic.success()
    toast(`Following ${row.name}`)
  }

  const leading = (r: Row) => (r.flag ? <Flag iso2={r.flag} size={30} /> : <LogoTile src={r.icon} name={r.name} />)

  return (
    <Page>
      <Crumbs items={crumbs('Favourites')} />
      <PageHeader title="Favourites" intro="Methods, banks and countries you follow. They drive News for you, the weekly digest, and shortcuts across the wiki.">
        <div className="pt-1">
          <Button variant="ink" to="/news?view=following">
            News for you
          </Button>
        </div>
      </PageHeader>

      <Segmented
        ariaLabel="Favourites"
        full
        value={tab}
        onChange={(v) => {
          setTab(v)
          setQuery('')
        }}
        options={[
          { value: 'methods', label: `Methods · ${favourites.methods.length}` },
          { value: 'banks', label: `Banks · ${favourites.banks.length}` },
          { value: 'countries', label: `Countries · ${favourites.countries.length}` },
        ]}
      />

      <div className="mt-3 space-y-2">
        <SearchInput value={query} onChange={setQuery} placeholder={`Add a ${noun.one} — search ${pool} ${noun.many}`} />
        {full && <p className="font-mono text-meta text-muted-foreground">You can follow up to {FAVOURITES_CAP} {noun.many}.</p>}
        {query.trim().length >= 2 &&
          (matches.length ? (
            <Card>
              {matches.map((r) => (
                <div key={r.id} className="flex items-center gap-3 px-3 py-2.5">
                  {leading(r)}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium">{r.name}</span>
                    <span className="block truncate font-mono text-[11px] uppercase tracking-[0.06em] text-muted-foreground">{r.meta}</span>
                  </span>
                  <button
                    type="button"
                    aria-label={`Follow ${r.name}`}
                    onClick={() => follow(r)}
                    className="flex h-9 shrink-0 items-center gap-1 rounded-[3px] border border-border px-2.5 text-[13px] active:bg-secondary"
                  >
                    <Plus className="h-4 w-4" aria-hidden />
                    Follow
                  </button>
                </div>
              ))}
            </Card>
          ) : (
            <p className="font-mono text-meta text-muted-foreground">No {noun.many} match, or you already follow them.</p>
          ))}
      </div>

      <div className="flex items-center justify-between gap-3 pt-4 pb-2">
        <MonoLabel>
          {rows.length} of {FAVOURITES_CAP} {noun.many}
        </MonoLabel>
      </div>

      {rows.length === 0 ? (
        <Empty title={`No ${noun.many} followed yet.`} action={<Button variant="ink" to={noun.index}>Browse {noun.many}</Button>}>
          Follow methods, banks or countries to see news about them.
        </Empty>
      ) : (
        <>
          <Rail className="pb-3">
            {SORTS.map((s) => (
              <Chip key={s.id} active={sort === s.id} onClick={() => setSort(s.id)}>
                {s.label}
              </Chip>
            ))}
          </Rail>
          <Card>
            {rows.map((r) => (
              <div key={r.id} className="flex items-center gap-1 pr-1.5">
                <Link to={r.href} className="press flex min-w-0 flex-1 items-center gap-3 px-3 py-3">
                  {leading(r)}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[15px] font-medium leading-snug">{r.name}</span>
                      {r.discontinued && <StatusChip>Discontinued</StatusChip>}
                    </span>
                    <span className="mt-1 block truncate font-mono text-[11px] uppercase tracking-[0.06em] text-muted-foreground">{r.meta}</span>
                    <span className="mt-0.5 block font-mono text-[11px] uppercase tracking-[0.06em] text-muted-foreground">News 30d · {r.news}</span>
                  </span>
                </Link>
                <button type="button" aria-label={`Remove ${r.name}`} onClick={() => remove(r)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[3px] text-muted-foreground active:bg-secondary">
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </div>
            ))}
          </Card>
        </>
      )}

      <p className="mt-5 text-[13px] text-muted-foreground">
        Follow from any method, bank or country page too. <TextLink to="/payment-methods">Methods</TextLink> · <TextLink to="/banks">Banks</TextLink> · <TextLink to="/countries">Countries</TextLink>
      </p>

      {undo && <UndoBar text={`Removed ${undo.name}`} onUndo={restore} onDone={clearUndo} />}
    </Page>
  )
}
