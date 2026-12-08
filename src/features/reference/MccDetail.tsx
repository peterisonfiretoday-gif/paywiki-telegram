import { useParams } from 'react-router'
import { useData } from '@/lib/data'
import { NotFound } from '@/app/Shell'
import { Button, Card, Crumbs, KeyValue, Page, Section, SourceNote, Sources, TextLink } from '@/ui'
import { MccRow, TierBadge, categorySlug, isBrandCode, neighbours } from './mccShared'

export default function MccDetail() {
  const { code = '' } = useParams()
  const data = useData('mcc')
  const mcc = data.codes.find((m) => m.code === code)
  if (!mcc) return <NotFound />

  const brand = isBrandCode(mcc.code)
  const fallback = mcc.fallback ? data.codes.find((m) => m.code === mcc.fallback) ?? null : null
  const near = neighbours(data, mcc)
  const tier = data.tierLabel[mcc.tier]
  const slug = categorySlug(data, mcc.category)
  const path = `/mcc/${mcc.code}`

  return (
    <Page>
      <Crumbs items={[{ label: 'MCC codes', to: '/mcc' }, { label: mcc.code }]} />

      <header className="space-y-3.5 pb-5 pt-4">
        <p className="font-mono text-meta text-muted-foreground">Merchant category code</p>
        <h1 className="text-[28px] font-semibold leading-[1.08] tracking-[-0.03em]">
          <span className="font-mono">MCC {mcc.code}</span>
          <span className="mt-2 block text-[20px] font-medium leading-snug tracking-[-0.02em] text-foreground/80 text-balance">{mcc.name}</span>
        </h1>
        <div className="flex flex-wrap gap-1.5">
          <span className="rounded-[2px] bg-secondary px-2.5 py-1 font-mono text-meta">{mcc.category}</span>
          <TierBadge tier={mcc.tier}>{tier} risk</TierBadge>
        </div>
      </header>

      <Section id="about" title="What it covers">
        <p className="font-serif text-[17px] leading-[1.6] text-foreground/85">
          {brand ? (
            <>
              MCC {mcc.code} is reserved for one brand: {mcc.name}. Card networks give some airlines, car-rental firms and hotel chains a code of their own. Other businesses of the same kind use the general code
              {fallback && (
                <>
                  {' '}
                  <TextLink to={`/mcc/${fallback.code}`}>{fallback.code}</TextLink>: {fallback.name}
                </>
              )}
              .
            </>
          ) : (
            <>
              An acquirer assigns MCC {mcc.code} to a merchant whose main line of business is: {mcc.name.replace(/\.$/, '')}. The code travels with every card transaction, and issuers, card networks and acquirers use it for pricing,
              rewards, reporting and risk rules.
            </>
          )}
        </p>
        {mcc.description !== mcc.name && <p className="mt-3 font-mono text-meta text-muted-foreground">Listed as: {mcc.description}</p>}
      </Section>

      <Section id="risk" title={`Risk tier: ${tier.toLowerCase()}`}>
        <div className="space-y-3">
          <p className="text-[15px] leading-relaxed text-foreground/85">{data.tierMeaning[mcc.tier]}</p>
          {mcc.reason && <p className="text-[15px] leading-relaxed text-foreground/85">{mcc.reason}</p>}
          <p className="text-[13px] leading-relaxed text-muted-foreground">{data.tierNote}</p>
        </div>
      </Section>

      {near.length > 0 && (
        <Section id="related" title={`Nearby codes in ${mcc.category}`}>
          <Card>
            {near.map((m) => (
              <MccRow key={m.code} mcc={m} tierLabel={data.tierLabel} />
            ))}
          </Card>
        </Section>
      )}

      <section id="providers" className="mb-5 space-y-3 rounded-[4px] border border-border bg-card p-4">
        <h2 className="text-[18px] font-semibold leading-snug tracking-[-0.02em]">Need a payment provider for MCC {mcc.code}?</h2>
        <p className="text-[14.5px] leading-relaxed text-muted-foreground">
          Pick the payment methods you need in the shop and send an inquiry with MCC {mcc.code}. If you agree to share it, pay.wiki passes the inquiry to providers that cover the code, without your contact details.
        </p>
        <Button variant="primary" size="lg" full to={`/shop?mcc=${mcc.code}`}>
          Start an inquiry →
        </Button>
      </section>

      <Section title="At a glance">
        <KeyValue
          rows={[
            { label: 'Code', value: <span className="font-mono text-[13px]">{mcc.code}</span> },
            { label: 'Category', value: <TextLink to={slug ? `/mcc?cat=${slug}` : '/mcc'}>{mcc.category}</TextLink> },
            { label: 'Risk tier', value: tier },
            { label: 'Standard', value: 'ISO 18245' },
            { label: 'General code', value: fallback ? <TextLink to={`/mcc/${fallback.code}`}>{fallback.code}</TextLink> : null },
          ]}
        />
      </Section>

      <Section title="Sources">
        <Sources items={data.sources} />
        <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">Risk tier: pay.wiki editorial rating.</p>
        <p className="mt-4 text-[13.5px]">
          <TextLink to={`/contact?category=data-correction&about=${encodeURIComponent(path)}`}>Suggest an edit</TextLink>
          <span className="text-muted-foreground"> · </span>
          <TextLink to="/mcc" arrow>
            All MCC codes
          </TextLink>
        </p>
      </Section>

      <SourceNote />
    </Page>
  )
}
