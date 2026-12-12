import {
  Activity,
  BadgeDollarSign,
  BookOpen,
  Building2,
  CalendarDays,
  Coins,
  FileText,
  Flag as FlagIcon,
  GitCompareArrows,
  Hash,
  HelpCircle,
  Info,
  LineChart,
  Mail,
  Megaphone,
  Milestone,
  Handshake,
  Scale,
  Settings,
  ShoppingBag,
  Star,
  User,
  Workflow,
  Receipt,
  type LucideIcon,
} from 'lucide-react'
import { useData } from '@/lib/data'
import { useStore } from '@/lib/store'
import { shortDate } from '@/lib/format'
import { tgUser } from '@/tg/telegram'
import { Card, ListRow, MonoLabel, Page, PageHeader } from '@/ui'

interface Item {
  to: string
  label: string
  hint?: string
  icon: LucideIcon
  badge?: string | number | null
}

function Group({ title, items }: { title: string; items: Item[] }) {
  return (
    <section className="pb-5">
      <MonoLabel className="mb-2 block">{title}</MonoLabel>
      <Card>
        {items.map((it) => (
          <ListRow
            key={it.to}
            to={it.to}
            leading={
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[3px] border border-border bg-background text-foreground/75">
                <it.icon className="h-4 w-4" aria-hidden />
              </span>
            }
            title={it.label}
            subtitle={it.hint}
            trailing={it.badge ? <span className="font-mono text-[11px] text-accent">{it.badge}</span> : undefined}
            chevron
          />
        ))}
      </Card>
    </section>
  )
}

/** Everything the site keeps in its header, account menu and footer, as one app menu. */
export default function MenuScreen() {
  const meta = useData('meta')
  const cart = useStore((s) => s.cart.length)
  const favs = useStore((s) => s.favourites.methods.length + s.favourites.banks.length + s.favourites.countries.length)
  const panel = useStore((s) => s.panel.status)
  const user = tgUser()
  const name = user ? [user.first_name, user.last_name].filter(Boolean).join(' ') : 'Guest'
  return (
    <Page>
      <PageHeader eyebrow="Menu" title="Everything on pay.wiki" />
      <Group
        title="Explore"
        items={[
          { to: '/banks', label: 'Banks', hint: 'By name and BIC, with the methods they issue', icon: Building2 },
          { to: '/countries', label: 'Countries', hint: 'Market reports: spend, payment mix, methods', icon: FlagIcon },
          { to: '/currencies', label: 'Currencies', hint: 'ISO 4217 codes, rates and denominations', icon: Coins },
          { to: '/calendar', label: 'Calendar', hint: 'Industry events and key dates', icon: CalendarDays },
          { to: '/status', label: 'Status', hint: 'Service status of monitored methods and banks', icon: Activity },
          { to: '/mcc', label: 'MCC codes', hint: 'Merchant category codes and risk tiers', icon: Hash },
          { to: '/glossary', label: 'Glossary', hint: 'Payments terms, defined and sourced', icon: BookOpen },
          { to: '/compare', label: 'Compare methods', hint: 'Two methods side by side', icon: GitCompareArrows },
        ]}
      />
      <Group
        title="For merchants"
        items={[
          { to: '/shop', label: 'Shop', hint: 'Shortlist methods and send one inquiry', icon: ShoppingBag, badge: cart || null },
          { to: '/flows', label: 'Payment flows', hint: 'Checkout flows in your brand', icon: Workflow },
          { to: '/product-growth-panel', label: 'Product growth panel', hint: 'Where your shoppers pay, and how much of it you reach', icon: LineChart, badge: panel === 'active' ? 'Open' : panel === 'pending' ? 'Pending' : null },
          { to: '/pricing', label: 'Pricing', hint: 'Reading pay.wiki is free', icon: BadgeDollarSign },
        ]}
      />
      <Group
        title={`Account · ${name}`}
        items={[
          { to: '/account', label: 'Overview', icon: User },
          { to: '/account/favourites', label: 'Favourites', icon: Star, badge: favs || null },
          { to: '/account/purchases', label: 'Purchases', icon: Receipt },
          { to: '/settings', label: 'Settings', hint: 'Theme, haptics, full screen, data', icon: Settings },
        ]}
      />
      <Group
        title="Project"
        items={[
          { to: '/about', label: 'About', icon: Info },
          { to: '/roadmap', label: 'Roadmap', icon: Milestone },
          { to: '/press', label: 'Press', icon: Megaphone },
          { to: '/partners', label: 'Partners', icon: Handshake },
        ]}
      />
      <Group
        title="Support"
        items={[
          { to: '/faq', label: 'Help & FAQ', icon: HelpCircle },
          { to: '/methodology', label: 'Data & methodology', icon: FileText },
          { to: '/contact', label: 'Contact', icon: Mail },
        ]}
      />
      <Group
        title="Legal"
        items={[
          { to: '/privacy', label: 'Privacy policy', icon: Scale },
          { to: '/terms', label: 'Terms of use', icon: Scale },
          { to: '/cookies', label: 'Cookies', icon: Scale },
          { to: '/gdpr', label: 'GDPR', icon: Scale },
          { to: '/disclaimer', label: 'Disclaimer & credits', icon: Scale },
          { to: '/legal-notice', label: 'Legal notice', icon: Scale },
        ]}
      />
      <p className="text-[12px] leading-relaxed text-muted-foreground">
        pay.wiki mini app · prototype 0.1 · {meta.source === 'live' ? 'live data' : `sample data as of ${shortDate(meta.snapshotAt)}`}
      </p>
    </Page>
  )
}
