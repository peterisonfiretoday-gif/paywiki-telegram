import type { Currency } from '@/lib/types'

/** A replaced currency (ANG → XCG, BGN → EUR). The export keeps the site's `former` object. */
export interface FormerCurrency {
  replacedBy: string
  replacedOn: string
  conversionRate: number
  note: string
  sources: { label: string; url: string }[]
}

export function formerOf(c: Currency): FormerCurrency | null {
  const f = (c as { former?: unknown }).former
  return f && typeof f === 'object' ? (f as FormerCurrency) : null
}

/** 1 January 2026 */
export function longDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}

export const ISO_4217_URL = 'https://www.iso.org/iso-4217-currency-codes.html'
export const EXCHANGE_RATE_CREDIT_URL = 'https://frankfurter.dev'
export const EXCHANGE_RATE_CREDIT = 'Exchange rates: Frankfurter (frankfurter.dev), daily reference rates'
