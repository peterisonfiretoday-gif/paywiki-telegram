import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { NewsItem } from '@/lib/types'
import { cx } from '@/lib/format'
import { formatNewsDate, reasonLabel, type NewsReason } from './lib'

/**
 * Branded stand-in while a story has no image, or when the remote image fails to load.
 * Circles and straight lines only: paper, ink, one teal accent (the site's NewsImagePlaceholder).
 */
export function NewsImagePlaceholder({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1200 675" role="img" aria-label="Illustration pending" className={cx('block h-full w-full', className)}>
      <rect width="1200" height="675" fill="#F4F5F6" />
      <line x1="72" y1="148" x2="460" y2="148" stroke="#1D2126" strokeWidth="3.5" />
      <line x1="72" y1="528" x2="1128" y2="528" stroke="#1D2126" strokeWidth="1.5" />
      <circle cx="860" cy="300" r="168" fill="none" stroke="#1D2126" strokeWidth="1.5" />
      <circle cx="860" cy="300" r="96" fill="none" stroke="#0B7C8B" strokeWidth="2.5" />
      <circle cx="860" cy="300" r="16" fill="#0B7C8B" />
      <line x1="692" y1="300" x2="1028" y2="300" stroke="#1D2126" strokeWidth="1.5" />
    </svg>
  )
}

/** 16:9 cover. Images are remote; a failed load falls back to the placeholder, never a broken image. */
export function NewsCover({ src, alt = '', className, eager }: { src: string | null; alt?: string; className?: string; eager?: boolean }) {
  const [failed, setFailed] = useState(false)
  return (
    <div className={cx('shrink-0 overflow-hidden rounded-[3px] border border-border bg-muted', className)}>
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          width={1200}
          height={675}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed(true)}
          className="block aspect-[1200/675] h-auto w-full object-cover"
        />
      ) : (
        <NewsImagePlaceholder className="aspect-[1200/675] h-auto w-full" />
      )}
    </div>
  )
}

export function EntityChips({ chips }: { chips: string[] }) {
  if (!chips.length) return null
  return (
    <div className="flex flex-wrap gap-1.5 pt-0.5">
      {chips.map((c) => (
        <span key={c} className="rounded-[2px] bg-muted px-2 py-0.5 font-mono text-meta text-muted-foreground">
          {c}
        </span>
      ))}
    </div>
  )
}

export function TypeBadge({ type, filled }: { type: string; filled?: boolean }) {
  return (
    <span
      className={cx(
        'rounded-[2px] font-mono text-meta tracking-[0.08em] uppercase',
        filled ? 'bg-accent px-2 py-0.5 text-accent-foreground' : 'border border-border px-1.5 py-0.5 text-foreground/70',
      )}
    >
      {type}
    </span>
  )
}

export function BecauseYouFollow({ reasons }: { reasons: NewsReason[] | undefined }) {
  if (!reasons?.length) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5 pt-1">
      <span className="text-[13px] text-muted-foreground">Because you follow</span>
      {reasons.map((reason) => (
        <span
          key={`${reason.type}:${reason.id}:${reason.via ?? ''}`}
          className={cx('rounded-[3px] border border-border px-2 py-0.5 text-[12px] text-foreground', reason.type === 'bank_via_method' && 'border-dashed')}
        >
          {reasonLabel(reason)}
        </span>
      ))}
    </div>
  )
}

/** The month's lead story: full-width cover on a faint accent wash. */
export function LeadBlock({ item, reasons, eager }: { item: NewsItem; reasons?: NewsReason[]; eager?: boolean }) {
  return (
    <Link to={`/news/${item.slug}`} className="press -mx-4 block border-y border-border bg-accent/[0.06] px-4 py-4">
      <NewsCover src={item.imageUrl} className="w-full" eager={eager} />
      <div className="mt-3.5 space-y-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-meta text-muted-foreground">{formatNewsDate(item.createdAt)}</span>
          <TypeBadge type={item.changeType} filled />
        </div>
        <h2 className="text-[22px] font-semibold tracking-[-0.03em] leading-[1.14] text-balance">{item.title}</h2>
        {item.standfirst && <p className="font-serif text-[16px] leading-[1.5] text-foreground/80 line-clamp-3">{item.standfirst}</p>}
        <EntityChips chips={item.chips} />
        <BecauseYouFollow reasons={reasons} />
      </div>
    </Link>
  )
}

/** One row in the feed: thumbnail, title, standfirst, entity chips, date and type. */
export function IndexRow({ item, children }: { item: NewsItem; children?: ReactNode }) {
  return (
    <li className="border-t border-border/80 first:border-t-0">
      <Link to={`/news/${item.slug}`} className="press -mx-1 grid grid-cols-[88px_minmax(0,1fr)] items-start gap-3 px-1 py-4">
        <NewsCover src={item.imageUrl} className="w-[88px]" />
        <div className="min-w-0 space-y-1.5">
          <h3 className="text-[15.5px] font-semibold tracking-[-0.02em] leading-snug">{item.title}</h3>
          {item.standfirst && <p className="text-[13px] leading-[1.55] text-muted-foreground line-clamp-2">{item.standfirst}</p>}
          <EntityChips chips={item.chips.slice(0, 4)} />
          {children}
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <span className="font-mono text-meta text-muted-foreground">{formatNewsDate(item.createdAt)}</span>
            <TypeBadge type={item.changeType} />
          </div>
        </div>
      </Link>
    </li>
  )
}
