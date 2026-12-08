import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useData } from '@/lib/data'
import { createTicket, getState } from '@/lib/store'
import { haptic, hideKeyboard, tgUser, useBottomActions } from '@/tg/telegram'
import { Crumbs, Field, MonoLabel, Note, Page, PageHeader, Section, Select, TextArea, TextInput } from '@/ui'
import { Mail, SiteLink } from './inline'

const MISSING = 'Please fill in your name, email address and message.'
const INVALID_EMAIL = 'Please enter a valid email address.'
const SUPPORT_HOURS = 'Monday to Friday, 09:00–18:00 Cyprus time (EET/EEST), except Cyprus public holidays'
const SUBJECT_MAX = 200

const LINES = [
  { name: 'Support', email: 'support@pay.wiki', description: 'accounts, corrections and how to use pay.wiki.' },
  { name: 'Connect', email: 'connect@pay.wiki', description: 'partnerships, introductions, press and commercial questions.' },
  { name: 'Privacy and legal', email: 'admin@pay.wiki', description: 'data requests and legal notices.' },
]

/** Retired labels (?category=correction-to-an-entry) prefill their replacement, as on the site. */
const LEGACY: Record<string, string> = { 'Correction to an entry': 'Data correction' }

const slugOf = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

function categoryFromParam(raw: string | null, categories: string[]): string {
  const value = (raw ?? '').trim()
  if (!value) return ''
  const slug = slugOf(value)
  const current = categories.find((c) => c === value) ?? categories.find((c) => slugOf(c) === slug)
  if (current) return current
  const legacy = Object.keys(LEGACY).find((l) => l === value || slugOf(l) === slug)
  return legacy && categories.includes(LEGACY[legacy]) ? LEGACY[legacy] : ''
}

/** Site path from ?about=, used as the subject. Anything that is not a plain path is dropped. */
function aboutPath(raw: string | null): string {
  const value = (raw ?? '').trim()
  if (!value.startsWith('/') || value.startsWith('//')) return ''
  if (!/^\/[A-Za-z0-9._~/-]*$/.test(value)) return ''
  return value.slice(0, SUBJECT_MAX)
}

function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254
}

export default function Contact() {
  const content = useData('content')
  const [params] = useSearchParams()
  const categories = useMemo(() => content.contactCategories.map((c) => (typeof c === 'string' ? c : c.label)), [content])

  const [form, setForm] = useState(() => {
    const user = tgUser()
    const profile = getState().profile
    return {
      name: [profile.firstName, profile.lastName].filter(Boolean).join(' ') || (user ? [user.first_name, user.last_name].filter(Boolean).join(' ') : ''),
      email: profile.email,
      company: profile.company,
      category: categoryFromParam(params.get('category'), categories),
      subject: aboutPath(params.get('about')),
      message: '',
    }
  })
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<{ ticket: string; email: string } | null>(null)
  const set = (patch: Partial<typeof form>) => {
    setForm((prev) => ({ ...prev, ...patch }))
    setError(null)
  }

  const complete = !!form.name.trim() && !!form.email.trim() && !!form.message.trim() && !!form.category

  const submit = () => {
    setError(null)
    if (!complete) {
      haptic.error()
      setError(MISSING)
      return
    }
    if (!validateEmail(form.email.trim())) {
      haptic.error()
      setError(INVALID_EMAIL)
      return
    }
    hideKeyboard()
    const ticket = createTicket({
      name: form.name.trim(),
      email: form.email.trim(),
      company: form.company.trim(),
      category: form.category,
      subject: form.subject.trim(),
      message: form.message.trim(),
    })
    haptic.success()
    setSuccess({ ticket: ticket.ref, email: ticket.email })
    setForm({ name: '', email: '', company: '', subject: '', category: '', message: '' })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  useBottomActions({ text: 'Send message', onClick: submit, disabled: !complete })

  return (
    <Page>
      <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Contact' }]} />
      <PageHeader title="Contact" intro="Questions, corrections, partnerships or press. We reply within two business days." />

      <form
        className="space-y-4 pb-6"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <MonoLabel className="block">Message</MonoLabel>
        {success && (
          <div role="status" className="rounded-[3px] border border-accent p-3.5 text-[14px] leading-relaxed">
            Message received. Your reference is <span className="font-mono">{success.ticket}</span>. We will reply to {success.email} within two business days.
          </div>
        )}
        <Field label="Name" required>
          <TextInput value={form.name} onChange={(e) => set({ name: e.target.value })} maxLength={120} autoComplete="name" required />
        </Field>
        <Field label="Email" required>
          <TextInput type="email" inputMode="email" autoCapitalize="off" autoCorrect="off" value={form.email} onChange={(e) => set({ email: e.target.value })} maxLength={254} autoComplete="email" required />
        </Field>
        <Field label="Company">
          <TextInput value={form.company} onChange={(e) => set({ company: e.target.value })} maxLength={160} autoComplete="organization" />
        </Field>
        <Field label="Category" required>
          <Select value={form.category} onChange={(e) => set({ category: e.target.value })} required>
            <option value="" disabled>
              Select
            </option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Subject">
          <TextInput value={form.subject} onChange={(e) => set({ subject: e.target.value })} maxLength={SUBJECT_MAX} />
        </Field>
        <Field label="Message" required>
          <TextArea value={form.message} onChange={(e) => set({ message: e.target.value })} rows={6} maxLength={5000} required />
        </Field>
        {error && (
          <p className="text-[14px] text-destructive" role="alert">
            {error}
          </p>
        )}
        <p className="text-[13.5px] leading-relaxed text-muted-foreground">
          We use your details only to reply to you. See the <SiteLink href="/privacy#messages">Privacy policy</SiteLink>.
        </p>
        <Note>Prototype: this message is stored on this device only. Nothing is sent to pay.wiki.</Note>
      </form>

      <Section title="Direct lines">
        <ul className="divide-y divide-border">
          {LINES.map((line) => (
            <li key={line.name} className="py-3.5 first:pt-0">
              <p className="text-[15px] font-semibold">{line.name}</p>
              <Mail address={line.email} />
              <p className="mt-1 text-[13.5px] leading-relaxed text-muted-foreground">{line.description}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 font-mono text-[11.5px] leading-relaxed text-muted-foreground">Hours · {SUPPORT_HOURS}</p>
        <p className="mt-4 text-[14.5px]">
          <SiteLink href="/faq">Help & FAQ</SiteLink>
        </p>
      </Section>
    </Page>
  )
}
