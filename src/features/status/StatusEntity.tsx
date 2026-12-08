import { useMemo, useState } from 'react'
import { useParams } from 'react-router'
import { useCatalog, useData } from '@/lib/data'
import { STATE_LABEL } from '@/lib/domain'
import { cx, utcStamp } from '@/lib/format'
import { logActivity, setState, useStore } from '@/lib/store'
import type { StatusEntity as Entity } from '@/lib/types'
import { haptic, nativeActions, useBottomActions } from '@/tg/telegram'
import { NotFound } from '@/app/Shell'
import { Button, Crumbs, ExtLink, LoadMore, LogoTile, Page, Sheet, TextLink } from '@/ui'
import { Block, Faq, FunctionList, HistoryStrip, IncidentLine, Lines, SampleHistoryNote, ShareButton, SnapshotLine, StateChip, UptimeGrid, UtcTime, functionText } from './bits'
import { FUNCTION_LABELS, REPORT_CHOICES, REPORT_WINDOW_MS, byStartedDesc, entityPath, kindFromSegment, uptimeWindows } from './model'

const DAY = 86_400_000

/** Plain-language answer to "Is X down right now?", from the current state (the site's wording). */
function downAnswer(entity: Entity): string {
  const when = entity.checkedAt ? ` (checked ${utcStamp(entity.checkedAt)})` : ''
  switch (entity.state) {
    case 'ok':
      return `No. pay.wiki's checks show ${entity.name} as operational${when}. If it fails for you, report it below.`
    case 'possible':
      return `Possibly. There are early, unconfirmed signs of a problem with ${entity.name}${when}.`
    case 'likely':
      return `Likely. Several independent signals point to a problem with ${entity.name}${when}.`
    case 'confirmed':
      return `Yes. A problem with ${entity.name} is confirmed by an official or strong source${when}.`
    default:
      return `Unknown. pay.wiki has no current reading for ${entity.name}${when}.`
  }
}

export default function StatusEntity() {
  const { kind: segment, slug = '' } = useParams()
  const status = useData('status')
  const catalog = useCatalog()
  const reports = useStore((s) => s.statusReports)
  const kind = kindFromSegment(segment)
  const entity = kind ? status.entities.find((e) => e.kind === kind && e.slug === slug) : undefined

  const [sheet, setSheet] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [shown, setShown] = useState(6)

  const incidents = useMemo(() => (entity ? status.incidents.filter((i) => i.entityId === entity.id).sort(byStartedDesc) : []), [status, entity])
  const mine = useMemo(() => (entity ? reports.filter((r) => r.entityId === entity.id) : []), [reports, entity])

  function submit() {
    if (!entity || !picked.length) return
    const last = mine.reduce((t, r) => Math.max(t, Date.parse(r.at)), 0)
    setSheet(false)
    if (Date.now() - last < REPORT_WINDOW_MS) {
      haptic.warning()
      setMessage('Already counted; thank you')
    } else {
      const fns = REPORT_CHOICES.filter((f) => picked.includes(f))
      setState((s) => ({ statusReports: [{ entityId: entity.id, fn: fns.join(','), at: new Date().toISOString() }, ...s.statusReports].slice(0, 200) }))
      logActivity('report', `Reported a problem with ${entity.name}`, entityPath(entity.kind, entity.slug))
      haptic.success()
      setMessage('Thanks. Your report is counted with the others.')
    }
    setPicked([])
  }

  // In Telegram the native main button carries the action; while the sheet is open it sends the report.
  useBottomActions(
    !entity || message
      ? null
      : sheet
        ? nativeActions
          ? { text: 'Send report', disabled: !picked.length, onClick: submit }
          : null
        : { text: `Having problems with ${entity.name}?`, onClick: () => setSheet(true) },
  )

  if (!entity) return <NotFound />

  const asOf = Date.parse(status.asOf)
  // Render time for the 90-day strip: the last check, as on the site (never the device clock).
  const now = Math.max(Date.parse(entity.checkedAt ?? status.asOf) || asOf, asOf)
  const open = incidents.filter((i) => i.status !== 'resolved')
  // The sample does not carry when monitoring began, so no window is known to be fully covered.
  const uptime = uptimeWindows(incidents, now, null)
  const answer = downAnswer(entity)
  const wiki = entity.kind === 'method' ? catalog.methodBySlug.get(entity.catalogueSlug ?? entity.slug) : catalog.bankBySlug.get(entity.catalogueSlug ?? entity.slug)
  const wikiHref = wiki ? `/${entity.kind === 'method' ? 'payment-methods' : 'banks'}/${wiki.slug}` : null
  const path = entityPath(entity.kind, entity.slug)

  const recent = mine.filter((r) => Date.now() - Date.parse(r.at) < 30 * DAY)
  const byDay = new Map<string, { reports: number; functions: Set<string> }>()
  for (const r of recent) {
    const day = r.at.slice(0, 10)
    const row = byDay.get(day) ?? { reports: 0, functions: new Set<string>() }
    row.reports += 1
    r.fn.split(',').forEach((f) => f && row.functions.add(f))
    byDay.set(day, row)
  }

  const faq = [
    { q: `Is ${entity.name} down right now?`, a: answer },
    {
      q: `How does pay.wiki check ${entity.name}?`,
      a: `It polls the signal sources listed on this page (official status pages, upstream providers, reachability checks and news) every few minutes. An incident is "possible" on weak signals, "likely" when signals agree and "confirmed" when an official or strong source reports it.`,
    },
    {
      q: `What should I do if ${entity.name} is not working for me?`,
      a: `Report it with the button on this page and say what fails (cards, transfers, login, app…). Reports from different people are counted together and can raise an incident. For your own account, contact ${entity.name} directly.`,
    },
  ]

  return (
    <Page>
      <Crumbs items={[{ label: 'Service status', to: '/status' }, { label: entity.name }]} />

      <header className="space-y-3.5 pt-4 pb-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <StateChip state={entity.state} />
          {entity.checkedAt && (
            <span className="font-mono text-[12px] text-muted-foreground">
              checked <UtcTime iso={entity.checkedAt} />
            </span>
          )}
        </div>
        <div className="flex items-start gap-3">
          <LogoTile src={entity.icon} name={entity.name} size={52} />
          <h1 className="min-w-0 flex-1 text-[26px] font-semibold tracking-[-0.03em] leading-[1.1] text-balance">{entity.name}</h1>
          <ShareButton path={path} text={`Is ${entity.name} down? ${STATE_LABEL[entity.state]} — pay.wiki status`} />
        </div>
        <p className="text-[15px] leading-relaxed">{answer}</p>
        {entity.affectedFunctions.some((f) => f !== 'other') && (
          <p>
            <FunctionList functions={entity.affectedFunctions} />
          </p>
        )}
        {(wikiHref || entity.website) && (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px]">
            {wikiHref && <TextLink to={wikiHref}>{entity.name} on pay.wiki</TextLink>}
            {wikiHref && entity.website && <span aria-hidden>·</span>}
            {entity.website && <ExtLink href={entity.website}>website</ExtLink>}
          </p>
        )}
        {message && (
          <p className="text-[14px]" role="status">
            {message}
          </p>
        )}
        <SnapshotLine status={status} />
      </header>

      {open.length > 0 && (
        <Block label="Open now">
          <Lines>
            {open.map((i) => (
              <IncidentLine key={i.id} incident={i} />
            ))}
          </Lines>
        </Block>
      )}

      <Block label="Last 90 days">
        <HistoryStrip incidents={incidents} now={now} />
        <UptimeGrid windows={uptime} />
        <p className="text-[12px] leading-relaxed text-muted-foreground">
          Incident-free time is the share of time with no confirmed or likely incident open. An incident often affects one function, region or corridor, so this is not the share of time the service was down.
        </p>
        <SampleHistoryNote status={status} />
        {incidents.length > 0 && (
          <>
            <Lines>
              {incidents.slice(0, shown).map((i) => (
                <IncidentLine key={i.id} incident={i} />
              ))}
            </Lines>
            <LoadMore shown={Math.min(shown, incidents.length)} total={incidents.length} onMore={() => setShown((n) => n + 12)} />
          </>
        )}
      </Block>

      <Block label="User reports, last 30 days">
        {recent.length === 0 ? (
          <p className="text-[14px] text-muted-foreground">No reports in the last 30 days.</p>
        ) : (
          <Lines>
            {[...byDay].map(([day, d]) => (
              <div key={day} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 text-[14px]">
                <span className="font-mono text-[12px] text-muted-foreground">{day}</span>
                <span className="min-w-0 flex-1">
                  {d.reports} {d.reports === 1 ? 'report' : 'reports'}
                </span>
                <span className="font-mono text-[12px] text-muted-foreground">{functionText([...d.functions])}</span>
              </div>
            ))}
          </Lines>
        )}
        <p className="text-[12px] leading-relaxed text-muted-foreground">
          Reports come from visitors and are not verified. They are kept apart from incidents, which rest on official and monitored signals. Counts only; no reporter data is shown.
        </p>
        <p className="text-[12px] leading-relaxed text-muted-foreground">Sample data: only reports sent from this device are listed here.</p>
      </Block>

      <Block label="Dependencies">
        <p className="text-[14px] text-muted-foreground">No dependencies mapped yet.</p>
        <p className="text-[12px] leading-relaxed text-muted-foreground">
          Confirmed dependencies cite a public source. Observed ones are read weekly from the public website&apos;s DNS and response headers and say what serves the site, not what runs payments. Inferred ones are assumptions from the service&apos;s market and type and are never presented as fact.
        </p>
      </Block>

      <Block label="Signal sources">
        <p className="text-[14px] text-muted-foreground">None configured.</p>
        <p className="text-[12px] leading-relaxed text-muted-foreground">Sample data: dependency maps and signal sources are not part of this build.</p>
      </Block>

      <Faq items={faq} />

      <Sheet
        open={sheet}
        onClose={() => setSheet(false)}
        title={`Having problems with ${entity.name}?`}
        footer={
          nativeActions ? undefined : (
            <Button variant="primary" size="lg" full disabled={!picked.length} onClick={submit}>
              Send report
            </Button>
          )
        }
      >
        <p className="mb-3 text-[15px]">What is not working?</p>
        <div className="flex flex-wrap gap-2">
          {REPORT_CHOICES.map((f) => {
            const on = picked.includes(f)
            return (
              <button
                key={f}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  haptic.select()
                  setPicked((p) => (p.includes(f) ? p.filter((x) => x !== f) : [...p, f]))
                }}
                className={cx('min-h-10 rounded-[3px] border px-3 text-[14px]', on ? 'border-foreground bg-foreground text-background' : 'border-border active:bg-secondary')}
              >
                {FUNCTION_LABELS[f]}
              </button>
            )
          })}
        </div>
        <p className="mt-4 text-[12px] leading-relaxed text-muted-foreground">
          No account needed. Reports are counted, not published, and one per service per half hour is kept from each network.
        </p>
        <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">Sample build: the report is stored on this device only.</p>
      </Sheet>
    </Page>
  )
}
