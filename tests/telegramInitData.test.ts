import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { test } from 'node:test'
import { signSession, verifyInitData, verifySession } from '../supabase/functions/_shared/telegramInitData.ts'

const BOT = '123456:TEST-token-not-real'
const NOW = 1_765_000_000

/** Independent reference: Telegram's documented algorithm with node:crypto. */
function sign(fields: Record<string, string>, bot = BOT): string {
  const dcs = Object.keys(fields).sort().map((k) => `${k}=${fields[k]}`).join('\n')
  const secret = createHmac('sha256', 'WebAppData').update(bot).digest()
  const hash = createHmac('sha256', secret).update(dcs).digest('hex')
  return new URLSearchParams({ ...fields, hash }).toString()
}

const user = JSON.stringify({ id: 42, first_name: 'Ada', username: 'ada', language_code: 'en' })
const fields = { auth_date: String(NOW - 60), query_id: 'AAE', user, start_param: 'L21ldGhvZHM' }

test('accepts genuine initData', async () => {
  const r = await verifyInitData(sign(fields), BOT, { now: NOW })
  assert.equal(r.ok, true)
  if (r.ok) {
    assert.equal(r.user.id, 42)
    assert.equal(r.user.username, 'ada')
    assert.equal(r.startParam, 'L21ldGhvZHM')
  }
})

test('refuses a changed field', async () => {
  const forged = sign(fields).replace('%22id%22%3A42', '%22id%22%3A43')
  assert.notEqual(forged, sign(fields))
  assert.deepEqual(await verifyInitData(forged, BOT, { now: NOW }), { ok: false, reason: 'bad_hash' })
})

test('refuses data signed with another bot token', async () => {
  assert.deepEqual(await verifyInitData(sign(fields, '999:other'), BOT, { now: NOW }), { ok: false, reason: 'bad_hash' })
})

test('refuses data older than 24 hours', async () => {
  const old = sign({ ...fields, auth_date: String(NOW - 86_401) })
  assert.deepEqual(await verifyInitData(old, BOT, { now: NOW }), { ok: false, reason: 'expired' })
})

test('refuses missing or malformed input', async () => {
  assert.deepEqual(await verifyInitData('', BOT), { ok: false, reason: 'missing' })
  assert.deepEqual(await verifyInitData('user=x&auth_date=1', BOT), { ok: false, reason: 'malformed' })
  const noUser = sign({ auth_date: String(NOW), query_id: 'AAE' })
  assert.deepEqual(await verifyInitData(noUser, BOT, { now: NOW }), { ok: false, reason: 'no_user' })
})

test('session token round-trips and expires', async () => {
  const secret = 'x'.repeat(40)
  const { token, claims } = await signSession({ id: 42, first_name: 'Ada' }, secret, { now: NOW, ttlSeconds: 3600 })
  assert.equal(claims.sub, 'tg:42')
  assert.equal((await verifySession(token, secret, NOW + 10))?.tg_id, 42)
  assert.equal(await verifySession(token, secret, NOW + 3601), null)
  assert.equal(await verifySession(token, 'y'.repeat(40), NOW + 10), null)
  const [h, , s] = token.split('.')
  const body = Buffer.from(JSON.stringify({ ...claims, tg_id: 1 })).toString('base64url')
  assert.equal(await verifySession(`${h}.${body}.${s}`, secret, NOW + 10), null)
})
