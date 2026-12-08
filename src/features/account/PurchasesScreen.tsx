import { useMemo } from 'react'
import { isoDate } from '@/lib/format'
import { useListParams } from '@/lib/useListParams'
import { useStore } from '@/lib/store'
import { Button, Card, Chip, Crumbs, Empty, ListRow, MonoLabel, Page, PageHeader, Rail, StatusChip } from '@/ui'
import { panelView } from '../panel/logic'
import { KIND_LABEL, crumbs, purchaseRows, type PurchaseKind } from './shared'

const TYPES: { id: 'all' | PurchaseKind; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'method_inquiry', label: 'Method inquiries' },
  { id: 'flow_request', label: 'Payment flows' },
  { id: 'growth_panel', label: 'Growth panel' },
]
const STATUSES = [
  { id: 'any', label: 'Any status' },
  { id: 'open', label: 'Open' },
  { id: 'closed', label: 'Closed' },
] as const
const NO_FACETS = [] as const

export default function PurchasesScreen() {
  const inquiries = useStore((s) => s.inquiries)
  const flowRequests = useStore((s) => s.flowRequests)
  const panel = useStore((s) => s.panel)
  const { params, setParam } = useListParams(NO_FACETS)
  const type = TYPES.some((t) => t.id === params.get('type')) ? (params.get('type') as PurchaseKind) : 'all'
  const status = STATUSES.some((s) => s.id === params.get('status')) ? params.get('status')! : 'any'

  const all = useMemo(() => purchaseRows({ inquiries, flowRequests, panel }, panelView(panel) === 'ended'), [inquiries, flowRequests, panel])
  const rows = all.filter((r) => (type === 'all' || r.kind === type) && (status === 'any' || (status === 'open' ? r.open : !r.open)))
  const count = (id: 'all' | PurchaseKind) => (id === 'all' ? all.length : all.filter((r) => r.kind === id).length)

  return (
    <Page>
      <Crumbs items={crumbs('Purchases')} />
      <PageHeader title="Purchases" intro="Everything you've requested or activated on pay.wiki, newest first." />

      {all.length === 0 ? (
        <Empty
          title="No purchases yet"
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="ink" to="/shop">
                Shop
              </Button>
              <Button variant="ink" to="/flows">
                Request flows
              </Button>
              <Button variant="ink" to="/account/growth-panel">
                Growth panel
              </Button>
            </div>
          }
        >
          Ask about a payment method in the shop, request flows, or apply for the growth panel.
        </Empty>
      ) : (
        <>
          <div className="space-y-2 pb-3">
            <Rail>
              {TYPES.map((t) => (
                <Chip key={t.id} active={type === t.id} count={count(t.id)} onClick={() => setParam('type', t.id === 'all' ? null : t.id)}>
                  {t.label}
                </Chip>
              ))}
            </Rail>
            <Rail>
              {STATUSES.map((s) => (
                <Chip key={s.id} active={status === s.id} onClick={() => setParam('status', s.id === 'any' ? null : s.id)}>
                  {s.label}
                </Chip>
              ))}
            </Rail>
          </div>
          <MonoLabel className="block pb-2">
            {rows.length} {rows.length === 1 ? 'purchase' : 'purchases'}
          </MonoLabel>
          {rows.length === 0 ? (
            <Empty title="Nothing in this filter." />
          ) : (
            <Card>
              {rows.map((r) => (
                <ListRow
                  key={r.kind + r.ref}
                  to={r.href}
                  title={r.kind === 'growth_panel' ? r.title : r.ref}
                  subtitle={r.kind === 'growth_panel' ? undefined : r.title}
                  meta={`${isoDate(r.at)} · ${KIND_LABEL[r.kind]}`}
                  trailing={<StatusChip tone={r.tone}>{r.statusLabel}</StatusChip>}
                />
              ))}
            </Card>
          )}
        </>
      )}
    </Page>
  )
}
