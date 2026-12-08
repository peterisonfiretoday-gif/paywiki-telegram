import { useMemo } from 'react'
import { Link, useParams } from 'react-router'
import { Share2 } from 'lucide-react'
import { useCatalog, useData } from '@/lib/data'
import { linkGlossary, type Segment } from '@/lib/glossaryLink'
import type { Country, Method } from '@/lib/types'
import { haptic, openExternal, share } from '@/tg/telegram'
import { NotFound } from '@/app/Shell'
import { Button, Crumbs, Flag, KeyValue, MethodPill, MonoLabel, Page, Section, SourceNote, Sources, toast } from '@/ui'
import { hostname } from '@/lib/format'
import { formatNewsDate, newsTextMatches } from './lib'
import { IndexRow, NewsCover, TypeBadge } from './parts'

function Linked({ segments }: { segments: Segment[] }) {
  return (
    <>
      {segments.map((s, i) =>
        typeof s === 'string' ? (
          s
        ) : (
          <Link key={i} to={`/glossary/${s.slug}`} title={s.term} className="border-b border-dotted border-foreground/40 active:border-accent active:text-accent">
            {s.text}
          </Link>
        ),
      )}
    </>
  )
}

const paragraphs = (text: string | null | undefined) =>
  (text ?? '')
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)

export default function NewsDetail() {
  const { slug = '' } = useParams()
  const news = useData('news')
  const glossary = useData('glossary')
  const catalog = useCatalog()
  const item = news.find((n) => n.slug === slug || n.id === slug)

  const standfirst = item?.standfirst?.trim() ?? ''
  const body = item?.body?.trim() ?? ''
  const showChanged = !!body && !newsTextMatches(body, standfirst)
  const changed = useMemo(() => (showChanged ? paragraphs(body) : []), [showChanged, body])
  const actions = useMemo(() => paragraphs(item?.merchantAction), [item])

  // First mention of each glossary term across the article's own text, in reading order.
  const linked = useMemo(() => linkGlossary(glossary, [standfirst, ...changed, ...actions]), [glossary, standfirst, changed, actions])
  const standfirstLinked = linked[0] ?? []
  const changedLinked = linked.slice(1, 1 + changed.length)
  const actionLinked = linked.slice(1 + changed.length)

  const methods = useMemo(() => (item ? item.methodIds.map((id) => catalog.methodById.get(id)).filter((m): m is Method => !!m) : []), [item, catalog])
  const countries = useMemo(() => (item ? item.countryCodes.map((c) => catalog.countryByIso2.get(c)).filter((c): c is Country => !!c) : []), [item, catalog])
  const currencies = useMemo(() => (item ? item.currencyCodes.filter((c) => catalog.currencyByCode.has(c)) : []), [item, catalog])

  // The three stories closest in time to this one.
  const more = useMemo(() => {
    if (!item) return []
    const at = Date.parse(item.createdAt)
    return news
      .filter((n) => n.id !== item.id)
      .map((n) => ({ n, gap: Math.abs(Date.parse(n.createdAt) - at) }))
      .sort((a, b) => a.gap - b.gap)
      .slice(0, 3)
      .map((x) => x.n)
  }, [news, item])

  if (!item) return <NotFound />

  const published = formatNewsDate(item.createdAt)
  const showAffects = methods.length + countries.length + currencies.length > 0
  const sourceUrl = item.externalUrl
  const sourceLabel = sourceUrl ? (item.sources.find((s) => s.url === sourceUrl)?.label ?? hostname(sourceUrl)) : null

  return (
    <Page>
      <Crumbs items={[{ label: 'News', to: '/news' }, { label: item.title }]} />

      <article>
        <header className="space-y-3.5 pt-4 pb-5">
          <div className="flex flex-wrap items-center gap-2">
            <TypeBadge type={item.changeType} filled />
            <span className="font-mono text-meta text-muted-foreground">
              {published}
              {item.region ? ` · ${item.region}` : ''}
            </span>
          </div>
          <h1 className="text-[27px] font-semibold tracking-[-0.03em] leading-[1.12] text-balance">{item.title}</h1>
          {standfirst && (
            <p className="font-serif text-[18px] leading-[1.5] text-foreground/85">
              <Linked segments={standfirstLinked} />
            </p>
          )}
          <figure>
            <NewsCover src={item.imageUrl} alt={item.title} className="w-full" eager />
            {item.imageCredit && <figcaption className="pt-1.5 font-mono text-[11px] text-muted-foreground">{item.imageCredit}</figcaption>}
          </figure>
          <div className="flex items-center gap-2">
            {sourceUrl && (
              <Button variant="ink" onClick={() => openExternal(sourceUrl)} className="min-w-0 flex-1 !justify-start">
                <span className="truncate">Source: {sourceLabel}</span>
                <span aria-hidden>↗</span>
              </Button>
            )}
            <Button
              variant="ink"
              ariaLabel="Share"
              className={sourceUrl ? 'shrink-0' : ''}
              onClick={async () => {
                haptic.tap()
                const r = await share(`/news/${item.slug}`, item.title)
                if (r === 'copied') toast('Link copied')
              }}
            >
              <Share2 className="h-4 w-4" aria-hidden />
              Share
            </Button>
          </div>
        </header>

        {showChanged && (
          <Section id="changed" title="What changed">
            <div className="font-serif space-y-3.5 text-[17px] leading-[1.6] text-foreground/85">
              {changedLinked.map((segs, i) => (
                <p key={i}>
                  <Linked segments={segs} />
                </p>
              ))}
            </div>
          </Section>
        )}

        {actions.length > 0 && (
          <Section id="action" title="What merchants must do">
            <ul className="space-y-3">
              {actionLinked.map((segs, i) => (
                <li key={i} className="flex gap-3">
                  <span className="pt-[5px] font-mono text-[11px] text-accent shrink-0">{String(i + 1).padStart(2, '0')}</span>
                  <span className="font-serif min-w-0 text-[17px] leading-[1.55] text-foreground/85">
                    <Linked segments={segs} />
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        )}
      </article>

      {showAffects && (
        <Section label="Affects">
          <div className="space-y-3.5">
            {methods.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {methods.map((m) => (
                  <MethodPill key={m.id} method={m} />
                ))}
              </div>
            )}
            {countries.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {countries.map((c) => (
                  <Link key={c.iso2} to={`/countries/${c.slug}`} className="press inline-flex min-h-9 items-center gap-1.5 rounded-[3px] border border-border bg-card px-2 py-1.5 text-[13px]">
                    <Flag iso2={c.iso2} size={16} />
                    {c.name}
                  </Link>
                ))}
              </div>
            )}
            {currencies.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {currencies.map((code) => (
                  <Link key={code} to={`/currencies/${code}`} className="press inline-flex min-h-9 items-center rounded-[3px] border border-border bg-card px-2.5 py-1.5 font-mono text-[12.5px]">
                    {code}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </Section>
      )}

      <Section label="Record">
        <KeyValue
          rows={[
            { label: 'Published', value: <span className="font-mono text-[13px]">{published}</span> },
            { label: 'Effective', value: <span className="font-mono text-[13px]">—</span> },
            { label: 'Type', value: <span className="font-mono text-[13px]">{item.changeType}</span> },
          ]}
        />
      </Section>

      {item.sources.length > 0 && (
        <Section label="Sources">
          <Sources items={item.sources} />
        </Section>
      )}

      {more.length > 0 && (
        <Section title="More news" action={<Link to="/news" className="text-accent">All news →</Link>}>
          <ul>
            {more.map((n) => (
              <IndexRow key={n.id} item={n} />
            ))}
          </ul>
        </Section>
      )}

      <MonoLabel className="sr-only">Notes</MonoLabel>
      <SourceNote />
    </Page>
  )
}
