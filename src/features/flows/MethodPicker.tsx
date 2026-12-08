import { useMemo, useState } from 'react'
import { Check, LayoutGrid, List, X } from 'lucide-react'
import type { Catalog } from '@/lib/data'
import type { FlowCatalogItem, Method } from '@/lib/types'
import { usePref } from '@/lib/store'
import { cx } from '@/lib/format'
import { haptic } from '@/tg/telegram'
import { Chip, LogoTile, Rail, SearchInput } from '@/ui'
import { PREVIEW_FLOWS, variantLabel, type PickedFlow } from './flowLib'

const PAGE_SIZE = 48

const REGIONS: { key: string; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'WW', label: 'Worldwide' },
  { key: 'EU', label: 'Europe' },
  { key: 'NA', label: 'North America' },
  { key: 'SA', label: 'South America' },
  { key: 'AS', label: 'Asia' },
  { key: 'AF', label: 'Africa' },
  { key: 'OC', label: 'Oceania' },
]

function typeOf(m: Method | undefined): string {
  const raw = m?.useCases?.[0] || m?.sectors?.[0] || 'other'
  const text = String(raw).replace(/_/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function flowsLabel(entry: FlowCatalogItem): string {
  return entry.variants.length > 1 ? entry.variants.map(variantLabel).join(' · ') : '1 flow'
}

/** Step 2: pick the methods whose flows to rebuild (the site's FlowMethodPicker, "Your flows" tray on top). */
export function MethodPicker({
  flows,
  catalog,
  picked,
  onChange,
  query,
  onQuery,
  single,
  formatTitle,
  onChangeFormat,
}: {
  flows: FlowCatalogItem[]
  catalog: Catalog
  picked: PickedFlow[]
  onChange: (next: PickedFlow[]) => void
  query: string
  onQuery: (value: string) => void
  /** Preview: one flow, so picking a method replaces the current one. */
  single: boolean
  formatTitle: string
  onChangeFormat: () => void
}) {
  const [view, setView] = usePref<'grid' | 'list'>('flows.view', 'grid')
  const [region, setRegion] = useState('all')
  const [limit, setLimit] = useState(PAGE_SIZE)

  const ordered = useMemo(
    () =>
      [...flows].sort((a, b) => {
        const ra = catalog.methodById.get(a.id)?.popularityRank ?? Number.POSITIVE_INFINITY
        const rb = catalog.methodById.get(b.id)?.popularityRank ?? Number.POSITIVE_INFINITY
        return ra === rb ? a.name.localeCompare(b.name) : ra - rb
      }),
    [flows, catalog],
  )

  const needle = query.trim().toLowerCase()
  const matches = ordered.filter((entry) => {
    const m = catalog.methodById.get(entry.id)
    if (region === 'WW' && !m?.worldwide) return false
    if (region !== 'all' && region !== 'WW' && !m?.continents.includes(region)) return false
    if (!needle) return true
    return `${entry.name} ${m?.region ?? ''} ${typeOf(m)}`.toLowerCase().includes(needle)
  })
  const shown = matches.slice(0, limit)

  const pickedIds = Array.from(new Set(picked.map((p) => p.id)))
  const flowCount = picked.length
  const overPreview = single && flowCount > PREVIEW_FLOWS
  const isPicked = (id: string) => picked.some((p) => p.id === id)

  const toggleMethod = (entry: FlowCatalogItem) => {
    haptic.select()
    if (isPicked(entry.id)) {
      onChange(picked.filter((p) => p.id !== entry.id))
      return
    }
    const next = { id: entry.id, name: entry.name, variant: entry.variants[0] }
    onChange(single ? [next] : [...picked, next])
  }

  const toggleVariant = (entry: FlowCatalogItem, variant: string) => {
    haptic.select()
    const current = picked.filter((p) => p.id === entry.id)
    const on = current.some((p) => p.variant === variant)
    if (on) {
      // A picked method keeps at least one flow; remove the method itself with its × button.
      if (current.length === 1) return
      onChange(picked.filter((p) => !(p.id === entry.id && p.variant === variant)))
      return
    }
    const next = { id: entry.id, name: entry.name, variant }
    // Preview has one flow: P2C and P2P swap instead of adding up.
    onChange(single ? [...picked.filter((p) => p.id !== entry.id), next] : [...picked, next])
  }

  return (
    <div className="space-y-5">
      <aside aria-label="Your flows" className="rounded-[4px] border border-border bg-card">
        <div className="space-y-2 border-b border-border px-3.5 py-3.5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[16px] font-semibold">Your flows</h2>
            <span className="font-mono text-[12px] text-muted-foreground">
              {pickedIds.length} {pickedIds.length === 1 ? 'method' : 'methods'} · {flowCount} {flowCount === 1 ? 'flow' : 'flows'}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-mono text-[12px] text-muted-foreground">{single ? 'Free Preview · one flow' : `${formatTitle} · any number of flows`}</p>
            <button type="button" onClick={onChangeFormat} className="shrink-0 font-mono text-[12px] text-accent">
              Change format
            </button>
          </div>
          {overPreview ? (
            <p className="text-[13px] leading-snug" role="status">
              Preview includes one flow. Remove {flowCount - PREVIEW_FLOWS}, or change the format for more.
            </p>
          ) : null}
        </div>
        {pickedIds.length === 0 ? (
          <p className="px-3.5 py-4 text-center text-[13px] leading-relaxed text-muted-foreground">Nothing picked yet. Select a method to add its flow.</p>
        ) : (
          <ul className="max-h-[38dvh] divide-y divide-border overflow-y-auto">
            {pickedIds.map((id) => {
              const entry = flows.find((f) => f.id === id)
              if (!entry) return null
              const m = catalog.methodById.get(id)
              return (
                <li key={id} className="space-y-2 px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <LogoTile src={m?.icon} name={entry.name} size={32} />
                    <span className="min-w-0 flex-1 truncate text-[14px] font-medium">{entry.name}</span>
                    <button type="button" onClick={() => toggleMethod(entry)} aria-label={`Remove ${entry.name}`} className="flex h-9 w-9 items-center justify-center rounded-[3px] text-muted-foreground active:bg-secondary">
                      <X className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                  {entry.variants.length > 1 ? (
                    <div className="flex gap-1.5 pl-[42px]" role="group" aria-label={`${entry.name} flows`}>
                      {entry.variants.map((variant) => {
                        const on = picked.some((p) => p.id === id && p.variant === variant)
                        return (
                          <button
                            key={variant}
                            type="button"
                            aria-pressed={on}
                            onClick={() => toggleVariant(entry, variant)}
                            className={cx('min-h-9 rounded-[3px] border px-3 font-mono text-[12px] uppercase', on ? 'border-foreground bg-foreground text-background' : 'border-border text-foreground/80')}
                          >
                            {variant}
                          </button>
                        )
                      })}
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
      </aside>

      <section className="space-y-3.5" aria-label="Payment methods">
        <div className="flex items-center gap-2">
          <SearchInput
            className="min-w-0 flex-1"
            value={query}
            onChange={(v) => {
              setLimit(PAGE_SIZE)
              onQuery(v)
            }}
            placeholder="Search by method, region or type"
          />
          <div role="group" aria-label="View" className="inline-flex shrink-0 overflow-hidden rounded-[3px] border border-border">
            {(
              [
                ['grid', LayoutGrid, 'Grid view'],
                ['list', List, 'List view'],
              ] as const
            ).map(([mode, Icon, label], i) => (
              <button
                key={mode}
                type="button"
                aria-label={label}
                aria-pressed={view === mode}
                onClick={() => {
                  haptic.select()
                  setView(mode)
                }}
                className={cx('flex h-[46px] w-10 items-center justify-center', i > 0 && 'border-l border-border', view === mode ? 'bg-secondary text-foreground' : 'text-muted-foreground')}
              >
                <Icon className="h-4 w-4" aria-hidden />
              </button>
            ))}
          </div>
        </div>

        <Rail>
          {REGIONS.map((r) => (
            <Chip
              key={r.key}
              active={region === r.key}
              onClick={() => {
                setLimit(PAGE_SIZE)
                setRegion(r.key)
              }}
            >
              {r.label}
            </Chip>
          ))}
        </Rail>

        <div className="flex justify-between gap-3 font-mono text-[12px] uppercase tracking-[0.06em] text-muted-foreground">
          <span>
            {matches.length} {matches.length === 1 ? 'method' : 'methods'}
          </span>
          <span>Most used first</span>
        </div>

        {shown.length === 0 ? (
          <p className="rounded-[3px] border border-dashed border-border px-4 py-10 text-center text-[14px] text-muted-foreground">No methods match. Try another name or region.</p>
        ) : view === 'grid' ? (
          <ul className="grid grid-cols-2 gap-2.5">
            {shown.map((entry) => {
              const m = catalog.methodById.get(entry.id)
              const on = isPicked(entry.id)
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleMethod(entry)}
                    className={cx('relative flex h-full w-full flex-col overflow-hidden rounded-[3px] border bg-card text-left', on ? 'border-accent ring-1 ring-inset ring-accent' : 'border-border')}
                  >
                    {on ? (
                      <span className="absolute right-2 top-2 z-10 flex h-[22px] w-[22px] items-center justify-center rounded-full border border-accent bg-card text-accent">
                        <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
                      </span>
                    ) : null}
                    <span className="logo-tile flex h-[72px] items-center justify-center border-b border-border p-3">
                      <LogoTile src={m?.icon} name={entry.name} size={44} className="border-0 !bg-transparent" />
                    </span>
                    <span className="flex flex-col gap-1 p-2.5">
                      <span className="line-clamp-2 text-[14px] font-semibold leading-snug tracking-tight">{entry.name}</span>
                      <span className="truncate font-mono text-[11.5px] text-muted-foreground">{m && m.region && m.region !== '—' ? m.region : typeOf(m)}</span>
                      <span className="font-mono text-[11.5px] text-muted-foreground">{flowsLabel(entry)}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <ul className="flex flex-col gap-2">
            {shown.map((entry) => {
              const m = catalog.methodById.get(entry.id)
              const on = isPicked(entry.id)
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleMethod(entry)}
                    className={cx('flex w-full items-center gap-3 rounded-[3px] border bg-card px-3 py-2.5 text-left', on ? 'border-accent ring-1 ring-inset ring-accent' : 'border-border')}
                  >
                    <LogoTile src={m?.icon} name={entry.name} size={40} />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate text-[14px] font-semibold">{entry.name}</span>
                      <span className="truncate font-mono text-[11.5px] text-muted-foreground">{[m && m.region && m.region !== '—' ? m.region : null, typeOf(m)].filter(Boolean).join(' · ')}</span>
                    </span>
                    <span
                      className={cx(
                        'inline-flex h-[30px] min-w-16 shrink-0 items-center justify-center rounded-[3px] font-mono text-[11.5px] uppercase tracking-[0.06em]',
                        on ? 'bg-accent/10 text-accent' : 'border border-border text-foreground/80',
                      )}
                    >
                      {on ? 'Added' : 'Add'}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        {matches.length > shown.length ? (
          <div className="flex justify-center pt-1">
            <button type="button" onClick={() => setLimit((n) => n + PAGE_SIZE)} className="min-h-10 rounded-[3px] border border-border bg-card px-4 text-[13px] active:bg-secondary">
              Show more · {matches.length - shown.length} left
            </button>
          </div>
        ) : null}
      </section>
    </div>
  )
}
