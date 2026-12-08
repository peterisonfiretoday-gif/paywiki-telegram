import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, Info } from 'lucide-react'
import { useData } from '@/lib/data'
import { useListParams } from '@/lib/useListParams'
import { cx } from '@/lib/format'
import type { MccCode, MccTier } from '@/lib/types'
import { haptic } from '@/tg/telegram'
import { Card, Crumbs, Empty, LoadMore, MonoLabel, Page, PageHeader, SearchInput, Section, Segmented, Sheet, Sources, TextLink } from '@/ui'
import { MccRow } from './mccShared'

const TIERS: MccTier[] = ['low', 'medium', 'high']
const PAGE = 60
const NO_KEYS = [] as const

function CategoryBlock({
  name,
  slug,
  codes,
  open,
  onToggle,
  tierLabel,
}: {
  name: string
  slug: string
  codes: MccCode[]
  open: boolean
  onToggle: () => void
  tierLabel: Record<string, string>
}) {
  const [shown, setShown] = useState(PAGE)
  return (
    <div id={`cat-${slug}`} className="scroll-mt-[calc(var(--header-h)+var(--safe-top)+120px)]">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          haptic.select()
          onToggle()
        }}
        className="press flex min-h-12 w-full items-center justify-between gap-3 px-3 py-2.5 text-left"
      >
        <span className="min-w-0 text-[15px] font-medium leading-snug">{name}</span>
        <span className="flex shrink-0 items-center gap-2 font-mono text-meta text-muted-foreground">
          {codes.length}
          <ChevronDown className={cx('h-4 w-4 transition-transform', open && 'rotate-180')} aria-hidden />
        </span>
      </button>
      {open && (
        <div className="divide-y divide-border border-t border-border bg-background/60">
          {codes.slice(0, shown).map((m) => (
            <MccRow key={m.code} mcc={m} tierLabel={tierLabel} />
          ))}
          {codes.length > shown && (
            <button type="button" className="block w-full px-3 py-3 text-left text-[13.5px] text-accent" onClick={() => setShown((n) => n + PAGE * 2)}>
              Show more · {shown} of {codes.length}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default function MccIndex() {
  const data = useData('mcc')
  const { q, params, setQ, setParam } = useListParams(NO_KEYS)
  const tier = (TIERS as string[]).includes(params.get('tier') ?? '') ? (params.get('tier') as MccTier) : 'all'
  const cat = params.get('cat')
  const [open, setOpen] = useState<Set<string>>(() => new Set(cat ? [cat] : []))
  const [shown, setShown] = useState(PAGE)
  const [tiersSheet, setTiersSheet] = useState(false)

  const byCategory = useMemo(() => {
    const map = new Map<string, MccCode[]>()
    for (const m of data.codes) map.set(m.category, [...(map.get(m.category) ?? []), m])
    return map
  }, [data])
  const general = data.categories.filter((c) => !c.brandOnly)
  const brands = data.categories.filter((c) => c.brandOnly)
  const brandTotal = brands.reduce((n, c) => n + (byCategory.get(c.name)?.length ?? 0), 0)

  // A link such as /mcc?cat=lodging (from a code page) opens that category and brings it into view.
  useEffect(() => {
    if (!cat) return
    setOpen((s) => new Set(s).add(cat))
    const t = setTimeout(() => document.getElementById(cat === 'brand-codes' ? 'brand-codes' : `cat-${cat}`)?.scrollIntoView({ block: 'start' }), 80)
    return () => clearTimeout(t)
  }, [cat])

  const needle = q.trim().toLowerCase()
  const filtering = !!needle || tier !== 'all'
  const results = useMemo(() => {
    if (!filtering) return []
    return data.codes.filter(
      (m) =>
        (tier === 'all' || m.tier === tier) &&
        (!needle || m.code.startsWith(needle) || m.name.toLowerCase().includes(needle) || m.description.toLowerCase().includes(needle) || m.category.toLowerCase().includes(needle)),
    )
  }, [data, filtering, needle, tier])

  const toggle = (slug: string) =>
    setOpen((s) => {
      const next = new Set(s)
      if (next.has(slug)) next.delete(slug)
      else next.add(slug)
      return next
    })

  return (
    <Page>
      <Crumbs items={[{ label: 'MCC codes' }]} />
      <PageHeader
        title="Merchant category codes (MCC)"
        intro={`An MCC is the four-digit ISO 18245 code an acquirer gives a merchant for its line of business. It travels with every card payment and drives pricing, reporting and risk rules. pay.wiki lists all ${data.codes.length} codes.`}
      />

      <div className="sticky z-30 -mx-4 space-y-2.5 border-b border-border bg-background/95 px-4 py-2.5 backdrop-blur-sm" style={{ top: 'calc(var(--header-h) + var(--safe-top))' }}>
        <SearchInput
          value={q}
          onChange={(v) => {
            setQ(v)
            setShown(PAGE)
          }}
          placeholder={`Find a code or business in ${data.codes.length} codes`}
        />
        <div className="flex items-center justify-between gap-2">
          <Segmented
            ariaLabel="Risk tier"
            value={tier}
            onChange={(v) => {
              setParam('tier', v === 'all' ? null : v)
              setShown(PAGE)
            }}
            options={[{ value: 'all' as const, label: 'All' }, ...TIERS.map((t) => ({ value: t, label: data.tierLabel[t] }))]}
          />
          <button
            type="button"
            aria-label="What the risk tiers mean"
            onClick={() => {
              haptic.tap()
              setTiersSheet(true)
            }}
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-[3px] border border-border px-2.5 text-[13px] text-foreground/85 active:bg-secondary"
          >
            <Info className="h-4 w-4" aria-hidden />
            Tiers
          </button>
        </div>
      </div>

      {filtering ? (
        <>
          <div className="py-3">
            <MonoLabel>
              {results.length} {results.length === 1 ? 'code' : 'codes'}
              {tier !== 'all' ? ` · ${data.tierLabel[tier]} risk` : ''}
              {needle ? ` for “${q.trim()}”` : ''}
            </MonoLabel>
          </div>
          {results.length === 0 ? (
            <Empty title="No codes match.">Try a four-digit code or a line of business.</Empty>
          ) : (
            <Card>
              {results.slice(0, shown).map((m) => (
                <MccRow key={m.code} mcc={m} tierLabel={data.tierLabel} showCategory />
              ))}
            </Card>
          )}
          <LoadMore shown={Math.min(shown, results.length)} total={results.length} onMore={() => setShown((n) => n + PAGE)} />
        </>
      ) : (
        <>
          <div className="py-3">
            <MonoLabel>
              {general.length} categories · {data.codes.length - brandTotal} codes
            </MonoLabel>
          </div>
          <Card>
            {general.map((c) => (
              <CategoryBlock key={c.slug} name={c.name} slug={c.slug} codes={byCategory.get(c.name) ?? []} open={open.has(c.slug)} onToggle={() => toggle(c.slug)} tierLabel={data.tierLabel} />
            ))}
          </Card>

          <Section id="brand-codes" title="Brand codes (3000–3999)" label={`${brandTotal} codes`} className="mt-6 scroll-mt-[calc(var(--header-h)+var(--safe-top)+120px)]">
            <p className="mb-3 text-[14.5px] leading-relaxed text-muted-foreground">
              Card networks give some airlines, car-rental firms and hotel chains a code of their own. Everyone else in those trades uses the general codes: <TextLink to="/mcc/4511">4511</TextLink> for airlines,{' '}
              <TextLink to="/mcc/7512">7512</TextLink> for car rental and <TextLink to="/mcc/7011">7011</TextLink> for lodging.
            </p>
            <Card>
              {brands.map((c) => (
                <CategoryBlock key={c.slug} name={c.name} slug={c.slug} codes={byCategory.get(c.name) ?? []} open={open.has(c.slug)} onToggle={() => toggle(c.slug)} tierLabel={data.tierLabel} />
              ))}
            </Card>
          </Section>
        </>
      )}

      <Section label="Sources" className="mt-6">
        <Sources items={data.sources} />
      </Section>

      <Sheet open={tiersSheet} onClose={() => setTiersSheet(false)} title="Risk tiers">
        <dl className="divide-y divide-border border-y border-border">
          {TIERS.map((t) => (
            <div key={t} className="space-y-1 py-3">
              <dt className="flex items-baseline justify-between text-[14.5px]">
                <span className="font-semibold">{data.tierLabel[t]}</span>
                <span className="font-mono text-meta text-muted-foreground">{data.tierCounts[t]} codes</span>
              </dt>
              <dd className="text-[13.5px] leading-relaxed text-muted-foreground">{data.tierMeaning[t]}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-[12.5px] leading-relaxed text-muted-foreground">{data.tierNote}</p>
      </Sheet>
    </Page>
  )
}
