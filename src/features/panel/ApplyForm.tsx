import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { BUSINESS_TYPES } from '@/lib/domain'
import { getState } from '@/lib/store'
import { haptic, hideKeyboard, setClosingConfirmation, useBottomActions } from '@/tg/telegram'
import { Crumbs, Field, KeyValue, Page, PageHeader, Section, Select, TextArea, TextInput, toast } from '@/ui'
import { submitApplication, usePanel } from './state'

/** The site's jurisdiction list for the merchant application. */
const JURISDICTIONS = [
  'United States', 'United Kingdom', 'Canada', 'Australia', 'Germany', 'France', 'Italy', 'Spain', 'Netherlands', 'Belgium',
  'Switzerland', 'Austria', 'Sweden', 'Norway', 'Denmark', 'Finland', 'Ireland', 'Portugal', 'Greece', 'Poland',
  'Japan', 'South Korea', 'Singapore', 'Hong Kong', 'Brazil', 'Mexico', 'Argentina', 'South Africa', 'Other',
]

interface Form {
  businessName: string
  jurisdiction: string
  website: string
  businessType: string
  monthlyVolume: string
  licensing: string
  description: string
}

function validUrl(value: string): boolean {
  const v = value.trim()
  if (!v) return true
  try {
    const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`)
    return u.hostname.includes('.') && !/\s/.test(v)
  } catch {
    return false
  }
}

function validate(f: Form): Partial<Record<keyof Form, string>> {
  const e: Partial<Record<keyof Form, string>> = {}
  if (f.businessName.trim().length < 2) e.businessName = 'Business name must be at least 2 characters long'
  if (!f.jurisdiction) e.jurisdiction = 'Jurisdiction is required'
  if (!f.businessType) e.businessType = 'Business type is required'
  if (!validUrl(f.website)) e.website = 'Website must be a valid URL'
  if (!f.description.trim()) e.description = 'Business description is required'
  return e
}

export default function ApplyForm() {
  const navigate = useNavigate()
  const { panel } = usePanel()
  const editing = !!panel.application
  const initial = useMemo<Form>(() => {
    const a = getState().panel.application
    const p = getState().profile
    return {
      businessName: a?.businessName ?? p.company ?? '',
      jurisdiction: a?.jurisdiction ?? '',
      website: a?.website ?? p.companyWebsite ?? '',
      businessType: a?.businessType ?? ((BUSINESS_TYPES as readonly string[]).includes(p.businessType) ? p.businessType : ''),
      monthlyVolume: a?.monthlyVolume ?? '',
      licensing: a?.licensing ?? '',
      description: a?.description ?? '',
    }
  }, [])
  const [form, setForm] = useState<Form>(initial)
  const [touched, setTouched] = useState(false)
  const errors = validate(form)
  const shown = touched ? errors : {}
  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    setClosingConfirmation(true)
  }

  const submit = () => {
    hideKeyboard()
    if (Object.keys(errors).length) {
      setTouched(true)
      haptic.error()
      toast(Object.values(errors)[0] ?? 'Check the form')
      return
    }
    submitApplication({
      businessName: form.businessName.trim(),
      jurisdiction: form.jurisdiction,
      website: form.website.trim(),
      businessType: form.businessType,
      monthlyVolume: form.monthlyVolume.trim(),
      licensing: form.licensing.trim(),
      description: form.description.trim(),
    })
    setClosingConfirmation(false)
    haptic.success()
    toast(editing ? 'Application Updated' : 'Application Submitted')
    navigate('/product-growth-panel', { replace: true })
  }

  useBottomActions({ text: editing ? 'Update Application' : 'Submit Application', onClick: submit })

  return (
    <Page>
      <Crumbs items={[{ label: 'Account', to: '/account' }, { label: 'Growth panel', to: '/account/growth-panel' }, { label: 'Application' }]} />
      <PageHeader
        eyebrow="Product growth panel"
        title={editing ? 'Edit Merchant Application' : 'Merchant Application'}
        intro="Three short steps, reviewed within two to three business days."
      />

      <Section label="1 · Business" className="border-t-0 pt-0">
        <div className="space-y-4">
          <Field label="Business Name" required error={shown.businessName}>
            <TextInput value={form.businessName} onChange={(e) => set('businessName', e.target.value)} placeholder="Enter your business name" autoComplete="organization" />
          </Field>
          <Field label="Jurisdiction" required error={shown.jurisdiction}>
            <Select value={form.jurisdiction} onChange={(e) => set('jurisdiction', e.target.value)}>
              <option value="">Select jurisdiction</option>
              {JURISDICTIONS.map((j) => (
                <option key={j} value={j}>
                  {j}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Website URL" error={shown.website}>
            <TextInput value={form.website} onChange={(e) => set('website', e.target.value)} placeholder="yourwebsite.com" inputMode="url" autoCapitalize="none" autoCorrect="off" />
          </Field>
        </div>
      </Section>

      <Section label="2 · Details">
        <div className="space-y-4">
          <Field label="Business Type" required error={shown.businessType}>
            <Select value={form.businessType} onChange={(e) => set('businessType', e.target.value)}>
              <option value="">Select business type</option>
              {BUSINESS_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Monthly Volume" hint="Monthly transaction volume in USD (optional)">
            <TextInput type="number" inputMode="decimal" min={0} step="0.01" value={form.monthlyVolume} onChange={(e) => set('monthlyVolume', e.target.value)} placeholder="0.00" />
          </Field>
          <Field label="Licensing Information">
            <TextArea rows={3} value={form.licensing} onChange={(e) => set('licensing', e.target.value)} placeholder="Describe any relevant licenses, certifications, or regulatory compliance..." />
          </Field>
        </div>
      </Section>

      <Section label="3 · Description">
        <Field label="Business Description" required error={shown.description}>
          <TextArea
            rows={6}
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
            placeholder="Provide a detailed description of your business, including products/services offered, target market, and business model..."
          />
        </Field>
      </Section>

      <Section title="Application Summary">
        <KeyValue
          rows={[
            { label: 'Business Name', value: form.businessName.trim() || '—' },
            { label: 'Business Type', value: form.businessType || '—' },
            { label: 'Jurisdiction', value: form.jurisdiction || '—' },
            { label: 'Website', value: form.website.trim() || '—' },
          ]}
        />
      </Section>
    </Page>
  )
}
