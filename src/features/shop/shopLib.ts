/** Shop display rules, ported from the site's lib/shopCatalog.ts and lib/shopInquiry.ts. */
import type { Catalog } from '@/lib/data'
import type { Method } from '@/lib/types'

export const SHOP_PAGE = 24

export function countryName(catalog: Catalog, iso2: string): string {
  return catalog.countryByIso2.get(iso2.toUpperCase())?.name ?? iso2.toUpperCase()
}

export function methodCurrencies(m: Method): string[] {
  return Array.from(new Set(m.currencies.map((c) => c.trim().toUpperCase()).filter(Boolean))).sort()
}

export function methodCountries(m: Method): string[] {
  return Array.from(new Set(m.iso2.map((c) => c.trim().toUpperCase()).filter(Boolean))).sort()
}

export function methodNeedsPick(m: Method): boolean {
  return methodCountries(m).length > 1 || methodCurrencies(m).length > 1
}

export function categoryLabel(m: Method): string {
  return m.category?.trim() || 'Uncategorized'
}

/** "Worldwide" · "Brazil" · "Brazil, Argentina" · "14 countries". */
export function catalogGeo(catalog: Catalog, m: Method): string {
  if (m.worldwide) return 'Worldwide'
  const iso2s = methodCountries(m)
  if (iso2s.length === 0) return '—'
  if (iso2s.length <= 3) return iso2s.map((c) => countryName(catalog, c)).join(', ')
  return `${iso2s.length} countries`
}

/** "BRL" · "USD +3". */
export function catalogCurrency(m: Method): string {
  const codes = methodCurrencies(m)
  if (codes.length === 0) return '—'
  if (codes.length === 1) return codes[0]
  return `${codes[0]} +${codes.length - 1}`
}

/** What a cart line keeps: "Brazil, Chile · BRL CLP" · "14 countries · USD". */
export function selectionSubtitle(catalog: Catalog, countries: string[], currencies: string[]): string {
  const geo = countries.length === 0 ? 'No countries' : countries.length <= 2 ? countries.map((c) => countryName(catalog, c)).join(', ') : `${countries.length} countries`
  const cur = currencies.length === 0 ? 'No currencies' : currencies.join(' ')
  return `${geo} · ${cur}`
}

/** 7 Dec 2026, 14:05 GMT+2 */
export function inquiryStamp(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }).format(new Date(iso))
}

/** 9 Dec 2026 */
export function inquiryDay(iso: string | Date): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(typeof iso === 'string' ? new Date(iso) : iso)
}

export const SHARE_CONSENT_TEXT =
  'pay.wiki may share this request, without my name or contact details, with vetted payment providers so they can make an offer. My contact details go only to providers I am introduced to.'

export const PROTOTYPE_NOTE = 'Prototype: stored on this device only, nothing is sent.'

export function shopSteps(methodCount: number): { title: string; body: string }[] {
  return [
    {
      title: 'Browse the catalogue',
      body: `All ${methodCount.toLocaleString('en-US')} payment methods in the wiki, filterable by category, country and currency, in a list or a grid. Every row links to its method entry, so the shop never becomes a second, thinner copy of the wiki.`,
    },
    {
      title: 'Add methods to the inquiry cart',
      body: 'Adding a method costs nothing and commits nothing. No prices are requested; the cart is a shortlist of the methods you want quoted.',
    },
    {
      title: 'Send the inquiry',
      body: 'Sending gives you a reference to keep. A copy is stored on your account, the reply window is two business days, and the reference stays open for 30 days.',
    },
    {
      title: 'Change the list when you need to',
      body: 'A sent reference stays as sent. If the shortlist changes, send a new inquiry from the shop; earlier inquiries stay in your history.',
    },
  ]
}
