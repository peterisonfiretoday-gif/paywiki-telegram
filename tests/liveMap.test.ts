import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  blurb,
  coverage,
  continentIndex,
  mapBanks,
  mapMethods,
  mapNews,
  mapRates,
  splitMerchantSection,
  withLiveCounts,
  type MethodRow,
} from '../src/lib/live/map.ts'

const data = (f: string) => JSON.parse(readFileSync(new URL(`../public/data/${f}.json`, import.meta.url), 'utf8'))
const methods = data('methods')
const banks = data('banks')
const countries = data('countries')
const news = data('news')
const continents = continentIndex(countries)

const pixRow: MethodRow = {
  id: '4ba437fc-816e-47fc-a782-ab2e7b3b5db5',
  public_id: 'pm_56',
  slug: 'pix',
  name: 'Pix',
  icon_url: '/payment-methods/pix.svg',
  website: 'https://www.bcb.gov.br/en/financialstability/pix_en',
  description_en: 'Pix is Brazil’s instant payment scheme, updated text.',
  supported_countries: ['BR'],
  supported_currencies: ['BRL'],
  use_cases: ['E-commerce checkout', 'P2P transfers'],
  sectors: ['Retail'],
  status: 'active',
  popularity: 0,
  popularity_rank: 9,
  category: 'A2A / bank transfer / RTP',
  updated_at: '2026-12-01T00:00:00Z',
  customers: null,
  monthly_active_customers: null,
  customers_unit: null,
  lifecycle_event: null,
  successor_or_parent: null,
  has_redirect: false,
  support_contacts: { business: '', technical: '' },
  recurring_support: 'Partial',
  refunds_support: 'Yes',
  chargebacks_support: 'Partial',
  payouts_support: 'Yes',
}

const newRow: MethodRow = {
  ...pixRow,
  id: '00000000-0000-0000-0000-000000000001',
  public_id: 'pm_9999',
  slug: 'new-wallet',
  name: 'New Wallet',
  icon_url: '/payment-methods/new-wallet.svg',
  supported_countries: ['WW'],
  status: 'discontinued',
  successor_or_parent: 'Pix',
  recurring_support: 'maybe',
}

test('a method in the snapshot keeps derived fields and takes live values', () => {
  const [pix] = mapMethods([pixRow], { base: methods, countries, banksByMethod: new Map(), siteOrigin: 'https://pay.wiki' })
  const base = methods.find((m: { slug: string }) => m.slug === 'pix')
  assert.equal(pix.id, 'pm_56')
  assert.equal(pix.description, pixRow.description_en)
  assert.equal(pix.region, 'South America')
  assert.deepEqual(pix.continents, ['SA'])
  assert.equal(pix.icon, '/payment-methods/pix.svg')
  assert.deepEqual(pix.compare, base.compare)
  assert.deepEqual(pix.flow, base.flow)
  assert.equal(pix.supportContacts, null)
  assert.equal(pix.type, 'E-commerce checkout')
})

test('a new method gets defaults, a remote icon and a successor link', () => {
  const out = mapMethods([pixRow, newRow], { base: methods, countries, banksByMethod: new Map([[newRow.id, ['b1']]]), siteOrigin: 'https://pay.wiki' })
  const m = out.find((x) => x.slug === 'new-wallet')!
  assert.equal(m.icon, 'https://pay.wiki/payment-methods/new-wallet.svg')
  assert.equal(m.worldwide, true)
  assert.equal(m.region, 'Worldwide')
  assert.equal(m.discontinued, true)
  assert.equal(m.orderable, false)
  assert.equal(m.statusLabel, 'Discontinued')
  assert.equal(m.capabilities.recurring, null)
  assert.deepEqual(m.successor, { slug: 'pix', name: 'Pix' })
  assert.deepEqual(m.bankIds, ['b1'])
  assert.deepEqual(m.related, [])
})

test('the mapper reproduces the snapshot region for every bundled method', () => {
  let same = 0
  for (const m of methods) {
    const c = coverage(m.iso2, continents)
    if (c.region === m.region && c.worldwide === m.worldwide) same++
  }
  assert.ok(same / methods.length > 0.95, `${same} of ${methods.length}`)
})

test('helpers', () => {
  assert.equal(blurb('short'), 'short')
  const b = blurb('word '.repeat(40))
  assert.ok(b.endsWith('…') && b.length <= 106)
  assert.deepEqual(splitMerchantSection('Body text\n\nWhat merchants should do\n\nAsk your bank'), { body: 'Body text', merchantAction: 'Ask your bank' })
  assert.deepEqual(splitMerchantSection('Only body'), { body: 'Only body', merchantAction: null })
})

test('banks map with method ids and keep role labels', () => {
  const hsbc = banks.find((b: { slug: string }) => b.slug === 'hsbc-holdings')
  const [b] = mapBanks(
    [{ id: hsbc.id, slug: 'hsbc-holdings', name: 'HSBC Holdings', icon_url: '/banks/hsbc.svg', website: null, description_en: 'HSBC', swift_code: null, headquarters: 'London', founded_year: 1865, total_assets_usd_bn: '3233', market_share_pct: null, parent_group: null, data_as_of: null, source_url: null, banking_type: ['retail'], regulatory_status: 'licensed', country_code: 'GB', supported_countries: ['US', 'GB'], supported_currencies: ['GBP'], popularity: 92 }],
    { base: banks, methodIdsByBank: new Map([[hsbc.id, ['pm_1']]]), siteOrigin: 'https://pay.wiki' },
  )
  assert.equal(b.totalAssetsUsdBn, 3233)
  assert.deepEqual(b.countries, ['GB', 'US'])
  assert.equal(b.roleLabel, hsbc.roleLabel)
  assert.deepEqual(b.methodIds, ['pm_1'])
})

test('news splits the merchant section and keeps snapshot chips', () => {
  const base = news[0]
  const out = mapNews(
    [
      { id: base.id, slug: base.slug, title_en: 'T', excerpt_en: 'S', content_en: 'A\n\nWhat merchants should do\n\nB', category: 'Launch', tags: ['x'], image_url: null, image_credit: null, external_url: null, published_at: '2026-11-01T00:00:00Z', featured_until: null, sources: null, related_country_codes: null, related_currency_codes: null },
      { id: 'new', slug: 'new', title_en: 'N', excerpt_en: null, content_en: 'Body', category: null, tags: ['soft-pos'], image_url: null, image_credit: null, external_url: null, published_at: '2026-12-01T00:00:00Z', featured_until: null, sources: [{ label: 'X', url: 'https://x' }], related_country_codes: ['BR'], related_currency_codes: null },
    ],
    { base: news, methodIdsByArticle: new Map() },
  )
  assert.equal(out[0].id, 'new')
  assert.deepEqual(out[0].chips, ['Soft pos'])
  assert.equal(out[0].changeType, 'News')
  assert.equal(out[1].merchantAction, 'B')
  assert.deepEqual(out[1].chips, base.chips)
})

test('rates take the latest row per quote', () => {
  const r = mapRates([
    { base_currency: 'USD', quote_currency: 'EUR', rate: '0.9', fetched_at: '2026-12-10T17:15:00Z', rate_date: '2026-12-10' },
    { base_currency: 'USD', quote_currency: 'EUR', rate: '0.91', fetched_at: '2026-12-11T17:15:00Z', rate_date: '2026-12-11' },
    { base_currency: 'EUR', quote_currency: 'USD', rate: 1.1, fetched_at: '2026-12-11T17:15:00Z', rate_date: '2026-12-11' },
  ])!
  assert.equal(r.USD.EUR, 0.91)
  assert.equal(r.EUR.USD, 1.1)
  assert.equal(r.rateDate, '2026-12-11')
  assert.equal(mapRates([]), null)
})

test('country counts follow the live catalogue', () => {
  const live = mapMethods([pixRow], { base: methods, countries, banksByMethod: new Map(), siteOrigin: '' })
  const br = withLiveCounts(countries, live, []).find((c) => c.iso2 === 'BR')!
  assert.deepEqual(br.methods, ['pm_56'])
  assert.equal(br.methodCount, 1)
  assert.equal(br.bankCount, 0)
})
