import { Link } from 'react-router'
import type { MccCode, MccData } from '@/lib/types'
import { cx } from '@/lib/format'

/** Brand codes: 3000–3999 belong to single airlines, car-rental firms and hotel chains. */
export function isBrandCode(code: string): boolean {
  const n = Number(code)
  return n >= 3000 && n <= 3999
}

export function categorySlug(data: MccData, name: string): string | null {
  return data.categories.find((c) => c.name === name)?.slug ?? null
}

/** Up to `count` codes on each side of this one in the same category, in code order. */
export function neighbours(data: MccData, mcc: MccCode, count = 4): MccCode[] {
  const same = data.codes.filter((m) => m.category === mcc.category)
  const i = same.findIndex((m) => m.code === mcc.code)
  return [...same.slice(Math.max(0, i - count), i), ...same.slice(i + 1, i + 1 + count)]
}

export function MccRow({ mcc, tierLabel, showCategory }: { mcc: MccCode; tierLabel: Record<string, string>; showCategory?: boolean }) {
  return (
    <Link to={`/mcc/${mcc.code}`} className="press flex min-h-11 items-center gap-3 px-3 py-2">
      <span className="w-11 shrink-0 font-mono text-[14px] font-semibold">{mcc.code}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] leading-snug">{mcc.name}</span>
        {showCategory && <span className="block font-mono text-[10.5px] uppercase tracking-[0.06em] text-muted-foreground">{mcc.category}</span>}
      </span>
      <span className="shrink-0 font-mono text-meta text-muted-foreground">{tierLabel[mcc.tier]}</span>
    </Link>
  )
}

/** The site's tier tints: neutral, amber, red, ink. */
const TIER_CLASS: Record<MccCode['tier'], string> = {
  low: 'bg-secondary text-foreground',
  medium: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
  high: 'bg-red-500/15 text-red-800 dark:text-red-300',
  prohibited: 'bg-foreground text-background',
}

export function TierBadge({ tier, children }: { tier: MccCode['tier']; children: React.ReactNode }) {
  return <span className={cx('rounded-[2px] px-2.5 py-1 font-mono text-meta', TIER_CLASS[tier])}>{children}</span>
}
