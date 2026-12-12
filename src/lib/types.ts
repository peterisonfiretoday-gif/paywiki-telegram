/** Shapes of the app's datasets: the bundled snapshot in public/data and the live mappers in src/lib/live. */

export type CapabilityValue = 'Yes' | 'Partial' | 'No' | 'Unknown' | 'N/A'
export type CapabilityKey = 'recurring' | 'refunds' | 'chargebacks' | 'payouts'

export interface SourceLink {
  label: string
  url: string
}

export interface Method {
  id: string
  dbId: string
  slug: string
  name: string
  icon: string
  category: string
  typeLabel: string | null
  status: string
  statusLabel: string
  description: string
  website: string | null
  iso2: string[]
  continents: string[]
  currencies: string[]
  useCases: string[]
  sectors: string[]
  popularity: number | null
  popularityRank: number | null
  customers: number | null
  mau: number | null
  customersUnit: string | null
  lifecycleEvent: string | null
  successorText: string | null
  successor: { slug: string; name: string } | null
  capabilities: Record<CapabilityKey, CapabilityValue | null>
  hasRedirect: boolean | null
  supportContacts: { business?: string; technical?: string } | null
  updatedAt: string | null
  blurb: string
  type: string
  region: string
  regionKey: string
  worldwide: boolean
  users: number | null
  review: 'Rail' | 'Neobank' | 'Aggregator' | 'Review' | null
  rebrandedFrom: string | null
  discontinued: boolean
  orderable: boolean
  search: string
  sources: SourceLink[]
  related: string[]
  compare: { slug: string; other: string; otherName: string }[]
  flow: { variants: string[] } | null
  bankIds: string[]
}

export interface Bank {
  id: string
  slug: string
  name: string
  icon: string
  website: string | null
  description: string | null
  swiftCode: string | null
  headquarters: string | null
  foundedYear: number | null
  totalAssetsUsdBn: number | null
  marketSharePct: number | null
  parentGroup: string | null
  dataAsOf: string | null
  sourceUrl: string | null
  bankingType: string[]
  regulatoryStatus: string | null
  countryCode: string | null
  countries: string[]
  currencies: string[]
  popularity: number | null
  roles: string[]
  roleLabel: string
  methodIds: string[]
  search: string
}

export interface CountryInsights {
  takeaways: string[]
  kpis: { label: string; value: string }[]
  mix: { label: string; value: number }[]
  schemes?: unknown
  crossBorder?: unknown
  sources?: unknown
  [k: string]: unknown
}

export interface Country {
  name: string
  iso2: string
  iso3: string
  numeric: string
  slug: string
  sovereign: boolean
  region: string
  continent: string
  currencies: string[]
  ll: [number, number] | null
  population: number | null
  methodCount: number
  bankCount: number
  currencyCode: string | null
  spend: number | null
  spendLabel: string
  sizeKey: string | null
  dominantKey: string | null
  topName: string | null
  topShare: string | null
  insights: CountryInsights | null
  methods: string[]
  banks: string[]
  homeBanks: boolean
  peers: { name: string; slug: string }[]
}

export interface Currency {
  code: string
  name: string
  symbol: string
  decimals: number
  numericCode: string
  countryIso2: string[]
  denominationCount: number
  noteCount: number
  coinCount: number
  region: string
  countries: { name: string; iso2: string; slug: string }[]
  methodCount: number
  /** Set on a replaced currency (ANG → XCG, BGN → EUR). */
  former?: { replacedBy: string; replacedOn: string; conversionRate: number; note: string; sources: { label: string; url: string }[] } | null
  replacedBy?: string
  [k: string]: unknown
}

export interface DenominationBundle {
  code: string
  currencyName: string
  showcaseDenomination?: string
  denominations: {
    type: 'Note' | 'Coin'
    denomination: string
    faceValue: number
    status: string
    notes?: string | null
    wikiUrl?: string | null
    centralBankUrl?: string | null
    slug: string
  }[]
}

export interface Rates {
  fetchedAt: string
  rateDate: string
  USD: Record<string, number>
  EUR: Record<string, number>
}

export interface NewsItem {
  id: string
  slug: string
  title: string
  standfirst: string | null
  body: string
  merchantAction: string | null
  category: string | null
  tags: string[]
  imageUrl: string | null
  imageCredit: string | null
  externalUrl: string | null
  createdAt: string
  featuredUntil: string | null
  sources: SourceLink[]
  changeType: string
  region: string | null
  chips: string[]
  importance: number
  methodIds: string[]
  countryCodes: string[]
  currencyCodes: string[]
}

export interface CalendarEvent {
  id: string
  stream: 'event' | 'key_date'
  title: string
  description: string | null
  date: string
  endDate: string | null
  dateStatus: string | null
  category: string | null
  audience: string[]
  topics: string[]
  format: string | null
  admission: string | null
  invitationOnly: boolean
  keyDateType: string | null
  bindChips: { label: string; href?: string }[] | string[]
  caveat: string | null
  caveatTooltip: string | null
  place: string | null
  price: string | null
  capacity: number | null
  scope: string | null
  region: string | null
  regionLabel: string | null
  country: string | null
  location: { city?: string; type?: string; country?: string } | null
  registrationUrl: string | null
}

export interface GlossaryTerm {
  slug: string
  term: string
  aliases: string[]
  short: string
  body: string[]
  formula?: string | null
  tags?: string[]
  related?: string[]
  onSite?: { label: string; href: string }[]
  sources?: SourceLink[]
  [k: string]: unknown
}
export interface Glossary {
  tags: { key: string; label: string }[]
  terms: GlossaryTerm[]
  linkIndex: { terms: Record<string, string>; patterns: unknown }
}

export type MccTier = 'low' | 'medium' | 'high' | 'prohibited'
export interface MccCode {
  code: string
  name: string
  description: string
  category: string
  tier: MccTier
  brand: boolean
  fallback: string | null
  reason: string | null
}
export interface MccData {
  codes: MccCode[]
  categories: { name: string; slug: string; brandOnly: boolean; count: number }[]
  tierLabel: Record<MccTier, string>
  tierMeaning: Record<MccTier, string>
  tierNote: string
  tierCounts: Record<string, number>
  sources: SourceLink[]
}

export interface ComparePair {
  slug: string
  a: string
  b: string
  aName: string
  bName: string
  available: boolean
}

export type EntityState = 'ok' | 'possible' | 'likely' | 'confirmed' | 'unknown'
export interface StatusEntity {
  id: string
  kind: 'method' | 'bank'
  slug: string
  name: string
  country: string | null
  category: string | null
  website: string | null
  state: EntityState
  affectedFunctions: string[]
  incidentId: string | null
  checkedAt: string | null
  catalogueSlug: string | null
  icon: string | null
}
export interface Incident {
  id: string
  parentId: string | null
  entityId: string | null
  upstreamKey: string | null
  title: string
  status: 'open' | 'monitoring' | 'resolved'
  tier: 'possible' | 'likely' | 'confirmed'
  causeConfidence: string | null
  causeText: string | null
  affectedFunctions: string[]
  regions: string[]
  sourceUrls: string[]
  externalId: string | null
  startedAt: string
  lastSignalAt: string | null
  resolvedAt: string | null
  entity: { name: string; kind: string; slug: string } | null
  upstreamName: string | null
}
export interface StatusData {
  asOf: string
  entities: StatusEntity[]
  incidents: Incident[]
  providers: { key: string; name: string; kind: string; statusUrl: string | null }[]
  upstreams: { key: string; name: string; kind: string; [k: string]: unknown }[]
}

export interface FlowCatalogItem {
  id: string
  name: string
  variants: string[]
}

export interface Meta {
  /** Set on the live meta; the bundled file has none (= snapshot). */
  source?: 'live' | 'snapshot'
  /** When the live data was read (live meta only). */
  liveAt?: string
  snapshotAt: string
  generatedAt: string
  catalogue: { methods: number; liveMethods: number; banks: number; news: number; events: number }
  sample: { methods: number; liveMethods: number; banks: number; news: number; events: number; monitored: number }
  countries: { sovereign: number; territories: number; total: number; note: string }
  currencies: { all: number; current: number }
  flowCatalog: number
}

export interface FaqCategory {
  title: string
  items: { question: string; answer: string }[]
}
export interface Market {
  code: string
  name: string
  region: string
}
export interface PanelFormatDef {
  key: string
  label: string
  cap: number
  [k: string]: unknown
}
export interface Content {
  tagline: string
  accuracy: string
  faqIntro: string
  faq: FaqCategory[]
  contactCategories: (string | { value: string; label: string })[]
  panelFormats: PanelFormatDef[]
  trialDays: number
  maxMarkets: number
  markets: Market[]
  marketsByRegion: { region: string; markets: Market[] }[]
  operator: { companyName: string; basedIn: string; effectiveDate: string; [k: string]: unknown }
}

export interface DataMap {
  methods: Method[]
  banks: Bank[]
  countries: Country[]
  currencies: Currency[]
  rates: Rates
  news: NewsItem[]
  events: CalendarEvent[]
  glossary: Glossary
  mcc: MccData
  compare: ComparePair[]
  status: StatusData
  flows: FlowCatalogItem[]
  meta: Meta
  content: Content
}
