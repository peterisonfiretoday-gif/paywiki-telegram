import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { useCatalog, useData } from '@/lib/data'
import { Card, Crumbs, LogoTile, Page, PageHeader, SourceNote } from '@/ui'

export default function CompareIndex() {
  const pairs = useData('compare')
  const catalog = useCatalog()
  return (
    <Page>
      <Crumbs items={[{ label: 'Compare' }]} />
      <PageHeader
        title="Compare payment methods"
        intro="Pairs of methods that serve the same market, side by side. pay.wiki shows the facts and their sources; it does not pick a winner, because the right method depends on your customers."
      />
      <Card className="mb-6">
        {pairs.map((p) => {
          const a = catalog.methodBySlug.get(p.a)
          const b = catalog.methodBySlug.get(p.b)
          return (
            <Link key={p.slug} to={`/compare/${p.slug}`} className="press flex items-center gap-3 px-3 py-3">
              <span className="flex shrink-0 items-center gap-1">
                <LogoTile src={a?.icon} name={p.aName} size={40} />
                <LogoTile src={b?.icon} name={p.bName} size={40} />
              </span>
              <span className="min-w-0 flex-1 text-[15px] font-semibold leading-snug">
                {p.aName} <span className="font-mono text-[12px] font-normal text-muted-foreground">vs</span> {p.bName}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/70" aria-hidden />
            </Link>
          )
        })}
      </Card>
      <SourceNote />
    </Page>
  )
}
