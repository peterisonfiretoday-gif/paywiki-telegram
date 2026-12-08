import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { openExternal } from '@/tg/telegram'

const LINK = 'text-accent border-b border-accent/40 active:border-accent'

/** Sign-in pages exist only on the website: the app signs the reader in with Telegram. */
const SITE_ONLY = /^\/(login|register|forgot-password|reset-password|verify-email)(\/|$|\?|#)/

/** A site path that stays in the app; "/terms#licence" scrolls to the anchor once the page is up. */
export function SiteLink({ href, children, className = LINK }: { href: string; children: ReactNode; className?: string }) {
  const navigate = useNavigate()
  return (
    <a
      href={href}
      className={className}
      onClick={(e) => {
        e.preventDefault()
        if (!href.startsWith('/')) return openExternal(href)
        if (SITE_ONLY.test(href)) return openExternal(`https://pay.wiki${href}`)
        const [path, hash] = href.split('#')
        navigate(path)
        if (hash) setTimeout(() => document.getElementById(hash)?.scrollIntoView({ block: 'start' }), 400)
      }}
    >
      {children}
    </a>
  )
}

function linkLabel(label: string): ReactNode {
  const code = label.match(/^`(.+)`$/)
  return code ? <code className="font-mono text-[0.92em]">{code[1]}</code> : label
}

/**
 * The FAQ's mini-markdown, as the site renders it: **bold**, *italic*, `code`, [text](href) and
 * bare e-mail addresses. Everything becomes React nodes; no HTML is injected.
 */
export function renderInline(text: string): ReactNode {
  const pattern = /\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`|\[([^\]]+)\]\(([^)]+)\)|([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g
  const nodes: ReactNode[] = []
  let last = 0
  let key = 0
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0
    if (index > last) nodes.push(text.slice(last, index))
    if (match[1]) nodes.push(<strong key={key++}>{match[1]}</strong>)
    else if (match[2]) nodes.push(<em key={key++}>{match[2]}</em>)
    else if (match[3])
      nodes.push(
        <code key={key++} className="font-mono text-[0.92em]">
          {match[3]}
        </code>,
      )
    else if (match[4] && match[5])
      nodes.push(
        <SiteLink key={key++} href={match[5]}>
          {linkLabel(match[4])}
        </SiteLink>,
      )
    else if (match[6])
      nodes.push(
        <a
          key={key++}
          href={`mailto:${match[6]}`}
          className="font-mono text-accent"
          onClick={(e) => {
            e.preventDefault()
            openExternal(`mailto:${match[6]}`)
          }}
        >
          {match[6]}
        </a>,
      )
    last = index + match[0].length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

export function stripInline(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

/** mailto link that opens through Telegram when inside it. */
export function Mail({ address }: { address: string }) {
  return (
    <a
      href={`mailto:${address}`}
      className="font-mono text-[13.5px] text-accent"
      onClick={(e) => {
        e.preventDefault()
        openExternal(`mailto:${address}`)
      }}
    >
      {address}
    </a>
  )
}
