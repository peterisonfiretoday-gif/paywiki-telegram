import { useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { useData } from '@/lib/data'
import { haptic, hideKeyboard, useBackHandler, useBottomActions } from '@/tg/telegram'
import { Button, Crumbs, Flag, Page, toast } from '@/ui'
import { PANEL_CRUMBS } from './parts'
import { distributeEvenly, weightsValid } from './logic'
import { MarketSelector, WeightEditor, marketNameMap } from './Markets'
import { saveMarkets, usePanel } from './state'

/** Approved, no markets yet: pick the markets, then weight them. The trial skips the format step. */
export default function Onboarding() {
  const content = useData('content')
  const { spec } = usePanel()
  const names = useMemo(() => marketNameMap(content), [content])
  const [step, setStep] = useState<1 | 2>(1)
  const [selected, setSelected] = useState<string[]>([])
  const [weights, setWeights] = useState<Record<string, number>>({})
  const [query, setQuery] = useState('')
  const cap = spec.cap
  const ok = weightsValid(weights, selected)

  useBackHandler(step === 2, () => setStep(1))

  const goWeight = () => {
    hideKeyboard()
    setWeights((current) => (selected.every((c) => current[c] > 0) && Object.keys(current).length === selected.length ? current : distributeEvenly(selected)))
    setStep(2)
    window.scrollTo({ top: 0 })
  }

  const submit = () => {
    if (!ok) {
      haptic.error()
      toast('Pick at least one market and make the marketing weights sum to 100%.')
      return
    }
    saveMarkets(selected.map((code) => ({ code, weight: weights[code] })))
    haptic.success()
    toast('Growth panel ready. Your markets are weighted.')
    window.scrollTo({ top: 0 })
  }

  useBottomActions(
    step === 1 ? { text: 'Weight them →', onClick: goWeight, disabled: selected.length === 0 } : { text: 'Open growth panel', onClick: submit, disabled: !ok },
    step === 2 ? { text: '← Markets', onClick: () => setStep(1) } : null,
  )

  const toggle = (code: string) => setSelected((list) => (list.includes(code) ? list.filter((c) => c !== code) : list.length < cap ? [...list, code] : list))

  return (
    <Page>
      <Crumbs items={PANEL_CRUMBS} />
      {step === 1 ? (
        <>
          <header className="space-y-3 pt-5 pb-4">
            <div className="font-mono text-meta uppercase tracking-[0.16em] text-accent">Set up · step 1 of 2 · {spec.label}</div>
            <h1 className="text-[28px] font-semibold leading-[1.05] tracking-[-0.035em] text-balance">Pick the markets you sell into.</h1>
            <p className="font-serif text-[16.5px] leading-[1.5] text-muted-foreground text-pretty">{spec.blurb} Next you weight them by how much of your marketing goes where.</p>
          </header>
          <div className="sticky z-30 -mx-4 mb-4 space-y-2 border-y border-border bg-background/95 px-4 py-3 backdrop-blur-sm" style={{ top: 'calc(var(--header-h) + var(--safe-top))' }}>
            <div className="flex justify-between font-mono text-meta text-muted-foreground">
              <span>Selected</span>
              <span className="text-foreground">
                {selected.length} / {cap}
              </span>
            </div>
            <div className="h-2 bg-muted">
              <div className="h-full bg-accent" style={{ width: `${Math.min(100, (selected.length / cap) * 100)}%` }} />
            </div>
            {selected.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {selected.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => toggle(code)}
                    aria-label={`Remove ${names.get(code)?.name ?? code}`}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-[3px] border border-accent px-2 text-[12.5px] text-accent"
                  >
                    <Flag iso2={code} size={14} />
                    <span>{names.get(code)?.name ?? code}</span>
                    <X className="h-3 w-3 opacity-70" aria-hidden />
                  </button>
                ))}
              </div>
            )}
          </div>
          <MarketSelector content={content} selected={selected} locked={new Set()} cap={cap} query={query} onQuery={setQuery} onToggle={toggle} />
        </>
      ) : (
        <>
          <header className="space-y-3 pt-5 pb-5">
            <div className="font-mono text-meta uppercase tracking-[0.16em] text-accent">Set up · step 2 of 2</div>
            <h1 className="text-[28px] font-semibold leading-[1.05] tracking-[-0.035em] text-balance">Weight them by marketing spend.</h1>
            <p className="font-serif text-[16.5px] leading-[1.5] text-muted-foreground text-pretty">Percentages must sum to 100, with up to two decimal places. Weighted reach uses these shares.</p>
          </header>
          <WeightEditor codes={selected} names={names} weights={weights} onChange={(code, value) => setWeights((current) => ({ ...current, [code]: value }))} />
          <div className="mt-4">
            <Button variant="ink" onClick={() => setWeights(distributeEvenly(selected))}>
              Distribute evenly
            </Button>
          </div>
        </>
      )}
    </Page>
  )
}
