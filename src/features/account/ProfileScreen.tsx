import { useMemo, useState } from 'react'
import { useData } from '@/lib/data'
import { BUSINESS_TYPES, VOLUME_BANDS } from '@/lib/domain'
import { getState, setState, useStore, type Profile } from '@/lib/store'
import { haptic, hideKeyboard, setClosingConfirmation, tgUser, useBottomActions } from '@/tg/telegram'
import { Crumbs, Field, Page, PageHeader, Section, Select, TextInput, toast } from '@/ui'
import { crumbs } from './shared'

type Form = Omit<Profile, 'firstName' | 'lastName'> & { fullName: string }

function toForm(p: Profile): Form {
  const { firstName, lastName, ...rest } = p
  return { ...rest, fullName: [firstName, lastName].filter(Boolean).join(' ') }
}

function websiteOk(value: string): boolean {
  const v = value.trim()
  if (!v) return true
  try {
    const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`)
    return u.hostname.includes('.') && !/\s/.test(v)
  } catch {
    return false
  }
}

const tooLong = (n: number) => `Use ${n} characters or fewer`

/** The site's profile rules (lib/account/profile.ts). */
function validate(f: Form): Partial<Record<keyof Form, string>> {
  const e: Partial<Record<keyof Form, string>> = {}
  const name = f.fullName.trim()
  if (!name) e.fullName = 'Full name is required'
  else if (name.length > 100) e.fullName = tooLong(100)
  if (f.jobTitle.trim().length > 100) e.jobTitle = tooLong(100)
  const email = f.email.trim()
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = 'Enter a valid email address'
  const phone = f.phone.trim()
  if (phone.length > 32) e.phone = tooLong(32)
  else if (phone && !/^\+?[0-9][0-9\s]*$/.test(phone)) e.phone = 'Use digits, spaces, and an optional leading +'
  if (f.company.trim().length > 200) e.company = tooLong(200)
  if (f.companyWebsite.trim().length > 300) e.companyWebsite = tooLong(300)
  else if (!websiteOk(f.companyWebsite)) e.companyWebsite = 'Enter a valid website'
  return e
}

export default function ProfileScreen() {
  const content = useData('content')
  const stored = useStore((s) => s.profile)
  const storedForm = useMemo(() => toForm(stored), [stored])
  const [form, setForm] = useState<Form>(() => {
    const f = toForm(getState().profile)
    const user = tgUser()
    // The Telegram name is the starting point until the reader saves their own.
    return f.fullName || !user ? f : { ...f, fullName: [user.first_name, user.last_name].filter(Boolean).join(' ') }
  })
  const errors = validate(form)
  const valid = Object.keys(errors).length === 0
  const dirty = (Object.keys(form) as (keyof Form)[]).some((k) => form[k].trim() !== storedForm[k])
  const countries = useMemo(() => [...content.markets].sort((a, b) => a.name.localeCompare(b.name)), [content])

  const set = <K extends keyof Form>(key: K, value: string) => {
    setForm((f) => ({ ...f, [key]: value }))
    setClosingConfirmation(true)
  }

  const save = () => {
    hideKeyboard()
    if (!valid) {
      haptic.error()
      toast(Object.values(errors)[0] ?? 'Check the form')
      return
    }
    const [firstName = '', ...rest] = form.fullName.trim().split(/\s+/)
    setState({
      profile: {
        firstName,
        lastName: rest.join(' '),
        email: form.email.trim(),
        phone: form.phone.trim(),
        jobTitle: form.jobTitle.trim(),
        company: form.company.trim(),
        companyWebsite: form.companyWebsite.trim(),
        companyCountry: form.companyCountry,
        businessType: form.businessType,
        volumeBand: form.volumeBand,
      },
    })
    setForm((f) => ({ ...f, fullName: f.fullName.trim().replace(/\s+/g, ' ') }))
    setClosingConfirmation(false)
    haptic.success()
    toast('Profile saved')
  }

  useBottomActions({ text: 'Save changes', onClick: save, disabled: !dirty || !valid })

  return (
    <Page>
      <Crumbs items={crumbs('Profile')} />
      <PageHeader title="Profile" intro="How you appear on pay.wiki, and the details we prefill when you send a request." />

      <Section label="Visible only to you and pay.wiki staff" title="Personal" className="border-t-0 pt-0">
        <div className="space-y-4">
          <Field label="Full name" required error={errors.fullName}>
            <TextInput value={form.fullName} onChange={(e) => set('fullName', e.target.value)} autoComplete="name" />
          </Field>
          <Field label="Job title" error={errors.jobTitle}>
            <TextInput value={form.jobTitle} onChange={(e) => set('jobTitle', e.target.value)} autoComplete="organization-title" />
          </Field>
          <Field label="Email" error={errors.email}>
            <TextInput type="email" inputMode="email" autoCapitalize="none" autoCorrect="off" value={form.email} onChange={(e) => set('email', e.target.value)} autoComplete="email" />
          </Field>
          <Field label="Phone (optional)" error={errors.phone}>
            <TextInput type="tel" inputMode="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} autoComplete="tel" />
          </Field>
        </div>
      </Section>

      <Section label="Used for flow requests, shop inquiries and the panel application" title="Company">
        <div className="space-y-4">
          <Field label="Company name" error={errors.company}>
            <TextInput value={form.company} onChange={(e) => set('company', e.target.value)} autoComplete="organization" />
          </Field>
          <Field label="Website" error={errors.companyWebsite}>
            <TextInput value={form.companyWebsite} onChange={(e) => set('companyWebsite', e.target.value)} placeholder="https://" inputMode="url" autoCapitalize="none" autoCorrect="off" />
          </Field>
          <Field label="Business type">
            <Select value={form.businessType} onChange={(e) => set('businessType', e.target.value)}>
              <option value="">Select…</option>
              {BUSINESS_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Country">
            <Select value={form.companyCountry} onChange={(e) => set('companyCountry', e.target.value)}>
              <option value="">Select…</option>
              {countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Monthly online volume" hint="Prefills shop inquiries and the panel application.">
            <Select value={form.volumeBand} onChange={(e) => set('volumeBand', e.target.value)}>
              <option value="">Select…</option>
              {VOLUME_BANDS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Section>
    </Page>
  )
}
