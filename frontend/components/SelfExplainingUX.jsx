'use client'
import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { HelpCircle, ArrowRight, CheckCircle2, Sparkles, ShieldCheck, Truck, FileText, Search, Repeat } from 'lucide-react'
import { GlassCard, Btn, Chip, GlowButton, StatusChip } from '@/components/ui'
import HeroScene3D from '@/components/HeroScene3D'

export const GLOSSARY = {
  FEFO: 'Use oldest first — oldest usable units are used first to cut waste.',
  Ledger: 'Who owes whom — tracks unit credits/debts between banks (never money).',
  TTI: 'Infection screening — units move only after screening is cleared (SIMULATED).',
  Stale: 'Stock not updated for 12h — excluded from swap recommendations until refreshed.',
}

export function GlossaryTerm({ term }) {
  return (
    <span title={GLOSSARY[term] || term} className="underline decoration-dotted cursor-help font-semibold">
      {term}
    </span>
  )
}

const FLOW_STEPS = ['Detect', 'Match', 'Approve', 'Move', 'Deliver', 'Settle']

export function FlowRibbon({ activeStep = 0 }) {
  return (
    <div className="glass-readable px-3 py-2 flex items-center gap-1.5 overflow-x-auto text-xs">
      {FLOW_STEPS.map((s, idx) => (
        <div key={s} className="flex items-center gap-1.5 shrink-0">
          <span className={`px-2 py-0.5 rounded-full font-semibold ${
            idx === activeStep ? 'bg-rose-600 text-white shadow' : idx < activeStep ? 'bg-emerald-500/20 text-emerald-400' : 'opacity-55'
          }`}>{idx + 1}. {s}</span>
          {idx < FLOW_STEPS.length - 1 && <ArrowRight size={12} className="opacity-40" />}
        </div>
      ))}
    </div>
  )
}

export function ScreenHeader({ title, explainer, primaryLabel, onPrimary, flowStep }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="space-y-2">
      <div className="glass-readable p-3.5 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[200px]">
          <h1 className="text-base md:text-lg font-extrabold font-heading leading-snug">{title}</h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => setOpen(!open)} className="text-xs bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl px-2.5 py-1.5 inline-flex items-center gap-1">
            <HelpCircle size={14} /> What am I looking at?
          </button>
          {primaryLabel && <GlowButton onClick={onPrimary}>{primaryLabel}</GlowButton>}
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <GlassCard readable className="text-xs leading-relaxed border-teal-400/40">
              <div className="font-bold text-teal-400 mb-1">Plain-language guide</div>
              <div>{explainer}</div>
              <div className="mt-2 flex flex-wrap gap-3 opacity-80">
                <span><GlossaryTerm term="FEFO" /> = use oldest first</span>
                <span><GlossaryTerm term="Ledger" /> = who owes whom</span>
                <span><GlossaryTerm term="TTI" /> = infection screening</span>
                <span><GlossaryTerm term="Stale" /> = 12h+ no update</span>
              </div>
            </GlassCard>
          </motion.div>
        )}
      </AnimatePresence>
      {typeof flowStep === 'number' && <FlowRibbon activeStep={flowStep} />}
    </div>
  )
}

export function NeedsAttention({ role, go, say }) {
  const cards = {
    bank: [
      { title: '4 O+ platelets expiring in 2 days', sub: 'Swap with Bank B cuts waste from 2 to 0 units.', btn: 'Review swap', view: 'bank', status: 'expiring' },
      { title: '12h stale-data guard active on Bank F', sub: 'Refresh stock to unlock swaps.', btn: 'Check stock', view: 'bank', status: 'stale' },
    ],
    hospital: [
      { title: 'Need blood fast?', sub: 'Search nearby banks ranked by availability, distance & shelf life.', btn: 'Search stock', view: 'hospital', status: 'safe' },
      { title: 'Confirm delivery with 4-digit OTP', sub: 'All OTPs & temperatures are SIMULATED.', btn: 'Track requests', view: 'hospital', status: 'expiring' },
    ],
    agent: [
      { title: 'Check active pickup & cold chain', sub: 'Platelets 20–24°C agitated · Red cells 2–6°C.', btn: 'Open My Tasks', view: 'agent', status: 'safe' },
    ],
    coordinator: [
      { title: 'Approve or monitor network swaps', sub: 'AI proposes, solvers validate, humans approve every transfer.', btn: 'Run allocation / check', view: 'coord', status: 'expiring' },
      { title: 'Before / After impact simulator', sub: 'Compare waste OFF vs ON with synthetic data.', btn: 'View Impact', view: 'impact', status: 'safe' },
    ],
  }[role] || []

  if (!cards.length) return null
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      {cards.slice(0, 3).map((c, i) => (
        <GlassCard key={i} readable className="flex items-center justify-between gap-3">
          <div>
            <div className="mb-1"><StatusChip status={c.status} /></div>
            <div className="font-bold text-sm">{c.title}</div>
            <div className="text-xs opacity-75 mt-0.5">{c.sub}</div>
          </div>
          <Btn small onClick={() => { go(c.view); say && say(`Opened ${c.view}`) }}>{c.btn}</Btn>
        </GlassCard>
      ))}
    </div>
  )
}

export function GuidedTour({ role, open, onClose }) {
  const [step, setStep] = useState(0)
  if (!open) return null
  const steps = {
    bank: [
      '1. Check Stock & Expiry Vault: red/amber units expire soon.',
      '2. Review AI Recommendations: click Approve (human) to move expiring units.',
      '3. Generate a Transfer Compliance Manifest (SIMULATED) or request an agent.',
    ],
    hospital: [
      '1. Pick component, blood group and units in Find Blood.',
      '2. Compare banks ranked by availability, distance and shelf life.',
      '3. Send request, track live status, and confirm handover with 4-digit OTP.',
    ],
    agent: [
      '1. Toggle your shift ON, then accept an assigned task.',
      '2. Scan Mock QR at pickup and log transport temperature (SIMULATED).',
      '3. Hand over at destination and share OTP for confirmation.',
    ],
    coordinator: [
      '1. Watch Network Pulse KPIs and stuck tasks.',
      '2. Check Ledger (who owes whom) and AI Agents kill switches.',
      '3. Record SBTC intimation & inspect full transfer audit trail (SIMULATED).',
    ],
  }[role] || ['Explore this role view using the floating glass dock below or press Ctrl+K.']

  return (
    <div className="fixed inset-0 z-[9995] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <GlassCard readable className="max-w-md w-full space-y-3 border-rose-400/40">
        <div className="flex items-center justify-between">
          <Chip color="red">Guided Tour · {role}</Chip>
          <button onClick={onClose} className="text-xs underline opacity-75">Skip tour</button>
        </div>
        <div className="text-sm font-semibold leading-relaxed">{steps[step] || steps[0]}</div>
        <div className="flex justify-between items-center pt-2">
          <span className="text-xs opacity-60">Step {step + 1} of {steps.length}</span>
          <div className="flex gap-2">
            {step < steps.length - 1
              ? <Btn small onClick={() => setStep(step + 1)}>Next →</Btn>
              : <Btn small kind="ok" onClick={() => { setStep(0); onClose() }}>Finish ✓</Btn>}
          </div>
        </div>
      </GlassCard>
    </div>
  )
}

const SPOTLIGHTS = [
  { title: 'Predict expiry', desc: '7-day demand forecast and FEFO simulation catch at-risk units early.', Icon: Sparkles, color: 'text-rose-400' },
  { title: 'Swap and give', desc: 'Move expiring platelets to busy banks before they are wasted.', Icon: Repeat, color: 'text-amber-400' },
  { title: 'Fair ledger', desc: 'Every give creates a unit credit that can be claimed back later.', Icon: CheckCircle2, color: 'text-emerald-400' },
  { title: 'Hospital search', desc: 'Ranked banks by availability, distance, and remaining shelf life.', Icon: Search, color: 'text-sky-400' },
  { title: 'Human + AI agents', desc: 'AI proposes and dispatches; trained human agents carry with OTP.', Icon: Truck, color: 'text-teal-400' },
  { title: 'Safe transfer manifest', desc: 'Traceable TTI, temperature logs, and printable manifests (SIMULATED).', Icon: FileText, color: 'text-violet-400' },
]

export function LandingSpotlight({ effects = 'medium', onStart }) {
  return (
    <div className="space-y-4">
      <GlassCard readable className="grid md:grid-cols-2 gap-4 items-center">
        <div className="space-y-3">
          <Chip color="teal">Living Blood Network · Prototype</Chip>
          <h1 className="text-2xl md:text-3xl font-extrabold font-heading leading-tight">
            Zero avoidable blood waste. Every transfer human-approved.
          </h1>
          <p className="text-sm opacity-80">
            e-RaktKosh shows what is in stock. We predict what will expire or run short, and move it first using swaps, gives, a fair unit ledger, and on-demand human agents.
          </p>
          <div className="flex flex-wrap gap-2">
            <GlowButton onClick={onStart}>Open Live Network →</GlowButton>
          </div>
        </div>
        <HeroScene3D effects={effects} />
      </GlassCard>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {SPOTLIGHTS.map(({ title, desc, Icon, color }, idx) => (
          <motion.div key={title} whileHover={{ y: -3 }} transition={{ duration: 0.2 }}>
            <GlassCard readable className="h-full space-y-1.5">
              <div className="flex items-center gap-2">
                <motion.span animate={{ scale: [1, 1.15, 1] }} transition={{ repeat: Infinity, duration: 2.4, delay: idx * 0.3 }} className={color}>
                  <Icon size={18} />
                </motion.span>
                <span className="font-bold text-sm font-heading">{title}</span>
              </div>
              <p className="text-xs opacity-75 leading-relaxed">{desc}</p>
            </GlassCard>
          </motion.div>
        ))}
      </div>
    </div>
  )
}

export function ExtraRoleHome({ role, say }) {
  const cfg = {
    verification: {
      title: 'Verification Officer · Licensed Site & TTI Review',
      desc: 'Review new blood bank / hospital registrations and verify TTI compliance records (SIMULATED).',
      items: ['Bank A · MG Road — License & TTI verified (SIMULATED)', 'City Hospital · Koramangala — Verified'],
      action: 'Approve Pending Site (SIMULATED)',
    },
    request_desk: {
      title: 'Request Desk · Intake & Scam Guard',
      desc: 'Triage incoming phone/social-media blood requests, flag scams, and publish verified request cards.',
      items: ['REQ-DESK-01: 2x O+ Platelets for City Hospital (Verified)'],
      action: 'Mark Request Verified',
    },
    donor_coord: {
      title: 'Donor Coordinator · Matching Waves',
      desc: 'Trigger voluntary donor outreach waves when bank stock falls below safety stock.',
      items: ['O+ Platelet Wave · Koramangala — 4 donors notified (SIMULATED)'],
      action: 'Launch Donor Wave (SIMULATED)',
    },
    donor: {
      title: 'Donor · Appointments & Eligibility',
      desc: 'Accept a donation slot at a licensed blood bank. Never shared with hospitals directly.',
      items: ['No active urgent callout right now — next eligible slot tomorrow 10:00 AM.'],
      action: 'Confirm Slot (SIMULATED)',
    },
    attendant: {
      title: 'Patient Attendant · Live Request Tracker',
      desc: 'Track your hospital requisition status from Sent to Delivered without seeing donor details.',
      items: ['Requisition active via City Hospital · Status: In Progress (SIMULATED)'],
      action: 'Refresh Tracker',
    },
  }[role] || { title: role, desc: '', items: [], action: 'Continue' }

  return (
    <GlassCard readable className="space-y-3 max-w-2xl">
      <div className="flex items-center gap-2"><ShieldCheck size={18} className="text-teal-400" /><h2 className="font-bold text-base font-heading">{cfg.title}</h2></div>
      <p className="text-xs opacity-80">{cfg.desc}</p>
      <div className="space-y-2">
        {cfg.items.map((it, i) => (
          <div key={i} className="bg-white/10 rounded-xl p-3 text-xs font-medium">{it}</div>
        ))}
      </div>
      <Btn onClick={() => say && say(`${cfg.action} completed (SIMULATED)`)}>{cfg.action}</Btn>
    </GlassCard>
  )
}

