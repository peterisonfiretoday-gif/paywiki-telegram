import { useMemo } from 'react'
import { Check } from 'lucide-react'
import type { Content, Market } from '@/lib/types'
import { cx } from '@/lib/format'
import { haptic } from '@/tg/telegram'
import { Flag, SearchInput, toast } from '@/ui'
import { isWeightTotalValid, weightTotal } from './logic'

export function marketNameMap(content: Content): Map<string, Market> {
  return new Map(content.markets.map((m) => [m.code, m]))
}

/** Region-grouped market grid with search, a cap, and markets that cannot be removed ("kept"). */
export function MarketSelector({
  content,
  selected,
  locked,
  cap,
  query,
  onQuery,
  onToggle,
  hideUntilQuery,
}: {
  content: Content
  selected: string[]
  locked: ReadonlySet<string>
  cap: number
  query: string
  onQuery: (q: string) => void
  onToggle: (code: string) => void
  hideUntilQuery?: boolean
}) {
  const selectedSet = useMemo(() => new Set(selected), [selected])
  const groups = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return content.marketsByRegion
      .map((g) => ({
        region: g.region,
        markets: needle ? g.markets.filter((m) => m.name.toLowerCase().includes(needle) || m.code.toLowerCase() === needle || g.region.toLowerCase().includes(needle)) : g.markets,
      }))
      .filter((g) => g.markets.length > 0)
  }, [content, query])
  const hidden = hideUntilQuery && query.trim().length === 0
  const full = selected.length >= cap

  return (
    <div className="flex flex-col gap-4">
      <SearchInput value={query} onChange={onQuery} placeholder="Search countries" />
      {hidden && <p className="font-mono text-meta text-muted-foreground">Search to add a market.</p>}
      {!hidden && groups.length === 0 && <p className="font-mono text-meta text-muted-foreground">No markets match.</p>}
      {(hidden ? [] : groups).map((group) => (
        <div key={group.region} className="flex flex-col gap-2.5">
          <div className="font-mono text-meta uppercase tracking-[0.12em] text-muted-foreground">{group.region}</div>
          <div className="grid grid-cols-2 gap-2">
            {group.markets.map((market) => {
              const on = selectedSet.has(market.code)
              const held = locked.has(market.code)
              return (
                <button
                  key={market.code}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    if (held) {
                      haptic.warning()
                      toast("Markets can't be removed on this format")
                      return
                    }
                    if (!on && full) {
                      haptic.warning()
                      toast(`All ${cap} slots are used`)
                      return
                    }
                    haptic.select()
                    onToggle(market.code)
                  }}
                  className={cx(
                    'flex min-h-11 min-w-0 items-center justify-between gap-2 rounded-[3px] border px-2.5 py-2 text-left transition-colors',
                    on ? 'border-accent bg-accent/[0.08] text-accent' : 'border-border bg-card text-foreground active:bg-secondary',
                    !on && full && 'opacity-50',
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Flag iso2={market.code} size={18} />
                    <span className="truncate text-[13.5px] font-medium">{market.name}</span>
                  </span>
                  {held ? (
                    <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] opacity-70">kept</span>
                  ) : on ? (
                    <Check className="h-4 w-4 shrink-0" aria-hidden />
                  ) : null}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

/** One weight input per market, and the running total (must be exactly 100.00). */
export function WeightEditor({
  codes,
  names,
  weights,
  onChange,
}: {
  codes: string[]
  names: Map<string, Market>
  weights: Record<string, number>
  onChange: (code: string, value: number) => void
}) {
  const total = weightTotal(weights, codes)
  const valid = isWeightTotalValid(total)
  return (
    <div className="flex flex-col gap-2.5">
      {codes.map((code) => (
        <label key={code} className="flex items-center justify-between gap-3 rounded-[3px] border border-border bg-card px-3 py-2.5">
          <span className="flex min-w-0 items-center gap-2.5">
            <Flag iso2={code} size={20} />
            <span className="truncate text-[14px] font-medium">{names.get(code)?.name ?? code}</span>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            <input
              type="number"
              inputMode="decimal"
              min={0.01}
              max={100}
              step={0.01}
              aria-label={`${names.get(code)?.name ?? code} weight`}
              value={weights[code] ? weights[code] : ''}
              onChange={(e) => onChange(code, e.target.value === '' ? 0 : Number(e.target.value))}
              className="h-10 w-[88px] rounded-[3px] border border-input bg-background px-2 text-right font-mono text-[16px] outline-none focus:border-accent"
            />
            <span className="font-mono text-meta text-muted-foreground">%</span>
          </span>
        </label>
      ))}
      <div className="flex items-center justify-between px-1 pt-1 font-mono text-meta">
        <span className="uppercase tracking-[0.06em] text-muted-foreground">Total</span>
        <span className={valid ? 'text-accent' : 'text-destructive'}>{total.toFixed(2)}%</span>
      </div>
    </div>
  )
}
