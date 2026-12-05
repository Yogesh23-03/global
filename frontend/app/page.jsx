'use client'
import { useCallback, useEffect, useState, lazy, Suspense } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Droplets, RotateCcw, Box, Sun, Moon, Command, Home as HomeIcon, Map, Building2, Search, Truck, Scale, Activity, BarChart3, Bot, PlayCircle, Video, HelpCircle } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/components/api'
import { LANGS, t } from '@/components/i18n'
import { Chip, RulesStrip, ColourLegend } from '@/components/ui'
import AmbientLayer from '@/components/AmbientLayer'
import { ScreenHeader, NeedsAttention, GuidedTour, LandingSpotlight, ExtraRoleHome } from '@/components/SelfExplainingUX'
import MapView from '@/components/views/MapView'
import BankView from '@/components/views/BankView'
import HospitalView from '@/components/views/HospitalView'
import AgentView from '@/components/views/AgentView'
import LedgerView from '@/components/views/LedgerView'
import CoordView from '@/components/views/CoordView'
import ImpactView from '@/components/views/ImpactView'
import DemoView from '@/components/views/DemoView'
import WatchDemosView from '@/components/views/WatchDemosView'
import AIAssistant from '@/components/views/AIAssistant'
import ChatWidget from '@/components/ChatWidget'
const Network3D = lazy(() => import('@/components/views/Network3D'))

const ICON_MAP = {
  home: HomeIcon, map: Map, bank: Building2, hospital: Search, agent: Truck,
  ledger: Scale, coord: Activity, impact: BarChart3, ai: Bot, demo: PlayCircle, demos: Video,
}

const NAVS = {
  bank: [['home', 'Home'], ['map', 'Map'], ['bank', 'Bank'], ['ledger', 'Ledger'], ['impact', 'Impact'], ['ai', 'AI'], ['demos', 'Videos']],
  hospital: [['home', 'Home'], ['map', 'Map'], ['hospital', 'Find Blood'], ['ledger', 'Ledger'], ['ai', 'AI'], ['demos', 'Videos']],
  agent: [['home', 'Home'], ['map', 'Map'], ['agent', 'My Tasks'], ['ai', 'AI'], ['demos', 'Videos']],
  coordinator: [['home', 'Home'], ['map', 'Map'], ['bank', 'Banks'], ['hospital', 'Hospitals'], ['agent', 'Agents'], ['ledger', 'Ledger'], ['coord', 'Pulse'], ['impact', 'Impact'], ['ai', 'AI'], ['demo', 'Walkthrough'], ['demos', 'Videos']],
  verification: [['home', 'Home'], ['role_home', 'Verification'], ['map', 'Map'], ['ai', 'AI']],
  request_desk: [['home', 'Home'], ['role_home', 'Request Desk'], ['hospital', 'Find Blood'], ['ai', 'AI']],
  donor_coord: [['home', 'Home'], ['role_home', 'Donor Waves'], ['bank', 'Banks'], ['ai', 'AI']],
  donor: [['home', 'Home'], ['role_home', 'My Slot'], ['ai', 'AI']],
  attendant: [['home', 'Home'], ['role_home', 'Tracker'], ['ai', 'AI']],
}

const ROLES = [
  ['coordinator', 'Coordinator'], ['bank', 'Bank Staff'], ['hospital', 'Hospital'], ['agent', 'Agent'],
  ['verification', 'Verification'], ['request_desk', 'Request Desk'], ['donor_coord', 'Donor Coord'], ['donor', 'Donor'], ['attendant', 'Attendant'],
]

const HEADERS = {
  home: { title: 'Living Blood & Platelet Exchange Network', explainer: 'Connects licensed blood banks, hospitals and trained agents so expiring units move before waste.', flow: 0 },
  map: { title: 'Live network map of banks, hospitals and moving transfers', explainer: 'See stock freshness, expiring tiles, and active agent routes in real time.', flow: 3 },
  bank: { title: 'Units that may expire before they are used & incoming requests', explainer: 'Review AI swap/give recommendations, approve transfers (human required), and generate manifests.', flow: 2 },
  hospital: { title: 'Find compatible blood ranked by availability, distance and shelf life', explainer: 'Search nearby banks, send emergency or routine requests, and confirm delivery with a 4-digit OTP.', flow: 1 },
  agent: { title: 'Your assigned pickup and delivery tasks with cold-chain checks', explainer: 'Accept tasks, scan QR at pickup, log transport temperature (SIMULATED), and hand over with OTP.', flow: 4 },
  ledger: { title: 'Who owes whom — unit credits and repayments (never money)', explainer: 'Giving units creates a credit that can be claimed back later.', flow: 5 },
  coord: { title: 'Network pulse, stuck tasks, AI kill switches and compliance', explainer: 'Monitor wastage, reassign stuck tasks, record SBTC intimations, and inspect full audit trails.', flow: 2 },
  impact: { title: 'Before vs After: simulated wastage prevented and revenue model', explainer: 'Compares 30-day synthetic waste with the optimizer OFF vs ON.', flow: 5 },
  ai: { title: 'AI Assistant grounded strictly in live tool data', explainer: 'Every number comes from backend tools. Refuses clinical advice and ignores prompt injection.', flow: 1 },
  demo: { title: 'Interactive narrated walkthrough of the end-to-end roadmap flow', explainer: 'Step through the full story from expiry detection to OTP delivery and ledger settlement.', flow: 0 },
  demos: { title: 'Watch role-by-role demo videos & live narrated walkthroughs', explainer: 'Play recorded MP4 demos with subtitles or launch a live speechSynthesis walkthrough.', flow: 0 },
  role_home: { title: 'Focused mobile-first workspace for your role', explainer: 'Single-action cards designed for quick field or desk decisions.', flow: 2 },
}

export default function Home() {
  const [role, setRole] = useState('coordinator')
  const [dark, setDark] = useState(true)
  const [view, setView] = useState('coord')
  const [scenario, setScenario] = useState('demo')
  const [lang, setLang] = useState('en')
  const [threeD, setThreeD] = useState(false)
  const [effects, setEffects] = useState('medium')
  const [speed, setSpeed] = useState(1)
  const [tick, setTick] = useState(0)
  const [aiMock, setAiMock] = useState(true)
  const [pal, setPal] = useState(false)
  const [tourOpen, setTourOpen] = useState(false)
  const say = useCallback((m, kind) => kind === 'err' ? toast.error(m) : toast.success(m), [])

  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) setEffects('low')
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) setEffects('low')
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPal(p => !p) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => { api.scenarios().then(s => setScenario(s.current)).catch(() => {}) }, [])
  useEffect(() => { api.aiAgents().then(a => setAiMock(a.mock)).catch(() => {}) }, [])
  useEffect(() => {
    let es
    try {
      es = new EventSource('/api/stream')
      es.onmessage = () => setTick(x => x + 1)
      es.onerror = () => { es.close() }
    } catch {}
    const fallback = setInterval(() => setTick(x => x + 1), 15000)
    return () => { try { es && es.close() } catch {}; clearInterval(fallback) }
  }, [])

  const reset = async () => { try { await api.reset(scenario); say(`Demo reset to ${scenario}`) } catch (e) { say(e.message, 'err') } }
  const switchRole = (k) => {
    setRole(k)
    if (k === 'coordinator') setView('coord')
    else if (['bank', 'hospital', 'agent'].includes(k)) setView(k)
    else setView('role_home')
  }

  const hdr = HEADERS[view] || HEADERS.coord

  return (
    <div className={dark ? 'min-h-screen bg-scene text-white pb-24' : 'min-h-screen bg-scene light text-slate-900 pb-24'}>
      <AmbientLayer effects={effects} dark={dark} />
      <div className="blob w-[460px] h-[460px] bg-rose-600 left-[-120px] top-[-120px]" />
      <div className="blob w-[400px] h-[400px] bg-teal-500 right-[-100px] top-[30%]" />

      <header className="sticky top-0 z-50 glass-strong !rounded-none border-x-0 border-t-0 px-4 py-2.5 flex flex-wrap items-center gap-2">
        <button onClick={() => setView('home')} className="flex items-center gap-2 font-extrabold text-base md:text-lg mr-1 font-heading">
          <span className="bg-rose-600 rounded-xl p-1.5 shadow"><Droplets size={18} className="text-white" /></span>
          <span className="hidden sm:inline">Blood &amp; Platelet Exchange</span><span className="sm:hidden">BPX</span>
        </button>

        <select value={role} onChange={e => switchRole(e.target.value)} aria-label="Role switcher" className="text-xs font-semibold bg-white/10 border border-white/20 rounded-xl px-2.5 py-1.5">
          {ROLES.map(([k, label]) => <option key={k} value={k} className="text-black">{label}</option>)}
        </select>

        <div className="flex-1" />
        <button onClick={() => setPal(true)} title="Command palette (Ctrl+K)" className="text-xs bg-white/10 border border-white/20 rounded-xl px-2 py-1.5 flex items-center gap-1"><Command size={13} /> ⌘K</button>
        <button onClick={() => setTourOpen(true)} title="Guided Tour" className="text-xs bg-white/10 border border-white/20 rounded-xl px-2 py-1.5 flex items-center gap-1"><HelpCircle size={13} /> Tour</button>
        <select value={lang} onChange={e => setLang(e.target.value)} className="text-xs bg-white/10 border border-white/20 rounded-xl px-2 py-1.5" title="Language">
          {LANGS.map(l => <option key={l.k} value={l.k} className="text-black">{l.label}</option>)}
        </select>
        <select value={effects} onChange={e => setEffects(e.target.value)} className="text-xs bg-white/10 border border-white/20 rounded-xl px-2 py-1.5" title="Effects">
          <option value="high" className="text-black">FX: High</option>
          <option value="medium" className="text-black">FX: Med</option>
          <option value="low" className="text-black">FX: Low</option>
        </select>
        <select value={scenario} onChange={async e => { setScenario(e.target.value); try { await api.setScenario(e.target.value); say(`Scenario: ${e.target.value}`) } catch (err) { say(err.message, 'err') } }} className="text-xs bg-white/10 border border-white/20 rounded-xl px-2 py-1.5">
          <option value="demo" className="text-black">DEMO</option><option value="random" className="text-black">RANDOM</option>
        </select>
        <button onClick={reset} title="Reset demo" className="text-xs bg-white/10 border border-white/20 rounded-xl px-2 py-1.5 flex items-center gap-1"><RotateCcw size={13} /> Reset</button>
        <button onClick={() => setSpeed(speed === 1 ? 10 : 1)} className={`text-xs rounded-xl px-2 py-1.5 border font-bold ${speed === 10 ? 'bg-amber-500 text-black border-amber-300' : 'bg-white/10 border-white/20'}`}>{speed === 10 ? '⚡ x10' : 'x1'}</button>
        <button onClick={() => setThreeD(!threeD)} className={`text-xs rounded-xl px-2 py-1.5 border flex items-center gap-1 ${threeD ? 'bg-violet-600 text-white border-violet-400' : 'bg-white/10 border-white/20'}`}><Box size={13} /> 3D {threeD ? 'on' : 'off'}</button>
        {aiMock ? <Chip color="amber">offline AI</Chip> : <Chip color="green">Groq live</Chip>}
        <button onClick={() => setDark(!dark)} title="Light / dark theme" className="bg-white/10 border border-white/20 rounded-xl p-1.5">{dark ? <Sun size={14} /> : <Moon size={14} />}</button>
      </header>

      <main className="relative z-10 p-3 md:p-5 max-w-[1240px] mx-auto space-y-3">
        <RulesStrip lang={lang} t={t} />
        <ColourLegend />
        <ScreenHeader
          title={hdr.title}
          explainer={hdr.explainer}
          flowStep={hdr.flow}
          primaryLabel={view === 'home' ? 'Open Live Pulse' : view === 'bank' ? 'Refresh Stock' : view === 'hospital' ? 'Ask AI Assistant' : null}
          onPrimary={view === 'home' ? () => setView('coord') : view === 'bank' ? () => api.refreshSite('bank-a').then(() => say('Stock refreshed')) : () => setView('ai')}
        />
        {['bank', 'hospital', 'agent', 'coordinator'].includes(role) && view !== 'home' && <NeedsAttention role={role} go={setView} say={say} />}

        <AnimatePresence mode="wait">
          <motion.div key={view + role} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            {view === 'home' && <LandingSpotlight effects={effects} onStart={() => setView('coord')} />}
            {view === 'map' && (threeD ? <Suspense fallback={<div className="glass p-8 text-center">Loading 3D…</div>}><Network3D tick={tick} say={say} /></Suspense> : <MapView tick={tick} say={say} speed={speed} />)}
            {view === 'bank' && <BankView tick={tick} say={say} lang={lang} threeD={threeD} />}
            {view === 'hospital' && <HospitalView tick={tick} say={say} lang={lang} />}
            {view === 'agent' && <AgentView tick={tick} say={say} lang={lang} />}
            {view === 'ledger' && <LedgerView tick={tick} say={say} />}
            {view === 'coord' && <CoordView tick={tick} say={say} lang={lang} />}
            {view === 'impact' && <ImpactView tick={tick} say={say} />}
            {view === 'ai' && <AIAssistant tick={tick} say={say} lang={lang} role={role} page={view} siteId={role === 'bank' ? 'bank-a' : role === 'hospital' ? 'hosp-1' : ''} scenario={scenario} go={setView} />}
            {view === 'demo' && <DemoView tick={tick} say={say} lang={lang} go={setView} />}
            {view === 'demos' && <WatchDemosView go={setView} say={say} />}
            {view === 'role_home' && <ExtraRoleHome role={role} say={say} />}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Floating Glass Dock (role-filtered) */}
      <nav aria-label="Floating Glass Dock" className="fixed bottom-3 left-1/2 -translate-x-1/2 z-[9990] glass-strong px-2 py-1.5 flex items-center gap-1 max-w-[94vw] overflow-x-auto shadow-2xl">
        {(NAVS[role] || NAVS.coordinator).map(([k, label]) => {
          const Icon = ICON_MAP[k] || Activity
          const active = view === k
          return (
            <button key={k} onClick={() => setView(k)} className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition ${active ? 'bg-rose-600 text-white shadow' : 'opacity-75 hover:opacity-100 hover:bg-white/10'}`}>
              <Icon size={14} />
              <span>{label}</span>
            </button>
          )
        })}
      </nav>

      <ChatWidget lang={lang} role={role} siteId={role === 'bank' ? 'bank-a' : role === 'hospital' ? 'hosp-1' : ''} scenario={scenario} go={setView} />
      <GuidedTour role={role} open={tourOpen} onClose={() => setTourOpen(false)} />
      {pal && <Palette close={() => setPal(false)} go={(v, r) => { setView(v); if (r) setRole(r); setPal(false) }} say={say} />}
    </div>
  )
}

function Palette({ close, go, say }) {
  const [q, setQ] = useState('')
  const acts = [
    ['Landing spotlight', () => go('home')],
    ['Approve top recommendation (Bank)', () => go('bank', 'bank')],
    ['Send hospital request', () => go('hospital', 'hospital')],
    ['View agent tasks', () => go('agent', 'agent')],
    ['Open ledger (who owes whom)', () => go('ledger', 'coordinator')],
    ['Run impact simulation', () => go('impact', 'coordinator')],
    ['Watch demo videos', () => go('demos', 'coordinator')],
    ['Start interactive walkthrough', () => go('demo', 'coordinator')],
    ['Ask AI assistant', () => go('ai', 'coordinator')],
    ['Reset demo', async () => { await api.reset('demo'); say('Demo reset'); close() }],
  ].filter(([l]) => l.toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="fixed inset-0 z-[9999] bg-black/60 flex items-start justify-center pt-24" onClick={close}>
      <div className="glass-strong w-[420px] max-w-[90vw] p-3" onClick={e => e.stopPropagation()}>
        <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Type a command or screen…" className="w-full bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-sm outline-none" />
        {acts.map(([l, fn], i) => <button key={i} onClick={fn} className="w-full text-left text-sm px-3 py-2.5 rounded-xl hover:bg-white/15 mt-1">{l}</button>)}
        {!acts.length && <div className="text-xs opacity-60 p-3">No matches.</div>}
      </div>
    </div>
  )
}
