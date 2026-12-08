import { useMemo } from 'react'
import { useCatalog, useData } from '@/lib/data'
import { initials, isoDate } from '@/lib/format'
import { useStore, type Activity } from '@/lib/store'
import { Card, ListRow, MonoLabel, NewsRow, Page, Section, TextLink } from '@/ui'
import { PANEL_FORMATS, panelView, periodFor } from '../panel/logic'
import { flowOpen, identity, inquiryOpen, profileCompletion } from './shared'

const ACTIVITY_LABEL: Record<Activity['kind'], string> = {
  inquiry: 'Method inquiry',
  flow: 'Payment flows',
  panel: 'Growth panel',
  favourite: 'Favourites',
  contact: 'Contact',
  report: 'Status report',
}

const LINKS: { label: string; items: { to: string; label: string }[] }[] = [
  {
    label: 'Account',
    items: [
      { to: '/account/profile', label: 'Profile' },
      { to: '/account/security', label: 'Sign-in & security' },
      { to: '/account/notifications', label: 'Notifications' },
    ],
  },
  {
    label: 'Following',
    items: [
      { to: '/account/favourites', label: 'Favourites' },
      { to: '/news?view=following', label: 'News for you' },
    ],
  },
  {
    label: 'Products',
    items: [
      { to: '/account/growth-panel', label: 'Product growth panel' },
      { to: '/account/flows', label: 'Payment flows' },
      { to: '/account/purchases', label: 'Purchases' },
      { to: '/shop', label: 'Shop' },
    ],
  },
  { label: 'App', items: [{ to: '/settings', label: 'Settings' }] },
]

function SummaryCard({ label, value, text, to, link }: { label: string; value: string; text: string; to: string; link: string }) {
  return (
    <div className="flex flex-col gap-1.5 px-4 py-3.5">
      <MonoLabel>{label}</MonoLabel>
      <div className="text-[19px] font-semibold leading-tight tracking-[-0.025em]">{value}</div>
      <p className="font-serif text-[14.5px] leading-snug text-muted-foreground">{text}</p>
      <div>
        <TextLink to={to} arrow className="text-[13.5px]">
          {link}
        </TextLink>
      </div>
    </div>
  )
}

export default function AccountOverview() {
  const catalog = useCatalog()
  const news = useData('news')
  const profile = useStore((s) => s.profile)
  const panel = useStore((s) => s.panel)
  const favourites = useStore((s) => s.favourites)
  const inquiries = useStore((s) => s.inquiries)
  const flowRequests = useStore((s) => s.flowRequests)
  const activity = useStore((s) => s.activity)

  const id = identity(profile)
  const done = profileCompletion(profile)
  const view = panelView(panel)
  const spec = PANEL_FORMATS[panel.format]
  const period = periodFor(panel)
  const open = inquiries.filter(inquiryOpen).length + flowRequests.filter(flowOpen).length
  const following = favourites.methods.length + favourites.banks.length + favourites.countries.length

  const panelValue =
    view === 'pending'
      ? 'In review'
      : view === 'none'
        ? 'Not applied'
        : view === 'ended'
          ? `${spec.label} ended`
          : `${spec.label} · ${panel.markets.length} of ${spec.cap} markets${period.daysLeft != null ? ` · ${period.daysLeft} ${period.daysLeft === 1 ? 'day' : 'days'} left` : ''}`
  const panelText =
    view === 'pending'
      ? 'We are reading the application.'
      : view === 'none'
        ? 'Apply to see where your shoppers pay.'
        : view === 'ended'
          ? 'The panel is locked until paid formats open; your markets are kept.'
          : 'Weighted reach across your target markets.'

  const followed = useMemo(() => {
    const methods = new Set(favourites.methods.map((f) => f.id))
    const countries = new Set(favourites.countries.map((f) => f.id))
    const bankMethods = new Set(favourites.banks.flatMap((f) => catalog.bankById.get(f.id)?.methodIds ?? []))
    return news.filter((n) => n.methodIds.some((m) => methods.has(m) || bankMethods.has(m)) || n.countryCodes.some((c) => countries.has(c))).slice(0, 3)
  }, [news, favourites, catalog])

  const heading = done.missing.length === 0 ? 'Profile complete' : `Add ${done.missing.slice(0, 2).join(' and ')}`

  return (
    <Page>
      <header className="flex items-center gap-3.5 pt-5 pb-5">
        {id.photoUrl ? (
          <img src={id.photoUrl} alt="" className="h-14 w-14 shrink-0 rounded-[3px] border border-border object-cover" />
        ) : (
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[3px] border border-border bg-card font-mono text-[16px] text-muted-foreground">{initials(id.name) || 'G'}</span>
        )}
        <div className="min-w-0">
          <MonoLabel className="block">Account</MonoLabel>
          <h1 className="truncate text-[26px] font-semibold leading-[1.1] tracking-[-0.03em]">{id.name}</h1>
          <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">
            {id.telegram ? `Signed in with Telegram${id.username ? ` · @${id.username}` : ''}` : 'Guest · open the app in Telegram to sign in'}
          </p>
        </div>
      </header>

      <div className="rounded-[4px] border border-border bg-card p-4">
        <div className="flex items-baseline justify-between gap-3">
          <MonoLabel>Profile {done.percent}% complete</MonoLabel>
          <TextLink to="/account/profile" arrow className="text-[13.5px]">
            {done.missing.length ? 'Complete profile' : 'Edit profile'}
          </TextLink>
        </div>
        <div className="mt-3 h-1.5 bg-muted">
          <div className="h-full bg-accent" style={{ width: `${done.percent}%` }} />
        </div>
        <div className="mt-3 text-[16px] font-semibold tracking-[-0.02em]">{heading}</div>
        <p className="mt-1 font-serif text-[14.5px] leading-snug text-muted-foreground">They prefill flow requests, shop inquiries and the growth panel application.</p>
      </div>

      <Card className="mt-4">
        <SummaryCard label="Product growth panel" value={panelValue} text={panelText} to="/account/growth-panel" link="Manage panel" />
        <SummaryCard label="Open requests" value={String(open)} text="Requests that are still with pay.wiki." to="/account/purchases" link="View purchases" />
        <SummaryCard
          label="Following"
          value={String(following)}
          text={following ? `${favourites.methods.length} methods · ${favourites.banks.length} banks · ${favourites.countries.length} countries` : 'Methods you follow.'}
          to="/account/favourites"
          link="Edit favourites"
        />
      </Card>

      <Section title="News about what you follow" action={<TextLink to="/news?view=following" arrow>All news for you</TextLink>}>
        {followed.length ? (
          <Card>
            {followed.map((n) => (
              <NewsRow key={n.id} item={n} />
            ))}
          </Card>
        ) : following ? (
          <p className="font-serif text-[15px] leading-[1.5] text-muted-foreground">
            Nothing new about what you follow. <TextLink to="/news">All news</TextLink>
          </p>
        ) : (
          <p className="font-serif text-[15px] leading-[1.5] text-muted-foreground">
            Follow methods, banks or countries to see news about them here. <TextLink to="/account/favourites">Favourites</TextLink>
          </p>
        )}
      </Section>

      <Section title="Recent activity" action={<TextLink to="/account/purchases" arrow>Purchases</TextLink>}>
        {activity.length ? (
          <Card>
            {activity.slice(0, 6).map((a, i) => (
              <ListRow key={a.at + i} to={a.href} title={a.text} meta={`${isoDate(a.at)} · ${ACTIVITY_LABEL[a.kind]}`} />
            ))}
          </Card>
        ) : (
          <p className="font-serif text-[15px] leading-[1.5] text-muted-foreground">No purchases yet.</p>
        )}
      </Section>

      {LINKS.map((group) => (
        <Section key={group.label} label={group.label}>
          <Card>
            {group.items.map((item) => (
              <ListRow key={item.to} to={item.to} title={item.label} />
            ))}
          </Card>
        </Section>
      ))}
    </Page>
  )
}
