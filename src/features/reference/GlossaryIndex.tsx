import { useMemo, useRef } from 'react'
import { Link } from 'react-router'
import { useData } from '@/lib/data'
import { useListParams } from '@/lib/useListParams'
import type { GlossaryTerm } from '@/lib/types'
import { haptic } from '@/tg/telegram'
import { Chip, Crumbs, Empty, MonoLabel, Page, PageHeader, SearchInput, Section, TextLink } from '@/ui'

const KEYS = ['tag'] as const

function termLetter(t: GlossaryTerm): string {
  const c = t.term.trim().charAt(0).toUpperCase()
  return /[A-Z]/.test(c) ? c : '#'
}

const letterId = (l: string) => `letter-${l === '#' ? 'num' : l}`

export default function GlossaryIndex() {
  const glossary = useData('glossary')
  const { q, values, setQ, setValues } = useListParams(KEYS)
  const bar = useRef<HTMLDivElement>(null)
  const tag = values.tag?.[0] ?? null
  const all = glossary.terms

  const tagCounts = useMemo(
    () => glossary.tags.map((t) => ({ ...t, count: all.filter((x) => (x.tags ?? []).includes(t.key)).length })).filter((t) => t.count > 0),
    [glossary, all],
  )

  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const pool = all.filter(
      (t) =>
        (!tag || (t.tags ?? []).includes(tag)) &&
        (!needle || t.term.toLowerCase().includes(needle) || t.aliases.some((a) => a.toLowerCase().includes(needle)) || t.short.toLowerCase().includes(needle)),
    )
    const map = new Map<string, GlossaryTerm[]>()
    for (const t of pool) {
      const l = termLetter(t)
      map.set(l, [...(map.get(l) ?? []), t])
    }
    return [...map.entries()]
      .sort(([a], [b]) => (a === '#' ? -1 : b === '#' ? 1 : a.localeCompare(b)))
      .map(([letter, terms]) => ({ letter, terms: terms.sort((a, b) => a.term.localeCompare(b.term)) }))
  }, [all, q, tag])

  const shown = groups.reduce((n, g) => n + g.terms.length, 0)

  const jump = (letter: string) => {
    haptic.select()
    const el = document.getElementById(letterId(letter))
    if (!el) return
    // Once stuck, the toolbar sits right under the app header: clear both.
    const header = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0
    const offset = header + (bar.current?.offsetHeight ?? 0) + 8
    window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - offset })
  }

  return (
    <Page>
      <Crumbs items={[{ label: 'Glossary' }]} />
      <PageHeader
        title="Payments glossary"
        intro={`${all.length} payments terms in plain English. Entries cite primary sources: card-scheme rules, central banks, regulators or the law itself.`}
      />

      <div ref={bar} className="sticky z-30 -mx-4 space-y-2.5 border-b border-border bg-background/95 px-4 py-2.5 backdrop-blur-sm" style={{ top: 'calc(var(--header-h) + var(--safe-top))' }}>
        <SearchInput value={q} onChange={setQ} placeholder={`Filter ${all.length} terms`} />
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 no-scrollbar" role="group" aria-label="Topics">
          <Chip active={!tag} onClick={() => setValues({})} count={all.length}>
            All
          </Chip>
          {tagCounts.map((t) => (
            <Chip key={t.key} active={tag === t.key} onClick={() => setValues(tag === t.key ? {} : { tag: [t.key] })} count={t.count}>
              {t.label}
            </Chip>
          ))}
        </div>
        {groups.length > 1 && (
          <nav aria-label="Letters" className="-mx-4 flex gap-0.5 overflow-x-auto px-3 no-scrollbar">
            {groups.map((g) => (
              <button key={g.letter} type="button" onClick={() => jump(g.letter)} className="min-h-9 min-w-8 shrink-0 rounded-[2px] px-2 text-center font-mono text-[13px] text-foreground/85 active:bg-secondary active:text-accent">
                {g.letter}
              </button>
            ))}
          </nav>
        )}
      </div>

      <div className="py-3">
        <MonoLabel>
          {shown} {shown === 1 ? 'term' : 'terms'}
          {q.trim() ? ` for “${q.trim()}”` : ''}
        </MonoLabel>
      </div>

      {shown === 0 ? (
        <Empty title="No terms match.">Loosen the topic or clear the search.</Empty>
      ) : (
        <div className="space-y-7">
          {groups.map((g) => (
            <section key={g.letter} id={letterId(g.letter)} className="space-y-2">
              <h2 className="font-mono text-[18px] font-semibold">{g.letter}</h2>
              <ul className="divide-y divide-border border-y border-border">
                {g.terms.map((t) => (
                  <li key={t.slug}>
                    <Link to={`/glossary/${t.slug}`} className="press block px-1 py-3">
                      <span className="block">
                        <span className="text-[15px] font-semibold">{t.term}</span>
                        {t.aliases.length > 0 && <span className="ml-2 font-mono text-meta text-muted-foreground">{t.aliases.join(' · ')}</span>}
                      </span>
                      <span className="mt-1 block text-[14px] leading-relaxed text-muted-foreground">{t.short}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <Section label="How entries are sourced" className="mt-8">
        <p className="text-[13.5px] leading-relaxed text-muted-foreground">
          Each entry cites the rule or law it rests on: card-scheme rules, EU law, central banks and payment-system operators. Where no primary source exists, the entry says so.
        </p>
        <ul className="mt-3 flex flex-col gap-2.5 text-[14px]">
          <li>
            <TextLink to="/methodology" arrow>
              How pay.wiki sources data
            </TextLink>
          </li>
          <li>
            <TextLink to="/mcc" arrow>
              Merchant category codes
            </TextLink>
          </li>
        </ul>
      </Section>
    </Page>
  )
}
