'use client'
import { useEffect, useRef, useState } from 'react'
import { api, listenOnce } from '@/components/api'
import { I18N_NOTE } from '@/components/i18n'
import { GlassCard, Btn, Chip, Empty } from '@/components/ui'

const DEV_DEBUG = typeof process !== 'undefined' && process.env.NEXT_PUBLIC_AI_DEBUG === '1'

export default function AIAssistant({ tick, say, lang, role, page = 'ai', siteId = '', scenario = 'demo', go }) {
  const [msgs, setMsgs] = useState([{ r: 'ai', t: 'I answer from live tool data only — availability, recommendations, status. A human approves every transfer. Try a chip below.', links: [], chips: [] }])
  const [inp, setInp] = useState('')
  const [acts, setActs] = useState([])
  const [transcript, setTranscript] = useState([])
  const [listening, setListening] = useState(false)
  const [streaming, setStreaming] = useState(false)
  const [liveChips, setLiveChips] = useState([])
  const [streamText, setStreamText] = useState('')
  const [suggest, setSuggest] = useState([])
  const [debug, setDebug] = useState(null)
  const [showDebug, setShowDebug] = useState(false)
  const scrollRef = useRef(null)
  const liveChipsRef = useRef([])

  useEffect(() => { api.aiActions().then(setActs).catch(() => {}) }, [tick])
  useEffect(() => { scrollRef.current && (scrollRef.current.scrollTop = scrollRef.current.scrollHeight) }, [msgs, streamText, liveChips])

  const ctx = { site_id: siteId, page, scenario, debug: DEV_DEBUG || showDebug }

  const finish = (finalMsg) => {
    setMsgs(m => [...m, finalMsg])
    setStreaming(false); setStreamText(''); setLiveChips([])
    if (finalMsg.debug) setDebug(finalMsg.debug)
    if (finalMsg.suggestions?.length) setSuggest(finalMsg.suggestions)
  }

  const send = (text, viaVoice = false) => {
    const q = (text || inp).trim()
    if (!q || streaming) return
    setMsgs(m => [...m, { r: 'me', t: q }]); setInp('')
    setStreaming(true); setStreamText(''); setLiveChips([])
    let acc = '', done = null, closed = false
    const finishOnce = (fn) => { if (closed) return; closed = true; try { es.close() } catch {}; fn() }
    const close = () => finishOnce(() => {
      if (!acc && !done) {
        // stream failed before any token — fall back to non-streaming POST
        api.aiChat([{ role: 'user', content: q }], lang, role, ctx)
          .then(r => finish({ r: 'ai', t: decorate(r), links: r.links || [], suggestions: r.suggestions || [], debug: r.debug, notice: r.notice, mock: r.mock, chips: r.chips || [] }))
          .catch(e => { setStreaming(false); say(e.message, 'err') })
      } else if (done) finish(done)
      else if (acc) finish({ r: 'ai', t: decorate({ reply: acc, mock: true, notice: 'stream interrupted — showing partial answer' }, acc) })
    })
    let es
    try {
      es = new EventSource(api.aiChatStreamUrl(q, lang, role, ctx))
    } catch (e) { close(); return }
    es.onmessage = (e) => {
      if (e.data === '[DONE]') {
        finishOnce(() => {
          if (done) finish(done)
          else if (acc) finish({ r: 'ai', t: decorate({ reply: acc, mock: true }, acc) })
          else {
            api.aiChat([{ role: 'user', content: q }], lang, role, ctx)
              .then(r => finish({ r: 'ai', t: decorate(r), links: r.links || [], suggestions: r.suggestions || [], debug: r.debug, notice: r.notice, mock: r.mock, chips: r.chips || [] }))
              .catch(err => { setStreaming(false); say(err.message, 'err') })
          }
        })
        return
      }
      let ev
      try { ev = JSON.parse(e.data) } catch { return } // ignore malformed chunks
      if (ev.type === 'chip') setLiveChips(c => [...c, ev.text])
      else if (ev.type === 'token') { acc += ev.token || ''; setStreamText(acc) }
      else if (ev.type === 'correction') { acc = ev.text || acc; setStreamText(acc) }
      else if (ev.type === 'done') {
        done = { r: 'ai', t: decorate(ev, acc), links: ev.links || [], suggestions: ev.suggestions || [], debug: ev.debug, notice: ev.notice, mock: ev.mock, chips: liveChipsRef.current }
      }
    }
    es.onerror = () => close()
    setTimeout(() => close(), 45000)
  }
  useEffect(() => { liveChipsRef.current = liveChips }, [liveChips])

  const decorate = (r, streamed) => {
    let t = (streamed != null ? streamed : r.reply) || ''
    if (r.notice) t += `\n\n⚠️ ${r.notice}`
    else if (r.mock) t += '\n\n[offline AI]'
    else t += '\n\n[Groq live]'
    return t
  }

  const openLink = (l) => {
    if (go) go(l.view)
    else say(`Opened in the app: ${l.label}`, 'ok')
  }

  const mic = () => {
    setListening(true)
    listenOnce(lang === 'en' ? 'en-IN' : lang, async (text, fin) => {
      setTranscript(t => [...t.slice(-7), text])
      if (fin) { setListening(false); send(text, true) }
    }, () => { setListening(false); say('Mic unavailable', 'err') })
    setTimeout(() => setListening(false), 15000)
  }

  const sug = suggest.length ? suggest : ['Where are 2 O+ platelets available?', 'Why is Bank A at risk?', 'What is stuck right now?']

  return (
    <div className="grid md:grid-cols-3 gap-3">
      <GlassCard className="md:col-span-2">
        <div className="font-bold text-sm">AI Assistant <Chip color="violet">streaming</Chip> <span className="font-normal opacity-60">full page + voice console</span></div>
        <div className="flex flex-wrap gap-1.5 mt-2">{sug.map(c => <button key={c} onClick={() => send(c)} disabled={streaming} className="text-xs bg-white/10 border border-white/20 rounded-full px-2.5 py-1 hover:bg-white/20 disabled:opacity-40">{c}</button>)}</div>
        <div ref={scrollRef} className="mt-3 space-y-2 max-h-80 overflow-auto">
          {msgs.map((m, i) => (
            <div key={i} className={`text-sm p-2.5 rounded-xl max-w-[90%] ${m.r === 'me' ? 'bg-rose-600/70 ml-auto' : 'bg-white/10'}`}>
              <div style={{ whiteSpace: 'pre-wrap' }}>{m.t}</div>
              {m.notice && <div className="mt-1 text-xs font-semibold text-amber-300">⚠️ {m.notice}</div>}
              {m.links?.length > 0 && <div className="flex flex-wrap gap-1.5 mt-2">{m.links.map((l, j) => <button key={j} onClick={() => openLink(l)} className="text-xs bg-sky-600/60 hover:bg-sky-500/70 rounded-full px-2.5 py-1">↗ {l.label}</button>)}</div>}
              {m.chips?.length > 0 && <div className="mt-1 text-[11px] opacity-60">via: {m.chips.join(' → ')}</div>}
            </div>
          ))}
          {streaming && (
            <div className="text-sm p-2.5 rounded-xl max-w-[90%] bg-white/10">
              {liveChips.length > 0 && <div className="flex flex-wrap gap-1 mb-1.5">{liveChips.map((c, i) => <Chip key={i} color="blue">🔧 {c}</Chip>)}</div>}
              <div style={{ whiteSpace: 'pre-wrap' }}>{streamText}<span className="animate-pulse">▍</span></div>
              {!streamText && <div className="text-xs opacity-60">typing…</div>}
            </div>
          )}
        </div>
        <div className="flex gap-2 mt-2">
          <input value={inp} onChange={e => setInp(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()} disabled={streaming} placeholder="Ask about availability, recommendations, status…" className="flex-1 bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-sm" />
          <Btn small onClick={() => send()} disabled={streaming}>{streaming ? '…' : 'Send'}</Btn>
          <Btn small kind="ghost" onClick={mic}>{listening ? '🎙️…' : '🎙️'}</Btn>
        </div>
        {transcript.length > 0 && <div className="text-xs opacity-70 mt-2">Transcript: …{transcript.slice(-2).join(' | ')}</div>}
        {listening && <div className="wave mt-2 h-6"><span /><span /><span /><span /><span /></div>}
        {(DEV_DEBUG || debug) && (
          <div className="mt-2">
            <button className="text-xs underline opacity-70" onClick={() => setShowDebug(!showDebug)}>{showDebug ? 'Hide' : 'Show'} debug drawer {debug ? `(intent: ${debug.intent}, tools: ${(debug.tools_called || []).join(', ') || 'none'}, ${debug.total_ms}ms)` : '(no query yet)'}</button>
            {showDebug && debug && (
              <pre className="mt-1 text-[11px] bg-black/40 border border-white/15 rounded-xl p-2.5 overflow-auto max-h-64">intent: {debug.intent} ({debug.intent_source}){'\n'}slots: {JSON.stringify(debug.slots)}{'\n'}ctx: {JSON.stringify(debug.ctx)}{'\n'}tools: {(debug.tools_called || []).join(', ') || 'none'}{'\n'}model: {debug.model} · effort: {debug.effort} · retries: {debug.retries}{'\n'}tokens: {JSON.stringify(debug.tokens)} · total {debug.total_ms}ms{'\n'}verified: {String(debug.verified)} · notes: {(debug.verify_notes || []).join('; ') || 'clean'}{'\n'}errors: {(debug.errors || []).join(' | ') || 'none'}{'\n\n'}raw tool JSON:{'\n'}{debug.raw_tool_json}</pre>
            )}
          </div>
        )}
        <div className="text-[11px] opacity-55 mt-2">{I18N_NOTE}</div>
      </GlassCard>
      <GlassCard>
        <div className="font-bold text-sm">Recent AI proposals (human approval required)</div>
        {!acts.length && <div className="mt-2"><Empty msg="No AI proposals yet." /></div>}
        {acts.slice(0, 8).map(a => (
          <div key={a.id} className="mt-2 bg-white/10 rounded-xl p-2.5 text-xs">
            <div className="flex gap-1 items-center flex-wrap"><b>🤖 {a.agent_name}</b><Chip color={a.status === 'approved' ? 'green' : 'amber'}>{a.status}</Chip><span className="opacity-50">{a.language}</span></div>
            <div className="opacity-70 mt-1 truncate">tools: {a.tool_calls_json}</div>
            <div className="opacity-80 mt-1">{String(a.proposal_json).slice(0, 140)}…</div>
            {a.status === 'proposed' && <Btn small kind="ok" onClick={async () => { try { await api.aiApprove(a.id); say(`AI proposal #${a.id} approved by human`) } catch (e) { say(e.message, 'err') } }}>Approve (human)</Btn>}
          </div>
        ))}
      </GlassCard>
    </div>
  )
}
