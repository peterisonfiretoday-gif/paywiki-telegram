/**
 * Local "backend" for the prototype. Everything a signed-in reader can create on pay.wiki
 * (favourites, the inquiry cart, inquiries, flow requests, the growth-panel application and
 * markets, profile, notification choices) lives in one persisted object on the device.
 *
 * Persistence: localStorage, plus a best-effort mirror of the small cross-device keys
 * (settings, favourites) in Telegram CloudStorage.
 */
import { useSyncExternalStore } from 'react'
import { cloud } from '@/tg/telegram'

export type ThemeChoice = 'system' | 'light' | 'dark'

export interface Settings {
  theme: ThemeChoice
  haptics: boolean
  fullscreen: boolean
}

export type FavKind = 'methods' | 'banks' | 'countries'
export interface Fav {
  /** Method id (pm_…), bank id, or country ISO2. */
  id: string
  at: string
}

export interface CartItem {
  methodId: string
  /** ISO2 codes kept for this method; empty means "all listed". */
  countries: string[]
  currencies: string[]
  addedAt: string
}

export interface BusinessDetails {
  mcc: string
  businessType: string
  website: string
  registrationCountry: string
  monthlyVolumeEur: string
  averageTicketEur: string
  notes: string
  shareConsent: boolean
}

export interface Inquiry {
  /** PW-YYMM-NNNN */
  ref: string
  createdAt: string
  replyBy: string
  items: CartItem[]
  business: BusinessDetails | null
  status: 'sent' | 'in_progress' | 'closed'
}

export type FlowFormat = 'preview' | 'player' | 'source'
export type FlowDelivery = 'html' | 'video' | 'both'
export interface BrandKit {
  name: string
  website: string
  logoName: string | null
  /** Small data URL preview of the uploaded logo (≤ 1 MB source). */
  logoDataUrl: string | null
  notes: string
}
export interface FlowRequest {
  /** FR-<base36 time> */
  ref: string
  createdAt: string
  format: FlowFormat
  delivery: FlowDelivery
  flows: { methodId: string; name: string; variant: string }[]
  brand: BrandKit
  contactEmail: string
  status: 'received' | 'in_progress' | 'sent' | 'declined' | 'closed'
}

export type PanelFormatKey = 'trial' | 'starter' | 'growth' | 'global'
export interface PanelApplication {
  businessName: string
  jurisdiction: string
  website: string
  businessType: string
  monthlyVolume: string
  licensing: string
  description: string
  submittedAt: string
}
export interface PanelState {
  /** none → pending (application sent) → onboarding (approved, no markets yet) → active → ended */
  status: 'none' | 'pending' | 'onboarding' | 'active' | 'ended'
  application: PanelApplication | null
  format: PanelFormatKey
  approvedAt: string | null
  /** ISO2 → weight in percent; weights sum to 100. */
  markets: { code: string; weight: number }[]
  /** Method ids the merchant already offers at checkout. */
  listed: string[]
  /** Bank ids the merchant already works with (banks lens). */
  listedBanks: string[]
}

export interface Profile {
  firstName: string
  lastName: string
  email: string
  phone: string
  jobTitle: string
  company: string
  companyWebsite: string
  companyCountry: string
  businessType: string
  volumeBand: string
}

export interface Notifications {
  weeklyDigest: boolean
  requestUpdates: boolean
  panelEdition: boolean
  productNews: boolean
}

export interface ContactTicket {
  ref: string
  createdAt: string
  name: string
  email: string
  company: string
  category: string
  subject: string
  message: string
}

export interface StatusReport {
  entityId: string
  fn: string
  at: string
}

export interface Activity {
  at: string
  kind: 'inquiry' | 'flow' | 'panel' | 'favourite' | 'contact' | 'report'
  text: string
  href: string
}

export interface AppState {
  v: 1
  settings: Settings
  favourites: Record<FavKind, Fav[]>
  cart: CartItem[]
  business: BusinessDetails | null
  inquiries: Inquiry[]
  flowRequests: FlowRequest[]
  brandKit: BrandKit | null
  panel: PanelState
  profile: Profile
  notifications: Notifications
  tickets: ContactTicket[]
  statusReports: StatusReport[]
  activity: Activity[]
  /** Free-form per-screen preferences (view mode, last sort…), keyed by screen. */
  prefs: Record<string, unknown>
}

const KEY = 'pw.state.v1'
export const FAVOURITES_CAP = 200

export const emptyPanel: PanelState = {
  status: 'none',
  application: null,
  format: 'trial',
  approvedAt: null,
  markets: [],
  listed: [],
  listedBanks: [],
}

function initial(): AppState {
  return {
    v: 1,
    settings: { theme: 'system', haptics: true, fullscreen: false },
    favourites: { methods: [], banks: [], countries: [] },
    cart: [],
    business: null,
    inquiries: [],
    flowRequests: [],
    brandKit: null,
    panel: { ...emptyPanel },
    profile: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      jobTitle: '',
      company: '',
      companyWebsite: '',
      companyCountry: '',
      businessType: '',
      volumeBand: '',
    },
    notifications: { weeklyDigest: false, requestUpdates: true, panelEdition: false, productNews: false },
    tickets: [],
    statusReports: [],
    activity: [],
    prefs: {},
  }
}

function read(): AppState {
  const base = initial()
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return base
    const saved = JSON.parse(raw) as Partial<AppState>
    return {
      ...base,
      ...saved,
      settings: { ...base.settings, ...saved.settings },
      favourites: { ...base.favourites, ...saved.favourites },
      panel: { ...base.panel, ...saved.panel },
      profile: { ...base.profile, ...saved.profile },
      notifications: { ...base.notifications, ...saved.notifications },
      prefs: { ...saved.prefs },
      v: 1,
    }
  } catch {
    return base
  }
}

let state: AppState = read()
const listeners = new Set<() => void>()
let cloudTimer: ReturnType<typeof setTimeout> | undefined

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* storage full or blocked: the session still works in memory */
  }
  clearTimeout(cloudTimer)
  cloudTimer = setTimeout(() => {
    const at = new Date().toISOString()
    cloud.set('pw_settings', JSON.stringify({ at, v: state.settings }))
    cloud.set(
      'pw_fav',
      JSON.stringify({
        at,
        v: {
          methods: state.favourites.methods.map((f) => f.id),
          banks: state.favourites.banks.map((f) => f.id),
          countries: state.favourites.countries.map((f) => f.id),
        },
      }),
    )
  }, 800)
}

export function getState(): AppState {
  return state
}

export function setState(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) {
  const next = typeof patch === 'function' ? patch(state) : patch
  state = { ...state, ...next }
  persist()
  listeners.forEach((l) => l())
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

/** Select a slice. Return existing references (no new objects) so renders stay cheap. */
export function useStore<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state))
}

/** A persisted per-screen preference, e.g. usePref('methods.view', 'grid'). */
export function usePref<T>(key: string, fallback: T): [T, (v: T) => void] {
  const value = useStore((s) => (key in s.prefs ? (s.prefs[key] as T) : fallback))
  return [value, (v: T) => setState((s) => ({ prefs: { ...s.prefs, [key]: v } }))]
}

export function resetState() {
  const keepTheme = state.settings
  state = { ...initial(), settings: keepTheme }
  persist()
  listeners.forEach((l) => l())
}

/** On a new device, pull the settings and favourites the user saved from another one. */
export async function hydrateFromCloud() {
  if (!cloud.available()) return
  const values = await cloud.get(['pw_settings', 'pw_fav'])
  const hadLocal = !!localStorage.getItem(KEY)
  if (hadLocal) return
  try {
    const patch: Partial<AppState> = {}
    if (values.pw_settings) patch.settings = { ...state.settings, ...JSON.parse(values.pw_settings).v }
    if (values.pw_fav) {
      const v = JSON.parse(values.pw_fav).v as Record<FavKind, string[]>
      const at = new Date().toISOString()
      patch.favourites = {
        methods: (v.methods ?? []).map((id) => ({ id, at })),
        banks: (v.banks ?? []).map((id) => ({ id, at })),
        countries: (v.countries ?? []).map((id) => ({ id, at })),
      }
    }
    if (Object.keys(patch).length) setState(patch)
  } catch {
    /* ignore a malformed cloud value */
  }
}

// ── actions ──────────────────────────────────────────────────────────────────────────────────────

export function logActivity(kind: Activity['kind'], text: string, href: string) {
  setState((s) => ({ activity: [{ at: new Date().toISOString(), kind, text, href }, ...s.activity].slice(0, 50) }))
}

export function isFavourite(s: AppState, kind: FavKind, id: string) {
  return s.favourites[kind].some((f) => f.id === id)
}

/** Follow / unfollow. Returns the new state, or 'full' when the 200-item cap stops an add. */
export function toggleFavourite(kind: FavKind, id: string): 'added' | 'removed' | 'full' {
  const list = state.favourites[kind]
  if (list.some((f) => f.id === id)) {
    setState((s) => ({ favourites: { ...s.favourites, [kind]: s.favourites[kind].filter((f) => f.id !== id) } }))
    return 'removed'
  }
  if (list.length >= FAVOURITES_CAP) return 'full'
  setState((s) => ({
    favourites: { ...s.favourites, [kind]: [{ id, at: new Date().toISOString() }, ...s.favourites[kind]] },
  }))
  return 'added'
}

export function addToCart(item: Omit<CartItem, 'addedAt'>) {
  setState((s) => ({
    cart: [...s.cart.filter((c) => c.methodId !== item.methodId), { ...item, addedAt: new Date().toISOString() }],
  }))
}
export function removeFromCart(methodId: string) {
  setState((s) => ({ cart: s.cart.filter((c) => c.methodId !== methodId) }))
}

/** Adds business days, skipping Saturday and Sunday (the site's "reply window"). */
export function addBusinessDays(from: Date, days: number): Date {
  const d = new Date(from)
  let left = days
  while (left > 0) {
    d.setDate(d.getDate() + 1)
    const day = d.getDay()
    if (day !== 0 && day !== 6) left -= 1
  }
  return d
}

export function sendInquiry(business: BusinessDetails | null): Inquiry {
  const now = new Date()
  const yy = String(now.getFullYear()).slice(2)
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const n = String(1000 + Math.floor(Math.random() * 9000))
  const inquiry: Inquiry = {
    ref: `PW-${yy}${mm}-${n}`,
    createdAt: now.toISOString(),
    replyBy: addBusinessDays(now, 2).toISOString(),
    items: state.cart,
    business,
    status: 'sent',
  }
  setState((s) => ({ inquiries: [inquiry, ...s.inquiries], cart: [], business: business ?? s.business }))
  logActivity('inquiry', `Inquiry ${inquiry.ref} sent · ${inquiry.items.length} method${inquiry.items.length === 1 ? '' : 's'}`, `/shop/inquiries/${inquiry.ref}`)
  return inquiry
}

export function createFlowRequest(input: Omit<FlowRequest, 'ref' | 'createdAt' | 'status'>, saveBrand: boolean): FlowRequest {
  const request: FlowRequest = {
    ...input,
    ref: `FR-${Date.now().toString(36).toUpperCase()}`,
    createdAt: new Date().toISOString(),
    status: 'received',
  }
  setState((s) => ({ flowRequests: [request, ...s.flowRequests], brandKit: saveBrand ? input.brand : s.brandKit }))
  logActivity('flow', `Flow request ${request.ref} received · ${request.flows.length} flow${request.flows.length === 1 ? '' : 's'}`, `/account/flows`)
  return request
}

export function createTicket(input: Omit<ContactTicket, 'ref' | 'createdAt'>): ContactTicket {
  const ticket: ContactTicket = {
    ...input,
    ref: `PW-${Date.now().toString(36).toUpperCase().slice(-6)}`,
    createdAt: new Date().toISOString(),
  }
  setState((s) => ({ tickets: [ticket, ...s.tickets] }))
  logActivity('contact', `Message sent · ${ticket.ref}`, '/contact')
  return ticket
}
