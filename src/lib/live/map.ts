/**
 * Table rows from production Supabase → the app's types (src/lib/types.ts).
 *
 * Pure functions, no fetching. Each mapper takes the bundled snapshot as `base`: a record that is
 * also in the snapshot keeps the fields the site derives in its own code (related methods,
 * comparisons, flows, news chips and importance, bank roles), and every field that is stored in the
 * database is overwritten with the live value. A record that is new since the snapshot gets plain
 * defaults for the derived fields.
 */
import type {
  Bank,
  CapabilityValue,
  Country,
  Incident,
  Method,
  NewsItem,
  Rates,
  SourceLink,
  StatusData,
  StatusEntity,
} from '../types'

// ── rows (only the columns anon may read) ────────────────────────────────────────────────────────

export const METHOD_COLUMNS =
  'id,public_id,slug,name,icon_url,website,description_en,supported_countries,supported_currencies,use_cases,sectors,status,popularity,popularity_rank,category,updated_at,customers,monthly_active_customers,customers_unit,lifecycle_event,successor_or_parent,has_redirect,support_contacts,recurring_support,refunds_support,chargebacks_support,payouts_support'

export interface MethodRow {
  id: string
  public_id: string | null
  slug: string | null
  name: string
  icon_url: string | null
  website: string | null
  description_en: string | null
  supported_countries: string[] | null
  supported_currencies: string[] | null
  use_cases: string[] | null
  sectors: string[] | null
  status: string | null
  popularity: number | null
  popularity_rank: number | null
  category: string | null
  updated_at: string | null
  customers: number | null
  monthly_active_customers: number | null
  customers_unit: string | null
  lifecycle_event: string | null
  successor_or_parent: string | null
  has_redirect: boolean | null
  support_contacts: { business?: string; technical?: string } | null
  recurring_support: string | null
  refunds_support: string | null
  chargebacks_support: string | null
  payouts_support: string | null
}

export const BANK_COLUMNS =
  'id,slug,name,icon_url,website,description_en,swift_code,headquarters,founded_year,total_assets_usd_bn,market_share_pct,parent_group,data_as_of,source_url,banking_type,regulatory_status,country_code,supported_countries,supported_currencies,popularity'

export interface BankRow {
  id: string
  slug: string | null
  name: string
  icon_url: string | null
  website: string | null
  description_en: string | null
  swift_code: string | null
  headquarters: string | null
  founded_year: number | null
  total_assets_usd_bn: number | string | null
  market_share_pct: number | string | null
  parent_group: string | null
  data_as_of: string | null
  source_url: string | null
  banking_type: string[] | null
  regulatory_status: string | null
  country_code: string | null
  supported_countries: string[] | null
  supported_currencies: string[] | null
  popularity: number | null
}

export interface BankMethodRow {
  bank_id: string
  payment_method_id: string
}

export const NEWS_COLUMNS =
  'id,slug,title_en,excerpt_en,content_en,category,tags,image_url,image_credit,external_url,published_at,featured_until,sources,related_country_codes,related_currency_codes'

export interface NewsRow {
  id: string
  slug: string | null
  title_en: string | null
  excerpt_en: string | null
  content_en: string | null
  category: string | null
  tags: string[] | null
  image_url: string | null
  image_credit: string | null
  external_url: string | null
  published_at: string
  featured_until: string | null
  sources: SourceLink[] | null
  related_country_codes: string[] | null
  related_currency_codes: string[] | null
}

export interface NewsMethodRow {
  news_article_id: string
  payment_method_id: string
}

export interface RateRow {
  base_currency: string
  quote_currency: string
  rate: number | string
  fetched_at: string
  rate_date: string
}

export interface OutageEntityRow {
  id: string
  kind: string
  ref_id: string | null
  slug: string
  name: string
  country: string | null
  category: string | null
  website: string | null
}
export interface EntityStatusRow {
  entity_id: string
  state: string
  incident_id: string | null
  affected_functions: string[] | null
  updated_at: string | null
}
export interface IncidentRow {
  id: string
  parent_id: string | null
  entity_id: string | null
  upstream_key: string | null
  title: string
  status: Incident['status']
  tier: Incident['tier']
  cause_confidence: string | null
  cause_text: string | null
  affected_functions: string[] | null
  regions: string[] | null
  source_urls: string[] | null
  external_id: string | null
  started_at: string
  last_signal_at: string | null
  resolved_at: string | null
}
export interface UpstreamRow {
  key: string
  name: string
  kind: string
  provider: string | null
  region: string | null
  status_url: string | null
}

// ── helpers ──────────────────────────────────────────────────────────────────────────────────────

const CONTINENT_ORDER = ['NA', 'SA', 'EU', 'AS', 'AF', 'OC'] as const
const CONTINENT_NAME: Record<string, string> = {
  NA: 'North America',
  SA: 'South America',
  EU: 'Europe',
  AS: 'Asia',
  AF: 'Africa',
  OC: 'Oceania',
}
const WORLDWIDE_TOKENS = new Set(['WW', 'WORLD', 'WORLDWIDE', 'GLOBAL'])
const CAPABILITY_VALUES = new Set<CapabilityValue>(['Yes', 'Partial', 'No', 'Unknown', 'N/A'])

export function capitalize(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s
}

/** First ~100 characters, cut on a word, with an ellipsis (the site's card blurb). */
export function blurb(text: string, max = 105): string {
  const t = text.replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  const cut = t.slice(0, max)
  const space = cut.lastIndexOf(' ')
  return `${(space > 40 ? cut.slice(0, space) : cut).replace(/[\s,.;:]+$/, '')}…`
}

/** "soft-pos" → "Soft pos" (news chips for an article the snapshot does not have). */
export function chipLabel(tag: string): string {
  return capitalize(tag.replace(/[-_]+/g, ' ').trim())
}

export function splitMerchantSection(content: string): { body: string; merchantAction: string | null } {
  const text = (content ?? '').replace(/\r\n/g, '\n')
  const heading = /\n{2,}What merchants (?:should|must) do\n{2,}/gi
  let last: RegExpExecArray | null = null
  let match: RegExpExecArray | null
  while ((match = heading.exec(text))) last = match
  if (!last) return { body: text.trim(), merchantAction: null }
  const merchantAction = text.slice(last.index + last[0].length).trim()
  return { body: text.slice(0, last.index).trim(), merchantAction: merchantAction || null }
}

function num(v: number | string | null | undefined): number | null {
  if (v === null || v === undefined || v === '') return null
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? n : null
}

function capability(v: string | null): CapabilityValue | null {
  return v && CAPABILITY_VALUES.has(v as CapabilityValue) ? (v as CapabilityValue) : null
}

/** An icon path the app ships keeps the local file; any other one loads from pay.wiki. */
export function iconFor(path: string | null, bundledIcons: Set<string>, siteOrigin: string): string {
  if (!path) return ''
  if (/^https?:\/\//.test(path)) return path
  const p = path.startsWith('/') ? path : `/${path}`
  return bundledIcons.has(p) ? p : `${siteOrigin}${p}`
}

export interface Coverage {
  iso2: string[]
  continents: string[]
  worldwide: boolean
  region: string
}

export function coverage(tokens: string[] | null, continentOf: Map<string, string>): Coverage {
  const iso2 = new Set<string>()
  const continents = new Set<string>()
  let ww = false
  for (const raw of tokens ?? []) {
    const t = String(raw).trim().toUpperCase()
    if (!t) continue
    if (WORLDWIDE_TOKENS.has(t)) {
      ww = true
      continue
    }
    const c = continentOf.get(t)
    if (c) {
      iso2.add(t)
      continents.add(c)
    } else if (t in CONTINENT_NAME) {
      continents.add(t)
    }
  }
  if (ww) CONTINENT_ORDER.forEach((c) => continents.add(c))
  const ordered = CONTINENT_ORDER.filter((c) => continents.has(c))
  const worldwide = ordered.length === CONTINENT_ORDER.length
  return {
    iso2: [...iso2].sort(),
    continents: [...ordered].sort(),
    worldwide,
    region: worldwide ? 'Worldwide' : ordered.map((c) => CONTINENT_NAME[c]).join(', '),
  }
}

export function continentIndex(countries: Country[]): Map<string, string> {
  return new Map(countries.map((c) => [c.iso2, c.continent]))
}

// ── methods ──────────────────────────────────────────────────────────────────────────────────────

export interface MethodContext {
  base: Method[]
  countries: Country[]
  /** payment_method uuid → bank ids, from bank_payment_methods. */
  banksByMethod: Map<string, string[]>
  siteOrigin: string
}

export function mapMethods(rows: MethodRow[], ctx: MethodContext): Method[] {
  const byDbId = new Map(ctx.base.map((m) => [m.dbId, m]))
  const icons = new Set(ctx.base.map((m) => m.icon))
  const continentOf = continentIndex(ctx.countries)

  const out = rows
    .filter((r) => r.slug && r.name)
    .map((r): Method => {
      const b = byDbId.get(r.id)
      const cov = coverage(r.supported_countries, continentOf)
      const status = (r.status || 'active').toLowerCase()
      const description = r.description_en ?? ''
      const useCases = r.use_cases ?? []
      const type = useCases[0] ?? r.category ?? ''
      const discontinued = status === 'discontinued'
      const users = r.customers ?? r.monthly_active_customers ?? null
      return {
        id: r.public_id ?? r.id,
        dbId: r.id,
        slug: r.slug!,
        name: r.name,
        icon: iconFor(r.icon_url, icons, ctx.siteOrigin),
        category: r.category ?? '',
        typeLabel: type || null,
        status,
        statusLabel: capitalize(status),
        description,
        website: r.website || null,
        iso2: cov.iso2,
        continents: cov.continents,
        currencies: r.supported_currencies ?? [],
        useCases,
        sectors: r.sectors ?? [],
        popularity: r.popularity,
        popularityRank: r.popularity_rank,
        customers: r.customers,
        mau: r.monthly_active_customers,
        customersUnit: r.customers_unit,
        lifecycleEvent: r.lifecycle_event,
        successorText: r.successor_or_parent,
        successor: b && b.successorText === r.successor_or_parent ? b.successor : null,
        capabilities: {
          recurring: capability(r.recurring_support),
          refunds: capability(r.refunds_support),
          chargebacks: capability(r.chargebacks_support),
          payouts: capability(r.payouts_support),
        },
        hasRedirect: r.has_redirect,
        supportContacts:
          r.support_contacts && (r.support_contacts.business?.trim() || r.support_contacts.technical?.trim())
            ? r.support_contacts
            : null,
        updatedAt: r.updated_at,
        blurb: blurb(description),
        type,
        region: cov.region,
        regionKey: cov.region,
        worldwide: cov.worldwide,
        users,
        review: b?.review ?? null,
        rebrandedFrom: b?.rebrandedFrom ?? null,
        discontinued,
        orderable: !discontinued,
        search: `${r.name}\n${description}`.toLowerCase(),
        sources: b?.sources ?? [],
        related: b?.related ?? [],
        compare: b?.compare ?? [],
        flow: b?.flow ?? null,
        bankIds: ctx.banksByMethod.get(r.id) ?? [],
      }
    })

  // A successor named in the text that is itself a listed method gets a link (new records only).
  const bySlug = new Map(out.map((m) => [m.slug, m]))
  const byName = new Map(out.map((m) => [m.name.toLowerCase(), m]))
  for (const m of out) {
    if (m.successor && !bySlug.has(m.successor.slug)) m.successor = null
    if (!m.successor && m.successorText) {
      const hit = byName.get(m.successorText.trim().toLowerCase())
      if (hit && hit.slug !== m.slug) m.successor = { slug: hit.slug, name: hit.name }
    }
    m.related = m.related.filter((s) => bySlug.has(s))
  }
  return out
}

// ── banks ────────────────────────────────────────────────────────────────────────────────────────

export function mapBanks(
  rows: BankRow[],
  ctx: { base: Bank[]; methodIdsByBank: Map<string, string[]>; siteOrigin: string },
): Bank[] {
  const byId = new Map(ctx.base.map((b) => [b.id, b]))
  const icons = new Set(ctx.base.map((b) => b.icon))
  return rows
    .filter((r) => r.slug && r.name)
    .map((r): Bank => {
      const b = byId.get(r.id)
      const bankingType = r.banking_type ?? []
      const roles = b?.roles ?? []
      return {
        id: r.id,
        slug: r.slug!,
        name: r.name,
        icon: iconFor(r.icon_url, icons, ctx.siteOrigin),
        website: r.website,
        description: r.description_en,
        swiftCode: r.swift_code,
        headquarters: r.headquarters,
        foundedYear: r.founded_year,
        totalAssetsUsdBn: num(r.total_assets_usd_bn),
        marketSharePct: num(r.market_share_pct),
        parentGroup: r.parent_group,
        dataAsOf: r.data_as_of,
        sourceUrl: r.source_url,
        bankingType,
        regulatoryStatus: r.regulatory_status,
        countryCode: r.country_code,
        countries: [...(r.supported_countries ?? [])].sort(),
        currencies: r.supported_currencies ?? [],
        popularity: r.popularity,
        roles,
        roleLabel: b?.roleLabel ?? (roles.length ? roles : bankingType).join(' · '),
        methodIds: ctx.methodIdsByBank.get(r.id) ?? [],
        search: [r.name, r.headquarters, r.description_en].filter(Boolean).join('\n').toLowerCase(),
      }
    })
}

// ── news ─────────────────────────────────────────────────────────────────────────────────────────

export function mapNews(
  rows: NewsRow[],
  ctx: { base: NewsItem[]; methodIdsByArticle: Map<string, string[]> },
): NewsItem[] {
  const byId = new Map(ctx.base.map((n) => [n.id, n]))
  return rows
    .filter((r) => r.slug && r.title_en)
    .map((r): NewsItem => {
      const b = byId.get(r.id)
      const { body, merchantAction } = splitMerchantSection(r.content_en ?? '')
      const tags = r.tags ?? []
      return {
        id: r.id,
        slug: r.slug!,
        title: r.title_en!,
        standfirst: r.excerpt_en,
        body,
        merchantAction,
        category: r.category,
        tags,
        imageUrl: r.image_url,
        imageCredit: r.image_credit,
        externalUrl: r.external_url,
        createdAt: r.published_at,
        featuredUntil: r.featured_until,
        sources: Array.isArray(r.sources) ? r.sources.filter((s) => s && typeof s.url === 'string') : [],
        changeType: b?.changeType ?? r.category ?? 'News',
        region: b?.region ?? null,
        chips: b?.chips ?? tags.map(chipLabel),
        importance: b?.importance ?? 100,
        methodIds: ctx.methodIdsByArticle.get(r.id) ?? b?.methodIds ?? [],
        countryCodes: r.related_country_codes ?? [],
        currencyCodes: r.related_currency_codes ?? [],
      }
    })
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
}

// ── exchange rates ───────────────────────────────────────────────────────────────────────────────

/** Latest rate per quote for USD and EUR. */
export function mapRates(rows: RateRow[]): Rates | null {
  const pick: Record<'USD' | 'EUR', Map<string, RateRow>> = { USD: new Map(), EUR: new Map() }
  for (const r of rows) {
    const base = r.base_currency === 'USD' || r.base_currency === 'EUR' ? r.base_currency : null
    if (!base) continue
    const quote = r.quote_currency.trim()
    const prev = pick[base].get(quote)
    if (!prev || r.rate_date > prev.rate_date) pick[base].set(quote, r)
  }
  if (pick.USD.size === 0) return null
  const all = [...pick.USD.values(), ...pick.EUR.values()]
  const latest = all.reduce((a, b) => (b.fetched_at > a.fetched_at ? b : a))
  const table = (m: Map<string, RateRow>) =>
    Object.fromEntries([...m].map(([q, r]) => [q, num(r.rate)]).filter(([, v]) => v !== null)) as Record<string, number>
  return { fetchedAt: latest.fetched_at, rateDate: latest.rate_date, USD: table(pick.USD), EUR: table(pick.EUR) }
}

// ── service status ───────────────────────────────────────────────────────────────────────────────

const ENTITY_STATES = new Set(['ok', 'possible', 'likely', 'confirmed', 'unknown'])

export function mapStatus(
  input: { entities: OutageEntityRow[]; status: EntityStatusRow[]; incidents: IncidentRow[]; upstreams: UpstreamRow[] },
  ctx: { base: StatusData; methods: Method[]; banks: Bank[]; now?: string },
): StatusData {
  const statusById = new Map(input.status.map((s) => [s.entity_id, s]))
  const methodByDb = new Map(ctx.methods.map((m) => [m.dbId, m]))
  const bankById = new Map(ctx.banks.map((b) => [b.id, b]))
  const baseEntity = new Map(ctx.base.entities.map((e) => [e.id, e]))

  // The status screens list the monitored entities: the ones that carry an entity_status row.
  const entities: StatusEntity[] = input.entities
    .filter((e) => statusById.has(e.id))
    .map((e) => {
      const s = statusById.get(e.id)!
      const kind: StatusEntity['kind'] = e.kind === 'bank' ? 'bank' : 'method'
      const ref = e.ref_id ? (kind === 'bank' ? bankById.get(e.ref_id) : methodByDb.get(e.ref_id)) : undefined
      const b = baseEntity.get(e.id)
      return {
        id: e.id,
        kind,
        slug: e.slug,
        name: e.name,
        country: e.country,
        category: e.category,
        website: e.website,
        state: (ENTITY_STATES.has(s.state) ? s.state : 'unknown') as StatusEntity['state'],
        affectedFunctions: s.affected_functions ?? [],
        incidentId: s.incident_id,
        checkedAt: s.updated_at,
        catalogueSlug: ref?.slug ?? b?.catalogueSlug ?? null,
        icon: ref?.icon ?? b?.icon ?? null,
      }
    })

  const entityById = new Map(input.entities.map((e) => [e.id, e]))
  const upstreamName = new Map(input.upstreams.map((u) => [u.key, u.name]))
  const incidents: Incident[] = input.incidents.map((i) => {
    const e = i.entity_id ? entityById.get(i.entity_id) : undefined
    return {
      id: i.id,
      parentId: i.parent_id,
      entityId: i.entity_id,
      upstreamKey: i.upstream_key,
      title: i.title,
      status: i.status,
      tier: i.tier,
      causeConfidence: i.cause_confidence,
      causeText: i.cause_text,
      affectedFunctions: i.affected_functions ?? [],
      regions: i.regions ?? [],
      sourceUrls: i.source_urls ?? [],
      externalId: i.external_id,
      startedAt: i.started_at,
      lastSignalAt: i.last_signal_at,
      resolvedAt: i.resolved_at,
      entity: e ? { name: e.name, kind: e.kind, slug: e.slug } : null,
      upstreamName: i.upstream_key ? (upstreamName.get(i.upstream_key) ?? null) : null,
    }
  })

  return {
    asOf: ctx.now ?? new Date().toISOString(),
    entities,
    incidents,
    providers: ctx.base.providers,
    upstreams: input.upstreams.map((u) => ({ ...u })),
  }
}

/** Group a link table by one side, translating ids on the other side. */
export function groupLinks<R>(rows: R[], key: (r: R) => string, value: (r: R) => string | undefined): Map<string, string[]> {
  const out = new Map<string, string[]>()
  for (const r of rows) {
    const v = value(r)
    if (!v) continue
    const k = key(r)
    const list = out.get(k)
    if (list) list.push(v)
    else out.set(k, [v])
  }
  return out
}

// ── countries ────────────────────────────────────────────────────────────────────────────────────

/**
 * Countries stay bundled (the site builds them from its own code), but their method and bank lists
 * are recounted from the live catalogue so a country page matches the live Methods list.
 */
export function withLiveCounts(countries: Country[], methods: Method[], banks: Bank[]): Country[] {
  const listed = methods
    .filter((m) => !m.discontinued)
    .sort((a, b) => (a.popularityRank ?? Infinity) - (b.popularityRank ?? Infinity) || a.name.localeCompare(b.name))
  const byCountry = new Map<string, string[]>()
  for (const m of listed) {
    for (const iso of m.iso2) {
      const list = byCountry.get(iso)
      if (list) list.push(m.id)
      else byCountry.set(iso, [m.id])
    }
  }
  const banksSorted = [...banks].sort((a, b) => (b.popularity ?? -1) - (a.popularity ?? -1) || a.name.localeCompare(b.name))
  return countries.map((c) => {
    const ids = byCountry.get(c.iso2) ?? []
    const covering = banksSorted.filter((b) => b.countries.includes(c.iso2) || b.countryCode === c.iso2)
    const home = covering.filter((b) => b.countryCode === c.iso2)
    const shown = (home.length ? home : covering).slice(0, 5)
    return {
      ...c,
      methods: ids,
      methodCount: ids.length,
      banks: shown.map((b) => b.id),
      bankCount: covering.length,
      homeBanks: home.length > 0,
    }
  })
}
