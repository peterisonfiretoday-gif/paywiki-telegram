import { countdown } from '@/lib/format'
import type { CalendarEvent } from '@/lib/types'
import { openExternal } from '@/tg/telegram'
import { Button, KeyValue, Note, Sheet } from '@/ui'
import { buildIcsEvent, chipsOf, daysUntil, displayEventDescription, displayEventTitle, formatAgendaDate, googleCalendarUrl, isKeyDate } from './lib'
import type { IcsFile } from './ics'
import { EventBadges, TopicChips } from './parts'

/** Everything the site prints for one calendar entry, plus its two actions, in a bottom sheet. */
export function EventSheet({ event, now, onClose, onIcs }: { event: CalendarEvent | null; now: Date; onClose: () => void; onIcs: (file: IcsFile) => void }) {
  if (!event) return <Sheet open={false} onClose={onClose}>{null}</Sheet>
  const keyDate = isKeyDate(event)
  const date = formatAgendaDate(event)
  const past = daysUntil(event.endDate ?? event.date, now) < 0
  const description = displayEventDescription(event.description)
  const ics = buildIcsEvent(event)
  const siteLabel = keyDate ? 'Source' : event.invitationOnly ? 'Organiser site' : 'Site'
  const chips = chipsOf(event)

  return (
    <Sheet
      open
      onClose={onClose}
      title={keyDate ? 'Key date' : 'Event'}
      footer={
        ics || event.registrationUrl ? (
          <div className="flex gap-2">
            {event.registrationUrl && (
              <Button variant={ics ? 'ink' : 'primary'} size="lg" className="flex-1" onClick={() => openExternal(event.registrationUrl!)}>
                {siteLabel} <span aria-hidden>↗</span>
              </Button>
            )}
            {ics && (
              <Button variant="primary" size="lg" className="flex-[1.6]" onClick={() => onIcs({ filename: `${event.id}.ics`, body: ics, googleUrl: googleCalendarUrl(event) })}>
                Add to calendar (.ics)
              </Button>
            )}
          </div>
        ) : undefined
      }
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <EventBadges event={event} />
            <span className={`font-mono text-meta ${past ? 'text-muted-foreground' : 'text-accent'}`}>{countdown(event.date, now)}</span>
          </div>
          <h2 className="text-[21px] font-semibold tracking-[-0.025em] leading-[1.18] text-balance">{displayEventTitle(event.title)}</h2>
        </div>

        {event.caveat && (
          <Note>
            <span className="font-medium">{event.caveat}.</span>
            {event.caveatTooltip ? ` ${event.caveatTooltip}` : ''}
          </Note>
        )}

        {description && <p className="font-serif text-[16px] leading-[1.55] text-foreground/85">{description}</p>}

        <KeyValue
          rows={[
            { label: 'Date', value: date.label },
            { label: 'Type', value: keyDate ? event.keyDateType : null },
            { label: keyDate ? 'Region' : 'Place', value: keyDate ? event.place || event.regionLabel : event.place || 'Venue TBA' },
            { label: 'Format', value: keyDate ? null : event.format },
            { label: 'Admission', value: keyDate ? null : event.admission },
            { label: 'Price', value: keyDate ? null : event.price },
            { label: 'Capacity', value: event.capacity ? `Capped at ${event.capacity}` : null },
            { label: 'Scope', value: keyDate ? null : event.scope === 'local' ? 'Local' : event.scope === 'international' ? 'International' : null },
            { label: 'Region', value: keyDate ? null : event.regionLabel },
          ]}
        />

        {chips.length > 0 && (
          <div className="space-y-2">
            {!keyDate && <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">Topic</div>}
            <TopicChips chips={chips} />
          </div>
        )}
      </div>
    </Sheet>
  )
}
