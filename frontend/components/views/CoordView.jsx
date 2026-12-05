'use client'
import { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, Legend } from 'recharts'
import { api, speak } from '@/components/api'
import { GlassCard, Btn, Chip, Skeleton, NumberTicker } from '@/components/ui'

export default function CoordView({ tick, say, lang }) {
  const [ov, setOv] = useState(null)
  const [audit, setAudit] = useState([])
  const [sites, setSites] = useState([])
  const [units, setUnits] = useState([])
  const [reason, setReason] = useState({})
  const [agents, setAgents] = useState([])
  const [transfers, setTransfers] = useState([])
  const [trAudit, setTrAudit] = useState(null)
  const [brief, setBrief] = useState('')
  const [watch, setWatch] = useState(null)
  useEffect(() => {
    Promise.all([api.overview(), api.audit(), api.sites(), api.units(), api.aiAgents(), api.aiWatchdog(lang), api.transfers()]).then(([o, a, s, u, ag, w, tr]) => {
      setOv(o); setAudit(a); setSites(s); setUnits(u); setAgents(ag.agents || ag); setWatch(w); setTransfers(tr)
    }).catch(() => {})
  }, [tick, lang])
  if (!ov) return <Skeleton h={200} />
  const perSite = sites.map(s => ({ name: s.name.split('·')[0], stock: units.filter(u => u.site_id === s.id && u.status === 'available').length, demand: Math.round(s.daily_demand * 7) }))
  const trend = Array.from({ length: 7 }, (_, i) => ({ d: `D${i + 1}`, off: Math.round(ov.waste_off / 30 * (i + 1)), on: Math.round(ov.waste_on / 30 * (i + 1)) }))
  const cards = [['Wasted (OFF 30d)', ov.waste_off, 'red'], ['Wasted (ON)', ov.waste_on, 'green'], ['Units saved', ov.units_saved, 'green'], ['Shortages avoided', ov.shortages_avoided, 'blue'], ['Avg response (min)', ov.avg_response_min, 'amber'], ['Avg delivery (min)', ov.avg_delivery_min, 'amber']]
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        {cards.map(([l, v, c]) => <GlassCard key={l}><div className="text-[11px] opacity-65">{l}</div><div className="text-2xl font-extrabold"><NumberTicker value={v} /></div><Chip color={c}>30-day replay</Chip></GlassCard>)}
      </div>
      <GlassCard spotlight>
        <div className="flex items-center gap-2 flex-wrap"><div className="font-bold text-sm">🤖 Coordinator briefing</div><div className="flex-1" />
          <Btn small kind="ghost" onClick={async () => { try { const b = await api.aiBriefing(lang); setBrief(b.brief); say('Briefing ready — playing aloud') } catch (e) { say(e.message, 'err') } }}>Generate</Btn>
          {brief && <Btn small onClick={() => speak(brief, lang)}>🔊 Play aloud</Btn>}</div>
        {brief && <div className="text-sm opacity-85 mt-2 whitespace-pre-wrap">{brief}</div>}
        {watch && <div className="text-xs opacity-70 mt-2">Watchdog: {watch.alerts.length} alerts — {watch.summary?.slice(0, 220)}</div>}
      </GlassCard>
      <div className="grid md:grid-cols-2 gap-3">
        <GlassCard><div className="font-bold text-sm">Stock vs 7-day demand</div>
          <div style={{ height: 220 }}><ResponsiveContainer><BarChart data={perSite}><XAxis dataKey="name" tick={{ fill: '#fff', fontSize: 9 }} interval={0} /><YAxis tick={{ fill: '#fff', fontSize: 10 }} /><Tooltip /><Legend /><Bar dataKey="stock" fill="#38bdf8" name="units" /><Bar dataKey="demand" fill="#fb7185" name="7d demand" /></BarChart></ResponsiveContainer></div></GlassCard>
        <GlassCard><div className="font-bold text-sm">Waste OFF vs ON</div>
          <div style={{ height: 220 }}><ResponsiveContainer><LineChart data={trend}><XAxis dataKey="d" tick={{ fill: '#fff', fontSize: 10 }} /><YAxis tick={{ fill: '#fff', fontSize: 10 }} /><Tooltip /><Legend /><Line type="monotone" dataKey="off" stroke="#f43f5e" strokeWidth={2} name="OFF" dot={false} /><Line type="monotone" dataKey="on" stroke="#34d399" strokeWidth={2} name="ON" dot={false} /></LineChart></ResponsiveContainer></div></GlassCard>
      </div>
      <GlassCard>
        <div className="font-bold text-sm">Stuck tasks (reassign with reason)</div>
        {!ov.stuck_tasks?.length && <div className="text-xs opacity-60 mt-2">No stuck tasks. 🎉</div>}
        {ov.stuck_tasks?.slice(0, 8).map(t => (
          <div key={t.id} className="mt-2 flex flex-wrap gap-2 items-center bg-white/10 border border-white/15 rounded-xl p-2.5 text-sm">
            <Chip color="amber">{t.status}</Chip><span className="num">{t.id}: {t.pickup_site} → {t.drop_site}</span>
            <input value={reason[t.id] || ''} onChange={e => setReason({ ...reason, [t.id]: e.target.value })} placeholder="reason…" className="text-xs bg-white/10 border border-white/20 rounded-lg px-2 py-1 flex-1 min-w-[120px]" />
            <Btn small onClick={async () => { try { const r = await api.taskReassign(t.id, reason[t.id] || 'coordinator reassign'); say(r.ok ? `Reassigned → ${r.agent_id || r.fallback}` : 'No agent') } catch (e) { say(e.message, 'err') } }}>Reassign</Btn>
          </div>
        ))}
      </GlassCard>
      <GlassCard>
        <div className="font-bold text-sm">AI Agents <span className="font-normal opacity-60">(autonomy: suggest-only / auto-draft · auto-execution NOT implemented — needs regulatory review · kill switch per agent)</span></div>
        {(agents.agents || agents).map(a => (
          <div key={a.name} className="mt-2 flex flex-wrap items-center gap-2 bg-white/10 border border-white/15 rounded-xl p-3 text-sm">
            <span className="font-bold">🤖 {a.name}</span><Chip color={a.killed ? 'red' : 'blue'}>{a.killed ? 'KILLED' : a.autonomy}</Chip>
            <span className="text-xs opacity-60">{a.desc}</span>
            <span className="text-xs opacity-60 num">{a.proposals ?? 0} proposals{a.approval_rate != null ? ` · ${Math.round(a.approval_rate * 100)}% approved` : ''}</span>
            <div className="flex-1" />
            <Btn small kind={a.killed ? 'ok' : 'danger'} onClick={async () => { try { await api.aiKill(a.name, !a.killed); say(a.killed ? `${a.name} restored` : `${a.name} killed`) } catch (e) { say(e.message, 'err') } }}>{a.killed ? 'Restore' : 'Kill switch'}</Btn>
          </div>
        ))}
        <div className="text-[11px] opacity-55 mt-2">Every proposal stored in ai_actions with its tool calls; each task/allocation shows who proposed it (human/AI badge) and who approved.</div>
      </GlassCard>
      <GlassCard>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="font-bold text-sm">Transfer Compliance, SBTC Intimation &amp; Full Audit</div>
          <Chip color="amber">SIMULATED</Chip>
        </div>
        <div className="text-xs opacity-65 mt-1">Generating a manifest does NOT submit an SBTC notification. Record SBTC intimation status, reference and acknowledgement separately.</div>
        {!transfers.length && <div className="text-xs opacity-60 mt-2">No transfers yet.</div>}
        {transfers.slice(0, 8).map(tr => (
          <div key={tr.id} className="mt-2 flex flex-wrap items-center gap-2 bg-white/10 rounded-xl p-2.5 text-xs">
            <span className="font-bold num">{tr.id}</span>
            <Chip color={tr.status === 'closed' ? 'green' : tr.status === 'failed' ? 'red' : 'blue'}>{tr.status}</Chip>
            <span>{tr.units}× {tr.component} {tr.from_site} → {tr.to_site}</span>
            <Chip color={tr.sbtc_intimation_status === 'acknowledged' ? 'green' : 'slate'}>SBTC: {tr.sbtc_intimation_status || 'not_required'}</Chip>
            <div className="flex-1" />
            <Btn small kind="ghost" onClick={async () => { try { await api.generateManifest(tr.id); say('Manifest ready (SIMULATED)') } catch (e) { say(e.message, 'err') } }}>Manifest</Btn>
            <a href={api.manifestPrintUrl(tr.id)} target="_blank" rel="noreferrer" className="bg-rose-600/80 hover:bg-rose-500 text-white rounded-xl px-2 py-1 font-semibold">PDF</a>
            <Btn small kind="ok" onClick={async () => { try { const r = await api.recordSbtc(tr.id, { status: 'acknowledged' }); say(`SBTC recorded: ${r.reference_number} (SIMULATED)`) } catch (e) { say(e.message, 'err') } }}>Record SBTC</Btn>
            <Btn small kind="ghost" onClick={async () => { try { setTrAudit(await api.transferAudit(tr.id)) } catch (e) { say(e.message, 'err') } }}>Audit</Btn>
          </div>
        ))}
        {trAudit && (
          <div className="mt-2 bg-black/40 border border-white/15 rounded-xl p-3 text-xs space-y-1">
            <div className="flex items-center justify-between"><b>Full Transfer Audit: {trAudit.transfer?.id} (SIMULATED)</b><button className="underline" onClick={() => setTrAudit(null)}>Close</button></div>
            <div>Requester: {trAudit.requester} · Approver: {trAudit.approver || 'pending'} · Agent: {trAudit.agent_id || 'none'}</div>
            <div>QR: {trAudit.qr_confirmed ? '✓' : 'no'} · OTP: {trAudit.otp_confirmed ? '✓' : 'no'} · Temp logs: {trAudit.temperature_logs?.length || 0} · Manifest: {trAudit.manifest?.id || 'none'} · SBTC: {trAudit.sbtc_notifications?.length || 0}</div>
          </div>
        )}
      </GlassCard>
      <GlassCard>
        <div className="font-bold text-sm">Audit trail (every step timestamped)</div>
        <div className="mt-2 max-h-64 overflow-auto text-xs num space-y-1">
          {audit.slice(0, 60).map(a => <div key={a.id} className="flex gap-2 opacity-80"><span className="opacity-50">{new Date(a.ts).toLocaleTimeString()}</span><span className="font-semibold">{a.actor}</span><span className="text-sky-300">{a.action}</span><span className="opacity-60 truncate">{a.detail}</span></div>)}
        </div>
      </GlassCard>
    </div>
  )
}
