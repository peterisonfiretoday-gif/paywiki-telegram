import { useEffect, useState } from 'react'
import { useData, useDataSource } from '@/lib/data'
import { useSession, type SessionState } from '@/lib/session'
import { resetState, setState, useStore, type ThemeChoice } from '@/lib/store'
import { shortDate } from '@/lib/format'
import { addToHomeScreen, canAddToHome, canFullscreen, cloud, confirmDialog, haptic, homeScreenStatus, inTelegram, tg, tgUser } from '@/tg/telegram'
import { Button, Card, KeyValue, MonoLabel, Note, Page, PageHeader, Segmented, SwitchRow, toast } from '@/ui'

export default function SettingsScreen() {
  const settings = useStore((s) => s.settings)
  const meta = useData('meta')
  const [home, setHome] = useState<'unsupported' | 'unknown' | 'added' | 'missed'>('unsupported')
  useEffect(() => {
    void homeScreenStatus().then(setHome)
  }, [])
  const patch = (p: Partial<typeof settings>) => setState((s) => ({ settings: { ...s.settings, ...p } }))
  const user = tgUser()
  const source = useDataSource()
  const session = useSession()
  const live = meta.source === 'live'

  return (
    <Page>
      <PageHeader eyebrow="Settings" title="App settings" />

      <section className="pb-5">
        <MonoLabel className="mb-2 block">Appearance</MonoLabel>
        <Card>
          <div className="px-3 py-3">
            <div className="mb-2.5 text-[15px] font-medium">Theme</div>
            <Segmented<ThemeChoice>
              full
              value={settings.theme}
              onChange={(theme) => patch({ theme })}
              ariaLabel="Theme"
              options={[
                { value: 'system', label: inTelegram ? 'Telegram' : 'System' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
              ]}
            />
            <p className="mt-2 text-[13px] text-muted-foreground">
              {inTelegram ? 'Follows your Telegram theme unless you pick one. ' : 'Follows your device unless you pick one. '}Both use the pay.wiki palette.
            </p>
          </div>
          {canFullscreen() && (
            <SwitchRow title="Full screen" description="Hide the Telegram header and use the whole display." checked={settings.fullscreen} onChange={(fullscreen) => patch({ fullscreen })} />
          )}
          <SwitchRow
            title="Haptic feedback"
            description="A light tap on selections and confirmations."
            checked={settings.haptics}
            onChange={(haptics) => {
              patch({ haptics })
              if (haptics) setTimeout(() => haptic.success(), 50)
            }}
          />
        </Card>
      </section>

      {canAddToHome() && (
        <section className="pb-5">
          <MonoLabel className="mb-2 block">Home screen</MonoLabel>
          <Card>
            <div className="flex items-center justify-between gap-3 px-3 py-3">
              <div className="min-w-0">
                <div className="text-[15px] font-medium">Add pay.wiki to the home screen</div>
                <div className="mt-0.5 text-[13px] text-muted-foreground">{home === 'added' ? 'Already on your home screen.' : 'Open the app with one tap, like a native one.'}</div>
              </div>
              <Button variant="outline" disabled={home === 'added'} onClick={() => addToHomeScreen()}>
                {home === 'added' ? 'Added' : 'Add'}
              </Button>
            </div>
          </Card>
        </section>
      )}

      <section className="pb-5">
        <MonoLabel className="mb-2 block">Data on this device</MonoLabel>
        <Note className="mb-2.5">
          Favourites, the inquiry cart, requests, the growth-panel set-up and your profile are stored on this device.
          {cloud.available() ? ' Settings and favourites are also saved to your Telegram cloud storage, so they follow you to another device.' : ''}
        </Note>
        <Button
          variant="danger"
          full
          onClick={async () => {
            if (await confirmDialog('Delete everything this app stored on this device? This cannot be undone.')) {
              resetState()
              cloud.remove('pw_fav')
              haptic.success()
              toast('Local data deleted')
            }
          }}
        >
          Delete local data
        </Button>
      </section>

      <section className="pb-5">
        <MonoLabel className="mb-2 block">About this prototype</MonoLabel>
        <KeyValue
          rows={[
            { label: 'Data', value: live ? `Live, loaded ${shortDate(meta.liveAt ?? meta.snapshotAt)}` : `Sample snapshot, ${shortDate(meta.snapshotAt)}` },
            { label: 'Methods', value: live ? String(meta.catalogue.methods) : `${meta.sample.methods} of ${meta.catalogue.methods}` },
            { label: 'Banks', value: live ? String(meta.catalogue.banks) : `${meta.sample.banks} of ${meta.catalogue.banks}` },
            { label: 'News', value: live ? String(meta.catalogue.news) : `${meta.sample.news} of ${meta.catalogue.news}` },
            { label: 'Countries', value: String(meta.countries.total) },
            { label: 'Database', value: source === 'live' ? 'pay.wiki production (read only)' : source === 'pending' ? 'Connecting…' : 'Not connected' },
            { label: 'Signed in as', value: user ? `${user.first_name}${user.username ? ` (@${user.username})` : ''}` : 'Guest (browser preview)' },
            { label: 'Sign-in check', value: sessionLabel(session) },
            { label: 'Telegram', value: inTelegram && tg ? `${tg.platform} · Bot API ${tg.version}` : 'Not inside Telegram' },
          ]}
        />
      </section>
    </Page>
  )
}

function sessionLabel(s: SessionState): string {
  switch (s.status) {
    case 'outside':
      return 'Not inside Telegram'
    case 'checking':
      return 'Checking…'
    case 'verified':
      return 'Verified by the server'
    case 'rejected':
      return `Refused (${s.reason})`
    case 'unavailable':
      return 'Server not reachable'
  }
}
