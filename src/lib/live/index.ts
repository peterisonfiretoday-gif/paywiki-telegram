/**
 * Live datasets from production Supabase, built on top of the bundled snapshot.
 *
 * Methods, banks, news, exchange rates and service status come from the database; everything else
 * (countries, currencies, glossary, MCC, calendar, comparisons, flows, static pages) stays bundled,
 * because the site builds those from its own code rather than from tables.
 */
import type { Bank, Country, Meta, Method, NewsItem, Rates, StatusData } from '../types'
import { SITE_ORIGIN } from './config'
import {
  BANK_COLUMNS,
  withLiveCounts,
  METHOD_COLUMNS,
  NEWS_COLUMNS,
  groupLinks,
  mapBanks,
  mapMethods,
  mapNews,
  mapRates,
  mapStatus,
  type BankMethodRow,
  type BankRow,
  type EntityStatusRow,
  type IncidentRow,
  type MethodRow,
  type NewsMethodRow,
  type NewsRow,
  type OutageEntityRow,
  type RateRow,
  type UpstreamRow,
} from './map'
import { select } from './rest'

export const LIVE_KEYS = ['methods', 'banks', 'countries', 'news', 'rates', 'status', 'meta'] as const
export type LiveKey = (typeof LIVE_KEYS)[number]

export function isLiveKey(key: string): key is LiveKey {
  return (LIVE_KEYS as readonly string[]).includes(key)
}

/** Reads a bundled dataset (the snapshot), supplied by data.ts to avoid a cycle. */
export type Bundled = <T>(key: string) => Promise<T>

interface Core {
  methods: Method[]
  banks: Bank[]
}

let corePromise: Promise<Core> | null = null

function loadCore(bundled: Bundled): Promise<Core> {
  if (!corePromise) {
    corePromise = (async () => {
      const [methodRows, bankRows, links, baseMethods, baseBanks, countries] = await Promise.all([
        select<MethodRow>({ table: 'payment_methods', select: METHOD_COLUMNS, params: { order: 'popularity_rank.asc.nullslast,name.asc' } }),
        select<BankRow>({ table: 'banks', select: BANK_COLUMNS, params: { order: 'popularity.desc.nullslast,name.asc' } }),
        select<BankMethodRow>({ table: 'bank_payment_methods', select: 'bank_id,payment_method_id' }),
        bundled<Method[]>('methods'),
        bundled<Bank[]>('banks'),
        bundled<Country[]>('countries'),
      ])
      if (methodRows.length === 0) throw new Error('payment_methods: no rows')
      const publicId = new Map(methodRows.map((r) => [r.id, r.public_id ?? r.id]))
      const methods = mapMethods(methodRows, {
        base: baseMethods,
        countries,
        banksByMethod: groupLinks(links, (l) => l.payment_method_id, (l) => l.bank_id),
        siteOrigin: SITE_ORIGIN,
      })
      const banks = mapBanks(bankRows, {
        base: baseBanks,
        methodIdsByBank: groupLinks(links, (l) => l.bank_id, (l) => publicId.get(l.payment_method_id)),
        siteOrigin: SITE_ORIGIN,
      })
      return { methods, banks }
    })()
    corePromise.catch(() => {
      corePromise = null
    })
  }
  return corePromise
}

let newsPromise: Promise<NewsItem[]> | null = null

function loadNews(bundled: Bundled): Promise<NewsItem[]> {
  if (!newsPromise) {
    newsPromise = fetchNews(bundled)
    newsPromise.catch(() => {
      newsPromise = null
    })
  }
  return newsPromise
}

async function fetchNews(bundled: Bundled): Promise<NewsItem[]> {
  const [core, rows, links, base] = await Promise.all([
    loadCore(bundled),
    select<NewsRow>({
      table: 'news_articles',
      select: NEWS_COLUMNS,
      params: { status: 'eq.published', order: 'published_at.desc' },
    }),
    select<NewsMethodRow>({ table: 'news_article_payment_methods', select: 'news_article_id,payment_method_id' }),
    bundled<NewsItem[]>('news'),
  ])
  const publicId = new Map(core.methods.map((m) => [m.dbId, m.id]))
  return mapNews(rows, {
    base,
    methodIdsByArticle: groupLinks(links, (l) => l.news_article_id, (l) => publicId.get(l.payment_method_id)),
  })
}

async function loadRates(): Promise<Rates> {
  // Two days of rows is enough to get the latest rate for every quote.
  const since = new Date(Date.now() - 4 * 86_400_000).toISOString().slice(0, 10)
  const rows = await select<RateRow>({
    table: 'exchange_rates',
    select: 'base_currency,quote_currency,rate,fetched_at,rate_date',
    params: { rate_date: `gte.${since}` },
  })
  const rates = mapRates(rows)
  if (!rates) throw new Error('exchange_rates: no recent rows')
  return rates
}

async function loadStatus(bundled: Bundled): Promise<StatusData> {
  const [core, entities, status, active, recent, upstreams, base] = await Promise.all([
    loadCore(bundled),
    select<OutageEntityRow>({ schema: 'outage', table: 'entities', select: 'id,kind,ref_id,slug,name,country,category,website', params: { monitored: 'eq.true' } }),
    select<EntityStatusRow>({ schema: 'outage', table: 'entity_status', select: 'entity_id,state,incident_id,affected_functions,updated_at' }),
    select<IncidentRow>({ schema: 'outage', table: 'incidents', select: '*', params: { status: 'in.(open,monitoring)', order: 'started_at.desc' }, max: 500 }),
    select<IncidentRow>({ schema: 'outage', table: 'incidents', select: '*', params: { status: 'eq.resolved', order: 'started_at.desc' }, max: 200 }),
    select<UpstreamRow>({ schema: 'outage', table: 'upstreams', select: 'key,name,kind,provider,region,status_url' }),
    bundled<StatusData>('status'),
  ])
  return mapStatus(
    { entities, status, incidents: [...active, ...recent], upstreams },
    { base, methods: core.methods, banks: core.banks },
  )
}

async function loadMeta(bundled: Bundled): Promise<Meta> {
  const [core, base] = await Promise.all([loadCore(bundled), bundled<Meta>('meta')])
  const live = core.methods.filter((m) => !m.discontinued).length
  const counts = { methods: core.methods.length, liveMethods: live, banks: core.banks.length, news: base.catalogue.news, events: base.catalogue.events }
  const news = await loadNews(bundled).then((n) => n.length).catch(() => null)
  if (news !== null) counts.news = news
  return { ...base, liveAt: new Date().toISOString(), catalogue: counts, sample: { ...base.sample, ...counts }, source: 'live' }
}

export function loadLive(key: LiveKey, bundled: Bundled): Promise<unknown> {
  switch (key) {
    case 'methods':
      return loadCore(bundled).then((c) => c.methods)
    case 'banks':
      return loadCore(bundled).then((c) => c.banks)
    case 'countries':
      return Promise.all([loadCore(bundled), bundled<Country[]>('countries')]).then(([core, base]) =>
        withLiveCounts(base, core.methods, core.banks),
      )
    case 'news':
      return loadNews(bundled)
    case 'rates':
      return loadRates()
    case 'status':
      return loadStatus(bundled)
    case 'meta':
      return loadMeta(bundled)
  }
}
