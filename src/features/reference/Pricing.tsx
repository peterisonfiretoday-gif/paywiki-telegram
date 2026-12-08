import { useNavigate } from 'react-router'
import { useStore } from '@/lib/store'
import { useBottomActions } from '@/tg/telegram'
import { HtmlPage } from '@/ui'

/** The site's /pricing page as exported, with the next step as the screen's main action. */
export default function Pricing() {
  const navigate = useNavigate()
  const status = useStore((s) => s.panel.status)
  const hasAccess = status !== 'none'
  useBottomActions(
    hasAccess
      ? { text: 'Open the growth panel', onClick: () => navigate('/product-growth-panel') }
      : { text: 'Apply for the free trial', onClick: () => navigate('/account/growth-panel/apply') },
  )
  return <HtmlPage slug="pricing" />
}
