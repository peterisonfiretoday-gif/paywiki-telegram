/** Shared bits of the account area: identity from Telegram, profile completeness, the purchases ledger. */
import type { AppState, FlowRequest, Inquiry, PanelState, Profile } from '@/lib/store'
import { tgUser } from '@/tg/telegram'
import type { Tone } from '@/ui'

export interface Identity {
  name: string
  username: string | null
  photoUrl: string | null
  /** False in a plain browser, where there is no Telegram account. */
  telegram: boolean
}

export function identity(profile?: Profile): Identity {
  const user = tgUser()
  const saved = profile ? [profile.firstName, profile.lastName].filter(Boolean).join(' ') : ''
  const fromTelegram = user ? [user.first_name, user.last_name].filter(Boolean).join(' ') : ''
  return { name: saved || fromTelegram || 'Guest', username: user?.username ?? null, photoUrl: user?.photo_url ?? null, telegram: !!user }
}

export const crumbs = (label: string) => [{ label: 'Account', to: '/account' }, { label }]

// ── profile completeness (the site's rule, minus the photo: Telegram supplies it) ─────────────────

const COMPLETENESS: { label: string; has: (p: Profile, id: Identity) => boolean }[] = [
  { label: 'your name', has: (p, id) => !!p.firstName.trim() || id.telegram },
  { label: 'your job title', has: (p) => !!p.jobTitle.trim() },
  { label: 'your company', has: (p) => !!p.company.trim() },
  { label: 'your company website', has: (p) => !!p.companyWebsite.trim() },
  { label: 'your business type', has: (p) => !!p.businessType },
  { label: 'your country', has: (p) => !!p.companyCountry },
]

export function profileCompletion(profile: Profile): { percent: number; missing: string[] } {
  const id = identity(profile)
  const missing = COMPLETENESS.filter((c) => !c.has(profile, id)).map((c) => c.label)
  return { percent: Math.round(((COMPLETENESS.length - missing.length) / COMPLETENESS.length) * 100), missing }
}

// ── purchases ────────────────────────────────────────────────────────────────────────────────────

export type PurchaseKind = 'method_inquiry' | 'flow_request' | 'growth_panel'
export const KIND_LABEL: Record<PurchaseKind, string> = {
  method_inquiry: 'Method inquiry',
  flow_request: 'Payment flows',
  growth_panel: 'Growth panel',
}

export interface PurchaseRow {
  kind: PurchaseKind
  ref: string
  at: string
  title: string
  status: string
  statusLabel: string
  tone: Tone
  open: boolean
  href: string
}

/** The site's rule: underscores become spaces, first letter upper-cased. */
export function statusLabel(status: string): string {
  const words = status.replace(/_/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** Site chip tones: in progress / active in accent, declined solid, the rest neutral. */
export function statusTone(status: string): Tone {
  if (status === 'declined') return 'solid'
  if (status === 'in_progress' || status === 'active') return 'accent'
  return 'neutral'
}

const INQUIRY_OPEN: Inquiry['status'][] = ['sent', 'in_progress']
const FLOW_OPEN: FlowRequest['status'][] = ['received', 'in_progress']

export const inquiryOpen = (i: Inquiry) => INQUIRY_OPEN.includes(i.status)
export const flowOpen = (f: FlowRequest) => FLOW_OPEN.includes(f.status)

function panelStatus(panel: PanelState, ended: boolean): { status: string; open: boolean } {
  if (panel.status === 'pending') return { status: 'in_review', open: true }
  if (ended) return { status: 'ended', open: false }
  return { status: 'active', open: true }
}

export function purchaseRows(s: Pick<AppState, 'inquiries' | 'flowRequests' | 'panel'>, panelEnded: boolean): PurchaseRow[] {
  const rows: PurchaseRow[] = []
  for (const i of s.inquiries) {
    rows.push({
      kind: 'method_inquiry',
      ref: i.ref,
      at: i.createdAt,
      title: `${i.items.length} ${i.items.length === 1 ? 'method' : 'methods'}`,
      status: i.status,
      statusLabel: statusLabel(i.status),
      tone: statusTone(i.status),
      open: inquiryOpen(i),
      href: `/shop/inquiries/${i.ref}`,
    })
  }
  for (const f of s.flowRequests) {
    rows.push({
      kind: 'flow_request',
      ref: f.ref,
      at: f.createdAt,
      title: `${f.flows.length} ${f.flows.length === 1 ? 'flow' : 'flows'} · ${FLOW_FORMAT[f.format]}`,
      status: f.status,
      statusLabel: statusLabel(f.status),
      tone: statusTone(f.status),
      open: flowOpen(f),
      href: `/flows/requests/${f.ref}`,
    })
  }
  if (s.panel.application) {
    const p = panelStatus(s.panel, panelEnded)
    rows.push({
      kind: 'growth_panel',
      ref: 'Growth panel',
      at: s.panel.application.submittedAt,
      title: s.panel.application.businessName,
      status: p.status,
      statusLabel: statusLabel(p.status),
      tone: statusTone(p.status),
      open: p.open,
      href: '/account/growth-panel',
    })
  }
  return rows.sort((a, b) => b.at.localeCompare(a.at))
}

export const FLOW_FORMAT: Record<FlowRequest['format'], string> = { preview: 'Preview', player: 'Flow Player', source: 'Flow Source' }
export const FLOW_DELIVERY: Record<FlowRequest['delivery'], string> = { html: 'Interactive HTML', video: 'Video', both: 'HTML and video' }
