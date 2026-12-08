import { countdown, cx } from '@/lib/format'
import type { CalendarEvent } from '@/lib/types'
import { haptic } from '@/tg/telegram'
import { chipsOf, daysUntil, displayEventDescription, displayEventTitle, formatAgendaDate, isKeyDate } from './lib'

export function DateBlock({ event, past }: { event: CalendarEvent; past?: boolean }) {
  const { day, monthYear, isSpan, isTba, label } = formatAgendaDate(event)
  return (
    <div
      className={cx(
        'flex min-h-[3.5rem] w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-[3px] border px-1 py-2.5',
        past ? 'border-border/70 bg-transparent text-muted-foreground' : 'border-border bg-background',
      )}
    >
      {isTba ? (
        <span className={cx('text-center text-[12px] font-semibold tracking-[-0.02em] leading-tight', past ? 'text-muted-foreground' : 'text-foreground')}>{label}</span>
      ) : (
        <>
          <span className={cx('whitespace-nowrap font-semibold tracking-[-0.02em] leading-none tabular-nums', isSpan ? 'text-[14px]' : 'text-[19px]', past ? 'text-muted-foreground' : 'text-foreground')}>
            {day}
          </span>
          <span className="text-center font-mono text-[10.5px] uppercase leading-tight tracking-[0.08em] text-muted-foreground">{monthYear}</span>
        </>
      )}
    </div>
  )
}

export function Badge({ children, accent }: { children: React.ReactNode; accent?: boolean }) {
  return (
    <span
      className={cx(
        'rounded-[2px] border px-1.5 py-0.5 font-mono text-meta tracking-[0.08em] uppercase',
        accent ? 'border-accent/40 text-accent' : 'border-border text-foreground/70',
      )}
    >
      {children}
    </span>
  )
}

export function TopicChips({ chips }: { chips: string[] }) {
  if (!chips.length) return null
  return (
    <div className="flex flex-wrap gap-1.5 pt-0.5">
      {chips.map((c) => (
        <span key={c} className="rounded-[2px] bg-muted px-2 py-0.5 font-mono text-meta text-muted-foreground">
          {c}
        </span>
      ))}
    </div>
  )
}

/** The badges that head a row and the event sheet: format or key-date type, invitation, date caveat. */
export function EventBadges({ event }: { event: CalendarEvent }) {
  return (
    <>
      <Badge>{isKeyDate(event) ? event.keyDateType : event.format}</Badge>
      {event.invitationOnly && <Badge>Invitation only</Badge>}
      {event.caveat && <Badge accent>{event.caveat}</Badge>}
    </>
  )
}

/** One agenda row. The whole row opens the event sheet. */
export function AgendaRow({ event, now, onOpen }: { event: CalendarEvent; now: Date; onOpen: (id: string) => void }) {
  const keyDate = isKeyDate(event)
  const past = daysUntil(event.endDate ?? event.date, now) < 0
  const description = keyDate ? displayEventDescription(event.description) : ''
  return (
    <li className={cx('border-t border-border/80', past && 'opacity-55')}>
      <button
        type="button"
        onClick={() => {
          haptic.tap()
          onOpen(event.id)
        }}
        className="press -mx-1 grid w-[calc(100%+0.5rem)] grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-3.5 px-1 py-4 text-left"
      >
        <DateBlock event={event} past={past} />
        <div className="min-w-0 space-y-1.5 pt-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <EventBadges event={event} />
            <span className={cx('font-mono text-meta', past ? 'text-muted-foreground' : 'text-accent')}>{countdown(event.date, now)}</span>
          </div>
          <h2 className="text-[15.5px] font-semibold tracking-[-0.02em] leading-snug">{displayEventTitle(event.title)}</h2>
          {keyDate ? (
            event.place && <p className="text-[13px] leading-relaxed text-muted-foreground">{event.place}</p>
          ) : (
            <p className="text-[13px] leading-relaxed text-muted-foreground line-clamp-2">{event.place || 'Venue TBA'}</p>
          )}
          {description && <p className="text-[13px] leading-relaxed text-muted-foreground line-clamp-2">{description}</p>}
          {event.capacity ? <p className="font-mono text-meta text-muted-foreground">Capped at {event.capacity}</p> : null}
          <TopicChips chips={chipsOf(event)} />
          {!keyDate && event.price ? <p className="pt-0.5 text-[13px] font-semibold">{event.price}</p> : null}
        </div>
      </button>
    </li>
  )
}
