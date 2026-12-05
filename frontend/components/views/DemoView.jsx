'use client'
import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { api } from '@/components/api'
import { GlassCard, Btn, Chip } from '@/components/ui'

const STEPS = [
  { t: '1 · The problem', d: 'Bank A holds 4 platelet units with 2 days left, demand 1/day → without the system, 2 units expire unused. Show the Network Map: red/amber tiles at Bank A.' },
  { t: '2 · System OFF: waste = 2', d: 'Open Before/After → Run simulation. OFF bar shows waste of 2 in the hard-coded scenario (larger in the 30-day replay). This is blood nobody used.' },
  { t: '3 · Approve the swap', d: 'Go to Bank Dashboard (acting as Bank A). Approve the top recommendation: move 2 units expiring in ~2 days to Bank B, which will use them in ~1 day. Waste 2 → 0. Human approval is recorded; ledger credits Bank A.' },
  { t: '4 · Fast-forward + ledger settles', d: 'Open the Ledger: Bank A is +2 creditor, Bank B −2 debtor, 30-day window. Later Bank A claims from Bank B\'s fresh stock and the entry settles. Request an agent to move the units — watch the dashed arc on the map.' },
  { t: '5 · Hospital request + agent delivery + voice query', d: 'Switch to Hospital → ask the voice availability query ("2 O+ platelets urgent"), hear the ranked answer spoken back. Then send → Bank accepts → agent delivers → hospital confirms with the 4-digit OTP (try a wrong OTP to see rejection).' },
  { t: '6 · AI allocation + language moment', d: 'Open the AI Assistant: run allocation over competing requests (emergency > fresh-only > routine), review the side-by-side proposal vs constraints check, approve. Then switch the language to Hindi/Kannada and hear the brief read back.' },
  { t: '7 · Hospital return', d: 'St Mary Hospital holds 2 unused valid units. Use "Return unused units" → request agent → units flow back as hospital_return. Nothing usable is wasted.' },
  { t: '8 · Impact + business model', d: 'Finish on Before/After: big waste counter OFF vs ON, units saved, shortages avoided, assumptions labeled synthetic. Revenue: Rs 5,000/site/month + Rs 400 fee (agent costs Rs 225) — pilot 25 sites → growth 125.' },
]

export default function DemoView({ tick, say, lang, go }) {
  const [i, setI] = useState(0)
  const [sim, setSim] = useState(null)
  useEffect(() => { api.simulate(7).then(setSim).catch(() => {}) }, [tick])
  const runStep = async () => {
    try {
      if (i === 2) { const r = await api.recs(); if (r.length) { await api.approveRec({ from_site: r[0].from_site, to_site: r[0].to_site, component: r[0].component, units: r[0].units }); say('Top recommendation approved — waste avoided, ledger credited') } else say('No recommendations — reset demo first', 'err') }
      else if (i === 3) { await api.claim({ creditor: 'bank-a', debtor: 'bank-b', component: 'platelet', units: 2 }); say('Bank A claimed 2u credit — see Ledger') }
      else if (i === 4) { await api.createReq({ hospital_id: 'hosp-1', bank_id: 'bank-b', component: 'platelet', abo_rh: 'O+', units: 2, urgency: 'routine', delivery_mode: 'agent', needs_fresh: false, source: 'form' }); say('Hospital request sent — check Bank inbox + Agent tasks'); go('hospital') }
    } catch (e) { say(e.message, 'err') }
  }
  return (
    <div className="space-y-3 max-w-3xl">
      <GlassCard>
        <div className="flex items-center gap-2"><div className="font-extrabold">Demo Mode — 4–5 minute guided script</div><Chip color="green">one “Next” per step</Chip></div>
        <div className="text-xs opacity-65 mt-1">Reset first for a reliable run. {sim && <span className="num">Current 7-day replay: OFF waste {sim.off?.wasted} → ON waste {sim.on?.wasted} (saved {sim.on?.saved}).</span>}</div>
        <div className="flex gap-1.5 mt-3">{STEPS.map((_, k) => <button key={k} onClick={() => setI(k)} className={`h-2 flex-1 rounded-full ${k <= i ? 'bg-rose-500' : 'bg-white/15'}`} />)}</div>
      </GlassCard>
      <motion.div key={i} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }}>
        <GlassCard tilt>
          <div className="text-lg font-extrabold">{STEPS[i].t}</div>
          <p className="text-sm opacity-80 mt-2 leading-6">{STEPS[i].d}</p>
          <div className="flex gap-2 mt-4 flex-wrap">
            {i > 0 && <Btn kind="ghost" small onClick={() => setI(i - 1)}>← Back</Btn>}
            {[2, 3, 4].includes(i) && <Btn kind="ok" small onClick={runStep}>⚡ Do it for me</Btn>}
            {i < STEPS.length - 1 ? <Btn small onClick={() => setI(i + 1)}>Next →</Btn>
              : <Btn small kind="ok" onClick={async () => { try { await api.reset('demo'); setI(0); say('Demo reset — ready for another run') } catch (e) { say(e.message, 'err') } }}>↺ Reset demo</Btn>}
          </div>
        </GlassCard>
      </motion.div>
      <GlassCard><div className="text-xs opacity-60">Checklist: human approval on every transfer · AI vs human badges · ledger credit · wrong-OTP rejection · no-agent fallback · negotiator draft on decline · fee shown before send · “software + delivery, never blood” on every screen.</div></GlassCard>
    </div>
  )
}
