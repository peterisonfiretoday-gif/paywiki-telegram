/** Flow request rules and copy, ported from the site's lib/flows/validate.ts and FlowWizard.tsx. */
import type { FlowDelivery, FlowFormat, FlowRequest } from '@/lib/store'
import type { Tone } from '@/ui'

export const HOSTNAME = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/
/** Preview is one free flow. */
export const PREVIEW_FLOWS = 1
export const NOTES_MAX = 1000
export const LOGO_MAX_BYTES = 1024 * 1024
export const SVG_MAX_BYTES = 200 * 1024

export const STEPS = ['Format', 'Methods', 'Brand', 'Review & send'] as const

export const FORMATS: { id: FlowFormat; title: string; price: string; flows: string; detail: string }[] = [
  { id: 'preview', title: 'Preview', price: 'Free', flows: 'One flow', detail: 'One watermarked flow with your logo, to try before you commit. Sent to you automatically.' },
  { id: 'player', title: 'Flow Player', price: 'Quote on request', flows: 'Any number of flows', detail: 'Embed on your own domain, always current. Monthly or yearly, themed, with usage stats.' },
  { id: 'source', title: 'Flow Source licence', price: 'Quote on request', flows: 'Any number of flows', detail: 'Files for your own product. Annual licence, invoiced, includes 5 custom flows a year.' },
]

export const DELIVERY_LABEL: Record<FlowDelivery, string> = {
  html: 'Interactive HTML',
  video: 'Video',
  both: 'HTML + video',
}

export const DELIVERIES: { id: FlowDelivery; detail: string }[] = [
  { id: 'html', detail: 'Clickable flows that run in any browser.' },
  { id: 'video', detail: 'A screen recording of each flow.' },
  { id: 'both', detail: 'Interactive HTML and a video of each flow.' },
]

export const ACK_TEXT = 'The flows are for the format I chose. Third-party logos inside them identify the payment method only.'

export const REQUEST_STATUS: Record<FlowRequest['status'], { label: string; tone: Tone }> = {
  received: { label: 'Received', tone: 'neutral' },
  in_progress: { label: 'In progress', tone: 'accent' },
  sent: { label: 'Sent', tone: 'neutral' },
  declined: { label: 'Declined', tone: 'solid' },
  closed: { label: 'Closed', tone: 'neutral' },
}

export function formatTitle(format: FlowFormat | null | undefined): string {
  return FORMATS.find((f) => f.id === format)?.title ?? ''
}

/** Bare hostname. "https://www.pay.wiki/flows?step=2" → "pay.wiki". */
export function hostnameFromInput(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  let host = trimmed
  try {
    const withProtocol = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `http://${trimmed}`
    host = new URL(withProtocol).hostname
  } catch {
    host = trimmed.split(/[/?#]/)[0].replace(/:\d+$/, '')
  }
  host = host.toLowerCase().replace(/\.$/, '')
  if (host.startsWith('www.')) host = host.slice(4)
  return host
}

export type FlowVariant = string
export interface PickedFlow {
  id: string
  name: string
  variant: FlowVariant
}

export function variantLabel(variant: string): string {
  return variant === 'default' ? 'default' : variant.toUpperCase()
}

/**
 * Reads an uploaded logo (PNG, WebP or SVG, at most 1 MB) and returns a small PNG data URL to keep
 * on the device. Throws the site's own messages for files it would refuse.
 */
export async function readLogo(file: File): Promise<string> {
  if (file.size > LOGO_MAX_BYTES) throw new Error('Logo must be 1 MB or smaller')
  const isSvg = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)
  const ok = isSvg || file.type === 'image/png' || file.type === 'image/webp' || /\.(png|webp)$/i.test(file.name)
  if (!ok) throw new Error('Use PNG, WebP, or SVG')
  if (isSvg && file.size > SVG_MAX_BYTES) throw new Error('SVG logos must be 200 KB or smaller')
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Could not read this logo'))
      el.src = url
    })
    const w = img.naturalWidth || 256
    const h = img.naturalHeight || 256
    const scale = Math.min(1, 256 / Math.max(w, h))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(w * scale))
    canvas.height = Math.max(1, Math.round(h * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Could not read this logo')
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/png')
  } finally {
    URL.revokeObjectURL(url)
  }
}
