/**
 * Server-side check of Telegram Mini App `initData`.
 *
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 *   secret_key = HMAC_SHA256(key = "WebAppData", message = <bot token>)
 *   hash       = hex(HMAC_SHA256(key = secret_key, message = data_check_string))
 * where data_check_string is every received field except `hash`, as `key=value`, sorted by key,
 * joined with "\n". Values are the URL-decoded ones.
 *
 * Pure Web Crypto: the same file runs in the Supabase Edge runtime (Deno) and in Node tests.
 */

export interface TelegramUser {
  id: number
  first_name: string
  last_name?: string
  username?: string
  language_code?: string
  is_premium?: boolean
  photo_url?: string
}

export type InitDataResult =
  | { ok: true; user: TelegramUser; authDate: number; startParam: string | null }
  | { ok: false; reason: 'missing' | 'malformed' | 'bad_hash' | 'expired' | 'no_user' }

const enc = new TextEncoder()

async function hmac(key: Uint8Array, message: string): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(message)))
}

function toHex(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += b.toString(16).padStart(2, '0')
  return s
}

/** Constant-time compare of two hex strings. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export function dataCheckString(params: URLSearchParams): string {
  return [...params.entries()]
    .filter(([k]) => k !== 'hash')
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n')
}

export async function signInitData(params: URLSearchParams, botToken: string): Promise<string> {
  const secret = await hmac(enc.encode('WebAppData'), botToken)
  return toHex(await hmac(secret, dataCheckString(params)))
}

/**
 * Verify `initData` as sent by `Telegram.WebApp.initData`.
 * `maxAgeSeconds` bounds how old `auth_date` may be (default 24 h); `now` is in seconds.
 */
export async function verifyInitData(
  initData: string | null | undefined,
  botToken: string,
  opts: { maxAgeSeconds?: number; now?: number } = {},
): Promise<InitDataResult> {
  if (!initData || typeof initData !== 'string') return { ok: false, reason: 'missing' }
  if (initData.length > 8192) return { ok: false, reason: 'malformed' }
  let params: URLSearchParams
  try {
    params = new URLSearchParams(initData)
  } catch {
    return { ok: false, reason: 'malformed' }
  }
  const hash = params.get('hash')
  const authDate = Number(params.get('auth_date'))
  if (!hash || !/^[0-9a-f]{64}$/.test(hash) || !Number.isFinite(authDate) || authDate <= 0) {
    return { ok: false, reason: 'malformed' }
  }

  const expected = await signInitData(params, botToken)
  if (!safeEqual(expected, hash)) return { ok: false, reason: 'bad_hash' }

  const now = opts.now ?? Math.floor(Date.now() / 1000)
  const maxAge = opts.maxAgeSeconds ?? 24 * 60 * 60
  // A little leeway for clock skew on dates in the future.
  if (now - authDate > maxAge || authDate - now > 300) return { ok: false, reason: 'expired' }

  let user: TelegramUser | null = null
  try {
    const raw = params.get('user')
    user = raw ? (JSON.parse(raw) as TelegramUser) : null
  } catch {
    return { ok: false, reason: 'malformed' }
  }
  if (!user || typeof user.id !== 'number') return { ok: false, reason: 'no_user' }

  return { ok: true, user, authDate, startParam: params.get('start_param') }
}

// ── session token ─────────────────────────────────────────────────────────────────────────────────
// A compact HS256 JWT, signed with TG_SESSION_SECRET, that later endpoints can accept instead of
// re-checking initData on every call. It is not a Supabase auth token and grants no database access.

function b64url(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function b64urlDecode(s: string): Uint8Array {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4))
  return Uint8Array.from(b, (c) => c.charCodeAt(0))
}

export interface SessionClaims {
  sub: string // "tg:<telegram user id>"
  tg_id: number
  iat: number
  exp: number
  aud: 'paywiki-telegram'
}

export async function signSession(
  user: TelegramUser,
  secret: string,
  opts: { ttlSeconds?: number; now?: number } = {},
): Promise<{ token: string; claims: SessionClaims }> {
  const iat = opts.now ?? Math.floor(Date.now() / 1000)
  const claims: SessionClaims = {
    sub: `tg:${user.id}`,
    tg_id: user.id,
    iat,
    exp: iat + (opts.ttlSeconds ?? 60 * 60),
    aud: 'paywiki-telegram',
  }
  const head = b64url(enc.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })))
  const body = b64url(enc.encode(JSON.stringify(claims)))
  const sig = b64url(await hmac(enc.encode(secret), `${head}.${body}`))
  return { token: `${head}.${body}.${sig}`, claims }
}

export async function verifySession(token: string, secret: string, now = Math.floor(Date.now() / 1000)): Promise<SessionClaims | null> {
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const [head, body, sig] = parts
  const expected = b64url(await hmac(enc.encode(secret), `${head}.${body}`))
  if (!safeEqual(expected, sig)) return null
  try {
    const claims = JSON.parse(new TextDecoder().decode(b64urlDecode(body))) as SessionClaims
    if (claims.aud !== 'paywiki-telegram' || typeof claims.exp !== 'number' || claims.exp < now) return null
    return claims
  } catch {
    return null
  }
}
