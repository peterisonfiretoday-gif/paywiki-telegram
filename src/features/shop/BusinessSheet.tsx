import { useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { useData } from '@/lib/data'
import { BUSINESS_TYPES } from '@/lib/domain'
import type { BusinessDetails } from '@/lib/store'
import type { MccCode } from '@/lib/types'
import { haptic, hideKeyboard, setClosingConfirmation } from '@/tg/telegram'
import { Button, Checkbox, Field, Select, Sheet, TextArea, TextInput } from '@/ui'
import { SHARE_CONSENT_TEXT } from './shopLib'

const NOTES_MAX = 2000

/** "12 000", "12,000" or "€12000" → a number; blank → null; anything else → invalid. */
function amount(value: string): number | null | 'invalid' {
  const cleaned = value.replace(/[\s,€]/g, '')
  if (!cleaned) return null
  const parsed = Number(cleaned)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 'invalid'
}

function normaliseUrl(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
}

/** Search-as-you-type merchant category choice: merchants rarely know their code, so search runs over names too. */
function MccPicker({ value, onChange, codes }: { value: string; onChange: (code: string) => void; codes: MccCode[] }) {
  const [q, setQ] = useState('')
  const selected = value ? codes.find((c) => c.code === value) : undefined
  const matches = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return []
    const pool = codes.filter((c) => !c.brand)
    const starts = pool.filter((c) => c.code.startsWith(needle) || c.name.toLowerCase().startsWith(needle))
    const contains = pool.filter((c) => !starts.includes(c) && `${c.name} ${c.description} ${c.category}`.toLowerCase().includes(needle))
    return [...starts, ...contains].slice(0, 8)
  }, [q, codes])

  if (value) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-[3px] border border-input bg-card px-3 py-2.5">
        <span className="min-w-0 text-[15px] leading-snug">
          <span className="font-mono text-[13px] text-muted-foreground">MCC {value}</span>
          {selected && <span className="block truncate">{selected.name}</span>}
        </span>
        <button type="button" aria-label="Change category" className="flex h-9 w-9 shrink-0 items-center justify-center text-muted-foreground" onClick={() => onChange('')}>
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
    )
  }
  return (
    <div>
      <TextInput id="inquiry-mcc" value={q} onChange={(e) => setQ(e.target.value)} placeholder="What do you sell? e.g. software, travel, clothing" autoComplete="off" />
      {q.trim() &&
        (matches.length === 0 ? (
          <p className="pt-2 text-[13.5px] text-muted-foreground">No category matches. Try a broader word.</p>
        ) : (
          <div className="mt-1.5 divide-y divide-border overflow-hidden rounded-[3px] border border-border bg-card">
            {matches.map((c) => (
              <button
                key={c.code}
                type="button"
                className="press flex w-full items-baseline gap-2.5 px-3 py-2.5 text-left"
                onClick={() => {
                  haptic.select()
                  onChange(c.code)
                  setQ('')
                  hideKeyboard()
                }}
              >
                <span className="font-mono text-[12px] text-muted-foreground">{c.code}</span>
                <span className="min-w-0 text-[14px] leading-snug">
                  {c.name}
                  <span className="block font-mono text-[10.5px] uppercase tracking-[0.06em] text-muted-foreground">{c.category}</span>
                </span>
              </button>
            ))}
          </div>
        ))}
    </div>
  )
}

/**
 * "About your business": a few facts sent with the inquiry (the site's ShopInquiryDetailsDialog).
 * Everything except the merchant category is optional.
 */
export function BusinessSheet({ initial, methodCount, onClose, onSave }: { initial: BusinessDetails | null; methodCount: number; onClose: () => void; onSave: (details: BusinessDetails) => void }) {
  const mcc = useData('mcc')
  const content = useData('content')
  const [mccCode, setMccCode] = useState(initial?.mcc ?? '')
  const [businessType, setBusinessType] = useState(initial?.businessType ?? '')
  const [website, setWebsite] = useState(initial?.website ?? '')
  const [country, setCountry] = useState(initial?.registrationCountry ?? '')
  const [monthlyVolume, setMonthlyVolume] = useState(initial?.monthlyVolumeEur ?? '')
  const [averageTicket, setAverageTicket] = useState(initial?.averageTicketEur ?? '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [share, setShare] = useState(initial?.shareConsent ?? false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const markets = useMemo(() => [...content.markets].sort((a, b) => a.name.localeCompare(b.name)), [content])

  const touch = () => setClosingConfirmation(true)

  const submit = () => {
    const found: Record<string, string> = {}
    if (!mccCode) found.mcc = 'Choose the category that best describes what you sell.'
    const volume = amount(monthlyVolume)
    const ticket = amount(averageTicket)
    if (volume === 'invalid') found.monthlyVolume = 'Enter a number in EUR.'
    if (ticket === 'invalid') found.averageTicket = 'Enter a number in EUR.'
    const site = normaliseUrl(website)
    if (site && (site.length > 300 || !/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(site))) found.website = 'Enter a valid web address.'
    if (notes.length > NOTES_MAX) found.notes = `Keep it under ${NOTES_MAX} characters.`
    setErrors(found)
    if (Object.keys(found).length > 0) {
      haptic.error()
      return
    }
    onSave({
      mcc: mccCode,
      businessType: businessType.trim().slice(0, 100),
      website: site ?? '',
      registrationCountry: country,
      monthlyVolumeEur: volume == null || volume === 'invalid' ? '' : String(volume),
      averageTicketEur: ticket == null || ticket === 'invalid' ? '' : String(ticket),
      notes: notes.trim(),
      shareConsent: share,
    })
  }

  return (
    <Sheet
      open
      tall
      onClose={onClose}
      title="About your business"
      footer={
        <Button variant="primary" size="lg" full onClick={submit}>
          Save details
        </Button>
      }
    >
      <p className="mb-4 text-[14px] text-muted-foreground">
        A few facts so we can answer your inquiry for {methodCount} {methodCount === 1 ? 'method' : 'methods'}.
      </p>
      <div className="space-y-5" onChange={touch}>
        <Field label="What you sell (merchant category)" error={errors.mcc}>
          <MccPicker
            value={mccCode}
            codes={mcc.codes}
            onChange={(code) => {
              touch()
              setMccCode(code)
              if (code) setErrors(({ mcc: _cleared, ...rest }) => rest)
            }}
          />
        </Field>
        <Field label="Business type (optional)">
          <Select value={businessType} onChange={(e) => setBusinessType(e.target.value)}>
            <option value="">Select…</option>
            {BUSINESS_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Website (optional)" error={errors.website}>
          <TextInput value={website} placeholder="example.com" inputMode="url" autoCapitalize="off" autoCorrect="off" onChange={(e) => setWebsite(e.target.value)} />
        </Field>
        <Field label="Where your company is registered (optional)">
          <Select value={country} onChange={(e) => setCountry(e.target.value)}>
            <option value="">Select…</option>
            {markets.map((m) => (
              <option key={m.code} value={m.code}>
                {m.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Monthly volume, EUR (optional)" error={errors.monthlyVolume}>
          <TextInput inputMode="numeric" value={monthlyVolume} onChange={(e) => setMonthlyVolume(e.target.value)} />
        </Field>
        <Field label="Average ticket, EUR (optional)" error={errors.averageTicket}>
          <TextInput inputMode="numeric" value={averageTicket} onChange={(e) => setAverageTicket(e.target.value)} />
        </Field>
        <Field
          label="Anything else (optional)"
          error={errors.notes}
          hint="Providers may see this note before you are introduced. Leave out your name, e-mail, phone and website; we remove any we find."
        >
          <TextArea rows={3} maxLength={NOTES_MAX} value={notes} placeholder="Timeline, current provider, must-have features." onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <div className="rounded-[3px] border border-border p-3">
          <Checkbox
            checked={share}
            onChange={(v) => {
              touch()
              setShare(v)
            }}
          >
            {SHARE_CONSENT_TEXT}
            <span className="mt-1 block text-muted-foreground">Optional. Without it, only the pay.wiki team handles your inquiry.</span>
          </Checkbox>
        </div>
      </div>
    </Sheet>
  )
}
