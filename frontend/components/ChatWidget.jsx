'use client'
import { useEffect, useRef, useState } from 'react'
import { MessageCircle, X, Mic } from 'lucide-react'
import { api, listenOnce } from '@/components/api'
import { Chip, PulseRing } from '@/components/ui'

const QUICK = {
  hospital: ['Where are 2 O+ platelets available?', 'Track my request', 'Request an agent for pickup'],
  bank: ['Why is Bank A at risk?', 'Show swap recommendations', 'What requests are pending?'],
  agent: ['What is my current task?', 'How does OTP delivery work?', 'What if delivery fails?'],
  coordinator: ['Give me the daily briefing', 'What is stuck right now?', 'Show ledger balances'],
}

export default function ChatWidget({ lang, role, siteId = '', scenario = 'demo', go }) {
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState([{ r: 'ai', t: 'Hi! I answer from live tool data. A human approves every transfer.' }])
  const [inp, setInp] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [chips, setChips] = useState([])
  const [streamText, setStreamText] = useState('')
  const [listening, setListening] = useState(false)
  const scrollRef = useRef(null)
  useEffect(() => { scrollRef.current && (scrollRef.current.scrollTop = scrollRef.current.scrollHeight) }, [msgs, streamText, chips])

  const ctx = { site_id: siteId, page: 'widget', scenario }

  const send = (preset) => {
    const q = (preset || inp).trim()
    if (!q || streaming) return
    setMsgs(m => [...m, { r: 'me', t: q }]); setInp('')
    setStreaming(true); setStreamText(''); setChips([])
    let acc = '', done = null, closed = false
    const finishOnce = (fn) => { if (closed) return; closed = true; try { es.close() } catch {}; fn() }
    const close = () => finishOnce(() => {
      if (!acc && !done) {
        api.aiChat([{ role: 'user', content: q }], lang, role, ctx)
          .then(r => {
            let t = r.reply || ''
            if (r.notice) t += `\n⚠️ ${r.notice}`
            else if (r.mock) t += '\n[offline AI]'
            setMsgs(m => [...m, { r: 'ai', t, links: r.links || [], notice: r.notice }])
            setStreaming(false); setChips([])
          })
          .catch(e => { setStreaming(false); setMsgs(m => [...m, { r: 'ai', t: 'Error: ' + e.message }]) })
      } else if (done) {
        setMsgs(m => [...m, done]); setStreaming(false); setChips([])
      } else if (acc) {
        setMsgs(m => [...m, { r: 'ai', t: acc }]); setStreaming(false); setChips([])
      }
    })
    let es
    try { es = new EventSource(api.aiChatStreamUrl(q, lang, role, ctx)) }
    catch { close(); return }
    es.onmessage = (e) => {
      if (e.data === '[DONE]') { close(); return }
      let ev
      try { ev = JSON.parse(e.data) } catch { return }
      if (ev.type === 'chip') setChips(c => [...c, ev.text])
      else if (ev.type === 'token') { acc += ev.token || ''; setStreamText(acc) }
      else if (ev.type === 'correction') { acc = ev.text || acc; setStreamText(acc) }
      else if (ev.type === 'done') {
        let t = acc || ev.reply || ''
        if (ev.notice) t += `\n⚠️ ${ev.notice}`
        done = { r: 'ai', t, links: ev.links || [], notice: ev.notice }
      }
    }
    es.onerror = () => close()
    setTimeout(() => close(), 45000)
  }

  return (
    <div className="fixed bottom-4 right-4 z-[9998]">
      {open && <div className="glass-strong w-80 max-w-[85vw] p-3 mb-2">
        <div className="flex items-center gap-2"><b className="text-sm">🤖 Assistant</b><div className="flex-1" /><button onClick={() => setOpen(false)}><X size={16} /></button></div>
        <div className="flex flex-wrap gap-1 mt-2">{(QUICK[role] || QUICK.coordinator).map(c => <button key={c} onClick={() => send(c)} disabled={streaming} className="text-[11px] bg-white/10 border border-white/20 rounded-full px-2 py-0.5 hover:bg-white/20 disabled:opacity-40">{c}</button>)}</div>
        <div ref={scrollRef} className="mt-2 space-y-1.5 max-h-64 overflow-auto">
          {msgs.map((m, i) => (
            <div key={i} className={`text-xs p-2 rounded-xl ${m.r === 'me' ? 'bg-rose-600/70 ml-6' : 'bg-white/10 mr-6'}`}>
              <div style={{ whiteSpace: 'pre-wrap' }}>{m.t}</div>
              {m.links?.length > 0 && <div className="flex flex-wrap gap-1 mt-1.5">{m.links.map((l, j) => <button key={j} onClick={() => go ? go(l.view) : send(`take me to ${l.label}`)} className="text-[11px] bg-sky-600/60 rounded-full px-2 py-0.5">↗ {l.label}</button>)}</div>}
            </div>
          ))}
          {streaming && (
            <div className="text-xs p-2 rounded-xl bg-white/10 mr-6">
              {chips.length > 0 && <div className="flex flex-wrap gap-1 mb-1">{chips.map((c, i) => <Chip key={i} color="blue">🔧 {c}</Chip>)}</div>}
              <div style={{ whiteSpace: 'pre-wrap' }}>{streamText}<span className="animate-pulse">▍</span></div>
              {!streamText && <div className="opacity-60">typing…</div>}
            </div>
          )}
        </div>
        <div className="flex gap-1.5 mt-2">
          <input value={inp} onChange={e => setInp(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()} disabled={streaming} placeholder="Ask…" className="flex-1 bg-white/10 border border-white/20 rounded-xl px-2 py-1.5 text-xs" />
          <button onClick={() => {
            setListening(true)
            listenOnce(lang === 'en' ? 'en-IN' : lang, (txt, fin) => { if (fin) { setListening(false); send(txt) } }, () => setListening(false))
            setTimeout(() => setListening(false), 10000)
          }} title="Voice input" className={`rounded-xl px-2 border border-white/20 ${listening ? 'bg-amber-500 text-black' : 'bg-white/10'}`}><Mic size={14} /></button>
          <button onClick={() => send()} disabled={streaming} className="bg-rose-600 rounded-xl px-3 text-xs font-bold disabled:opacity-40">→</button>
        </div>
        {listening && <div className="wave mt-1.5 h-5"><span /><span /><span /><span /></div>}
      </div>}
      <PulseRing>
        <button onClick={() => setOpen(!open)} title="Open AI Assistant" className="bg-rose-600 hover:bg-rose-500 text-white rounded-full p-3.5 shadow-xl shadow-rose-900/50"><MessageCircle size={20} /></button>
      </PulseRing>
    </div>
  )
}
