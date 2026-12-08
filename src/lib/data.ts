/**
 * Bundled sample data. Nothing here talks to a database: every dataset is a JSON file under
 * public/data, fetched once and cached for the session.
 */
import { use } from 'react'
import type { Bank, Country, Currency, DataMap, DenominationBundle, Method } from './types'

const BASE = import.meta.env.BASE_URL

/** Resolve a site-style absolute asset path ("/banks/x.svg") against the app's base URL. */
export function asset(path: string | null | undefined): string {
  if (!path) return ''
  if (/^https?:\/\//.test(path)) return path
  return BASE + path.replace(/^\//, '')
}

const cache = new Map<string, Promise<unknown>>()

function fetchJson<T>(file: string): Promise<T> {
  let p = cache.get(file) as Promise<T> | undefined
  if (!p) {
    p = fetch(asset(`data/${file}`)).then((r) => {
      if (!r.ok) throw new Error(`Could not load ${file} (${r.status})`)
      return r.json() as Promise<T>
    })
    p.catch(() => cache.delete(file))
    cache.set(file, p)
  }
  return p
}

function fetchText(file: string): Promise<string> {
  let p = cache.get(file) as Promise<string> | undefined
  if (!p) {
    p = fetch(asset(`data/${file}`)).then((r) => {
      if (!r.ok) throw new Error(`Could not load ${file} (${r.status})`)
      return r.text()
    })
    p.catch(() => cache.delete(file))
    cache.set(file, p)
  }
  return p
}

export function load<K extends keyof DataMap>(key: K): Promise<DataMap[K]> {
  return fetchJson<DataMap[K]>(`${key}.json`)
}

/** Suspends until the dataset is loaded. Wrap the screen in <Suspense> (the shell already does). */
export function useData<K extends keyof DataMap>(key: K): DataMap[K] {
  return use(load(key))
}

const denominationCache = new Map<string, Promise<DenominationBundle | null>>()

/** Cached per code, so the promise is stable for `use()`. */
export function loadDenominations(code: string): Promise<DenominationBundle | null> {
  let p = denominationCache.get(code)
  if (!p) {
    p = fetchJson<DenominationBundle>(`denominations/${code}.json`).catch(() => null)
    denominationCache.set(code, p)
  }
  return p
}

/** A prose page exported from the site as an HTML fragment (about, privacy, …). */
export function loadPage(slug: string): Promise<string> {
  return fetchText(`pages/${slug}.html`)
}

// ── catalogue: the four core datasets with lookup maps ───────────────────────────────────────────

export interface Catalog {
  methods: Method[]
  banks: Bank[]
  countries: Country[]
  currencies: Currency[]
  methodById: Map<string, Method>
  methodBySlug: Map<string, Method>
  bankById: Map<string, Bank>
  bankBySlug: Map<string, Bank>
  countryByIso2: Map<string, Country>
  countryBySlug: Map<string, Country>
  currencyByCode: Map<string, Currency>
  /** Methods that are not discontinued, the set every public count uses. */
  liveMethods: Method[]
}

let catalogPromise: Promise<Catalog> | null = null

export function loadCatalog(): Promise<Catalog> {
  if (!catalogPromise) {
    catalogPromise = Promise.all([load('methods'), load('banks'), load('countries'), load('currencies')]).then(
      ([methods, banks, countries, currencies]) => ({
        methods,
        banks,
        countries,
        currencies,
        methodById: new Map(methods.map((m) => [m.id, m])),
        methodBySlug: new Map(methods.map((m) => [m.slug, m])),
        bankById: new Map(banks.map((b) => [b.id, b])),
        bankBySlug: new Map(banks.map((b) => [b.slug, b])),
        countryByIso2: new Map(countries.map((c) => [c.iso2, c])),
        countryBySlug: new Map(countries.map((c) => [c.slug, c])),
        currencyByCode: new Map(currencies.map((c) => [c.code, c])),
        liveMethods: methods.filter((m) => !m.discontinued),
      }),
    )
    catalogPromise.catch(() => {
      catalogPromise = null
    })
  }
  return catalogPromise
}

export function useCatalog(): Catalog {
  return use(loadCatalog())
}

/** Warm the cache while the first screen renders. */
export function preload() {
  void loadCatalog()
  void load('meta')
  void load('news')
  void load('events')
}
