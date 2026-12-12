/**
 * POST /functions/v1/telegram-auth   body: { "initData": "<Telegram.WebApp.initData>" }
 *
 * Verifies the Mini App sign-in on the server and answers with the verified Telegram user and a
 * one-hour session token. Reads and writes no table.
 *
 * Secrets (supabase secrets set …):
 *   TELEGRAM_BOT_TOKEN   token of the bot that opens the Mini App (BotFather)
 *   TG_SESSION_SECRET    random string, at least 32 characters, signs the session token
 *   TG_ALLOWED_ORIGINS   optional, comma-separated origins allowed by CORS (default: any)
 *
 * Deploy without the gateway JWT check, since the caller has no Supabase session:
 *   supabase functions deploy telegram-auth --no-verify-jwt --project-ref leogifisvllxdauikfjg
 */
import { signSession, verifyInitData } from '../_shared/telegramInitData.ts'

const BOT_TOKEN = Deno.env.get('TELEGRAM_BOT_TOKEN') ?? ''
const SESSION_SECRET = Deno.env.get('TG_SESSION_SECRET') ?? ''
const ALLOWED = (Deno.env.get('TG_ALLOWED_ORIGINS') ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

function cors(origin: string | null): Record<string, string> {
  const allow = ALLOWED.length === 0 ? '*' : origin && ALLOWED.includes(origin) ? origin : ALLOWED[0]
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type, apikey, authorization, x-client-info',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}

function json(status: number, body: unknown, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors(origin) },
  })
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin')
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) })
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' }, origin)
  if (!BOT_TOKEN || SESSION_SECRET.length < 32) {
    console.error('telegram-auth: TELEGRAM_BOT_TOKEN or TG_SESSION_SECRET is not set')
    return json(503, { error: 'not_configured' }, origin)
  }

  let initData: unknown
  try {
    initData = (await req.json())?.initData
  } catch {
    return json(400, { error: 'bad_request' }, origin)
  }

  const result = await verifyInitData(typeof initData === 'string' ? initData : null, BOT_TOKEN)
  if (!result.ok) return json(401, { error: result.reason }, origin)

  const { token, claims } = await signSession(result.user, SESSION_SECRET)
  const u = result.user
  return json(
    200,
    {
      user: {
        id: u.id,
        firstName: u.first_name,
        lastName: u.last_name ?? null,
        username: u.username ?? null,
        languageCode: u.language_code ?? null,
        isPremium: u.is_premium === true,
      },
      authDate: result.authDate,
      token,
      expiresAt: claims.exp,
    },
    origin,
  )
})
