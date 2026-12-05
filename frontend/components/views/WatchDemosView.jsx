'use client'
import { useState } from 'react'
import { Play, Volume2, Subtitles, Video } from 'lucide-react'
import { speak } from '@/components/api'
import { GlassCard, Btn, Chip } from '@/components/ui'

const DEMOS = [
  {
    id: 'master',
    title: 'Master End-to-End Roadmap Demo (8–10 min)',
    role: 'coordinator',
    chapters: [
      { label: '1. Problem & Expiry Detection', view: 'map', text: 'All data, TTI results, temperatures, OTPs and notifications in this prototype are synthetic and simulated. Bank A holds 4 O+ platelets with 2 days left; 2 would expire unused.' },
      { label: '2. Human-Approved Swap & Manifest', view: 'bank', text: 'Our FEFO optimizer proposes moving expiring units to Bank B. A human approves every transfer, and we generate a Transfer Compliance Manifest.' },
      { label: '3. Hospital Search & Agent OTP Delivery', view: 'hospital', text: 'Hospitals search ranked banks, request an agent, and confirm delivery with a 4-digit OTP.' },
      { label: '4. Fair Ledger & Before/After Impact', view: 'impact', text: 'The unit ledger updates automatically and the simulator shows simulated wastage prevented.' },
    ],
  },
  { id: 'bank', title: 'Bank Staff — Stock, Expiry Risk, Swap & Manifest', role: 'bank', chapters: [{ label: 'Refresh Stock & Approve Swap', view: 'bank', text: 'Bank staff refresh stock to clear the 12-hour stale-data guard, approve the AI swap recommendation, and generate a simulated manifest.' }] },
  { id: 'hospital', title: 'Hospital Staff — Search, Ranked Banks & OTP', role: 'hospital', chapters: [{ label: 'Search Ranked Banks & Request', view: 'hospital', text: 'Hospital staff search for compatible units ranked by availability, distance and shelf life, then confirm receipt with a 4-digit OTP.' }] },
  { id: 'agent', title: 'Transfer Agent — QR Scan, Temp Check & OTP', role: 'agent', chapters: [{ label: 'Pickup QR & Cold Chain Check', view: 'agent', text: 'Agents accept tasks, scan QR at pickup, log simulated temperature (20 to 24 C for platelets, never refrigerated), and hand over with OTP.' }] },
  { id: 'coordinator', title: 'Coordinator — Pulse, Ledger, AI & SBTC Audit', role: 'coordinator', chapters: [{ label: 'Network Pulse & Kill Switches', view: 'coord', text: 'Coordinators monitor network pulse, reassign stuck tasks, manage AI kill switches, and record simulated SBTC intimations.' }] },
  { id: 'verification', title: 'Verification Officer — Site & TTI Review', role: 'verification', chapters: [{ label: 'Verify Licensed Sites', view: 'role_home', text: 'Verification officers review licensed blood bank and hospital registrations and simulated TTI compliance.' }] },
  { id: 'request_desk', title: 'Request Desk — Intake & Scam Guard', role: 'request_desk', chapters: [{ label: 'Verify Requests', view: 'role_home', text: 'Request desk triages phone and social-media requests and flags scams before publishing.' }] },
  { id: 'donor', title: 'Donor & Donor Coordinator — Waves & Slots', role: 'donor', chapters: [{ label: 'Confirm Donation Slot', view: 'role_home', text: 'Donors confirm voluntary slots at licensed banks; no donor data is ever exposed to hospitals.' }] },
  { id: 'attendant', title: 'Patient Attendant — Live Request Tracker', role: 'attendant', chapters: [{ label: 'Track Requisition', view: 'role_home', text: 'Patient attendants track requisition status without seeing donor or cross-hospital patient data.' }] },
  { id: 'ai', title: 'AI Chatbot & Voice Agent — Grounded & Multilingual', role: 'coordinator', chapters: [{ label: 'Tool-Grounded Assistant', view: 'ai', text: 'The AI Assistant answers strictly from live backend tools, supports English, Hindi, Kannada and Telugu, and refuses clinical advice.' }] },
]

export default function WatchDemosView({ go, say }) {
  const [active, setActive] = useState(DEMOS[0])
  const [subs, setSubs] = useState(true)
  const [walking, setWalking] = useState(false)

  const runLiveWalkthrough = async (demo) => {
    setWalking(true)
    for (const ch of demo.chapters) {
      say && say(`Walkthrough: ${ch.label}`)
      speak(ch.text, 'en')
      await new Promise(r => setTimeout(r, 3200))
    }
    setWalking(false)
    if (demo.chapters[0]?.view && go) go(demo.chapters[0].view)
  }

  return (
    <div className="grid lg:grid-cols-3 gap-4">
      <div className="space-y-2">
        <GlassCard readable>
          <div className="font-bold text-sm font-heading">Role &amp; Master Demos</div>
          <div className="text-xs opacity-70 mt-1">Record MP4/WebM via <code className="bg-black/30 px-1 rounded">npm run demo:record</code> or play a live narrated walkthrough below.</div>
        </GlassCard>
        <div className="space-y-2 max-h-[520px] overflow-auto pr-1">
          {DEMOS.map(d => (
            <button key={d.id} onClick={() => setActive(d)} className={`w-full text-left glass-readable p-3 transition ${active.id === d.id ? 'border-rose-500/70 ring-1 ring-rose-500/50' : 'opacity-85 hover:opacity-100'}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-xs">{d.title}</span>
                <Chip color={d.id === 'master' ? 'red' : 'blue'}>{d.role}</Chip>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="lg:col-span-2 space-y-3">
        <GlassCard readable className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-bold text-base font-heading">{active.title}</div>
              <div className="text-xs opacity-70">All data, TTI results, temperatures, OTPs and notifications are SIMULATED.</div>
            </div>
            <div className="flex gap-2">
              <Btn small kind="ghost" onClick={() => setSubs(!subs)}><Subtitles size={14} className="inline mr-1" /> Subtitles {subs ? 'ON' : 'OFF'}</Btn>
              <Btn small kind="ok" disabled={walking} onClick={() => runLiveWalkthrough(active)}>
                <Volume2 size={14} className="inline mr-1" /> {walking ? 'Narrating…' : 'Live Narrated Walkthrough'}
              </Btn>
            </div>
          </div>

          <div className="rounded-xl overflow-hidden bg-black/50 border border-white/15 aspect-video flex flex-col items-center justify-center relative">
            <video key={active.id} controls className="w-full h-full object-contain" poster="">
              <source src={`/demos/${active.id}.mp4`} type="video/mp4" />
              <source src={`/demos/${active.id}.webm`} type="video/webm" />
              {subs && <track kind="subtitles" src={`/demos/${active.id}.srt`} srcLang="en" label="English" default />}
            </video>
            <div className="pointer-events-none absolute bottom-12 px-3 py-1 rounded bg-black/70 text-[11px] text-white/80 flex items-center gap-1.5">
              <Video size={12} /> If video file is not recorded yet, click “Live Narrated Walkthrough” above.
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-bold opacity-80">Chapters</div>
            {active.chapters.map((ch, idx) => (
              <div key={idx} className="flex flex-wrap items-center justify-between gap-2 bg-white/10 rounded-xl p-2.5 text-xs">
                <div>
                  <div className="font-semibold">{ch.label}</div>
                  <div className="opacity-75 mt-0.5">{ch.text}</div>
                </div>
                <div className="flex gap-1.5">
                  <Btn small kind="ghost" onClick={() => speak(ch.text, 'en')}><Play size={12} className="inline mr-1" /> Speak</Btn>
                  {go && <Btn small onClick={() => go(ch.view)}>Open screen →</Btn>}
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>
    </div>
  )
}
