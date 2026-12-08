import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { X, SlidersHorizontal, Check } from 'lucide-react'
import { cx } from '@/lib/format'
import { haptic, useBackHandler } from '@/tg/telegram'
import { Button } from './basics'
import { SearchInput } from './forms'

/**
 * Bottom sheet: the app's replacement for the site's sidebars, dropdowns and dialogs.
 * Telegram's Back button closes it before it leaves the screen.
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  tall,
}: {
  open: boolean
  onClose: () => void
  title?: ReactNode
  children: ReactNode
  footer?: ReactNode
  tall?: boolean
}) {
  useBackHandler(open, onClose)
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center" role="dialog" aria-modal="true">
      <button type="button" aria-label="Close" className="anim-fade absolute inset-0 bg-black/45" onClick={onClose} />
      <div
        className={cx('anim-sheet relative flex w-full max-w-[680px] flex-col rounded-t-[10px] border border-b-0 border-border bg-background', tall ? 'h-[88dvh]' : 'max-h-[88dvh]')}
        style={{ paddingBottom: 'var(--safe-bottom)' }}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div className="min-w-0 text-[16px] font-semibold tracking-[-0.01em] line-clamp-1">{title}</div>
          <button type="button" aria-label="Close" onClick={onClose} className="-mr-2 flex h-9 w-9 items-center justify-center text-muted-foreground active:text-foreground">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">{children}</div>
        {footer && <div className="shrink-0 border-t border-border px-4 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

// ── filters ──────────────────────────────────────────────────────────────────────────────────────

export interface FacetOption {
  value: string
  label: string
  count?: number
}
export interface Facet {
  key: string
  label: string
  options: FacetOption[]
  /** Single choice (radio) instead of multi-select. */
  single?: boolean
  /** A note under the facet title. */
  note?: string
}
export type FacetValues = Record<string, string[]>

export function countActive(values: FacetValues) {
  return Object.values(values).reduce((n, v) => n + v.length, 0)
}

/** The "Filters" button that opens the facet sheet, with the number of active filters. */
export function FilterButton({ active, onClick, label = 'Filters' }: { active: number; onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={() => {
        haptic.tap()
        onClick()
      }}
      className={cx(
        'inline-flex shrink-0 items-center gap-1.5 rounded-[3px] border px-3 text-[13px] min-h-10',
        active ? 'border-accent text-accent' : 'border-border text-foreground/85 active:bg-secondary',
      )}
    >
      <SlidersHorizontal className="h-4 w-4" aria-hidden />
      {label}
      {active > 0 && <span className="font-mono text-[11px]">{active}</span>}
    </button>
  )
}

function FacetBlock({ facet, selected, onToggle }: { facet: Facet; selected: string[]; onToggle: (value: string) => void }) {
  const [q, setQ] = useState('')
  const [all, setAll] = useState(false)
  const long = facet.options.length > 12
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return needle ? facet.options.filter((o) => o.label.toLowerCase().includes(needle)) : facet.options
  }, [facet.options, q])
  const visible = long && !all && !q ? [...filtered.filter((o) => selected.includes(o.value)), ...filtered.filter((o) => !selected.includes(o.value))].slice(0, 10) : filtered
  return (
    <div className="border-b border-border py-4 first:pt-0 last:border-0">
      <div className="mb-2.5 flex items-baseline justify-between">
        <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">{facet.label}</span>
        {selected.length > 0 && <span className="font-mono text-[11px] text-accent">{selected.length} selected</span>}
      </div>
      {facet.note && <p className="mb-2.5 text-[12.5px] text-muted-foreground leading-snug">{facet.note}</p>}
      {long && <SearchInput value={q} onChange={setQ} placeholder={`Find ${facet.label.toLowerCase()}`} className="mb-2.5" />}
      <div className="flex flex-wrap gap-1.5">
        {visible.map((o) => {
          const on = selected.includes(o.value)
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              onClick={() => {
                haptic.select()
                onToggle(o.value)
              }}
              className={cx(
                'inline-flex items-center gap-1.5 rounded-[3px] border px-2.5 py-1.5 text-[13px] min-h-9',
                on ? 'border-accent text-accent bg-accent/[0.07]' : 'border-border text-foreground/85 active:bg-secondary',
              )}
            >
              {on && <Check className="h-3.5 w-3.5" aria-hidden />}
              {o.label}
              {o.count != null && <span className="font-mono text-[11px] text-muted-foreground">{o.count}</span>}
            </button>
          )
        })}
        {!visible.length && <span className="text-[13px] text-muted-foreground">No matches.</span>}
      </div>
      {long && !q && filtered.length > 10 && (
        <button type="button" className="mt-2.5 text-[13px] text-accent" onClick={() => setAll((v) => !v)}>
          {all ? 'Show fewer' : `Show all ${filtered.length}`}
        </button>
      )}
    </div>
  )
}

/** All of a list's facets in one sheet. Changes apply as you tap; the footer shows the live count. */
export function FacetSheet({
  open,
  onClose,
  facets,
  values,
  onChange,
  resultCount,
  noun = 'results',
  children,
}: {
  open: boolean
  onClose: () => void
  facets: Facet[]
  values: FacetValues
  onChange: (next: FacetValues) => void
  resultCount: number
  noun?: string
  children?: ReactNode
}) {
  const active = countActive(values)
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Filters"
      tall
      footer={
        <div className="flex gap-2">
          <Button variant="ink" disabled={!active} onClick={() => onChange({})}>
            Clear{active ? ` ${active}` : ''}
          </Button>
          <Button variant="primary" full onClick={onClose}>
            Show {resultCount.toLocaleString('en-US')} {noun}
          </Button>
        </div>
      }
    >
      {children}
      {facets.map((f) => (
        <FacetBlock
          key={f.key}
          facet={f}
          selected={values[f.key] ?? []}
          onToggle={(value) => {
            const cur = values[f.key] ?? []
            const next = f.single ? (cur.includes(value) ? [] : [value]) : cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value]
            const out = { ...values, [f.key]: next }
            if (!next.length) delete out[f.key]
            onChange(out)
          }}
        />
      ))}
    </Sheet>
  )
}

/** Removable chips for the active filters, shown under the toolbar. */
export function ActiveFilters({ facets, values, onChange }: { facets: Facet[]; values: FacetValues; onChange: (next: FacetValues) => void }) {
  const chips: { key: string; value: string; label: string }[] = []
  for (const f of facets) for (const v of values[f.key] ?? []) chips.push({ key: f.key, value: v, label: f.options.find((o) => o.value === v)?.label ?? v })
  if (!chips.length) return null
  return (
    <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 no-scrollbar">
      {chips.map((c) => (
        <button
          key={c.key + c.value}
          type="button"
          onClick={() => {
            haptic.tap()
            const next = (values[c.key] ?? []).filter((v) => v !== c.value)
            const out = { ...values, [c.key]: next }
            if (!next.length) delete out[c.key]
            onChange(out)
          }}
          className="inline-flex shrink-0 items-center gap-1 rounded-[3px] border border-accent px-2 py-1 text-[12.5px] text-accent"
        >
          {c.label}
          <X className="h-3 w-3" aria-hidden />
        </button>
      ))}
      <button type="button" className="shrink-0 px-1 text-[12.5px] text-muted-foreground" onClick={() => onChange({})}>
        Clear all
      </button>
    </div>
  )
}
