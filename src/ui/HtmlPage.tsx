import { use } from 'react'
import { useNavigate } from 'react-router'
import { loadPage } from '@/lib/data'
import { openExternal } from '@/tg/telegram'

/** Internal paths the app has screens for; other site paths (files, feeds) open on pay.wiki. */
const FILE_LIKE = /\.(svg|png|jpg|webp|md|xml|txt|ics|pdf|zip)$/i

/**
 * A prose page exported from the site (about, privacy, terms…). The HTML keeps the site's own
 * markup and classes; links are intercepted so internal ones stay in the app.
 */
export function HtmlPage({ slug }: { slug: string }) {
  const html = use(loadPage(slug))
  const navigate = useNavigate()
  return (
    <div
      className="site-page anim-page mx-auto w-full max-w-[680px] pb-8"
      onClick={(e) => {
        const a = (e.target as HTMLElement).closest('a')
        if (!a) return
        const href = a.getAttribute('href') ?? ''
        if (!href) return
        e.preventDefault()
        if (href.startsWith('#')) {
          document.getElementById(href.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        } else if (href.startsWith('/') && !FILE_LIKE.test(href.split('#')[0])) {
          const [path, hash] = href.split('#')
          navigate(path)
          if (hash) setTimeout(() => document.getElementById(hash)?.scrollIntoView({ block: 'start' }), 350)
        } else if (href.startsWith('/')) {
          openExternal(`https://pay.wiki${href}`)
        } else {
          openExternal(href)
        }
      }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
