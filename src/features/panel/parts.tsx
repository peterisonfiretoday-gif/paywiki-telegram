import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cx } from '@/lib/format'
import { Button, Crumbs, Page } from '@/ui'

export const PANEL_CRUMBS = [{ label: 'Account', to: '/account' }, { label: 'Growth panel' }]

export interface GateStep {
  k: string
  t: string
  d: string
  accent: boolean
}

/** The site's gate layout: eyebrow, statement, explanation, and a card of numbered steps. */
export function GateLayout({
  eyebrow,
  title,
  body,
  secondary,
  stepsTitle,
  stepsMeta,
  steps,
  children,
}: {
  eyebrow: string
  title: string
  body: string
  secondary?: { label: string; to?: string; onClick?: () => void }[]
  stepsTitle: string
  stepsMeta: string
  steps: GateStep[]
  children?: ReactNode
}) {
  return (
    <Page>
      <Crumbs items={PANEL_CRUMBS} />
      <header className="space-y-3 pt-5 pb-5">
        <div className="font-mono text-meta uppercase tracking-[0.16em] text-accent">{eyebrow}</div>
        <h1 className="text-[28px] font-semibold leading-[1.05] tracking-[-0.035em] text-balance">{title}</h1>
        <p className="font-serif text-[16.5px] leading-[1.5] text-muted-foreground text-pretty">{body}</p>
        {secondary && secondary.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {secondary.map((s) => (
              <Button key={s.label} variant="ink" to={s.to} onClick={s.onClick}>
                {s.label}
              </Button>
            ))}
          </div>
        )}
      </header>
      {children}
      <div className="mt-5 rounded-[4px] border border-border bg-card">
        <div className="flex items-baseline justify-between border-b border-border px-4 py-3">
          <span className="text-[14px] font-semibold tracking-[-0.01em]">{stepsTitle}</span>
          <span className="font-mono text-meta text-muted-foreground">{stepsMeta}</span>
        </div>
        <ol className="divide-y divide-border">
          {steps.map((s) => (
            <li key={s.k + s.t} className="grid grid-cols-[44px_minmax(0,1fr)] gap-3 px-4 py-3.5">
              <span className={cx('font-mono text-meta uppercase tracking-[0.08em] pt-0.5', s.accent ? 'text-accent' : 'text-muted-foreground')}>{s.k}</span>
              <span>
                <span className={cx('block text-[15px] font-medium leading-snug', !s.accent && 'text-muted-foreground')}>{s.t}</span>
                <span className="mt-0.5 block font-serif text-[14.5px] leading-snug text-muted-foreground">{s.d}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </Page>
  )
}

/** A clearly marked control that only exists in the prototype (stands in for staff or time passing). */
export function PrototypeControl({ children, note }: { children: ReactNode; note: string }) {
  return (
    <div className="mt-5 rounded-[4px] border border-dashed border-border px-4 py-4">
      <div className="font-mono text-meta uppercase tracking-[0.12em] text-muted-foreground">Prototype only</div>
      <p className="mt-1.5 text-[13px] leading-snug text-muted-foreground">{note}</p>
      <div className="mt-3 flex flex-wrap gap-2">{children}</div>
    </div>
  )
}

/** Coverage bar: accent fill on a muted track. */
export function Bar({ value, max = 100, dim, className }: { value: number; max?: number; dim?: boolean; className?: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0
  return (
    <div className={cx('h-2 bg-muted', className)}>
      <div className="h-full bg-accent" style={{ width: `${pct}%`, opacity: dim ? 0.28 : 1 }} />
    </div>
  )
}

export function Legend({ estimates }: { estimates?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-[18px] gap-y-2 font-mono text-meta text-muted-foreground">
      <div className="flex items-center gap-[7px]">
        <span className="h-2 w-[18px] bg-accent" />
        <span>listed by you</span>
      </div>
      <div className="flex items-center gap-[7px]">
        <span className="h-2 w-[18px] bg-accent opacity-[0.28]" />
        <span>not listed</span>
      </div>
      {estimates && (
        <div className="flex items-center gap-[7px]">
          <span>~</span>
          <span>derived, indicative or estimated</span>
        </div>
      )}
    </div>
  )
}

export function AccentLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="text-[13px] font-medium text-accent">
      {children}
    </Link>
  )
}
