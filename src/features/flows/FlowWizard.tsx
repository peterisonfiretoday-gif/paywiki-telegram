import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Check, Film, Layers, MousePointerClick } from 'lucide-react'
import { useCatalog, useData } from '@/lib/data'
import { createFlowRequest, getState, type FlowDelivery, type FlowFormat } from '@/lib/store'
import { cx } from '@/lib/format'
import { haptic, hideKeyboard, setClosingConfirmation, useBackHandler, useBottomActions } from '@/tg/telegram'
import { Checkbox, Crumbs, Field, LogoTile, MonoLabel, Page, TextArea, TextInput, TextLink } from '@/ui'
import { LogoField } from './LogoField'
import { MethodPicker } from './MethodPicker'
import { ACK_TEXT, DELIVERIES, DELIVERY_LABEL, FORMATS, HOSTNAME, NOTES_MAX, PREVIEW_FLOWS, STEPS, formatTitle as titleOf, hostnameFromInput, readLogo, variantLabel, type PickedFlow } from './flowLib'

const STORAGE_KEY = 'paywiki-flow-draft'
const DELIVERY_ICON = { html: MousePointerClick, video: Film, both: Layers } as const
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

interface Draft {
  methods: PickedFlow[]
  format: FlowFormat | null
  delivery: FlowDelivery | null
  brandName: string
  website: string
  notes: string
}

function readDraft(): Partial<Draft> {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Partial<Draft>) : {}
  } catch {
    return {}
  }
}

/** Radio card: outlined, accent outline and a check when chosen. */
function Choice({ on, onPick, children }: { on: boolean; onPick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={() => {
        if (!on) haptic.select()
        onPick()
      }}
      className={cx('relative flex w-full items-start gap-3 rounded-[3px] border bg-card p-3.5 text-left', on ? 'border-accent ring-1 ring-inset ring-accent' : 'border-border active:bg-secondary')}
    >
      {children}
      {on ? (
        <span className="absolute right-3 top-3 flex h-[22px] w-[22px] items-center justify-center rounded-full border border-accent text-accent">
          <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
        </span>
      ) : null}
    </button>
  )
}

function ReviewRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-3 py-2.5">
      <dt className="shrink-0 pt-0.5 font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-right text-[14px]">{children}</dd>
    </div>
  )
}

export default function FlowWizard() {
  const catalog = useCatalog()
  const flows = useData('flows')
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const presetMethod = params.get('method')

  const draft = useMemo(readDraft, [])
  const saved = useMemo(() => getState(), [])
  const [methods, setMethods] = useState<PickedFlow[]>(() =>
    (draft.methods ?? []).flatMap((m) => {
      const entry = flows.find((f) => f.id === m.id)
      if (!entry) return []
      return [{ id: entry.id, name: entry.name, variant: entry.variants.includes(m.variant) ? m.variant : entry.variants[0] }]
    }),
  )
  const [format, setFormat] = useState<FlowFormat | null>(draft.format ?? null)
  const [delivery, setDelivery] = useState<FlowDelivery | null>(draft.delivery ?? null)
  const [query, setQuery] = useState('')
  const [brandName, setBrandName] = useState(draft.brandName ?? saved.brandKit?.name ?? saved.profile.company ?? '')
  const [website, setWebsite] = useState(draft.website ?? saved.brandKit?.website ?? hostnameFromInput(saved.profile.companyWebsite ?? ''))
  const [logoName, setLogoName] = useState(saved.brandKit?.logoName ?? '')
  const [logoPreview, setLogoPreview] = useState(saved.brandKit?.logoDataUrl ?? '')
  const [logoError, setLogoError] = useState('')
  const [notes, setNotes] = useState(draft.notes ?? '')
  const [saveKit, setSaveKit] = useState(true)
  const [ack, setAck] = useState(false)
  const [email, setEmail] = useState(saved.profile.email ?? '')
  const [nameError, setNameError] = useState('')
  const [websiteError, setWebsiteError] = useState('')
  const [notesError, setNotesError] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  // Format and delivery come first: a later step opened without them goes back to step 1.
  const wanted = Math.min(4, Math.max(1, Number(params.get('step') || '1')))
  const step = wanted > 1 && (!format || !delivery) ? 1 : wanted

  const go = (next: number) => {
    hideKeyboard()
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev)
        if (next <= 1) p.delete('step')
        else p.set('step', String(next))
        return p
      },
      { replace: true },
    )
    window.scrollTo({ top: 0 })
  }

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ methods, format, delivery, brandName, website, notes } satisfies Draft))
    } catch {
      /* the draft only lives in memory then */
    }
  }, [methods, format, delivery, brandName, website, notes])

  // "Request this flow" on a method page arrives with ?method=<id>: that flow is picked already.
  useEffect(() => {
    if (!presetMethod) return
    const entry = flows.find((f) => f.id === presetMethod)
    if (!entry) return
    setQuery(entry.name)
    setMethods((current) => (current.some((m) => m.id === entry.id) ? current : [...current, { id: entry.id, name: entry.name, variant: entry.variants[0] }]))
  }, [presetMethod, flows])

  // Unsent input: Telegram asks before the app closes over it.
  const dirty = !!format || methods.length > 0 || notes.trim().length > 0
  useEffect(() => {
    setClosingConfirmation(dirty)
    return () => setClosingConfirmation(false)
  }, [dirty])

  // Telegram's Back button walks back through the steps before it leaves the wizard.
  useBackHandler(step > 1, () => go(step - 1))

  const pickLogo = async (file: File) => {
    setLogoError('')
    try {
      const dataUrl = await readLogo(file)
      setLogoName(file.name)
      setLogoPreview(dataUrl)
      haptic.success()
    } catch (e) {
      haptic.error()
      setLogoError(e instanceof Error ? e.message : 'Could not upload the logo')
    }
  }

  const previewOverflow = format === 'preview' && methods.length > PREVIEW_FLOWS
  const methodCount = new Set(methods.map((m) => m.id)).size
  const formatTitle = titleOf(format)
  const deliveryLabel = delivery ? DELIVERY_LABEL[delivery] : null
  const host = hostnameFromInput(website)

  const toReview = () => {
    const nextNameError = brandName.trim() ? '' : 'Enter a company or brand name'
    let nextWebsiteError = ''
    if (!website.trim()) nextWebsiteError = 'Enter a website'
    else if (!HOSTNAME.test(host)) nextWebsiteError = 'Use a hostname, such as example.com'
    const nextNotesError = notes.length > NOTES_MAX ? 'Use 1000 characters or fewer' : ''
    setNameError(nextNameError)
    setWebsiteError(nextWebsiteError)
    setNotesError(nextNotesError)
    if (nextNameError || nextWebsiteError || nextNotesError) {
      haptic.error()
      return
    }
    setWebsite(host)
    go(4)
  }

  const send = () => {
    setError('')
    if (!format || !delivery) return setError('Choose a format and how we send the flows')
    if (!ack) return setError('Confirm how the flows may be used.')
    if (!brandName.trim() || !HOSTNAME.test(host)) return setError('Check the brand step and try again')
    if (email.trim() && !EMAIL.test(email.trim())) {
      haptic.error()
      return setError('Enter a valid email address')
    }
    setSending(true)
    const request = createFlowRequest(
      {
        format,
        delivery,
        flows: methods.map((m) => ({ methodId: m.id, name: m.name, variant: m.variant })),
        brand: { name: brandName.trim(), website: host, logoName: logoName || null, logoDataUrl: logoPreview || null, notes: notes.trim() },
        contactEmail: email.trim(),
      },
      saveKit,
    )
    sessionStorage.removeItem(STORAGE_KEY)
    setClosingConfirmation(false)
    haptic.success()
    navigate(`/flows/requests/${request.ref}`, { replace: true })
  }

  const main =
    step === 1
      ? { text: 'Continue to methods', onClick: () => go(2), disabled: !(format && delivery) }
      : step === 2
        ? { text: 'Continue to brand', onClick: () => go(3), disabled: methods.length === 0 || previewOverflow }
        : step === 3
          ? { text: 'Continue to review', onClick: toReview, disabled: !brandName.trim() || !website.trim() }
          : { text: 'Send request', onClick: send, disabled: !ack, loading: sending }
  useBottomActions(main, step > 1 ? { text: 'Back', onClick: () => go(step - 1) } : null)

  return (
    <Page>
      <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Payment flows' }]} />

      <header className="space-y-2.5 pt-4 pb-4">
        <h1 className={cx('font-semibold tracking-[-0.03em] text-balance', step === 1 ? 'text-[28px] leading-[1.08]' : 'text-[20px] leading-tight')}>Payment flows, in your brand</h1>
        {step === 1 && (
          <p className="font-serif text-[17px] leading-[1.45] text-foreground/80 text-pretty">
            Step-by-step customer journeys — checkout, authorisation, success. Choose a format, then the methods; we rebuild them in your brand and send them to you.
          </p>
        )}
      </header>

      <ol className="flex items-center gap-2" aria-label="Steps">
        {STEPS.map((label, i) => {
          const current = step === i + 1
          const done = step > i + 1
          return (
            <li key={label} aria-current={current ? 'step' : undefined} className={cx('flex items-center gap-2', current ? 'min-w-0 flex-1' : 'shrink-0')}>
              <button
                type="button"
                disabled={!done}
                aria-label={`${label}${done ? ', done' : ''}`}
                onClick={() => go(i + 1)}
                className={cx(
                  'flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-[12px]',
                  current ? 'bg-foreground text-background' : done ? 'border border-foreground text-foreground' : 'border border-border text-muted-foreground',
                )}
              >
                {i + 1}
              </button>
              {current && <span className="truncate text-[13.5px] font-medium">{label}</span>}
              {current && i < STEPS.length - 1 && <span className="h-px min-w-3 flex-1 bg-border" aria-hidden />}
            </li>
          )
        })}
      </ol>

      <div className="ink-plate mt-3 rounded-[3px] px-3 py-2 font-mono text-[11px] uppercase leading-relaxed tracking-[0.1em]">
        {step === 1
          ? [formatTitle || 'Choose a format', deliveryLabel ?? 'Choose delivery'].join(' · ')
          : `${methodCount} ${methodCount === 1 ? 'method' : 'methods'} · ${methods.length} ${methods.length === 1 ? 'flow' : 'flows'} · ${formatTitle}${deliveryLabel ? ` · ${deliveryLabel}` : ''}`}
      </div>

      {step === 1 && (
        <div className="mt-6 space-y-7">
          <fieldset>
            <legend className="text-[16px] font-semibold">Choose a format</legend>
            <div className="mt-3 space-y-2.5" role="radiogroup" aria-label="Format">
              {FORMATS.map((item) => (
                <Choice key={item.id} on={format === item.id} onPick={() => setFormat(item.id)}>
                  <span className="flex min-w-0 flex-col pr-8">
                    <span className="font-medium">{item.title}</span>
                    <span className="mt-1 font-mono text-[11.5px] uppercase tracking-[0.1em] text-muted-foreground">
                      {item.price} · {item.flows}
                    </span>
                    <span className="mt-2 text-[13px] leading-snug text-muted-foreground">{item.detail}</span>
                  </span>
                </Choice>
              ))}
            </div>
            {previewOverflow ? <p className="mt-2 text-[13px] text-muted-foreground">Preview includes one flow. You have {methods.length} picked; keep one on the next step.</p> : null}
          </fieldset>
          <fieldset>
            <legend className="text-[16px] font-semibold">How should we send them?</legend>
            <p className="mt-1 text-[13px] text-muted-foreground">Required. Pick one; it applies to every flow in this request.</p>
            <div className="mt-3 space-y-2.5" role="radiogroup" aria-label="Delivery">
              {DELIVERIES.map(({ id, detail }) => {
                const Icon = DELIVERY_ICON[id]
                const on = delivery === id
                return (
                  <Choice key={id} on={on} onPick={() => setDelivery(id)}>
                    <Icon className={cx('mt-0.5 h-5 w-5 shrink-0', on ? 'text-accent' : 'text-muted-foreground')} aria-hidden />
                    <span className="flex min-w-0 flex-col pr-8">
                      <span className="font-medium">{DELIVERY_LABEL[id]}</span>
                      <span className="mt-1 text-[13px] leading-snug text-muted-foreground">{detail}</span>
                    </span>
                  </Choice>
                )
              })}
            </div>
          </fieldset>
        </div>
      )}

      {step === 2 && format && (
        <div className="mt-5">
          <MethodPicker flows={flows} catalog={catalog} picked={methods} onChange={setMethods} query={query} onQuery={setQuery} single={format === 'preview'} formatTitle={formatTitle} onChangeFormat={() => go(1)} />
        </div>
      )}

      {step === 3 && (
        <div className="mt-6 space-y-5">
          <Field label="Company or brand name" error={nameError}>
            <TextInput
              value={brandName}
              placeholder="Acme"
              autoComplete="organization"
              onChange={(e) => {
                setBrandName(e.target.value)
                setNameError('')
              }}
            />
          </Field>
          <Field label="Website" error={websiteError} hint={format === 'player' ? 'Need another domain? Add it in the notes.' : undefined}>
            <TextInput
              value={website}
              placeholder="example.com"
              inputMode="url"
              autoCapitalize="off"
              autoCorrect="off"
              onChange={(e) => {
                setWebsite(e.target.value)
                setWebsiteError('')
              }}
            />
          </Field>
          <LogoField
            fileName={logoName}
            previewUrl={logoPreview}
            error={logoError}
            onPick={(file) => void pickLogo(file)}
            onRemove={() => {
              setLogoName('')
              setLogoPreview('')
              setLogoError('')
            }}
          />
          <Field label="Notes for our team" error={notesError}>
            <TextArea
              value={notes}
              placeholder="Launching in October"
              maxLength={NOTES_MAX}
              onChange={(e) => {
                setNotes(e.target.value)
                setNotesError('')
              }}
            />
            <span className="block text-right font-mono text-[11px] text-muted-foreground">
              {notes.length} / {NOTES_MAX}
            </span>
          </Field>
          <Checkbox checked={saveKit} onChange={setSaveKit}>
            Save to my brand kit
          </Checkbox>
        </div>
      )}

      {step === 4 && (
        <div className="mt-6 space-y-5">
          <div>
            <MonoLabel className="mb-2 block">Methods</MonoLabel>
            <ul className="divide-y divide-border overflow-hidden rounded-[4px] border border-border bg-card">
              {methods.map((m) => (
                <li key={`${m.id}-${m.variant}`} className="flex items-center gap-2.5 px-3 py-2.5 text-[14px]">
                  <LogoTile src={catalog.methodById.get(m.id)?.icon} name={m.name} size={30} />
                  <span className="min-w-0 flex-1 truncate">{m.name}</span>
                  <span className="font-mono text-[11.5px] uppercase text-muted-foreground">{variantLabel(m.variant)}</span>
                </li>
              ))}
            </ul>
          </div>
          <dl className="divide-y divide-border rounded-[4px] border border-border bg-card">
            <ReviewRow label="Format">{formatTitle}</ReviewRow>
            <ReviewRow label="Delivered as">{deliveryLabel}</ReviewRow>
            <ReviewRow label="Company or brand name">{brandName.trim()}</ReviewRow>
            <ReviewRow label="Website">{host}</ReviewRow>
            <ReviewRow label="Logo">
              {logoPreview ? <img src={logoPreview} alt="" className="logo-tile ml-auto h-10 w-auto max-w-[120px] rounded-[3px] border border-border object-contain p-1" /> : <span className="text-muted-foreground">None</span>}
            </ReviewRow>
            <ReviewRow label="Notes for our team">{notes.trim() || <span className="text-muted-foreground">None</span>}</ReviewRow>
          </dl>
          <div className="text-[13.5px]">
            <button type="button" className="text-accent" onClick={() => go(3)}>
              Edit brand
            </button>
            <span className="px-2 text-muted-foreground">·</span>
            <button type="button" className="text-accent" onClick={() => go(2)}>
              Edit methods
            </button>
          </div>
          <Field label="Contact email">
            <TextInput type="email" inputMode="email" autoComplete="email" autoCapitalize="off" value={email} placeholder="you@example.com" onChange={(e) => { setEmail(e.target.value); setError('') }} />
          </Field>
          <Checkbox
            checked={ack}
            onChange={(v) => {
              setAck(v)
              setError('')
            }}
          >
            {ACK_TEXT}
          </Checkbox>
          {error ? <p className="text-[12.5px] text-destructive">{error}</p> : null}
        </div>
      )}

      {step === 1 && (
        <p className="mt-7 border-t border-border pt-4 text-[13.5px] text-muted-foreground">
          Sent a request before? <TextLink to="/account/flows">View in your account</TextLink>
        </p>
      )}
    </Page>
  )
}
