import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useCatalog, useData } from '@/lib/data'
import { removeFromCart, sendInquiry, setState, useStore, type CartItem } from '@/lib/store'
import type { Method } from '@/lib/types'
import { haptic, setClosingConfirmation, useBottomActions } from '@/tg/telegram'
import { Button, Card, Crumbs, Empty, KeyValue, LogoTile, MonoLabel, Page, PageHeader, Section, TextLink, toast } from '@/ui'
import { BusinessSheet } from './BusinessSheet'
import { MarketSheet } from './MarketSheet'
import { countryName, methodNeedsPick, selectionSubtitle } from './shopLib'

function eur(value: string): string | null {
  if (!value) return null
  const n = Number(value)
  return Number.isFinite(n) ? `€${n.toLocaleString('en-US')}` : value
}

export default function CartScreen() {
  const catalog = useCatalog()
  const mcc = useData('mcc')
  const navigate = useNavigate()
  const cart = useStore((s) => s.cart)
  const business = useStore((s) => s.business)
  const historyCount = useStore((s) => s.inquiries.length)
  const [editing, setEditing] = useState<{ method: Method; item: CartItem } | null>(null)
  const [details, setDetails] = useState(false)
  const [sending, setSending] = useState(false)

  const rows = cart.map((item) => ({ item, method: catalog.methodById.get(item.methodId) })).filter((r): r is { item: CartItem; method: Method } => !!r.method)
  const sheetOpen = !!editing || details

  // A filled cart is unsent work: Telegram asks before closing the app over it.
  useEffect(() => {
    setClosingConfirmation(rows.length > 0)
    return () => setClosingConfirmation(false)
  }, [rows.length])

  const send = () => {
    if (rows.length === 0 || sending) return
    setSending(true)
    const inquiry = sendInquiry(business)
    haptic.success()
    setClosingConfirmation(false)
    navigate(`/shop/inquiries/${inquiry.ref}?sent=1`, { replace: true })
  }

  useBottomActions(rows.length > 0 && !sheetOpen ? { text: 'Send inquiry', onClick: send, loading: sending } : null)

  const mccName = business?.mcc ? mcc.codes.find((c) => c.code === business.mcc)?.name : undefined

  return (
    <Page>
      <Crumbs items={[{ label: 'Shop', to: '/shop' }, { label: 'Cart' }]} />
      <PageHeader title="Inquiry cart">
        <MonoLabel className="block">{rows.length ? `${rows.length} selected` : 'empty'}</MonoLabel>
      </PageHeader>

      {rows.length === 0 ? (
        <Empty
          title="Nothing shortlisted yet."
          action={
            <Button variant="outline" to="/shop">
              Open the catalog
            </Button>
          }
        >
          Add methods from the catalog and they collect here.
        </Empty>
      ) : (
        <>
          <Card>
            {rows.map(({ item, method }) => (
              <div key={item.methodId} className="flex items-center gap-3 px-3 py-3">
                <Link to={`/payment-methods/${method.slug}`} aria-hidden tabIndex={-1}>
                  <LogoTile src={method.icon} name={method.name} size={40} />
                </Link>
                <div className="min-w-0 flex-1">
                  <Link to={`/payment-methods/${method.slug}`} className="block truncate text-[15px] font-medium">
                    {method.name}
                  </Link>
                  <div className="mt-0.5 truncate font-mono text-[11.5px] tracking-[0.04em] text-muted-foreground">{selectionSubtitle(catalog, item.countries, item.currencies)}</div>
                </div>
                <div className="flex shrink-0 items-center">
                  {methodNeedsPick(method) && (
                    <button
                      type="button"
                      aria-label={`Edit markets for ${method.name}`}
                      className="min-h-11 px-1.5 font-mono text-[11.5px] uppercase tracking-[0.1em] text-accent"
                      onClick={() => {
                        haptic.tap()
                        setEditing({ method, item })
                      }}
                    >
                      edit
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${method.name}`}
                    className="min-h-11 px-1.5 font-mono text-[11.5px] uppercase tracking-[0.1em] text-muted-foreground active:text-accent"
                    onClick={() => {
                      haptic.tap()
                      removeFromCart(item.methodId)
                      toast(`${method.name} removed from the cart`)
                    }}
                  >
                    remove
                  </button>
                </div>
              </div>
            ))}
          </Card>

          <div className="mt-3 text-[13.5px]">
            <TextLink to="/shop">Add more methods</TextLink>
          </div>

          <Section
            title="About your business"
            className="mt-5"
            action={
              <Button variant="ink" size="sm" onClick={() => setDetails(true)}>
                {business?.mcc ? 'Edit' : 'Add details'}
              </Button>
            }
          >
            {business?.mcc ? (
              <KeyValue
                rows={[
                  { label: 'Category', value: <span><span className="font-mono text-[13px]">MCC {business.mcc}</span>{mccName ? ` · ${mccName}` : ''}</span> },
                  { label: 'Business type', value: business.businessType },
                  { label: 'Website', value: business.website.replace(/^https?:\/\//, '') },
                  { label: 'Registered in', value: business.registrationCountry ? countryName(catalog, business.registrationCountry) : null },
                  { label: 'Monthly volume', value: eur(business.monthlyVolumeEur) },
                  { label: 'Average ticket', value: eur(business.averageTicketEur) },
                  { label: 'Notes', value: business.notes },
                  { label: 'Provider network', value: business.shareConsent ? 'Shared anonymised' : 'Not shared' },
                ]}
              />
            ) : (
              <p className="text-[14px] leading-relaxed text-muted-foreground">
                A few facts so we can answer your inquiry for {rows.length} {rows.length === 1 ? 'method' : 'methods'}. Optional.
              </p>
            )}
          </Section>

          <div className="space-y-4 border-t border-border pt-5 text-[13px] leading-relaxed text-muted-foreground">
            <p>
              <b className="font-semibold text-foreground">A cart without a price.</b> Adding a method costs nothing and commits nothing. No prices are requested; the cart is a shortlist of the methods you want quoted.
            </p>
            <p>Sending gives you a reference to keep. The reply window is two business days, and the reference stays open for 30 days.</p>
          </div>
        </>
      )}

      {historyCount > 0 && (
        <div className="mt-6 text-[13.5px]">
          <TextLink to="/shop/inquiries" arrow>
            Inquiry History · {historyCount}
          </TextLink>
        </div>
      )}

      {editing && (
        <MarketSheet
          key={editing.method.id}
          method={editing.method}
          catalog={catalog}
          initialCountries={editing.item.countries}
          initialCurrencies={editing.item.currencies}
          onClose={() => setEditing(null)}
          onConfirm={(countries, currencies) => {
            // Keep the line where it is in the list; only its markets change.
            setState((s) => ({ cart: s.cart.map((c) => (c.methodId === editing.method.id ? { ...c, countries, currencies } : c)) }))
            haptic.success()
            toast(`${editing.method.name} updated`)
            setEditing(null)
          }}
        />
      )}
      {details && (
        <BusinessSheet
          initial={business}
          methodCount={rows.length}
          onClose={() => setDetails(false)}
          onSave={(next) => {
            setState({ business: next })
            haptic.success()
            toast('Business details saved')
            setDetails(false)
          }}
        />
      )}
    </Page>
  )
}
