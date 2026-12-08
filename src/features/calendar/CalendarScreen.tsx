import { Fragment, useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useData } from '@/lib/data'
import { cx } from '@/lib/format'
import type { CalendarEvent } from '@/lib/types'
import { haptic } from '@/tg/telegram'
import { ActiveFilters, Button, FacetSheet, FilterButton, MonoLabel, Page, PageHeader, Segmented, countActive, type Facet, type FacetValues } from '@/ui'
import {
  EVENT_ADMISSIONS,
  EVENT_FORMATS,
  EVENT_REGIONS,
  KEY_DATE_PASSED_WINDOW_DAYS,
  KEY_DATE_TYPES,
  STREAM_INTRO,
  buildIcsFeed,
  daysUntil,
  formatTodayLine,
  isKeyDate,
  monthKey,
  monthLabel,
  withinHorizon,
  type CalendarStream,
} from './lib'
import { EventSheet } from './EventSheet'
import { useIcs } from './ics'
import { AgendaRow } from './parts'

const FACET_KEYS = ['type', 'format', 'admission', 'topic', 'scope', 'region'] as const

function tally<T>(items: T[], keys: (item: T) => (string | null | undefined)[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const it of items) for (const k of keys(it)) if (k) out.set(k, (out.get(k) ?? 0) + 1)
  return out
}

export default function CalendarScreen() {
  const events = useData('events')
  const [params, setParams] = useSearchParams()
  const [now] = useState(() => new Date())
  const [sheet, setSheet] = useState(false)
  const ics = useIcs()

  const opened = useMemo(() => {
    const id = params.get('event')
    return id ? (events.find((e) => e.id === id) ?? null) : null
  }, [params, events])

  // A link to an event opens its own stream when the URL does not name one.
  const streamParam = params.get('stream')
  const stream: CalendarStream = streamParam === 'key_dates' || streamParam === 'events' ? streamParam : opened && isKeyDate(opened) ? 'key_dates' : 'events'
  const horizonMonths = stream === 'key_dates' ? 24 : 12
  const showBeyond = params.get('beyond') === '1'
  const showPast = params.get('past') === '1'
  const month = params.get('month')
  const year = now.getUTCFullYear()

  const patch = useCallback(
    (changes: Record<string, string | null>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [k, v] of Object.entries(changes)) {
            if (v == null || v === '') next.delete(k)
            else next.set(k, v)
          }
          return next
        },
        { replace: true, preventScrollReset: true },
      )
    },
    [setParams],
  )

  const values = useMemo(() => {
    const out: FacetValues = {}
    for (const k of FACET_KEYS) {
      const raw = params.get(k)
      if (raw) out[k] = raw.split(',').filter(Boolean)
    }
    return out
  }, [params])

  const setValues = (next: FacetValues) => {
    const changes: Record<string, string | null> = {}
    for (const k of FACET_KEYS) changes[k] = next[k]?.length ? next[k].join(',') : null
    patch(changes)
  }

  // Switching stream starts clean, as on the site: each stream has its own filters.
  const chooseStream = (next: CalendarStream) => {
    const changes: Record<string, string | null> = { stream: next === 'events' ? null : next, month: null, beyond: null, past: null }
    for (const k of FACET_KEYS) changes[k] = null
    patch(changes)
  }

  const { keyDates, attendable } = useMemo(() => {
    const asc = (a: CalendarEvent, b: CalendarEvent) => new Date(a.date).getTime() - new Date(b.date).getTime()
    return { keyDates: events.filter(isKeyDate).sort(asc), attendable: events.filter((e) => !isKeyDate(e)).sort(asc) }
  }, [events])
  const pool = stream === 'key_dates' ? keyDates : attendable

  const facets = useMemo<Facet[]>(() => {
    const region: Facet = { key: 'region', label: 'Region', options: EVENT_REGIONS.map((r) => ({ value: r.value, label: r.label })) }
    if (stream === 'key_dates') {
      const types = tally(keyDates, (e) => [e.keyDateType])
      return [{ key: 'type', label: 'Type', single: true, options: KEY_DATE_TYPES.map((t) => ({ value: t, label: t, count: types.get(t) ?? 0 })) }, region]
    }
    const formats = tally(attendable, (e) => [e.format])
    const admissions = tally(attendable, (e) => [e.admission])
    const scopes = tally(attendable, (e) => [e.scope])
    const topics = [...tally(attendable, (e) => e.topics.slice(0, 4))].sort((a, b) => b[1] - a[1]).slice(0, 10)
    return [
      { key: 'format', label: 'Format', single: true, options: EVENT_FORMATS.map((f) => ({ value: f, label: f, count: formats.get(f) ?? 0 })) },
      { key: 'admission', label: 'Admission', single: true, options: EVENT_ADMISSIONS.map((a) => ({ value: a, label: a, count: admissions.get(a) ?? 0 })) },
      { key: 'topic', label: 'Topic', single: true, options: topics.map(([value, count]) => ({ value, label: value, count })) },
      {
        key: 'scope',
        label: 'Scope',
        single: true,
        options: [
          { value: 'international', label: 'International', count: scopes.get('international') ?? 0 },
          { value: 'local', label: 'Local', count: scopes.get('local') ?? 0 },
        ],
      },
      region,
    ]
  }, [stream, keyDates, attendable])

  const scoped = useMemo(() => {
    const one = (k: string) => values[k]?.[0]
    const regions = values.region ?? []
    return pool.filter((e) => {
      const delta = daysUntil(e.endDate ?? e.date, now)
      const past = delta < 0
      if (stream === 'events') {
        // Past events are off the agenda unless the reader asks for them.
        if (past && !showPast) return false
        if (!past && !showBeyond && daysUntil(e.date, now) > 0 && !withinHorizon(e.date, now, horizonMonths)) return false
        if (one('format') && e.format !== one('format')) return false
        if (one('admission') && e.admission !== one('admission')) return false
        if (one('topic') && !e.topics.slice(0, 4).includes(one('topic')!)) return false
        if (one('scope') && e.scope !== one('scope')) return false
      } else {
        // Key dates stay listed for 30 days after the date with a Passed label.
        if (past && !showPast && delta < -KEY_DATE_PASSED_WINDOW_DAYS) return false
        if (!past && !showBeyond && !withinHorizon(e.date, now, horizonMonths, true)) return false
        if (one('type') && e.keyDateType !== one('type')) return false
      }
      if (regions.length > 0) {
        const globalKeyDate = e.region === 'global' && isKeyDate(e)
        if (!globalKeyDate && (!e.region || !regions.includes(e.region))) return false
      }
      return true
    })
  }, [pool, stream, values, now, showPast, showBeyond, horizonMonths])

  const months = useMemo(() => [...tally(scoped, (e) => [monthKey(e.date)])].sort((a, b) => a[0].localeCompare(b[0])), [scoped])
  const filtered = useMemo(() => (month ? scoped.filter((e) => monthKey(e.date) === month) : scoped), [scoped, month])

  const { pastRows, futureRows } = useMemo(() => {
    const past: CalendarEvent[] = []
    const future: CalendarEvent[] = []
    for (const e of filtered) (daysUntil(e.endDate ?? e.date, now) < 0 ? past : future).push(e)
    return { pastRows: past, futureRows: future }
  }, [filtered, now])

  const shownCount = pastRows.length + futureRows.length

  // The chosen month sits with the other active filters as a removable chip.
  const chipFacets = useMemo<Facet[]>(() => [{ key: 'month', label: 'Month', options: month ? [{ value: month, label: monthLabel(month, true) }] : [] }, ...facets], [facets, month])
  const chipValues = useMemo<FacetValues>(() => (month ? { month: [month], ...values } : values), [values, month])
  const setChipValues = (next: FacetValues) => {
    const changes: Record<string, string | null> = { month: next.month?.[0] ?? null }
    for (const k of FACET_KEYS) changes[k] = next[k]?.length ? next[k].join(',') : null
    patch(changes)
  }
  const showToday = stream === 'key_dates' || pastRows.length > 0

  const subscribe = () => {
    const list = stream === 'key_dates' ? [...pastRows, ...futureRows] : futureRows
    void ics.send({ filename: `pay-wiki-${stream}.ics`, body: buildIcsFeed(list.length > 0 ? list : filtered) })
  }

  const openEvent = (id: string) => patch({ event: id })

  // Month headings run through the Today line: a month already headed above it is not headed again.
  const renderRows = (rows: CalendarEvent[], after = '') => {
    let last = after
    return rows.map((e) => {
      const key = monthKey(e.date)
      const heading = key !== last
      last = key
      return (
        <Fragment key={e.id}>
          {heading && (
            <li className="list-none pt-5 pb-2">
              <MonoLabel>{monthLabel(key, true)}</MonoLabel>
            </li>
          )}
          <AgendaRow event={e} now={now} onOpen={openEvent} />
        </Fragment>
      )
    })
  }

  return (
    <Page>
      <PageHeader title="Calendar">
        <div className="space-y-3 pt-1">
          <Segmented
            ariaLabel="Stream"
            full
            value={stream}
            onChange={chooseStream}
            options={[
              { value: 'events', label: 'Events' },
              { value: 'key_dates', label: 'Key dates' },
            ]}
          />
          <p className="font-serif text-[17px] leading-[1.45] text-foreground/80 text-pretty">{STREAM_INTRO[stream]}</p>
          <div className="flex items-stretch gap-2">
            <div className="flex items-center rounded-[3px] border border-border px-3 text-[13px] text-foreground/80 whitespace-nowrap">
              Next {horizonMonths} months
            </div>
            <Button variant="primary" className="flex-1" onClick={subscribe}>
              Subscribe (.ics)
            </Button>
          </div>
        </div>
      </PageHeader>

      {months.length > 0 && (
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-3 no-scrollbar" role="group" aria-label="Month">
          {months.map(([key, count]) => {
            const on = month === key
            return (
              <button
                key={key}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  haptic.select()
                  patch({ month: on ? null : key })
                }}
                className={cx('flex min-h-[44px] w-[58px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-[2px] border', on ? 'border-accent bg-accent/10' : 'border-border bg-background')}
              >
                <span className="font-mono text-meta text-foreground/70">{monthLabel(key)}</span>
                <span className="font-mono text-meta text-accent">{count}</span>
              </button>
            )
          })}
        </div>
      )}

      <div className="sticky z-30 -mx-4 space-y-2.5 border-y border-border bg-background/95 px-4 py-2.5 backdrop-blur-sm" style={{ top: 'calc(var(--header-h) + var(--safe-top))' }}>
        <div className="flex items-center justify-between gap-3">
          <FilterButton active={countActive(values)} onClick={() => setSheet(true)} />
          <p className="font-mono text-meta tabular-nums text-muted-foreground">
            {shownCount} of {pool.length} {stream === 'key_dates' ? 'dates' : 'events'}
          </p>
        </div>
        <ActiveFilters facets={chipFacets} values={chipValues} onChange={setChipValues} />
      </div>

      {shownCount === 0 ? (
        <p className="py-10 font-mono text-[14px] text-muted-foreground">Nothing in this stream yet.</p>
      ) : (
        <ul>
          {renderRows(pastRows)}
          {showToday && (
            <li className="flex list-none items-center gap-3.5 py-3.5">
              <span className="font-mono text-meta tracking-[0.12em] uppercase text-accent whitespace-nowrap">{formatTodayLine(now)}</span>
              <span className="h-px flex-1 bg-accent/40" />
            </li>
          )}
          {renderRows(futureRows, pastRows.length ? monthKey(pastRows[pastRows.length - 1].date) : '')}
        </ul>
      )}

      <div className="mt-2 space-y-3 border-t border-border pt-5">
        <div className="flex flex-wrap gap-2">
          <Button variant="ink" onClick={() => patch({ beyond: showBeyond ? null : '1' })}>
            {showBeyond ? `Next ${horizonMonths} months only` : `Show ${year + 1} onward`}
          </Button>
          <Button variant="ink" onClick={() => patch({ past: showPast ? null : '1' })}>
            {showPast ? 'Hide past' : 'Show past'}
          </Button>
        </div>
        <p className="font-mono text-meta text-muted-foreground">Sorted by date · soonest first</p>
      </div>

      <FacetSheet open={sheet} onClose={() => setSheet(false)} facets={facets} values={values} onChange={setValues} resultCount={shownCount} noun={stream === 'key_dates' ? 'dates' : 'events'} />
      <EventSheet event={opened} now={now} onClose={() => patch({ event: null })} onIcs={(file) => void ics.send(file)} />
      {ics.fallback}
    </Page>
  )
}
