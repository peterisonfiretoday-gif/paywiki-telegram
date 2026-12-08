import { useMemo } from 'react'
import { useParams } from 'react-router'
import { Share2 } from 'lucide-react'
import { useCatalog, useData } from '@/lib/data'
import type { GlossaryTerm as Term } from '@/lib/types'
import { haptic, share } from '@/tg/telegram'
import { NotFound } from '@/app/Shell'
import { Card, Crumbs, ExtLink, GlossaryProse, ListRow, MonoLabel, Page, Section, SourceNote, Sources, TextLink, toast } from '@/ui'

interface Formula {
  expression: string
  note?: string | null
}

export default function GlossaryTerm() {
  const { term: slug = '' } = useParams()
  const glossary = useData('glossary')
  const catalog = useCatalog()
  const term = glossary.terms.find((t) => t.slug === slug)
  const exclude = useMemo(() => [slug], [slug])
  if (!term) return <NotFound />

  const tagLabel = new Map(glossary.tags.map((t) => [t.key, t.label]))
  const related = (term.related ?? []).map((s) => glossary.terms.find((t) => t.slug === s)).filter((t): t is Term => !!t)
  const formula = (term.formula as unknown as Formula | null | undefined) ?? null
  const seeAlso = ((term as { seeAlso?: { label: string; href: string }[] }).seeAlso ?? []).filter((l) => l?.href)
  // The sample holds 230 of the site's methods: an entry outside it opens on pay.wiki instead.
  const inApp = (href: string) => {
    const m = /^\/payment-methods\/([^/?#]+)/.exec(href)
    return !m || catalog.methodBySlug.has(m[1])
  }
  const unsourced = (term as { unsourced?: string | null }).unsourced
  const path = `/glossary/${term.slug}`

  return (
    <Page>
      <Crumbs items={[{ label: 'Glossary', to: '/glossary' }, { label: term.term }]} />

      <header className="space-y-3.5 pb-5 pt-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-2">
            <p className="font-mono text-meta text-muted-foreground">Payments glossary</p>
            <h1 className="text-[28px] font-semibold leading-[1.08] tracking-[-0.03em] text-balance">{term.term}</h1>
          </div>
          <button
            type="button"
            aria-label="Share"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[3px] border border-border text-foreground/80 active:bg-secondary"
            onClick={async () => {
              haptic.tap()
              const r = await share(path, `${term.term} — pay.wiki glossary`)
              if (r === 'copied') toast('Link copied')
            }}
          >
            <Share2 className="h-4 w-4" aria-hidden />
          </button>
        </div>
        {(term.aliases.length > 0 || (term.tags ?? []).length > 0) && (
          <div className="flex flex-wrap gap-1.5">
            {term.aliases.map((a) => (
              <span key={a} className="rounded-[2px] bg-secondary px-2.5 py-1 font-mono text-meta">
                {a}
              </span>
            ))}
            {(term.tags ?? []).map((t) => (
              <span key={t} className="rounded-[2px] border border-border px-2.5 py-1 font-mono text-meta text-muted-foreground">
                {tagLabel.get(t) ?? t}
              </span>
            ))}
          </div>
        )}
        <p className="font-serif text-[19px] leading-[1.45] text-foreground text-pretty">{term.short}</p>
      </header>

      <section id="definition" className="border-t border-border py-5">
        <GlossaryProse text={term.body} exclude={exclude} className="text-[17px] leading-[1.62]" />
      </section>

      {formula && (
        <section id="formula" className="mb-5 space-y-2 rounded-[4px] border border-border bg-secondary/30 p-4">
          <MonoLabel className="block">Formula</MonoLabel>
          <p className="font-mono text-[14px] leading-relaxed break-words">{formula.expression}</p>
          {formula.note && <p className="text-[13px] leading-relaxed text-muted-foreground">{formula.note}</p>}
        </section>
      )}

      {seeAlso.length > 0 && (
        <Section id="on-pay-wiki" title="On pay.wiki">
          <ul className="flex flex-col gap-2.5 text-[14.5px]">
            {seeAlso.map((l) => (
              <li key={l.href}>
                {inApp(l.href) ? (
                  <TextLink to={l.href} arrow>
                    {l.label}
                  </TextLink>
                ) : (
                  <ExtLink href={`https://pay.wiki${l.href}`}>{l.label} on pay.wiki</ExtLink>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {related.length > 0 && (
        <Section id="related" title="Related terms">
          <Card>
            {related.map((r) => (
              <ListRow key={r.slug} to={`/glossary/${r.slug}`} title={r.term} subtitle={r.short} />
            ))}
          </Card>
        </Section>
      )}

      <Section title="Sources">
        <Sources items={term.sources ?? []} />
        {unsourced && <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{unsourced}</p>}
        <p className="mt-4 text-[13.5px]">
          <TextLink to={`/contact?category=data-correction&about=${encodeURIComponent(path)}`}>Suggest an edit</TextLink>
          <span className="text-muted-foreground"> · </span>
          <TextLink to="/glossary" arrow>
            All terms
          </TextLink>
        </p>
      </Section>

      <SourceNote />
    </Page>
  )
}
