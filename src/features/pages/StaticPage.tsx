import { HtmlPage } from '@/ui'

export function StaticPage({ slug }: { slug: string }) {
  // Keyed by slug so moving between two prose pages starts each one fresh, at the top.
  return <HtmlPage key={slug} slug={slug} />
}
