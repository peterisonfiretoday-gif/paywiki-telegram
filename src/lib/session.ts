/**
 * Server-verified Telegram sign-in.
 *
 * `initDataUnsafe.user` is only what the client says. On start, inside Telegram, the app sends the
 * signed `initData` to the telegram-auth Edge Function, which checks it with the bot token and
 * returns the verified user and a one-hour session token. The token is kept in memory only.
 */
import { useSyncExternalStore } from 'react'
import { inTelegram, tg } from '@/tg/telegram'
import { AUTH_URL, PUBLISHABLE_KEY } from './live/config'

export interface VerifiedUser {
  id: number
  firstName: string
  lastName: string | null
  username: string | null
  languageCode: string | null
  isPremium: boolean
}

export type SessionState =
  | { status: 'outside' } // plain browser, nothing to verify
  | { status: 'checking' }
  | { status: 'verified'; user: VerifiedUser; token: string; expiresAt: number }
  | { status: 'rejected'; reason: string } // the server refused the initData
  | { status: 'unavailable' } // the server could not be reached or is not set up

let state: SessionState = inTelegram ? { status: 'checking' } : { status: 'outside' }
const listeners = new Set<() => void>()

function set(next: SessionState) {
  state = next
  listeners.forEach((l) => l())
}

export function getSession(): SessionState {
  return state
}

export function useSession(): SessionState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}

/** Bearer token for later API calls, or null when not verified or expired. */
export function sessionToken(): string | null {
  return state.status === 'verified' && state.expiresAt * 1000 > Date.now() + 30_000 ? state.token : null
}

let started = false

export async function verifySession(): Promise<SessionState> {
  if (!inTelegram || !tg?.initData) {
    set({ status: 'outside' })
    return state
  }
  set({ status: 'checking' })
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 10_000)
  try {
    const r = await fetch(AUTH_URL, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', ...(PUBLISHABLE_KEY ? { apikey: PUBLISHABLE_KEY } : {}) },
      body: JSON.stringify({ initData: tg.initData }),
    })
    const body = (await r.json().catch(() => ({}))) as {
      user?: VerifiedUser
      token?: string
      expiresAt?: number
      error?: string
    }
    if (r.ok && body.user && body.token && body.expiresAt) {
      set({ status: 'verified', user: body.user, token: body.token, expiresAt: body.expiresAt })
      // Refresh a minute before the token runs out, while the app stays open.
      const ms = body.expiresAt * 1000 - Date.now() - 60_000
      if (ms > 0) setTimeout(() => void verifySession(), ms)
    } else if (r.status === 401) {
      set({ status: 'rejected', reason: body.error ?? 'rejected' })
    } else {
      set({ status: 'unavailable' })
    }
  } catch {
    set({ status: 'unavailable' })
  } finally {
    clearTimeout(timer)
  }
  return state
}

/** Called once from main.tsx. */
export function startSession() {
  if (started) return
  started = true
  void verifySession()
}
