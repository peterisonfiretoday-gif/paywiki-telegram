import { useMemo } from 'react'
import { Link } from 'react-router'
import { useData } from '@/lib/data'
import { linkGlossary } from '@/lib/glossaryLink'
import { cx } from '@/lib/format'

/** Serif prose whose first mention of each glossary term links to the glossary, as on the site. */
export function GlossaryProse({ text, exclude, max = 8, className }: { text: string | string[] | null | undefined; exclude?: string[]; max?: number; className?: string }) {
  const glossary = useData('glossary')
  const paragraphs = useMemo(() => (Array.isArray(text) ? text : (text ?? '').split(/\n{2,}/)).map((p) => p.trim()).filter(Boolean), [text])
  const segments = useMemo(() => linkGlossary(glossary, paragraphs, { exclude, max }), [glossary, paragraphs, exclude, max])
  if (!paragraphs.length) return null
  return (
    <div className={cx('font-serif space-y-3 text-[16px] leading-[1.6] text-foreground/85', className)}>
      {segments.map((segs, i) => (
        <p key={i}>
          {segs.map((s, j) =>
            typeof s === 'string' ? (
              s
            ) : (
              <Link key={j} to={`/glossary/${s.slug}`} title={s.term} className="border-b border-dotted border-foreground/40 active:border-accent active:text-accent">
                {s.text}
              </Link>
            ),
          )}
        </p>
      ))}
    </div>
  )
}
