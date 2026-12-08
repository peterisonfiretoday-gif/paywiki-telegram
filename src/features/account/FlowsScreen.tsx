import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { isoDate } from '@/lib/format'
import { setState, useStore, type BrandKit } from '@/lib/store'
import { haptic, hideKeyboard, useBottomActions } from '@/tg/telegram'
import { Button, Crumbs, Empty, Field, Page, PageHeader, Section, StatusChip, TextArea, TextInput, toast } from '@/ui'
import { FLOW_DELIVERY, FLOW_FORMAT, crumbs, statusLabel, statusTone } from './shared'

const EMPTY_KIT: BrandKit = { name: '', website: '', logoName: null, logoDataUrl: null, notes: '' }
const MAX_LOGO_BYTES = 1024 * 1024

function hostOk(value: string): boolean {
  const v = value.trim()
  if (!v) return true
  return /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(v.replace(/^https?:\/\//i, '').replace(/\/.*$/, ''))
}

/** A small preview is enough for the kit: scale the logo down before it goes into device storage. */
function previewOf(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, 240 / Math.max(img.naturalWidth || 240, img.naturalHeight || 240))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round((img.naturalWidth || 240) * scale))
      canvas.height = Math.max(1, Math.round((img.naturalHeight || 240) * scale))
      canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      try {
        resolve(canvas.toDataURL('image/png'))
      } catch {
        resolve(null)
      }
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      resolve(null)
    }
    img.src = url
  })
}

function BrandKitEditor() {
  const stored = useStore((s) => s.brandKit)
  const base = stored ?? EMPTY_KIT
  const [kit, setKit] = useState<BrandKit>(base)
  const [logoError, setLogoError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const websiteError = hostOk(kit.website) ? '' : 'Use a hostname, such as example.com'
  const dirty = kit.name.trim() !== base.name || kit.website.trim() !== base.website || kit.notes.trim() !== base.notes || kit.logoDataUrl !== base.logoDataUrl || kit.logoName !== base.logoName
  const valid = !websiteError && !logoError

  const save = () => {
    hideKeyboard()
    const next = { ...kit, name: kit.name.trim(), website: kit.website.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, ''), notes: kit.notes.trim() }
    setState({ brandKit: next })
    setKit(next)
    haptic.success()
    toast('Brand kit saved')
  }
  useBottomActions(dirty ? { text: 'Save brand kit', onClick: save, disabled: !valid } : null)

  const pick = async (file: File) => {
    if (file.size > MAX_LOGO_BYTES) {
      setLogoError('Logo must be 1 MB or smaller')
      haptic.error()
      return
    }
    setLogoError('')
    const preview = await previewOf(file)
    setKit((k) => ({ ...k, logoName: file.name, logoDataUrl: preview }))
  }

  return (
    <Section title="Brand kit">
      <p className="font-serif text-[15.5px] leading-[1.5] text-muted-foreground text-pretty">Save your name, website, and logo once. Every flow request can reuse them.</p>
      <div className="mt-4 space-y-4">
        <Field label="Company or brand name">
          <TextInput value={kit.name} onChange={(e) => setKit((k) => ({ ...k, name: e.target.value }))} placeholder="Acme" autoComplete="organization" />
        </Field>
        <Field label="Website" error={websiteError}>
          <TextInput value={kit.website} onChange={(e) => setKit((k) => ({ ...k, website: e.target.value }))} placeholder="example.com" inputMode="url" autoCapitalize="none" autoCorrect="off" />
        </Field>
        <div className="space-y-1.5">
          <span className="block font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground">Logo</span>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="ink" onClick={() => fileRef.current?.click()}>
              Upload logo
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/webp,image/svg+xml"
              className="sr-only"
              aria-label="Logo file"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) void pick(file)
              }}
            />
            {kit.logoDataUrl ? <img src={kit.logoDataUrl} alt="" className="logo-tile h-10 w-auto max-w-[120px] rounded-[3px] border border-border object-contain p-1" /> : null}
            {kit.logoName ? <span className="min-w-0 max-w-[40%] truncate text-[13px] text-muted-foreground">{kit.logoName}</span> : <span className="text-[13px] text-muted-foreground">No logo yet</span>}
            {kit.logoName || kit.logoDataUrl ? (
              <button type="button" className="min-h-9 text-[13px] underline underline-offset-2" onClick={() => setKit((k) => ({ ...k, logoName: null, logoDataUrl: null }))}>
                Remove
              </button>
            ) : null}
          </div>
          {logoError && <span className="block text-[12.5px] text-destructive">{logoError}</span>}
        </div>
        <Field label="Notes">
          <TextArea rows={3} value={kit.notes} onChange={(e) => setKit((k) => ({ ...k, notes: e.target.value }))} />
        </Field>
      </div>
    </Section>
  )
}

export default function FlowsScreen() {
  const requests = useStore((s) => s.flowRequests)
  const sorted = useMemo(() => [...requests].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [requests])

  return (
    <Page>
      <Crumbs items={crumbs('Payment flows')} />
      <PageHeader title="Payment flows" intro="Checkout flows rebuilt in your brand, as interactive HTML, video or both. We start on every request right away.">
        <div className="pt-1">
          <Button variant="ink" to="/flows">
            Request flows
          </Button>
        </div>
      </PageHeader>

      {sorted.length === 0 ? (
        <Empty title="No flow requests yet." />
      ) : (
        <div className="space-y-2.5">
          {sorted.map((r) => (
            <Link key={r.ref} to={`/flows/requests/${r.ref}`} className="press block rounded-[4px] border border-border bg-card p-3.5">
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block truncate font-mono text-[13px]">{r.ref}</span>
                  <span className="mt-1 block font-mono text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
                    {isoDate(r.createdAt)} · {FLOW_FORMAT[r.format]} · {FLOW_DELIVERY[r.delivery]}
                  </span>
                </span>
                <StatusChip tone={statusTone(r.status)}>{statusLabel(r.status)}</StatusChip>
              </span>
              <span className="mt-2.5 block text-[14px] leading-snug text-foreground/90">
                {r.flows
                  .slice(0, 4)
                  .map((f) => f.name)
                  .join(', ')}
                {r.flows.length > 4 ? ` +${r.flows.length - 4} more` : ''}
              </span>
            </Link>
          ))}
        </div>
      )}

      <BrandKitEditor />
    </Page>
  )
}
