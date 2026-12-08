import { useEffect, useMemo, useState } from 'react'
import { Lock, X } from 'lucide-react'
import { useCatalog, useData } from '@/lib/data'
import { cx, isoDate } from '@/lib/format'
import { confirmDialog, haptic, hideKeyboard, useBottomActions } from '@/tg/telegram'
import { Button, Crumbs, Flag, KeyValue, MonoLabel, Page, PageHeader, Section, Sheet, StatusChip, TextLink, toast } from '@/ui'
import { marketData } from './adoption'
import { TRIAL_DAYS, coveredBy, distributeEvenly, endDateLabel, isWeightTotalValid, lockedCodes, selectionChangeAllowed, weightTotal, weightsValid } from './logic'
import { MarketSelector, marketNameMap } from './Markets'
import { Bar, PANEL_CRUMBS, PrototypeControl } from './parts'
import { approveApplication, endTrialNow, resetPanel, restartTrial, saveMarkets, usePanel } from './state'

function StepRow({ label, date, state }: { label: string; date: string | null; state: 'done' | 'current' | 'future' }) {
  return (
    <li className="flex items-center justify-between gap-3 px-3 py-3">
      <span className="flex items-center gap-2.5">
        <span className={cx('h-2 w-2 rounded-full border', state === 'done' ? 'border-accent bg-accent' : state === 'current' ? 'border-accent' : 'border-border')} />
        <span className={cx('text-[15px]', state === 'future' ? 'text-muted-foreground' : 'font-medium')}>{label}</span>
      </span>
      <span className="font-mono text-meta text-muted-foreground">{date ?? (state === 'current' ? 'now' : '—')}</span>
    </li>
  )
}

/** Markets and weights after onboarding. Locked formats are add-only; weights stay editable. */
function Preferences() {
  const catalog = useCatalog()
  const content = useData('content')
  const { panel, spec, listedFor } = usePanel()
  const names = useMemo(() => marketNameMap(content), [content])
  const saved = useMemo(() => panel.markets.map((m) => m.code), [panel.markets])
  const [codes, setCodes] = useState<string[]>(saved)
  const [weights, setWeights] = useState<Record<string, number>>(() => Object.fromEntries(panel.markets.map((m) => [m.code, m.weight])))
  const [adding, setAdding] = useState(false)
  const [query, setQuery] = useState('')

  // Follow the store when it changes from outside (a save, a reset).
  useEffect(() => {
    setCodes(panel.markets.map((m) => m.code))
    setWeights(Object.fromEntries(panel.markets.map((m) => [m.code, m.weight])))
  }, [panel.markets])

  const locked = useMemo(() => new Set(lockedCodes(panel.format, saved)), [panel.format, saved])
  const total = weightTotal(weights, codes)
  const valid = weightsValid(weights, codes)
  const dirty = codes.length !== saved.length || codes.some((c, i) => c !== saved[i]) || panel.markets.some((m) => weights[m.code] !== m.weight)
  const left = Math.max(0, spec.cap - codes.length)

  const save = () => {
    hideKeyboard()
    const rule = selectionChangeAllowed({ format: panel.format, previous: saved, next: codes })
    if (!rule.ok) {
      haptic.error()
      toast(rule.reason)
      return
    }
    if (!valid) {
      haptic.error()
      toast('Weights must sum to 100%, with up to two decimal places.')
      return
    }
    saveMarkets(codes.map((code) => ({ code, weight: weights[code] })))
    haptic.success()
    toast('Preferences saved')
  }

  useBottomActions(dirty ? { text: 'Save preferences', onClick: save, disabled: !valid } : null)

  const toggle = (code: string) => {
    if (codes.includes(code)) {
      if (locked.has(code)) return
      setCodes((list) => list.filter((c) => c !== code))
    } else if (codes.length < spec.cap) {
      setCodes((list) => [...list, code])
      setWeights((w) => ({ ...w, [code]: w[code] ?? 0 }))
      setQuery('')
    }
  }

  return (
    <Section label={`Growth preferences · ${spec.label}`} title="Target markets">
      <p className="font-serif text-[15.5px] leading-[1.5] text-muted-foreground text-pretty">{spec.blurb} Weights must sum to 100% — they drive weighted reach in the panel.</p>

      <div className="mt-4 overflow-hidden rounded-[4px] border border-border bg-card">
        <div className="grid grid-cols-[minmax(0,1fr)_92px_56px_36px] items-center gap-2 border-b border-border px-3 py-2.5 font-mono text-[10.5px] uppercase tracking-[0.1em] text-muted-foreground">
          <span>Market</span>
          <span className="text-right">Weight</span>
          <span className="text-right">Reach</span>
          <span />
        </div>
        {codes.map((code) => {
          const m = marketData(catalog, code, names.get(code)?.name)
          const cov = coveredBy(m.rows, listedFor(code))
          const held = locked.has(code)
          return (
            <div key={code} className="grid grid-cols-[minmax(0,1fr)_92px_56px_36px] items-center gap-2 border-b border-border/70 px-3 py-2.5 last:border-0">
              <span className="flex min-w-0 items-center gap-2">
                <Flag iso2={code} size={18} />
                <span className="truncate text-[14px] font-medium">{m.name}</span>
              </span>
              <span className="flex items-center justify-end gap-1.5">
                <input
                  type="number"
                  inputMode="decimal"
                  min={0.01}
                  max={100}
                  step={0.01}
                  aria-label={`${m.name} weight`}
                  value={weights[code] ? weights[code] : ''}
                  onChange={(e) => setWeights((w) => ({ ...w, [code]: e.target.value === '' ? 0 : Number(e.target.value) }))}
                  className="h-10 w-[68px] rounded-[3px] border border-input bg-background px-2 text-right font-mono text-[16px] outline-none focus:border-accent"
                />
                <span className="font-mono text-meta text-muted-foreground">%</span>
              </span>
              <span className="text-right font-mono text-[12px] text-muted-foreground">{m.awaitingData ? '—' : `~${cov.toFixed(0)}%`}</span>
              {held ? (
                <span className="flex h-9 w-9 items-center justify-center text-muted-foreground" title="Locked" aria-label="Locked">
                  <Lock className="h-4 w-4" aria-hidden />
                </span>
              ) : (
                <button type="button" aria-label={`Remove ${m.name}`} onClick={() => toggle(code)} className="flex h-9 w-9 items-center justify-center rounded-[3px] text-muted-foreground active:bg-secondary">
                  <X className="h-4 w-4" aria-hidden />
                </button>
              )}
            </div>
          )
        })}
        <div className="flex items-center justify-between border-t border-border px-3 py-2.5 font-mono text-meta">
          <span className="uppercase tracking-[0.06em] text-muted-foreground">Total</span>
          <span className={isWeightTotalValid(total) ? 'text-accent' : 'text-destructive'}>{total.toFixed(2)}%</span>
        </div>
      </div>

      {locked.size > 0 && <p className="mt-2 font-mono text-meta text-muted-foreground">Markets cannot be removed on the {spec.label} format.</p>}

      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="ink" onClick={() => setWeights(distributeEvenly(codes))}>
          Distribute evenly
        </Button>
        {left > 0 && (
          <Button variant="ink" onClick={() => setAdding((v) => !v)}>
            {adding ? 'Done adding' : `+ Add market (${left} left on ${spec.label})`}
          </Button>
        )}
      </div>

      {adding && left > 0 && (
        <div className="mt-4">
          <MarketSelector content={content} selected={codes} locked={locked} cap={spec.cap} query={query} onQuery={setQuery} onToggle={toggle} hideUntilQuery />
        </div>
      )}

      <p className="mt-4 font-mono text-meta leading-[1.6] text-muted-foreground">Source: pay.wiki country reports, data edition current. Reach figures are sample estimates.</p>
    </Section>
  )
}

/** /account/growth-panel — application status, format, and the growth preferences. */
export default function PanelAccount() {
  const { panel, view, period, spec } = usePanel()
  const [details, setDetails] = useState(false)
  const app = panel.application
  const approved = view === 'onboarding' || view === 'active' || view === 'ended'
  const ends = endDateLabel(period.endsAt)

  return (
    <Page>
      <Crumbs items={PANEL_CRUMBS} />
      <PageHeader title="Product growth panel" intro="Where your shoppers pay: weighted reach across your target markets, and which methods to add next.">
        {(view === 'active' || view === 'onboarding') && (
          <div className="pt-1">
            <Button variant="ink" to="/product-growth-panel">
              Open the panel
            </Button>
          </div>
        )}
      </PageHeader>

      <Section label="Application" className="border-t-0 pt-0">
        {!app ? (
          <div className="rounded-[4px] border border-border bg-card p-4">
            <p className="font-serif text-[16px] leading-[1.5] text-pretty">Apply to see where your shoppers pay.</p>
            <div className="mt-3">
              <Button variant="primary" to="/account/growth-panel/apply">
                Apply for access
              </Button>
            </div>
          </div>
        ) : (
          <div className="rounded-[4px] border border-border bg-card">
            <ol className="divide-y divide-border">
              <StepRow label="Submitted" date={isoDate(app.submittedAt)} state="done" />
              <StepRow label="Under review" date={approved ? isoDate(app.submittedAt) : null} state={approved ? 'done' : 'current'} />
              <StepRow label="Approved" date={approved ? isoDate(panel.approvedAt) : null} state={approved ? 'done' : 'future'} />
            </ol>
            <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-border px-3 py-3 text-[14px]">
              {view === 'pending' && <TextLink to="/account/growth-panel/apply">Edit application</TextLink>}
              <button type="button" className="text-accent" onClick={() => setDetails(true)}>
                View application details
              </button>
            </div>
          </div>
        )}
        {view === 'pending' && (
          <PrototypeControl note="On pay.wiki a reviewer decides. Here you approve yourself to see the rest of the panel.">
            <Button
              variant="outline"
              onClick={() => {
                approveApplication()
                haptic.success()
                toast(`Approved. Your ${TRIAL_DAYS}-day free trial has started.`)
              }}
            >
              Prototype: approve my application
            </Button>
          </PrototypeControl>
        )}
      </Section>

      {approved && (
        <Section label="Format">
          <div className="space-y-3 rounded-[4px] border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="text-[20px] font-semibold tracking-[-0.025em]">{spec.label}</div>
              <StatusChip tone={view === 'ended' ? 'solid' : 'accent'}>
                {view === 'ended' ? 'Ended' : period.daysLeft != null ? `${period.daysLeft} ${period.daysLeft === 1 ? 'day' : 'days'} left${ends ? ` · ends ${ends}` : ''}` : 'Free period'}
              </StatusChip>
            </div>
            <div className="font-mono text-meta leading-[1.6] text-muted-foreground">
              {panel.markets.length} of {spec.cap} markets used · {spec.locked ? 'markets can be added, not removed' : 'markets can be changed at any time'}
            </div>
            <Bar value={panel.markets.length} max={spec.cap} />
            <p className="font-serif text-[15px] leading-[1.5] text-muted-foreground text-pretty">
              {view === 'ended'
                ? `Your free trial ended${ends ? ` on ${ends}` : ''}. The panel is locked until paid formats open; your markets are kept.`
                : 'Paid formats open soon. The trial ends on its own; nothing is charged.'}
            </p>
            <TextLink to="/pricing" arrow>
              Compare formats
            </TextLink>
          </div>
        </Section>
      )}

      {view === 'onboarding' && (
        <Section label="Growth preferences">
          <div className="rounded-[4px] border border-dashed border-border p-4">
            <div className="text-[17px] font-semibold tracking-[-0.02em]">Pick your markets to unlock the panel</div>
            <p className="mt-1.5 font-serif text-[15px] leading-[1.5] text-muted-foreground">
              {spec.blurb} You weight them by marketing spend in the next step.
            </p>
          </div>
        </Section>
      )}

      {view === 'active' && <Preferences />}

      {approved && (
        <PrototypeControl note="These stand in for time passing and for support. They do not exist on pay.wiki.">
          {view === 'ended' ? (
            <Button
              variant="outline"
              onClick={() => {
                restartTrial()
                haptic.success()
                toast('Trial restarted')
              }}
            >
              Prototype: restart trial
            </Button>
          ) : (
            <Button
              variant="outline"
              onClick={() => {
                endTrialNow()
                haptic.warning()
                toast('Trial ended')
              }}
            >
              Prototype: end trial now
            </Button>
          )}
          <Button
            variant="quiet"
            onClick={async () => {
              if (!(await confirmDialog('Reset the growth panel? The application, markets, weights and listed methods are cleared.'))) return
              resetPanel()
              toast('Growth panel reset')
            }}
          >
            Reset panel
          </Button>
        </PrototypeControl>
      )}

      <Sheet open={details} onClose={() => setDetails(false)} title="Application details">
        {app && (
          <div className="space-y-4 pb-2">
            <KeyValue
              rows={[
                { label: 'Business', value: app.businessName },
                { label: 'Type', value: app.businessType },
                { label: 'Website', value: app.website },
                { label: 'Jurisdiction', value: app.jurisdiction },
                { label: 'Volume', value: app.monthlyVolume ? `$${Number(app.monthlyVolume).toLocaleString('en-US')} / month` : '' },
                { label: 'Licensing', value: app.licensing },
              ]}
            />
            <div>
              <MonoLabel className="block">Description</MonoLabel>
              <p className="mt-1.5 font-serif text-[15.5px] leading-[1.5] text-foreground/90">{app.description}</p>
            </div>
          </div>
        )}
      </Sheet>
    </Page>
  )
}
