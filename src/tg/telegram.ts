/**
 * Thin typed layer over the official Telegram Mini Apps script (telegram-web-app.js, Bot API 10.x).
 *
 * Every call is gated by `isVersionAtLeast`, so the same build runs in an old Telegram client and in a
 * plain browser (where the script reports platform "unknown" and version 6.0).
 */
import { useEffect, useRef, useSyncExternalStore } from 'react'

export interface TgUser {
  id: number
  first_name: string
  last_name?: string
  username?: string
  language_code?: string
  is_premium?: boolean
  photo_url?: string
}

interface TgBottomButton {
  text: string
  isVisible: boolean
  isActive: boolean
  setParams(p: Record<string, unknown>): TgBottomButton
  show(): TgBottomButton
  hide(): TgBottomButton
  enable(): TgBottomButton
  disable(): TgBottomButton
  showProgress(leaveActive?: boolean): TgBottomButton
  hideProgress(): TgBottomButton
  onClick(cb: () => void): TgBottomButton
  offClick(cb: () => void): TgBottomButton
}

interface TgWebApp {
  initData: string
  initDataUnsafe: { user?: TgUser; start_param?: string; [k: string]: unknown }
  version: string
  platform: string
  colorScheme: 'light' | 'dark'
  isExpanded: boolean
  isFullscreen?: boolean
  isActive?: boolean
  viewportHeight: number
  viewportStableHeight: number
  safeAreaInset?: { top: number; bottom: number; left: number; right: number }
  contentSafeAreaInset?: { top: number; bottom: number; left: number; right: number }
  BackButton: { isVisible: boolean; show(): void; hide(): void; onClick(cb: () => void): void; offClick(cb: () => void): void }
  SettingsButton?: { isVisible: boolean; show(): void; hide(): void; onClick(cb: () => void): void; offClick(cb: () => void): void }
  MainButton: TgBottomButton
  SecondaryButton?: TgBottomButton
  HapticFeedback?: {
    impactOccurred(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'): void
    notificationOccurred(type: 'error' | 'success' | 'warning'): void
    selectionChanged(): void
  }
  CloudStorage?: {
    setItem(key: string, value: string, cb?: (err: unknown, ok?: boolean) => void): void
    getItems(keys: string[], cb: (err: unknown, values?: Record<string, string>) => void): void
    removeItem(key: string, cb?: (err: unknown, ok?: boolean) => void): void
  }
  LocationManager?: {
    isInited: boolean
    isLocationAvailable: boolean
    init(cb?: () => void): void
    getLocation(cb: (loc: { latitude: number; longitude: number } | null) => void): void
  }
  isVersionAtLeast(v: string): boolean
  ready(): void
  expand(): void
  close(): void
  setHeaderColor(c: string): void
  setBackgroundColor(c: string): void
  setBottomBarColor?(c: string): void
  enableClosingConfirmation(): void
  disableClosingConfirmation(): void
  disableVerticalSwipes?(): void
  enableVerticalSwipes?(): void
  requestFullscreen?(): void
  exitFullscreen?(): void
  lockOrientation?(): void
  addToHomeScreen?(): void
  checkHomeScreenStatus?(cb: (status: 'unsupported' | 'unknown' | 'added' | 'missed') => void): void
  hideKeyboard?(): void
  openLink(url: string, opts?: { try_instant_view?: boolean }): void
  openTelegramLink(url: string): void
  showPopup(p: { title?: string; message: string; buttons?: { id?: string; type?: string; text?: string }[] }, cb?: (id: string) => void): void
  showAlert(message: string, cb?: () => void): void
  showConfirm(message: string, cb?: (ok: boolean) => void): void
  onEvent(event: string, cb: (...a: unknown[]) => void): void
  offEvent(event: string, cb: (...a: unknown[]) => void): void
}

declare global {
  interface Window {
    Telegram?: { WebApp?: TgWebApp }
  }
}

export const tg: TgWebApp | undefined = typeof window !== 'undefined' ? window.Telegram?.WebApp : undefined

/** True only inside a Telegram client (the script also loads in a normal browser). */
export const inTelegram = !!tg && tg.platform !== 'unknown' && typeof tg.initData === 'string' && tg.initData.length > 0

export function supports(version: string): boolean {
  return inTelegram && !!tg && tg.isVersionAtLeast(version)
}

export const isMobileClient = inTelegram && (tg!.platform === 'android' || tg!.platform === 'ios')

/** The Telegram account opening the app. Unsigned on the client; a real backend verifies initData. */
export function tgUser(): TgUser | null {
  return (inTelegram && tg?.initDataUnsafe?.user) || null
}

// ── haptics ──────────────────────────────────────────────────────────────────────────────────────

let hapticsOn = true
export function setHapticsEnabled(on: boolean) {
  hapticsOn = on
}

export const haptic = {
  /** A light tick for taps that change something small (chip, toggle, tab). */
  tap() {
    if (hapticsOn && supports('6.1')) tg!.HapticFeedback?.impactOccurred('light')
  },
  impact(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft' = 'medium') {
    if (hapticsOn && supports('6.1')) tg!.HapticFeedback?.impactOccurred(style)
  },
  select() {
    if (hapticsOn && supports('6.1')) tg!.HapticFeedback?.selectionChanged()
  },
  success() {
    if (hapticsOn && supports('6.1')) tg!.HapticFeedback?.notificationOccurred('success')
  },
  warning() {
    if (hapticsOn && supports('6.1')) tg!.HapticFeedback?.notificationOccurred('warning')
  },
  error() {
    if (hapticsOn && supports('6.1')) tg!.HapticFeedback?.notificationOccurred('error')
  },
}

// ── chrome colours ───────────────────────────────────────────────────────────────────────────────

/** pay.wiki surface colours as hex, for the Telegram header, background and bottom bar. */
export const CHROME = {
  light: { bg: '#F4F5F5', card: '#FCFCFD', accent: '#0A668A', accentText: '#FCFCFD' },
  dark: { bg: '#16191D', card: '#1D2025', accent: '#25A0D0', accentText: '#1E2429' },
} as const

export function paintChrome(scheme: 'light' | 'dark') {
  if (!inTelegram || !tg) return
  const c = CHROME[scheme]
  try {
    if (supports('6.9')) tg.setHeaderColor(c.bg)
    else if (supports('6.1')) tg.setHeaderColor('bg_color')
    if (supports('6.1')) tg.setBackgroundColor(c.bg)
    if (supports('7.10')) tg.setBottomBarColor?.(c.card)
  } catch {
    /* an old client: keep its own colours */
  }
}

// ── fullscreen, home screen ──────────────────────────────────────────────────────────────────────

export function setFullscreen(on: boolean) {
  if (!supports('8.0') || !tg) return
  try {
    if (on && !tg.isFullscreen) tg.requestFullscreen?.()
    if (!on && tg.isFullscreen) tg.exitFullscreen?.()
  } catch {
    /* not available on this platform */
  }
}

export const canFullscreen = () => supports('8.0')
export const canAddToHome = () => supports('8.0') && isMobileClient

export function addToHomeScreen() {
  if (canAddToHome()) tg!.addToHomeScreen?.()
}

export function homeScreenStatus(): Promise<'unsupported' | 'unknown' | 'added' | 'missed'> {
  return new Promise((resolve) => {
    if (!canAddToHome() || !tg?.checkHomeScreenStatus) return resolve('unsupported')
    tg.checkHomeScreenStatus((s) => resolve(s))
  })
}

// ── links, sharing, popups ───────────────────────────────────────────────────────────────────────

export function openExternal(url: string) {
  if (inTelegram && tg) {
    if (/^https:\/\/t\.me\//.test(url)) tg.openTelegramLink(url)
    else if (/^(mailto|tel):/.test(url)) window.location.href = url
    else tg.openLink(url)
  } else {
    window.open(url, '_blank', 'noopener,noreferrer')
  }
}

/** Bot and mini-app short names, set at build time once a bot is connected (VITE_TG_BOT, VITE_TG_APP). */
const BOT = import.meta.env.VITE_TG_BOT as string | undefined
const APP = import.meta.env.VITE_TG_APP as string | undefined

function b64url(s: string) {
  return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function unb64url(s: string) {
  try {
    return decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))))
  } catch {
    return null
  }
}

/** A link that opens this screen: a t.me deep link when a bot is configured, else the page on pay.wiki. */
export function shareLinkFor(path: string): string {
  if (BOT) return `https://t.me/${BOT}${APP ? `/${APP}` : ''}?startapp=${b64url(path)}`
  return `https://pay.wiki${path}`
}

/** The in-app path a deep link asked for (`?startapp=<base64url path>`), if any. */
export function startPath(): string | null {
  const raw =
    (inTelegram && tg?.initDataUnsafe?.start_param) || new URLSearchParams(window.location.search).get('tgWebAppStartParam')
  if (!raw || typeof raw !== 'string') return null
  const path = unb64url(raw)
  return path && path.startsWith('/') ? path : null
}

export async function share(path: string, text: string): Promise<'shared' | 'copied' | 'failed'> {
  const url = shareLinkFor(path)
  if (inTelegram && tg) {
    tg.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`)
    return 'shared'
  }
  try {
    if (navigator.share) {
      await navigator.share({ url, text })
      return 'shared'
    }
    await navigator.clipboard.writeText(url)
    return 'copied'
  } catch {
    return 'failed'
  }
}

export function confirmDialog(message: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (supports('6.2') && tg) tg.showConfirm(message, (ok) => resolve(!!ok))
    else resolve(window.confirm(message))
  })
}

export function alertDialog(message: string): Promise<void> {
  return new Promise((resolve) => {
    if (supports('6.2') && tg) tg.showAlert(message, () => resolve())
    else {
      window.alert(message)
      resolve()
    }
  })
}

export function hideKeyboard() {
  if (supports('9.1')) tg!.hideKeyboard?.()
  else (document.activeElement as HTMLElement | null)?.blur?.()
}

export function setClosingConfirmation(on: boolean) {
  if (!supports('6.2') || !tg) return
  if (on) tg.enableClosingConfirmation()
  else tg.disableClosingConfirmation()
}

// ── cloud storage (small keys that follow the user across devices) ───────────────────────────────

export const cloud = {
  available: () => supports('6.9') && !!tg?.CloudStorage,
  set(key: string, value: string) {
    if (!cloud.available() || value.length > 4096) return
    try {
      tg!.CloudStorage!.setItem(key, value)
    } catch {
      /* best effort */
    }
  },
  get(keys: string[]): Promise<Record<string, string>> {
    return new Promise((resolve) => {
      if (!cloud.available()) return resolve({})
      try {
        tg!.CloudStorage!.getItems(keys, (err, values) => resolve(err || !values ? {} : values))
      } catch {
        resolve({})
      }
    })
  },
  remove(key: string) {
    if (cloud.available()) tg!.CloudStorage!.removeItem(key)
  },
}

// ── colour scheme ────────────────────────────────────────────────────────────────────────────────

function subscribeScheme(cb: () => void) {
  const mq = window.matchMedia('(prefers-color-scheme: dark)')
  mq.addEventListener('change', cb)
  tg?.onEvent('themeChanged', cb)
  return () => {
    mq.removeEventListener('change', cb)
    tg?.offEvent('themeChanged', cb)
  }
}
function systemScheme(): 'light' | 'dark' {
  if (inTelegram && tg) return tg.colorScheme === 'light' ? 'light' : 'dark'
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}
/** Telegram's colour scheme inside Telegram, the OS scheme in a browser. */
export function useSystemScheme() {
  return useSyncExternalStore(subscribeScheme, systemScheme)
}

// ── back button: a stack, so an open sheet closes before the route changes ───────────────────────

type BackHandler = () => void
const backStack: BackHandler[] = []
let routeBack: BackHandler | null = null
let routeCanGoBack = false
const backListeners = new Set<() => void>()

function syncBackButton() {
  const visible = backStack.length > 0 || routeCanGoBack
  if (supports('6.1') && tg) {
    if (visible) tg.BackButton.show()
    else tg.BackButton.hide()
  }
  backListeners.forEach((l) => l())
}

export function goBack() {
  const top = backStack[backStack.length - 1]
  if (top) top()
  else routeBack?.()
}

if (inTelegram && tg && tg.isVersionAtLeast('6.1')) tg.BackButton.onClick(goBack)

/** Called by the shell: whether the current route has somewhere to go back to, and how. */
export function setRouteBack(canGoBack: boolean, handler: BackHandler) {
  routeCanGoBack = canGoBack
  routeBack = handler
  syncBackButton()
}

/** While `active`, the Back button runs `handler` instead of leaving the screen (sheets, wizards). */
export function useBackHandler(active: boolean, handler: BackHandler) {
  const ref = useRef(handler)
  ref.current = handler
  useEffect(() => {
    if (!active) return
    const fn = () => ref.current()
    backStack.push(fn)
    syncBackButton()
    return () => {
      const i = backStack.lastIndexOf(fn)
      if (i >= 0) backStack.splice(i, 1)
      syncBackButton()
    }
  }, [active])
}

/** Whether a Back affordance should show. In Telegram the native button does it; a browser needs its own. */
export function useBackVisible() {
  return useSyncExternalStore(
    (cb) => {
      backListeners.add(cb)
      return () => backListeners.delete(cb)
    },
    () => backStack.length > 0 || routeCanGoBack,
  )
}

/** True when Telegram draws the Back button itself. */
export const nativeBack = supports('6.1')

// ── bottom buttons (Main + Secondary) ────────────────────────────────────────────────────────────

export interface ActionSpec {
  text: string
  onClick: () => void
  disabled?: boolean
  loading?: boolean
}
export interface BottomActions {
  main: ActionSpec | null
  secondary: ActionSpec | null
}

let actions: BottomActions = { main: null, secondary: null }
const actionListeners = new Set<() => void>()
let mainCb: (() => void) | null = null
let secondaryCb: (() => void) | null = null

/** Telegram draws the buttons under the web view from 7.10 on; elsewhere the shell draws its own bar. */
export const nativeActions = supports('7.10')

function applyNative(button: TgBottomButton | undefined, spec: ActionSpec | null, scheme: 'light' | 'dark', kind: 'main' | 'secondary') {
  if (!button) return
  const prev = kind === 'main' ? mainCb : secondaryCb
  if (prev) button.offClick(prev)
  if (!spec) {
    button.hideProgress()
    button.hide()
    if (kind === 'main') mainCb = null
    else secondaryCb = null
    return
  }
  const cb = () => {
    const live = kind === 'main' ? actions.main : actions.secondary
    if (live && !live.disabled && !live.loading) live.onClick()
  }
  if (kind === 'main') mainCb = cb
  else secondaryCb = cb
  const c = CHROME[scheme]
  button.setParams(
    kind === 'main'
      ? { text: spec.text, color: c.accent, text_color: c.accentText, is_active: !spec.disabled, is_visible: true, has_shine_effect: false }
      : { text: spec.text, color: c.card, text_color: c.accent, is_active: !spec.disabled, is_visible: true, position: 'left' },
  )
  if (spec.loading) button.showProgress(false)
  else button.hideProgress()
  button.onClick(cb)
}

function currentScheme(): 'light' | 'dark' {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
}

function publishActions() {
  if (nativeActions && tg) {
    applyNative(tg.MainButton, actions.main, currentScheme(), 'main')
    applyNative(tg.SecondaryButton, actions.secondary, currentScheme(), 'secondary')
  }
  actionListeners.forEach((l) => l())
}

/** Re-colour native buttons after a theme switch. */
export function repaintActions() {
  if (nativeActions) publishActions()
}

/**
 * The screen's primary action (and an optional secondary one). In Telegram these are the native
 * bottom buttons; in a browser the shell renders the same actions as a bar above the tab bar.
 */
export function useBottomActions(main: ActionSpec | null, secondary: ActionSpec | null = null) {
  const mainRef = useRef(main)
  const secRef = useRef(secondary)
  mainRef.current = main
  secRef.current = secondary
  const key = JSON.stringify([
    main && [main.text, !!main.disabled, !!main.loading],
    secondary && [secondary.text, !!secondary.disabled, !!secondary.loading],
  ])
  useEffect(() => {
    const wrap = (ref: typeof mainRef): ActionSpec | null =>
      ref.current ? { ...ref.current, onClick: () => ref.current?.onClick() } : null
    actions = { main: wrap(mainRef), secondary: wrap(secRef) }
    publishActions()
    return () => {
      actions = { main: null, secondary: null }
      publishActions()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
}

export function useBottomActionsState(): BottomActions {
  return useSyncExternalStore(
    (cb) => {
      actionListeners.add(cb)
      return () => actionListeners.delete(cb)
    },
    () => actions,
  )
}

// ── settings button ──────────────────────────────────────────────────────────────────────────────

export function useSettingsButton(onClick: () => void) {
  const ref = useRef(onClick)
  ref.current = onClick
  useEffect(() => {
    if (!supports('7.0') || !tg?.SettingsButton) return
    const cb = () => ref.current()
    tg.SettingsButton.show()
    tg.SettingsButton.onClick(cb)
    return () => {
      tg?.SettingsButton?.offClick(cb)
      tg?.SettingsButton?.hide()
    }
  }, [])
}

// ── location ─────────────────────────────────────────────────────────────────────────────────────

/** Asks Telegram (8.0+) or the browser for the device position. Resolves null when refused. */
export function locate(): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    const browser = () => {
      if (!navigator.geolocation) return resolve(null)
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
        () => resolve(null),
        { timeout: 8000, maximumAge: 600000 },
      )
    }
    const lm = supports('8.0') ? tg?.LocationManager : undefined
    if (!lm) return browser()
    const ask = () => {
      if (!lm.isLocationAvailable) return resolve(null)
      lm.getLocation((loc) => resolve(loc ? { lat: loc.latitude, lng: loc.longitude } : null))
    }
    if (lm.isInited) ask()
    else lm.init(ask)
  })
}

// ── boot ─────────────────────────────────────────────────────────────────────────────────────────

export function initTelegram() {
  if (!tg) return
  try {
    tg.ready()
    if (!inTelegram) return
    tg.expand()
    // The app scrolls vertically; a swipe down must not close it by accident.
    if (supports('7.7')) tg.disableVerticalSwipes?.()
  } catch {
    /* keep going in a browser */
  }
}
