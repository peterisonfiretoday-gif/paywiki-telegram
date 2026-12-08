import { useState } from 'react'
import { useNavigate } from 'react-router'
import { haptic, useBottomActions } from '@/tg/telegram'
import { Button, toast } from '@/ui'
import { TRIAL_DAYS, endDateLabel } from './logic'
import Onboarding from './Onboarding'
import PanelMain from './PanelMain'
import { GateLayout, PrototypeControl } from './parts'
import { approveApplication, restartTrial, usePanel } from './state'

const SHOWS = [
  `A ${TRIAL_DAYS}-day free trial with 3 target markets, each fed by that country's public report and weighted by your marketing spend.`,
  'For every market: the share of online spend carried by the payment methods you have listed, and the methods that would close the gap.',
  'A weighted-reach figure across all markets, recalculated the moment you change what you list.',
]

function GateNone() {
  const navigate = useNavigate()
  const [shows, setShows] = useState(false)
  useBottomActions({ text: 'Apply for merchant status', onClick: () => navigate('/account/growth-panel/apply') })
  return (
    <GateLayout
      eyebrow="merchant access required"
      title="Built for merchants. Tell us about your business first."
      body="The panel weights public country reports by where you sell and which methods you accept. That needs a merchant profile — three short steps, reviewed within two to three business days."
      secondary={[{ label: 'What the panel shows', onClick: () => setShows((v) => !v) }]}
      stepsTitle="Application"
      stepsMeta="≈ 4 minutes"
      steps={[
        { k: '1', t: 'Business', d: 'Legal name, jurisdiction, website.', accent: true },
        { k: '2', t: 'Details', d: 'Business type, monthly volume, licences held.', accent: false },
        { k: '3', t: 'Description', d: 'What you sell and where — one paragraph.', accent: false },
      ]}
    >
      {shows && (
        <ul className="space-y-2.5 border-t border-border pt-4">
          {SHOWS.map((line) => (
            <li key={line} className="grid grid-cols-[14px_minmax(0,1fr)] gap-2 font-serif text-[15.5px] leading-[1.5] text-foreground/90">
              <span className="text-accent">·</span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
      )}
    </GateLayout>
  )
}

function GatePending({ company }: { company: string }) {
  return (
    <GateLayout
      eyebrow="application under review"
      title="Your application is in. We are reading it."
      body={`Submitted for ${company}. Reviews take two to three business days; we email when the status changes. You can still edit the application until it is decided.`}
      secondary={[{ label: 'Edit application', to: '/account/growth-panel/apply' }]}
      stepsTitle="Status"
      stepsMeta="pending"
      steps={[
        { k: 'Done', t: 'Submitted', d: 'Business, details and description received.', accent: false },
        { k: 'Now', t: 'Under review', d: 'A reviewer checks jurisdiction, website and licensing.', accent: true },
        { k: 'Next', t: 'Decision', d: `On approval you get a ${TRIAL_DAYS}-day free trial: pick three markets and weight them.`, accent: false },
      ]}
    >
      <PrototypeControl note="On pay.wiki a reviewer decides. Here you approve yourself to see the rest of the panel.">
        <Button
          variant="outline"
          onClick={() => {
            approveApplication()
            haptic.success()
            toast(`Approved. Your ${TRIAL_DAYS}-day free trial has started.`)
            window.scrollTo({ top: 0 })
          }}
        >
          Prototype: approve my application
        </Button>
      </PrototypeControl>
    </GateLayout>
  )
}

function GateEnded({ endsAt }: { endsAt: string | null }) {
  const navigate = useNavigate()
  const date = endDateLabel(endsAt)
  useBottomActions({ text: 'See formats', onClick: () => navigate('/pricing') })
  return (
    <GateLayout
      eyebrow="free trial ended"
      title="Your free trial has ended."
      body={`${date ? `It ended on ${date}. ` : ''}The panel stays locked until paid formats open. Your markets and weights are kept, so you pick up where you left off.`}
      secondary={[{ label: 'Contact us', to: '/contact' }]}
      stepsTitle="What happens next"
      stepsMeta="no charge"
      steps={[
        { k: 'Done', t: `${TRIAL_DAYS}-day trial`, d: '3 markets, weighted by your marketing.', accent: false },
        { k: 'Now', t: 'Locked', d: 'Nothing is charged and nothing renews by itself.', accent: true },
        { k: 'Next', t: 'Paid formats', d: 'Starter, Growth and Global, when billing opens.', accent: false },
      ]}
    >
      <PrototypeControl note="The lock is real on pay.wiki. Here you can start the trial clock again; your markets and weights are kept.">
        <Button
          variant="outline"
          onClick={() => {
            restartTrial()
            haptic.success()
            toast('Trial restarted')
            window.scrollTo({ top: 0 })
          }}
        >
          Prototype: restart trial
        </Button>
      </PrototypeControl>
    </GateLayout>
  )
}

/** /product-growth-panel — one route, five states. */
export default function PanelScreen() {
  const { panel, view, period } = usePanel()
  if (view === 'none') return <GateNone />
  if (view === 'pending') return <GatePending company={panel.application?.businessName || 'your business'} />
  if (view === 'ended') return <GateEnded endsAt={period.endsAt} />
  if (view === 'onboarding') return <Onboarding />
  return <PanelMain />
}
