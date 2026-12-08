import { type ReactNode, type MouseEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ChevronRight, ArrowUpRight } from 'lucide-react'
import { asset } from '@/lib/data'
import { cx, initials } from '@/lib/format'
import { haptic, openExternal } from '@/tg/telegram'

// ── brand ────────────────────────────────────────────────────────────────────────────────────────

export function SignalDot({ size = 12, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 42 42" aria-hidden className={cx('inline-block shrink-0 text-[#0B7C8B] dark:text-[#4BAFC0]', className)}>
      {size >= 12 && <circle cx="21" cy="21" r="20" fill="none" stroke="currentColor" strokeWidth="1.2" opacity=".22" />}
      {size >= 8 && <circle cx="21" cy="21" r="12.6" fill="none" stroke="currentColor" strokeWidth="1.35" opacity=".55" />}
      <circle cx="21" cy="21" r="6.5" fill="currentColor" />
    </svg>
  )
}

/** The pay·wiki wordmark: Archivo 600, tight tracking, Signal dot between the words. */
export function PayWikiLogo({ size = 20 }: { size?: number }) {
  return (
    <span
      className="inline-flex items-center font-semibold text-[#1D2126] dark:text-[#F7F8F9]"
      style={{ fontSize: size, letterSpacing: '-0.035em', lineHeight: 1 }}
      aria-label="pay.wiki"
    >
      pay
      <SignalDot size={Math.round(size * 0.42)} className="mx-[0.08em] translate-y-[0.06em]" />
      wiki
    </span>
  )
}

// ── text ─────────────────────────────────────────────────────────────────────────────────────────

export function MonoLabel({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx('font-mono text-meta tracking-[0.12em] uppercase text-muted-foreground', className)}>{children}</span>
}

/** Serif reading text, split into paragraphs on blank lines. */
export function Prose({ text, className, size = 'body' }: { text: string | null | undefined; className?: string; size?: 'body' | 'intro' }) {
  if (!text) return null
  const paragraphs = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)
  return (
    <div className={cx('font-serif space-y-3', size === 'intro' ? 'text-[17px] leading-[1.5] text-foreground/80' : 'text-[16px] leading-[1.6] text-foreground/85', className)}>
      {paragraphs.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
    </div>
  )
}

// ── links ────────────────────────────────────────────────────────────────────────────────────────

const linkCls = 'text-accent border-b border-accent/40 active:border-accent'

/** Accent text link. `to` starting with "/" stays in the app; anything else opens outside. */
export function TextLink({ to, children, className, arrow }: { to: string; children: ReactNode; className?: string; arrow?: boolean }) {
  if (to.startsWith('/')) {
    return (
      <Link to={to} className={cx(linkCls, className)}>
        {children}
        {arrow && ' →'}
      </Link>
    )
  }
  return (
    <a
      href={to}
      className={cx(linkCls, className)}
      onClick={(e) => {
        e.preventDefault()
        openExternal(to)
      }}
    >
      {children}
      {arrow && ' →'}
    </a>
  )
}

export function ExtLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a
      href={href}
      className={cx('inline-flex items-center gap-1', linkCls, className)}
      onClick={(e) => {
        e.preventDefault()
        openExternal(href)
      }}
    >
      {children}
      <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
    </a>
  )
}

// ── buttons, chips ───────────────────────────────────────────────────────────────────────────────

type ButtonVariant = 'primary' | 'outline' | 'ink' | 'quiet' | 'danger'

const BUTTON: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-accent-foreground font-medium active:opacity-85',
  outline: 'border border-accent/40 text-accent active:bg-accent/10',
  ink: 'border border-border text-foreground active:bg-secondary',
  quiet: 'text-muted-foreground active:text-foreground',
  danger: 'border border-destructive/50 text-destructive active:bg-destructive/10',
}

export function Button({
  children,
  variant = 'ink',
  size = 'md',
  to,
  onClick,
  disabled,
  full,
  className,
  type = 'button',
  ariaLabel,
}: {
  children: ReactNode
  variant?: ButtonVariant
  size?: 'sm' | 'md' | 'lg'
  to?: string
  onClick?: (e: MouseEvent) => void
  disabled?: boolean
  full?: boolean
  className?: string
  type?: 'button' | 'submit'
  ariaLabel?: string
}) {
  const navigate = useNavigate()
  const sizes = { sm: 'px-2.5 py-1.5 text-[12px] min-h-8', md: 'px-3.5 py-2 text-[13px] min-h-10', lg: 'px-4 py-3 text-[15px] min-h-12' }
  return (
    <button
      type={type}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={(e) => {
        haptic.tap()
        onClick?.(e)
        if (to) {
          if (to.startsWith('/')) navigate(to)
          else openExternal(to)
        }
      }}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 rounded-[3px] whitespace-nowrap transition-colors disabled:opacity-45 disabled:pointer-events-none',
        BUTTON[variant],
        sizes[size],
        full && 'w-full',
        className,
      )}
    >
      {children}
    </button>
  )
}

/** Outlined chip. Active chips take the accent outline, never a fill (one filled accent per view). */
export function Chip({
  children,
  active,
  onClick,
  to,
  className,
  count,
}: {
  children: ReactNode
  active?: boolean
  onClick?: () => void
  to?: string
  className?: string
  count?: number
}) {
  const cls = cx(
    'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[3px] border px-2.5 py-1.5 text-[13px] leading-none min-h-8 transition-colors',
    active ? 'border-accent text-accent bg-accent/[0.07]' : 'border-border text-foreground/85 active:bg-secondary',
    className,
  )
  const inner = (
    <>
      {children}
      {count != null && <span className="font-mono text-[11px] text-muted-foreground">{count}</span>}
    </>
  )
  if (to) {
    return (
      <Link to={to} className={cls} onClick={() => haptic.tap()}>
        {inner}
      </Link>
    )
  }
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cls}
      onClick={() => {
        haptic.select()
        onClick?.()
      }}
    >
      {inner}
    </button>
  )
}

export type Tone = 'neutral' | 'accent' | 'solid' | 'warn'

export function StatusChip({ children, tone = 'neutral', className }: { children: ReactNode; tone?: Tone; className?: string }) {
  const tones: Record<Tone, string> = {
    neutral: 'border-border text-muted-foreground',
    accent: 'border-accent text-accent',
    solid: 'border-foreground bg-foreground text-background',
    warn: 'border-destructive/60 text-destructive',
  }
  return (
    <span className={cx('inline-flex shrink-0 items-center whitespace-nowrap rounded-[3px] border px-2 py-0.5 text-[12px]', tones[tone], className)}>
      {children}
    </span>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  full,
  className,
  ariaLabel,
}: {
  options: { value: T; label: ReactNode }[]
  value: T
  onChange: (v: T) => void
  full?: boolean
  className?: string
  ariaLabel?: string
}) {
  return (
    <div role="tablist" aria-label={ariaLabel} className={cx('items-stretch border border-border rounded-[3px] overflow-hidden', full ? 'flex w-full' : 'inline-flex', className)}>
      {options.map((o, i) => (
        <button
          key={o.value}
          role="tab"
          type="button"
          aria-selected={o.value === value}
          onClick={() => {
            if (o.value !== value) {
              haptic.select()
              onChange(o.value)
            }
          }}
          className={cx(
            'font-mono uppercase tracking-[0.08em] px-3 py-2 text-[12px] min-h-9 whitespace-nowrap transition-colors',
            full && 'flex-1',
            i > 0 && 'border-l border-border',
            o.value === value ? 'bg-accent text-accent-foreground' : 'text-muted-foreground active:bg-secondary',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

// ── media ────────────────────────────────────────────────────────────────────────────────────────

/** Logo on a light tile (logos are drawn for light backgrounds, so the tile stays light in dark mode). */
export function LogoTile({ src, name, size = 44, className }: { src: string | null | undefined; name: string; size?: number; className?: string }) {
  const [failed, setFailed] = useState(false)
  return (
    <span
      className={cx('logo-tile inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[3px] border border-border', className)}
      style={{ width: size, height: size }}
    >
      {src && !failed ? (
        <img
          src={asset(src)}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="max-h-[68%] max-w-[72%] object-contain"
        />
      ) : (
        <span className="font-mono text-[11px] tracking-wide text-[#5b636d]">{initials(name)}</span>
      )}
    </span>
  )
}

export function Flag({ iso2, size = 20, className }: { iso2: string | null | undefined; size?: number; className?: string }) {
  const [failed, setFailed] = useState(false)
  if (!iso2 || failed) {
    return (
      <span
        className={cx('inline-flex shrink-0 items-center justify-center rounded-[2px] border border-border font-mono text-[9px] text-muted-foreground', className)}
        style={{ width: size, height: Math.round(size * 0.72) }}
      >
        {iso2 ?? '··'}
      </span>
    )
  }
  return (
    <img
      src={asset(`flags/${iso2.toLowerCase()}.svg`)}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className={cx('inline-block shrink-0 rounded-[2px] border border-border/60 object-cover', className)}
      style={{ width: size, height: Math.round(size * 0.72) }}
    />
  )
}

// ── layout ───────────────────────────────────────────────────────────────────────────────────────

/** Screen wrapper: page gutters and room for the tab bar. */
export function Page({ children, className, flush }: { children: ReactNode; className?: string; flush?: boolean }) {
  return <div className={cx('anim-page mx-auto w-full max-w-[680px] pb-8', !flush && 'px-4', className)}>{children}</div>
}

/** Mono crumb line, e.g. Methods / Pix. The Back button does the navigating; this only orients. */
export function Crumbs({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-x-1.5 pt-3 font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground">
      {items.map((it, i) => (
        <span key={i} className="inline-flex items-center gap-1.5">
          {i > 0 && <span aria-hidden>/</span>}
          {it.to ? (
            <Link to={it.to} className="active:text-foreground">
              {it.label}
            </Link>
          ) : (
            <span className="text-foreground/70 line-clamp-1 normal-case tracking-normal">{it.label}</span>
          )}
        </span>
      ))}
    </nav>
  )
}

export function PageHeader({ eyebrow, title, intro, children }: { eyebrow?: ReactNode; title: ReactNode; intro?: ReactNode; children?: ReactNode }) {
  return (
    <header className="pt-4 pb-4 space-y-2.5">
      {eyebrow && <MonoLabel className="block">{eyebrow}</MonoLabel>}
      <h1 className="text-[28px] font-semibold tracking-[-0.03em] leading-[1.08] text-balance">{title}</h1>
      {intro && <p className="font-serif text-[17px] leading-[1.45] text-foreground/80 text-pretty">{intro}</p>}
      {children}
    </header>
  )
}

export function Section({
  label,
  title,
  action,
  children,
  className,
  id,
}: {
  label?: ReactNode
  title?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
  id?: string
}) {
  return (
    <section id={id} className={cx('border-t border-border py-5 scroll-mt-16', className)}>
      {(label || title || action) && (
        <div className="mb-3 flex items-end justify-between gap-3">
          <div className="min-w-0 space-y-1">
            {label && <MonoLabel className="block">{label}</MonoLabel>}
            {title && <h2 className="text-[20px] font-semibold tracking-[-0.02em] leading-tight">{title}</h2>}
          </div>
          {action && <div className="shrink-0 text-[13px]">{action}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

/** The bordered strip of key figures used on the home page and detail pages. */
export function StatStrip({ stats, className }: { stats: { label: string; value: ReactNode; hint?: ReactNode; to?: string }[]; className?: string }) {
  const shown = stats.filter((s) => s.value != null && s.value !== '')
  if (!shown.length) return null
  return (
    <div
      className={cx('grid border border-border rounded-[4px] overflow-hidden bg-card', className)}
      style={{ gridTemplateColumns: `repeat(${Math.min(shown.length, shown.length > 4 ? 3 : shown.length === 4 ? 2 : shown.length)}, minmax(0, 1fr))` }}
    >
      {shown.map((s, i) => {
        const body = (
          <>
            <div className="text-[22px] font-semibold tracking-[-0.03em] leading-none tabular-nums">{s.value}</div>
            <div className="mt-1.5 font-mono text-[10.5px] uppercase tracking-[0.1em] text-muted-foreground leading-tight">{s.label}</div>
            {s.hint && <div className="mt-1 text-[11.5px] text-muted-foreground leading-snug">{s.hint}</div>}
          </>
        )
        const cls = 'px-3 py-3 -mr-px -mb-px border-r border-b border-border min-w-0'
        return s.to ? (
          <Link key={i} to={s.to} className={cx(cls, 'press block')}>
            {body}
          </Link>
        ) : (
          <div key={i} className={cls}>
            {body}
          </div>
        )
      })}
    </div>
  )
}

/** Two-column facts list ("At a glance"). Rows without a value are dropped. */
export function KeyValue({ rows, className }: { rows: { label: string; value: ReactNode }[]; className?: string }) {
  const shown = rows.filter((r) => r.value != null && r.value !== '' && r.value !== false)
  if (!shown.length) return null
  return (
    <dl className={cx('border border-border rounded-[4px] bg-card divide-y divide-border', className)}>
      {shown.map((r, i) => (
        <div key={i} className="flex items-start justify-between gap-4 px-3 py-2.5">
          <dt className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground pt-0.5 shrink-0">{r.label}</dt>
          <dd className="text-[14px] text-right min-w-0 break-words">{r.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Tappable list row: leading tile, title, one or two lines of meta, chevron. */
export function ListRow({
  to,
  onClick,
  leading,
  title,
  subtitle,
  meta,
  trailing,
  chevron = true,
  className,
}: {
  to?: string
  onClick?: () => void
  leading?: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  meta?: ReactNode
  trailing?: ReactNode
  chevron?: boolean
  className?: string
}) {
  const body = (
    <>
      {leading}
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium leading-snug line-clamp-2">{title}</span>
        {subtitle && <span className="mt-0.5 block text-[13px] text-muted-foreground leading-snug line-clamp-2">{subtitle}</span>}
        {meta && <span className="mt-1 block font-mono text-[11px] uppercase tracking-[0.06em] text-muted-foreground line-clamp-1">{meta}</span>}
      </span>
      {trailing}
      {chevron && (to || onClick) && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/70" aria-hidden />}
    </>
  )
  const cls = cx('press flex w-full items-center gap-3 px-3 py-3 text-left', className)
  if (to) {
    return (
      <Link to={to} className={cls}>
        {body}
      </Link>
    )
  }
  if (onClick) {
    return (
      <button
        type="button"
        className={cls}
        onClick={() => {
          haptic.tap()
          onClick()
        }}
      >
        {body}
      </button>
    )
  }
  return <div className={cls}>{body}</div>
}

/** Bordered card that groups rows; rows are separated by hairlines. */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('border border-border rounded-[4px] bg-card divide-y divide-border overflow-hidden', className)}>{children}</div>
}

export function Empty({ title, children, action }: { title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="border border-dashed border-border rounded-[4px] px-4 py-8 text-center">
      <p className="text-[15px] font-medium">{title}</p>
      {children && <p className="mt-1.5 text-[13.5px] text-muted-foreground text-pretty">{children}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  )
}

/** Quiet boxed note (the site's IndexStatusNote). */
export function Note({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('rounded-[3px] border border-border bg-secondary/40 px-3.5 py-3 text-[13px] leading-relaxed text-foreground/85', className)}>{children}</div>
}

export function LoadMore({ shown, total, onMore, label = 'Load more' }: { shown: number; total: number; onMore: () => void; label?: string }) {
  if (shown >= total) return null
  return (
    <div className="pt-4 text-center">
      <Button variant="ink" onClick={onMore} full>
        {label} · {shown} of {total}
      </Button>
    </div>
  )
}

export function Loading({ rows = 6 }: { rows?: number }) {
  return (
    <div className="mx-auto w-full max-w-[680px] px-4 pt-6" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-3 w-24" />
      <div className="skeleton mt-3 h-8 w-3/4" />
      <div className="skeleton mt-3 h-4 w-full" />
      <div className="skeleton mt-2 h-4 w-5/6" />
      <div className="mt-6 space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-3">
            <div className="skeleton h-11 w-11" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-3.5 w-2/3" />
              <div className="skeleton h-3 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/** The standing footnote under data pages, as on the site. */
export function SourceNote({ logos }: { logos?: boolean }) {
  return (
    <p className="border-t border-border pt-4 text-[12.5px] leading-relaxed text-muted-foreground">
      Figures are compiled from public sources, may be estimates and are not advice.{' '}
      <TextLink to="/contact">Report an error</TextLink> · <TextLink to="/methodology">How we source data</TextLink>
      {logos && (
        <>
          <br />
          Logos are trademarks of their owners. <TextLink to="/disclaimer">Trademarks and takedown →</TextLink>
        </>
      )}
    </p>
  )
}

/** Numbered source list. */
export function Sources({ items }: { items: { label: string; url: string }[] }) {
  if (!items?.length) return null
  return (
    <ol className="space-y-2">
      {items.map((s, i) => (
        <li key={i} className="flex gap-2.5 text-[13.5px] leading-snug">
          <span className="font-mono text-[11px] text-muted-foreground pt-0.5 shrink-0">{String(i + 1).padStart(2, '0')}</span>
          <a
            href={s.url}
            className="min-w-0 break-words text-accent"
            onClick={(e) => {
              e.preventDefault()
              openExternal(s.url)
            }}
          >
            {s.label}
          </a>
        </li>
      ))}
    </ol>
  )
}

/** Horizontal rail that bleeds to the screen edges (chips, cards). */
export function Rail({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('-mx-4 flex gap-2 overflow-x-auto px-4 no-scrollbar', className)}>{children}</div>
}
