/** Calendar rules copied from the site's lib/calendarStreams.ts. */
import type { CalendarEvent } from '@/lib/types'

export type CalendarStream = 'events' | 'key_dates'

export const KEY_DATE_TYPES = ['Deadline', 'Effective', 'Scheme', 'Withdrawal'] as const
export const EVENT_FORMATS = ['In person', 'Hybrid', 'Online'] as const
export const EVENT_ADMISSIONS = ['Free', 'Paid', 'Invitation only'] as const
export const EVENT_REGIONS: { value: string; label: string }[] = [
  { value: 'north_america', label: 'North America' },
  { value: 'latin_america', label: 'Latin America' },
  { value: 'europe', label: 'Europe' },
  { value: 'mena', label: 'Middle East & North Africa' },
  { value: 'sub_saharan_africa', label: 'Sub-Saharan Africa' },
  { value: 'asia_pacific', label: 'Asia-Pacific' },
  { value: 'oceania', label: 'Oceania' },
  { value: 'global', label: 'Global' },
]
export const KEY_DATE_PASSED_WINDOW_DAYS = 30

export const STREAM_INTRO: Record<CalendarStream, string> = {
  events: 'Conferences, developer days and industry meetings a reader can attend. Third-party events, listed with venue, format and admission — never endorsed.',
  key_dates: 'Dates a merchant must act on — scheme migrations, regulatory deadlines, withdrawals. Each one bound to the entries it changes.',
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export const isKeyDate = (e: CalendarEvent) => e.stream === 'key_date'

export function displayEventTitle(title: string): string {
  return title.replace(/\s*\(dates TBA\)\s*$/i, '').trim()
}

export function displayEventDescription(description: string | null): string {
  return (description ?? '')
    .replace(/^Dates shown provisionally[^.]*\.\s*/i, '')
    .replace(/^Dates shown provisionally[^\n]*\n+/i, '')
    .trim()
}

/** Chips under a row: audience topics for events, region + audience for key dates. */
export function chipsOf(e: CalendarEvent): string[] {
  if (isKeyDate(e)) return (e.bindChips ?? []).map((b) => (typeof b === 'string' ? b : b.label)).filter(Boolean)
  return e.topics.slice(0, 4)
}

function parts(iso: string) {
  const d = new Date(iso)
  return { year: d.getUTCFullYear(), month: d.getUTCMonth(), day: d.getUTCDate() }
}

export function utcDateKey(iso: string): string {
  const { year, month, day } = parts(iso)
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** "2027-02" for month grouping and the month strip. */
export const monthKey = (iso: string) => utcDateKey(iso).slice(0, 7)

export function monthLabel(key: string, long = false): string {
  const [y, m] = key.split('-').map(Number)
  return long ? `${MONTHS_LONG[m - 1]} ${y}` : `${MONTHS_SHORT[m - 1]} ${String(y).slice(-2)}`
}

/** The date block and the long date label: "25–26 May 2026", "30 Nov – 2 Dec 2026", or the month for TBA dates. */
export function formatAgendaDate(e: CalendarEvent): { day: string; monthYear: string; isSpan: boolean; label: string; isTba: boolean } {
  const s = parts(e.date)
  if (e.dateStatus === 'tba') {
    return { day: '', monthYear: `${MONTHS_SHORT[s.month]} ${s.year}`.toUpperCase(), isSpan: false, label: `${MONTHS_LONG[s.month]} ${s.year}`, isTba: true }
  }
  const monthYear = `${MONTHS_SHORT[s.month]} ${s.year}`.toUpperCase()
  const single = { day: String(s.day), monthYear, isSpan: false, label: `${s.day} ${MONTHS_SHORT[s.month]} ${s.year}`, isTba: false }
  if (!e.endDate || Number.isNaN(new Date(e.endDate).getTime()) || utcDateKey(e.date) === utcDateKey(e.endDate)) return single
  const n = parts(e.endDate)
  if (s.year === n.year && s.month === n.month) {
    return { day: `${s.day}–${n.day}`, monthYear, isSpan: true, label: `${s.day}–${n.day} ${MONTHS_SHORT[s.month]} ${s.year}`, isTba: false }
  }
  return {
    day: `${s.day}–${n.day}`,
    monthYear: `${MONTHS_SHORT[s.month]}–${MONTHS_SHORT[n.month]} ${n.year}`.toUpperCase(),
    isSpan: true,
    label: `${s.day} ${MONTHS_SHORT[s.month]} – ${n.day} ${MONTHS_SHORT[n.month]} ${n.year}`,
    isTba: false,
  }
}

export function daysUntil(iso: string, from = new Date()): number {
  const target = new Date(iso)
  if (Number.isNaN(target.getTime())) return 0
  const start = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate())
  const end = Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), target.getUTCDate())
  return Math.round((end - start) / 86400000)
}

export function formatTodayLine(from = new Date()): string {
  return `Today · ${from.getUTCDate()} ${MONTHS_SHORT[from.getUTCMonth()]} ${from.getUTCFullYear()}`
}

export function withinHorizon(iso: string, from: Date, monthsAhead: number, allowPast = false): boolean {
  const t = new Date(iso)
  if (Number.isNaN(t.getTime())) return false
  const end = new Date(from)
  end.setUTCMonth(end.getUTCMonth() + monthsAhead)
  if (t > end) return false
  if (!allowPast && t < from) return false
  return true
}

// ── iCalendar (RFC 5545) ─────────────────────────────────────────────────────────────────────────

function icsDateValue(iso: string): string {
  return utcDateKey(iso).replace(/-/g, '')
}

function icsExclusiveEnd(iso: string): string {
  const date = new Date(iso)
  date.setUTCDate(date.getUTCDate() + 1)
  return icsDateValue(date.toISOString())
}

/**
 * RFC 5545 TEXT value: backslash, semicolon and comma are escaped, every line break becomes `\n`
 * and other control characters are dropped, so no text can start a new property line.
 */
export function icsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')
}

/** Content lines longer than 75 octets are folded with CRLF + space. */
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line)
  if (bytes.length <= 75) return line
  const out: string[] = []
  let current = ''
  let size = 0
  for (const ch of line) {
    const len = new TextEncoder().encode(ch).length
    if (size + len > (out.length ? 74 : 75)) {
      out.push(current)
      current = ''
      size = 0
    }
    current += ch
    size += len
  }
  if (current) out.push(current)
  return out.join('\r\n ')
}

function icsStamp(): string {
  return new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

function vevent(e: CalendarEvent, stamp: string): string[] {
  const base = displayEventTitle(e.title || 'pay.wiki event')
  const summary = icsText(e.dateStatus === 'provisional' ? `[Provisional] ${base}` : base)
  const lines = [
    'BEGIN:VEVENT',
    `UID:${e.id}@pay.wiki`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${icsDateValue(e.date)}`,
    `DTEND;VALUE=DATE:${icsExclusiveEnd(e.endDate || e.date)}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${icsText(displayEventDescription(e.description).slice(0, 400))}`,
  ]
  if (e.place) lines.push(`LOCATION:${icsText(e.place)}`)
  if (e.registrationUrl && /^https?:\/\//.test(e.registrationUrl)) lines.push(`URL:${e.registrationUrl}`)
  lines.push('END:VEVENT')
  return lines
}

function wrap(blocks: string[]): string {
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//pay.wiki//calendar//EN', 'CALSCALE:GREGORIAN', ...blocks, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n'
}

/** One event as a calendar file. Null while the dates are not announced. */
export function buildIcsEvent(e: CalendarEvent): string | null {
  if (e.dateStatus === 'tba') return null
  return wrap(vevent(e, icsStamp()))
}

export function buildIcsFeed(events: CalendarEvent[]): string {
  const stamp = icsStamp()
  return wrap(events.filter((e) => e.dateStatus !== 'tba').flatMap((e) => vevent(e, stamp)))
}

/** A prefilled "new event" link, for clients that cannot take a file. */
export function googleCalendarUrl(e: CalendarEvent): string | null {
  if (e.dateStatus === 'tba') return null
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: displayEventTitle(e.title),
    dates: `${icsDateValue(e.date)}/${icsExclusiveEnd(e.endDate || e.date)}`,
    details: displayEventDescription(e.description).slice(0, 400),
  })
  if (e.place) q.set('location', e.place)
  return `https://calendar.google.com/calendar/render?${q.toString()}`
}
