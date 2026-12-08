import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import { useStore, type Inquiry } from '@/lib/store'
import { Button, Card, Crumbs, Empty, Page, PageHeader, StatusChip, type Tone } from '@/ui'
import { inquiryDay } from './shopLib'

export const INQUIRY_STATUS: Record<Inquiry['status'], { label: string; tone: Tone }> = {
  sent: { label: 'sent', tone: 'neutral' },
  in_progress: { label: 'in progress', tone: 'accent' },
  closed: { label: 'closed', tone: 'neutral' },
}

export default function InquiryHistory() {
  const inquiries = useStore((s) => s.inquiries)
  return (
    <Page>
      <Crumbs items={[{ label: 'Shop', to: '/shop' }, { label: 'Inquiry History' }]} />
      <PageHeader title="Inquiry History" intro="A sent reference stays as sent. If the shortlist changes, send a new inquiry from the shop; earlier inquiries stay in your history." />
      {inquiries.length === 0 ? (
        <Empty
          title="No inquiries yet."
          action={
            <Button variant="outline" to="/shop">
              Open the catalog
            </Button>
          }
        >
          Add methods to the inquiry cart and send them as one request.
        </Empty>
      ) : (
        <Card>
          {inquiries.map((inquiry) => {
            const n = inquiry.items.length
            return (
              <Link key={inquiry.ref} to={`/shop/inquiries/${inquiry.ref}`} className="press flex items-center gap-3 px-3 py-3">
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-mono text-[13.5px]">{inquiry.ref}</span>
                    <StatusChip tone={INQUIRY_STATUS[inquiry.status].tone} className="px-1.5">
                      {INQUIRY_STATUS[inquiry.status].label}
                    </StatusChip>
                  </span>
                  <span className="mt-1 block truncate font-mono text-[11.5px] tracking-[0.04em] text-muted-foreground">
                    {inquiryDay(inquiry.createdAt)} · {n} {n === 1 ? 'method' : 'methods'}
                    {inquiry.business?.mcc ? ` · MCC ${inquiry.business.mcc}` : ''}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/70" aria-hidden />
              </Link>
            )
          })}
        </Card>
      )}
    </Page>
  )
}
