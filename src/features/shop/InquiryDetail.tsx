import { Link, useNavigate, useParams } from 'react-router'
import { CircleCheck } from 'lucide-react'
import { useCatalog } from '@/lib/data'
import { setState, useStore } from '@/lib/store'
import { cx } from '@/lib/format'
import { haptic, tgUser, useBottomActions } from '@/tg/telegram'
import { NotFound } from '@/app/Shell'
import { Button, Crumbs, LogoTile, MonoLabel, Note, Page, StatusChip, toast } from '@/ui'
import { INQUIRY_STATUS } from './InquiryHistory'
import { PROTOTYPE_NOTE, countryName, inquiryDay, inquiryStamp } from './shopLib'

/** The receipt of one sent inquiry: shown right after sending and when opened from the history. */
export default function InquiryDetail() {
  const { ref = '' } = useParams()
  const catalog = useCatalog()
  const navigate = useNavigate()
  const inquiry = useStore((s) => s.inquiries.find((i) => i.ref === ref))
  const email = useStore((s) => s.profile.email)

  useBottomActions(inquiry ? { text: 'Back to shop', onClick: () => navigate('/shop') } : null)

  if (!inquiry) return <NotFound />

  const user = tgUser()
  const contact = email || (user?.username ? `@${user.username}` : '—')
  const countryCount = new Set(inquiry.items.flatMap((i) => i.countries)).size
  const shared = !!inquiry.business?.shareConsent

  const copyReference = async () => {
    try {
      await navigator.clipboard.writeText(inquiry.ref)
      haptic.success()
      toast('Reference copied')
    } catch {
      haptic.error()
      toast('Could not copy reference')
    }
  }

  const stopSharing = () => {
    setState((s) => ({
      inquiries: s.inquiries.map((i) => (i.ref === inquiry.ref && i.business ? { ...i, business: { ...i.business, shareConsent: false } } : i)),
    }))
    toast('No longer shared. Providers get nothing more from this inquiry.')
  }

  const rows: [string, React.ReactNode, boolean][] = [
    ['Reference', inquiry.ref, true],
    ['Status', <StatusChip key="s" tone={INQUIRY_STATUS[inquiry.status].tone}>{INQUIRY_STATUS[inquiry.status].label}</StatusChip>, false],
    ['Sent', inquiryStamp(inquiry.createdAt), false],
    ['Reply window', '2 business days', false],
    ['Reply by', inquiryDay(inquiry.replyBy), false],
    ['Contact', contact, false],
  ]
  if (inquiry.business?.mcc) {
    rows.push(['Category', `MCC ${inquiry.business.mcc}`, true])
    rows.push(['Provider network', shared ? 'Shared anonymised' : 'Not shared', false])
  }

  return (
    <Page>
      <Crumbs items={[{ label: 'Shop', to: '/shop' }, { label: 'History', to: '/shop/inquiries' }, { label: 'Inquiry sent' }]} />

      <div className="flex items-start gap-2.5 pt-5 pb-4 font-mono text-[12px] uppercase tracking-[0.14em] text-accent">
        <CircleCheck className="h-4 w-4 shrink-0" aria-hidden />
        <h1 className="leading-relaxed">
          Inquiry sent <span className="block whitespace-nowrap text-muted-foreground">{inquiryStamp(inquiry.createdAt)}</span>
        </h1>
      </div>

      <div className="overflow-hidden rounded-[4px] border border-border bg-card">
        <div className="flex items-baseline justify-between border-b border-border px-3.5 py-3.5">
          <b className="text-[16px] font-semibold tracking-[-0.02em]">Receipt</b>
          <MonoLabel>keep this</MonoLabel>
        </div>
        {rows.map(([label, value, mono]) => (
          <div key={label} className="flex items-baseline justify-between gap-3.5 border-b border-border px-3.5 py-3 text-[13.5px]">
            <span className="whitespace-nowrap font-mono text-[11.5px] uppercase tracking-[0.1em] text-muted-foreground">{label}</span>
            <span className={cx('min-w-0 break-words text-right', mono && 'font-mono')}>{value}</span>
          </div>
        ))}
        {inquiry.business?.mcc && shared && (
          <div className="border-b border-border px-3.5 py-1">
            <button type="button" onClick={stopSharing} className="min-h-10 text-[13px] text-muted-foreground underline underline-offset-2 active:text-accent">
              Stop sharing with providers
            </button>
          </div>
        )}
        <div className="space-y-3 p-3">
          <Button variant="ink" full onClick={copyReference}>
            Copy reference
          </Button>
          <p className="font-mono text-[11.5px] leading-relaxed tracking-[0.04em] text-muted-foreground">Reference stays open for 30 days.</p>
        </div>
      </div>

      <Note className="mt-3">{PROTOTYPE_NOTE}</Note>

      <div className="mt-5 overflow-hidden rounded-[4px] border border-border bg-card">
        <div className="flex items-baseline justify-between gap-3 border-b border-border px-3.5 py-3.5">
          <b className="text-[16px] font-semibold tracking-[-0.02em]">What you sent</b>
          <MonoLabel>
            {inquiry.items.length} {inquiry.items.length === 1 ? 'method' : 'methods'}
            {countryCount ? ` · ${countryCount} ${countryCount === 1 ? 'country' : 'countries'}` : ''}
          </MonoLabel>
        </div>
        <div className="divide-y divide-border">
          {inquiry.items.map((item) => {
            const method = catalog.methodById.get(item.methodId)
            const geo = item.countries.length > 4 ? `${item.countries.length} countries` : item.countries.map((c) => countryName(catalog, c)).join(', ') || '—'
            return (
              <div key={item.methodId} className="grid grid-cols-[36px_minmax(0,1fr)] items-start gap-3 px-3.5 py-3">
                <LogoTile src={method?.icon} name={method?.name ?? item.methodId} size={36} />
                <div className="min-w-0">
                  {method ? (
                    <Link to={`/payment-methods/${method.slug}`} className="block truncate text-[14.5px] active:text-accent">
                      {method.name}
                    </Link>
                  ) : (
                    <span className="block truncate text-[14.5px]">{item.methodId}</span>
                  )}
                  <div className="mt-0.5 font-mono text-[11px] uppercase leading-relaxed tracking-[0.06em] text-muted-foreground">
                    {method?.category ?? 'Method'} · {geo}
                  </div>
                  <span className="mt-1.5 inline-block rounded-[2px] border border-border px-1.5 py-0.5 font-mono text-[11px] tracking-[0.04em] text-muted-foreground">{item.currencies.length > 8 ? `${item.currencies.slice(0, 8).join(' · ')} +${item.currencies.length - 8}` : item.currencies.join(' · ') || '—'}</span>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="mt-6 space-y-4 border-t border-border pt-5 text-[13px] leading-relaxed text-muted-foreground">
        <p>
          <b className="font-semibold text-foreground">Need to change the list?</b> Send a new inquiry from the shop if the shortlist changes — this reference stays as sent.
        </p>
        <p>
          <b className="font-semibold text-foreground">Nothing is exclusive.</b> The reference stays yours: no prices were requested and nothing is committed by sending it.
        </p>
      </div>
    </Page>
  )
}
