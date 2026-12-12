/**
 * Datasets, fetched once and cached for the session.
 *
 * With a publishable key in the build (VITE_SUPABASE_PUBLISHABLE_KEY), methods, banks, countries'
 * counts, news, rates, status and meta are read live from production Supabase (src/lib/live). Every
 * other dataset, and every live one whose request fails, comes from the bundled snapshot in
 * public/data. `dataSource()` says which one the app is on.
 */
import { use, useSyncExternalStore } from 'react'
import { LIVE_ENABLED } from './live/config'
import { isLiveKey, loadLive } from './live'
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

/** The bundled snapshot of a dataset, whatever the live setting. */
export function loadBundled<K extends keyof DataMap>(key: K): Promise<DataMap[K]> {
  return fetchJson<DataMap[K]>(`${key}.json`)
}

// ── which source each dataset came from ──────────────────────────────────────────────────────────

export type DataSource = 'live' | 'snapshot' | 'pending'
const sources = new Map<string, 'live' | 'snapshot'>()
const listeners = new Set<() => void>()
let sourceVersion = 0

function setSource(key: string, source: 'live' | 'snapshot') {
  if (sources.get(key) === source) return
  sources.set(key, source)
  sourceVersion++
  listeners.forEach((l) => l())
}

/** 'live' once the catalogue came from the database, 'snapshot' if it fell back or live is off. */
export function dataSource(): DataSource {
  if (!LIVE_ENABLED) return 'snapshot'
  return sources.get('methods') ?? 'pending'
}

export function useDataSource(): DataSource {
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => sourceVersion,
  )
  return dataSource()
}

const liveCache = new Map<string, Promise<unknown>>()

export function load<K extends keyof DataMap>(key: K): Promise<DataMap[K]> {
  if (!LIVE_ENABLED || !isLiveKey(key)) return loadBundled(key)
  let p = liveCache.get(key) as Promise<DataMap[K]> | undefined
  if (!p) {
    p = (loadLive(key, (k) => fetchJson(`${k}.json`)) as Promise<DataMap[K]>)
      .then((v) => {
        setSource(key, 'live')
        return v
      })
      .catch((err) => {
        console.warn(`[live] ${key}: falling back to the snapshot`, err)
        setSource(key, 'snapshot')
        return loadBundled(key)
      })
    liveCache.set(key, p)
  }
  return p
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
