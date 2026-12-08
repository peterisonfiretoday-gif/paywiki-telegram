import { useNavigate } from 'react-router'
import { getState, resetState, useStore } from '@/lib/store'
import { confirmDialog, haptic, inTelegram } from '@/tg/telegram'
import { Button, Crumbs, KeyValue, Note, Page, PageHeader, Section, toast } from '@/ui'
import { crumbs, identity } from './shared'

/** Everything the app keeps about the reader: the whole device store, as the site's export does per section. */
function exportJson(): string {
  const s = getState()
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      source: 'pay.wiki Telegram app (prototype, device storage)',
      profile: s.profile,
      favourites: s.favourites,
      notifications: s.notifications,
      cart: s.cart,
      business: s.business,
      inquiries: s.inquiries,
      flowRequests: s.flowRequests,
      brandKit: s.brandKit,
      panel: s.panel,
      tickets: s.tickets,
      statusReports: s.statusReports,
      activity: s.activity,
      settings: s.settings,
      prefs: s.prefs,
    },
    null,
    2,
  )
}

async function downloadData() {
  const json = exportJson()
  const name = `paywiki-data-${new Date().toISOString().slice(0, 10)}.json`
  // Telegram's in-app webviews often ignore <a download>, so the clipboard is the fallback there.
  if (!inTelegram) {
    try {
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
      const a = document.createElement('a')
      a.href = url
      a.download = name
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 2000)
      haptic.success()
      toast(`Saved ${name}`)
      return
    } catch {
      /* fall through to the clipboard */
    }
  }
  try {
    await navigator.clipboard.writeText(json)
    haptic.success()
    toast('Your data was copied as JSON')
  } catch {
    haptic.error()
    toast('Could not export your data')
  }
}

export default function SecurityScreen() {
  const navigate = useNavigate()
  const profile = useStore((s) => s.profile)
  const id = identity(profile)

  const remove = async () => {
    const ok = await confirmDialog('Delete your data? Your profile, favourites, requests and panel settings on this device are removed. This cannot be undone.')
    if (!ok) return
    resetState()
    haptic.success()
    toast('Your data was deleted')
    navigate('/account', { replace: true })
  }

  return (
    <Page>
      <Crumbs items={crumbs('Sign-in & security')} />
      <PageHeader title="Sign-in & security" intro="Your sign-in details and your data." />

      <Section label="Sign-in" className="border-t-0 pt-0">
        <KeyValue
          rows={[
            { label: 'Method', value: 'Telegram' },
            { label: 'Signed in as', value: id.telegram ? `${id.name}${id.username ? ` · @${id.username}` : ''}` : 'Guest (not opened in Telegram)' },
            { label: 'Password', value: 'None. Telegram signs you in.' },
          ]}
        />
        <p className="mt-3 font-serif text-[15px] leading-[1.5] text-muted-foreground text-pretty">
          {id.telegram
            ? `You are signed in with Telegram as ${id.name}. There is no password or second step to manage here: your Telegram account and its own two-step verification protect the sign-in.`
            : 'You are browsing as a guest. Open the app in Telegram and you are signed in with your Telegram account; there is no password to manage.'}
        </p>
      </Section>

      <Section title="Your data">
        <div className="divide-y divide-border rounded-[4px] border border-border bg-card">
          <div className="space-y-2.5 p-4">
            <div className="text-[15px] font-medium">Download your data</div>
            <p className="text-[13.5px] leading-snug text-muted-foreground">Profile, favourites, requests and panel settings as one JSON file.</p>
            <Button variant="ink" onClick={() => void downloadData()}>
              Download my data
            </Button>
          </div>
          <div className="space-y-2.5 p-4">
            <div className="text-[15px] font-medium">Delete my data</div>
            <p className="text-[13.5px] leading-snug text-muted-foreground">Everything this app stores about you is removed from this device. Open requests are closed.</p>
            <Button variant="danger" onClick={() => void remove()}>
              Delete my data
            </Button>
          </div>
        </div>
        <Note className="mt-4">
          On pay.wiki, accounts are deleted within 10 working days and confirmed by e-mail. Prototype: everything is stored on this device, so deletion is immediate.
        </Note>
      </Section>
    </Page>
  )
}
