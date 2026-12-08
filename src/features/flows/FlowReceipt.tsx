import { useNavigate, useParams } from 'react-router'
import { useCatalog } from '@/lib/data'
import { useStore } from '@/lib/store'
import { haptic, useBottomActions } from '@/tg/telegram'
import { NotFound } from '@/app/Shell'
import { Button, Crumbs, LogoTile, MonoLabel, Note, Page, StatusChip, toast } from '@/ui'
import { DELIVERY_LABEL, REQUEST_STATUS, formatTitle, variantLabel } from './flowLib'

const PROTOTYPE_NOTE = 'Prototype: stored on this device only, nothing is sent.'

/** "Request received": the receipt of one flow request. */
export default function FlowReceipt() {
  const { ref = '' } = useParams()
  const catalog = useCatalog()
  const navigate = useNavigate()
  const request = useStore((s) => s.flowRequests.find((r) => r.ref === ref))

  useBottomActions(request ? { text: 'View in your account', onClick: () => navigate('/account/flows') } : null)

  if (!request) return <NotFound />

  const preview = request.format === 'preview'
  const status = REQUEST_STATUS[request.status]

  return (
    <Page>
      <Crumbs items={[{ label: 'Payment flows', to: '/flows' }, { label: 'Request received' }]} />

      <header className="space-y-2.5 pt-5 pb-4">
        <div className="flex items-center gap-2.5">
          <MonoLabel>{request.ref}</MonoLabel>
          <StatusChip tone={status.tone}>{status.label}</StatusChip>
        </div>
        <h1 className="text-[28px] font-semibold tracking-[-0.03em] leading-[1.08]">Request received</h1>
        <MonoLabel className="block leading-relaxed">
          {formatTitle(request.format)} · {DELIVERY_LABEL[request.delivery]}
          {request.brand.website ? ` · ${request.brand.website}` : ''}
        </MonoLabel>
        <p className="font-serif text-[16px] leading-[1.5] text-foreground/80">
          {preview ? 'Your free preview is on its way. ' : ''}
          We start on every request right away{preview ? '' : ' and come back to you with a quote'}. Email starts when pay.wiki mail goes live.
        </p>
      </header>

      <Note>{PROTOTYPE_NOTE}</Note>

      <div className="mt-5 overflow-hidden rounded-[4px] border border-border bg-card">
        <div className="flex items-baseline justify-between gap-3 border-b border-border px-3.5 py-3">
          <b className="text-[15px] font-semibold">Methods</b>
          <MonoLabel>
            {request.flows.length} {request.flows.length === 1 ? 'flow' : 'flows'}
          </MonoLabel>
        </div>
        <ul className="divide-y divide-border">
          {request.flows.map((f) => (
            <li key={`${f.methodId}-${f.variant}`} className="flex items-center gap-2.5 px-3.5 py-2.5 text-[14px]">
              <LogoTile src={catalog.methodById.get(f.methodId)?.icon} name={f.name} size={30} />
              <span className="min-w-0 flex-1 truncate">{f.name}</span>
              <span className="font-mono text-[11.5px] uppercase text-muted-foreground">{variantLabel(f.variant)}</span>
            </li>
          ))}
        </ul>
      </div>

      <dl className="mt-3 divide-y divide-border rounded-[4px] border border-border bg-card">
        {(
          [
            ['Company or brand name', request.brand.name],
            ['Website', request.brand.website],
            ['Contact email', request.contactEmail || '—'],
            ['Notes for our team', request.brand.notes || 'None'],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="flex items-start justify-between gap-4 px-3.5 py-2.5">
            <dt className="shrink-0 pt-0.5 font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words text-right text-[14px]">{value}</dd>
          </div>
        ))}
        {request.brand.logoDataUrl && (
          <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
            <dt className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground">Logo</dt>
            <dd>
              <img src={request.brand.logoDataUrl} alt="" className="logo-tile h-10 w-auto max-w-[120px] rounded-[3px] border border-border object-contain p-1" />
            </dd>
          </div>
        )}
      </dl>

      <div className="mt-5 flex flex-wrap gap-2">
        <Button
          variant="ink"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(request.ref)
              haptic.success()
              toast('Reference copied')
            } catch {
              toast('Could not copy reference')
            }
          }}
        >
          Copy reference
        </Button>
        <Button variant="outline" to="/flows">
          Request more flows
        </Button>
      </div>
    </Page>
  )
}
