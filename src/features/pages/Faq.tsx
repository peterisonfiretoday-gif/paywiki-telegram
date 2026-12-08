import { useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { useData } from '@/lib/data'
import { useListParams } from '@/lib/useListParams'
import { cx } from '@/lib/format'
import { haptic } from '@/tg/telegram'
import { Card, Chip, Crumbs, MonoLabel, Page, PageHeader, SearchInput, Section } from '@/ui'
import { Mail, SiteLink, renderInline, stripInline } from './inline'

const NO_KEYS = [] as const

export default function Faq() {
  const content = useData('content')
  const { q, setQ, params, setParam } = useListParams(NO_KEYS)
  const [open, setOpen] = useState<Set<string>>(() => new Set())
  const query = q.trim().toLowerCase()
  const cat = params.get('cat')

  const filtered = useMemo(() => {
    const cats = cat ? content.faq.filter((c) => c.title === cat) : content.faq
    if (!query) return cats
    return cats
      .map((category) => ({
        ...category,
        items: category.items.filter((item) => item.question.toLowerCase().includes(query) || stripInline(item.answer).toLowerCase().includes(query)),
      }))
      .filter((category) => category.items.length > 0)
  }, [content, query, cat])

  const toggle = (question: string) =>
    setOpen((s) => {
      const next = new Set(s)
      if (next.has(question)) next.delete(question)
      else next.add(question)
      return next
    })

  return (
    <Page>
      <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Help & FAQ' }]} />
      <PageHeader title="Help & FAQ" intro={content.faqIntro} />

      <div className="sticky z-30 -mx-4 space-y-2.5 border-b border-border bg-background/95 px-4 py-2.5 backdrop-blur-sm" style={{ top: 'calc(var(--header-h) + var(--safe-top))' }}>
        <SearchInput value={q} onChange={setQ} placeholder="Search questions…" />
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 no-scrollbar" role="group" aria-label="Categories">
          <Chip active={!cat} onClick={() => setParam('cat', null)}>
            All
          </Chip>
          {content.faq.map((c) => (
            <Chip key={c.title} active={cat === c.title} onClick={() => setParam('cat', cat === c.title ? null : c.title)} count={c.items.length}>
              {c.title}
            </Chip>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="py-8 font-mono text-[13.5px] text-muted-foreground">
          No matches.{' '}
          <button
            type="button"
            className="text-accent underline"
            onClick={() => {
              setQ('')
              setParam('cat', null)
            }}
          >
            Clear search
          </button>
        </p>
      ) : (
        filtered.map((category, i) => (
          <Section key={category.title} title={category.title} className={cx(i === 0 && 'border-t-0')}>
            <Card>
              {category.items.map((item) => {
                // While searching, matches are shown open so the answer is readable at once.
                const isOpen = !!query || open.has(item.question)
                return (
                  <div key={item.question}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => {
                        haptic.select()
                        toggle(item.question)
                      }}
                      className="press flex min-h-12 w-full items-start justify-between gap-3 px-3 py-3 text-left"
                    >
                      <span className="text-[15px] font-semibold leading-snug tracking-[-0.01em]">{item.question}</span>
                      <ChevronDown className={cx('mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform', isOpen && 'rotate-180')} aria-hidden />
                    </button>
                    {isOpen && <p className="px-3 pb-4 font-serif text-[16px] leading-[1.6] text-foreground/85">{renderInline(item.answer)}</p>}
                  </div>
                )
              })}
            </Card>
          </Section>
        ))
      )}

      <Section title="Still stuck?">
        <MonoLabel className="mb-3 block">Contact</MonoLabel>
        <p className="text-[14.5px]">
          <Mail address="support@pay.wiki" />
          {' · '}
          <SiteLink href="/contact">Contact form</SiteLink>
        </p>
      </Section>
    </Page>
  )
}
