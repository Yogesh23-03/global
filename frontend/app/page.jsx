'use client'
import { useCallback, useEffect, useState, lazy, Suspense } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Droplets, RotateCcw, Box, Sun, Moon, Command } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/components/api'
import { LANGS, t } from '@/components/i18n'
import { Chip, RulesStrip } from '@/components/ui'
import MapView from '@/components/views/MapView'
import BankView from '@/components/views/BankView'
import HospitalView from '@/components/views/HospitalView'
import AgentView from '@/components/views/AgentView'
import LedgerView from '@/components/views/LedgerView'
import CoordView from '@/components/views/CoordView'
import ImpactView from '@/components/views/ImpactView'
import DemoView from '@/components/views/DemoView'
import AIAssistant from '@/components/views/AIAssistant'
import ChatWidget from '@/components/ChatWidget'
const Network3D = lazy(() => import('@/components/views/Network3D'))

const NAVS = {
  bank: [['map', 'Network Map'], ['bank', 'Bank Dashboard'], ['ledger', 'Ledger'], ['impact', 'Before / After'], ['ai', 'AI Assistant'], ['demo', 'Demo Mode']],
  hospital: [['map', 'Network Map'], ['hospital', 'Find Blood'], ['ledger', 'Ledger'], ['impact', 'Before / After'], ['ai', 'AI Assistant'], ['demo', 'Demo Mode']],
  agent: [['map', 'Network Map'], ['agent', 'My Tasks'], ['ai', 'AI Assistant'], ['demo', 'Demo Mode']],
  coordinator: [['map', 'Network Map'], ['bank', 'Banks'], ['hospital', 'Hospitals'], ['agent', 'Agents'], ['ledger', 'Ledger'], ['coord', 'Coordinator + AI Agents'], ['impact', 'Before / After'], ['ai', 'AI Assistant'], ['demo', 'Demo Mode']],
}
const ROLES = [['bank', 'Bank Staff'], ['hospital', 'Hospital Staff'], ['agent', 'Transfer Agent'], ['coordinator', 'Coordinator']]

export default function Home() {
  const [role, setRole] = useState('coordinator')
  const [dark, setDark] = useState(true)
  const [view, setView] = useState('coord')
  const [scenario, setScenario] = useState('demo')
  const [lang, setLang] = useState('en')
  const [threeD, setThreeD] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [tick, setTick] = useState(0)
  const [aiMock, setAiMock] = useState(true)
  const [pal, setPal] = useState(false)
  const say = useCallback((m, kind) => kind === 'err' ? toast.error(m) : toast.success(m), [])

  useEffect(() => { api.scenarios().then(s => setScenario(s.current)).catch(() => {}) }, [])
  useEffect(() => { api.aiAgents().then(a => setAiMock(a.mock)).catch(() => {}) }, [])
  // SSE live updates: any role's action bumps version -> refresh all open screens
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

  return (
    <div className={dark ? 'min-h-screen bg-scene text-white' : 'min-h-screen bg-scene light text-slate-900'}>
      <div className="blob w-[480px] h-[480px] bg-violet-600 left-[-120px] top-[-120px]" />
      <div className="blob w-[420px] h-[420px] bg-rose-600 right-[-100px] top-[30%]" />
      <header className="sticky top-0 z-50 glass-strong !rounded-none border-x-0 border-t-0 px-4 py-2.5 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2 font-extrabold text-lg mr-2">
          <span className="bg-rose-600 rounded-xl p-1.5"><Droplets size={20} className="text-white" /></span>
          <span className="hidden sm:inline">Blood & Platelet Exchange</span><span className="sm:hidden">BPX</span>
        </div>
        <div className="flex gap-1 bg-white/10 rounded-xl p-1">
          {ROLES.map(([k, label]) => (
            <button key={k} onClick={() => { setRole(k); setView(k === 'coordinator' ? 'coord' : k === 'agent' ? 'agent' : k === 'hospital' ? 'hospital' : 'bank') }}
              className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg transition ${role === k ? 'bg-rose-600 text-white shadow' : 'text-white/70 hover:text-white'}`}>{label}</button>
          ))}
        </div>
        <div className="flex-1" />
        <button onClick={() => setPal(true)} title="Command palette (actions)" className="text-xs bg-white/10 border border-white/20 rounded-xl px-2 py-1.5 flex items-center gap-1"><Command size={13} /> ⌘K</button>
        <select value={lang} onChange={e => setLang(e.target.value)} className="text-xs bg-white/10 border border-white/20 rounded-xl px-2 py-1.5" title="Language">
          {LANGS.map(l => <option key={l.k} value={l.k} className="text-black">{l.label}</option>)}
        </select>
        <select value={scenario} onChange={async e => { setScenario(e.target.value); try { await api.setScenario(e.target.value); say(`Scenario: ${e.target.value}`) } catch (err) { say(err.message, 'err') } }} className="text-xs bg-white/10 border border-white/20 rounded-xl px-2 py-1.5">
          <option value="demo" className="text-black">HARD-CODED DEMO</option><option value="random" className="text-black">RANDOM (seeded)</option>
        </select>
        <button onClick={reset} title="Reset demo" className="text-xs bg-white/10 border border-white/20 rounded-xl px-2.5 py-1.5 flex items-center gap-1"><RotateCcw size={13} /> Reset</button>
        <button onClick={() => setSpeed(speed === 1 ? 10 : 1)} className={`text-xs rounded-xl px-2.5 py-1.5 border font-bold ${speed === 10 ? 'bg-amber-500 text-black border-amber-300' : 'bg-white/10 border-white/20'}`}>{speed === 10 ? '⚡ x10' : 'x1'}</button>
        <button onClick={() => setThreeD(!threeD)} className={`text-xs rounded-xl px-2.5 py-1.5 border flex items-center gap-1 ${threeD ? 'bg-violet-600 border-violet-400' : 'bg-white/10 border-white/20'}`}><Box size={13} /> 3D {threeD ? 'on' : 'off'}</button>
        {aiMock ? <Chip color="amber">offline AI</Chip> : <Chip color="green">Groq live</Chip>}
        <button onClick={() => setDark(!dark)} title="Light / dark theme" className="bg-white/10 border border-white/20 rounded-xl p-1.5">{dark ? <Sun size={14} /> : <Moon size={14} />}</button>
      </header>

      <div className="flex relative z-10">
        <nav className="hidden md:flex flex-col gap-1 w-48 shrink-0 p-3">
          {NAVS[role].map(([k, label]) => (
            <button key={k} onClick={() => setView(k)} className={`text-left text-sm font-medium px-3 py-2.5 rounded-xl transition ${view === k ? 'bg-white/20 shadow border border-white/20' : 'text-white/65 hover:bg-white/10 hover:text-white'}`}>{label}</button>
          ))}
          <div className="mt-4 text-[11px] text-white/50 px-3 leading-5">Fee Rs 400/transfer<br />Agent Rs 225/trip<br />Data: SSE live + 15s poll</div>
        </nav>
        <main className="flex-1 p-3 md:p-4 max-w-[1200px] w-full">
          <RulesStrip lang={lang} t={t} />
          <div className="md:hidden flex gap-2 mt-2 overflow-x-auto pb-1">
            {NAVS[role].map(([k, label]) => <button key={k} onClick={() => setView(k)} className={`text-xs font-semibold px-3 py-2 rounded-xl whitespace-nowrap ${view === k ? 'bg-rose-600' : 'bg-white/10 text-white/75'}`}>{label}</button>)}
          </div>
          <AnimatePresence mode="wait">
            <motion.div key={view + role} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }} className="mt-3">
              {view === 'map' && (threeD ? <Suspense fallback={<div className="glass p-8 text-center">Loading 3D…</div>}><Network3D tick={tick} say={say} /></Suspense> : <MapView tick={tick} say={say} speed={speed} />)}
              {view === 'bank' && <BankView tick={tick} say={say} lang={lang} threeD={threeD} />}
              {view === 'hospital' && <HospitalView tick={tick} say={say} lang={lang} />}
              {view === 'agent' && <AgentView tick={tick} say={say} lang={lang} />}
              {view === 'ledger' && <LedgerView tick={tick} say={say} />}
              {view === 'coord' && <CoordView tick={tick} say={say} lang={lang} />}
              {view === 'impact' && <ImpactView tick={tick} say={say} />}
              {view === 'ai' && <AIAssistant tick={tick} say={say} lang={lang} role={role} page={view} siteId={role === 'bank' ? 'bank-a' : role === 'hospital' ? 'hosp-1' : ''} scenario={scenario} go={(v) => setView(v)} />}
              {view === 'demo' && <DemoView tick={tick} say={say} lang={lang} go={setView} />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      <ChatWidget lang={lang} role={role} siteId={role === 'bank' ? 'bank-a' : role === 'hospital' ? 'hosp-1' : ''} scenario={scenario} go={(v) => setView(v)} />
      {pal && <Palette close={() => setPal(false)} go={(v, r) => { setView(v); if (r) setRole(r); setPal(false) }} say={say} />}
    </div>
  )
}

function Palette({ close, go, say }) {
  const [q, setQ] = useState('')
  const acts = [
    ['Approve top recommendation', () => go('bank', 'bank')], ['Send hospital request', () => go('hospital', 'hospital')],
    ['View agent tasks', () => go('agent', 'agent')], ['Open ledger', () => go('ledger', 'coordinator')],
    ['Run impact simulation', () => go('impact', 'coordinator')], ['Start demo mode', () => go('demo', 'coordinator')],
    ['Ask AI assistant', () => go('ai', 'coordinator')], ['Reset demo', async () => { await api.reset('demo'); say('Demo reset') }],
  ].filter(([l]) => l.toLowerCase().includes(q.toLowerCase()))
  return <div className="fixed inset-0 z-[9999] bg-black/60 flex items-start justify-center pt-24" onClick={close}>
    <div className="glass-strong w-[420px] max-w-[90vw] p-3" onClick={e => e.stopPropagation()}>
      <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Type an action…" className="w-full bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-sm outline-none" />
      {acts.map(([l, fn], i) => <button key={i} onClick={fn} className="w-full text-left text-sm px-3 py-2.5 rounded-xl hover:bg-white/15 mt-1">{l}</button>)}
      {!acts.length && <div className="text-xs opacity-60 p-3">No matches.</div>}
    </div>
  </div>
}
