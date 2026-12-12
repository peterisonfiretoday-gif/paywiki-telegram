/**
 * Where live data comes from. Production only: the project ref is fixed here so a build can never
 * point at the test project by mistake. The publishable key is public by design (RLS is the guard).
 */
export const PRODUCTION_REF = 'leogifisvllxdauikfjg'
export const SUPABASE_URL = `https://${PRODUCTION_REF}.supabase.co`

const env = (typeof import.meta !== 'undefined' && (import.meta as { env?: Record<string, string | undefined> }).env) || {}

/** sb_publishable_… key. Empty means the app stays on the bundled snapshot. */
export const PUBLISHABLE_KEY: string = (env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim()

/** Set VITE_LIVE_DATA=off to force the snapshot even with a key (QA, offline demos). */
export const LIVE_ENABLED = PUBLISHABLE_KEY.startsWith('sb_publishable_') && env.VITE_LIVE_DATA !== 'off'

/** Edge Function that verifies Telegram initData. */
export const AUTH_URL = `${SUPABASE_URL}/functions/v1/telegram-auth`

/** Where icons that are not bundled in the app are served from. */
export const SITE_ORIGIN = 'https://pay.wiki'
