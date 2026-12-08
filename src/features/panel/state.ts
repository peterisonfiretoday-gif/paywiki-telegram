/** Panel state on the device: the stored PanelState plus per-country listing kept in prefs. */
import { useMemo } from 'react'
import { emptyPanel, getState, logActivity, setState, usePref, useStore, type PanelApplication, type PanelState } from '@/lib/store'
import { PANEL_FORMATS, TRIAL_DAYS, panelView, periodFor } from './logic'

/** Method id → the target markets it is listed for. A listed method with no entry counts everywhere. */
export type ListedIn = Record<string, string[]>
const LISTED_IN_KEY = 'panel.listedIn'
const NO_LISTED_IN: ListedIn = {}
const NO_IDS: string[] = []

export function usePanel() {
  const panel = useStore((s) => s.panel)
  const [listedIn] = usePref<ListedIn>(LISTED_IN_KEY, NO_LISTED_IN)
  return useMemo(() => {
    const period = periodFor(panel)
    const spec = PANEL_FORMATS[panel.format]
    const weights: Record<string, number> = Object.fromEntries(panel.markets.map((m) => [m.code, m.weight]))
    const codes = panel.markets.map((m) => m.code)
    /** Method ids the merchant lists in one market. */
    const listedFor = (code: string): Set<string> => new Set(panel.listed.filter((id) => !listedIn[id] || listedIn[id].includes(code)))
    return { panel, view: panelView(panel), period, spec, weights, codes, listedIn, listedFor }
  }, [panel, listedIn])
}

function patchPanel(patch: Partial<PanelState>) {
  setState((s) => ({ panel: { ...s.panel, ...patch } }))
}

export function submitApplication(application: Omit<PanelApplication, 'submittedAt'>) {
  const prev = getState().panel
  const editing = !!prev.application
  patchPanel({
    application: { ...application, submittedAt: prev.application?.submittedAt ?? new Date().toISOString() },
    status: prev.status === 'none' ? 'pending' : prev.status,
  })
  logActivity('panel', editing ? 'Growth panel application updated' : 'Growth panel application submitted', '/account/growth-panel')
}

/** Prototype stand-in for the reviewer: approval starts the 7-day, 3-market trial. */
export function approveApplication() {
  const prev = getState().panel
  patchPanel({ status: prev.markets.length ? 'active' : 'onboarding', format: 'trial', approvedAt: new Date().toISOString() })
  logActivity('panel', `Growth panel approved · ${TRIAL_DAYS}-day free trial`, '/product-growth-panel')
}

export function saveMarkets(markets: { code: string; weight: number }[]) {
  patchPanel({ markets, status: 'active' })
}

/** Prototype: jump past the end of the trial to show the locked state. */
export function endTrialNow() {
  patchPanel({ approvedAt: new Date(Date.now() - (TRIAL_DAYS + 1) * 86_400_000).toISOString() })
}

/** Prototype: start the trial clock again; markets and weights are kept. */
export function restartTrial() {
  const prev = getState().panel
  patchPanel({ status: prev.markets.length ? 'active' : 'onboarding', format: 'trial', approvedAt: new Date().toISOString() })
}

export function resetPanel() {
  setState((s) => ({ panel: { ...emptyPanel }, prefs: { ...s.prefs, [LISTED_IN_KEY]: {} } }))
}

/** List a method for the given target markets; an empty list unlists it. */
export function setMethodCountries(methodId: string, codes: string[]) {
  setState((s) => {
    const map = { ...((s.prefs[LISTED_IN_KEY] as ListedIn | undefined) ?? {}) }
    const listed = s.panel.listed.filter((id) => id !== methodId)
    if (codes.length) {
      listed.push(methodId)
      map[methodId] = codes
    } else delete map[methodId]
    return { panel: { ...s.panel, listed }, prefs: { ...s.prefs, [LISTED_IN_KEY]: map } }
  })
}

/** Unlist a method in one market only. */
export function removeMethodFromCountry(methodId: string, code: string, allTargetCodes: string[]) {
  const s = getState()
  const map = (s.prefs[LISTED_IN_KEY] as ListedIn | undefined) ?? {}
  const current = map[methodId] ?? allTargetCodes
  setMethodCountries(methodId, current.filter((c) => c !== code))
}

export function toggleListedBank(bankId: string) {
  setState((s) => ({
    panel: { ...s.panel, listedBanks: s.panel.listedBanks.includes(bankId) ? s.panel.listedBanks.filter((id) => id !== bankId) : [...s.panel.listedBanks, bankId] },
  }))
}

export { NO_IDS }
