import { setState, useStore, type Notifications } from '@/lib/store'
import { Card, Crumbs, Note, Page, PageHeader, SwitchRow } from '@/ui'
import { crumbs } from './shared'

const ROWS: { key: keyof Notifications; title: string; description: string }[] = [
  { key: 'weeklyDigest', title: 'Weekly digest of news you follow', description: 'Mondays, only if something about your favourites changed.' },
  { key: 'requestUpdates', title: 'Request updates', description: 'When a flow request or method inquiry changes status.' },
  { key: 'panelEdition', title: 'New data edition for your panel markets', description: 'Quarterly, when the growth panel data is refreshed.' },
  { key: 'productNews', title: 'Product news from pay.wiki', description: 'A few times a year.' },
]

export default function NotificationsScreen() {
  const notifications = useStore((s) => s.notifications)
  return (
    <Page>
      <Crumbs items={crumbs('Notifications')} />
      <PageHeader title="Notifications" intro="Choose what we send you. Settings save as you change them." />
      <Card>
        {ROWS.map((row) => (
          <SwitchRow
            key={row.key}
            title={row.title}
            description={row.description}
            checked={notifications[row.key]}
            onChange={(v) => setState((s) => ({ notifications: { ...s.notifications, [row.key]: v } }))}
          />
        ))}
      </Card>
      <Note className="mt-4">
        On pay.wiki these arrive by email. In Telegram they would arrive as messages from the pay.wiki bot. Prototype: your choices are stored on this device only, and nothing is sent.
      </Note>
    </Page>
  )
}
