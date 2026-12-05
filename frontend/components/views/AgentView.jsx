'use client'
import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { api, speak } from '@/components/api'
import { useLeaflet, makeDot } from '@/components/leafletIcon'
import { t } from '@/components/i18n'
import { GlassCard, Btn, Chip, Empty, Skeleton, CountdownRing } from '@/components/ui'
import TransferJourney from '@/components/TransferJourney'
const MapContainer = dynamic(() => import('react-leaflet').then(m => m.MapContainer), { ssr: false })
const TileLayer = dynamic(() => import('react-leaflet').then(m => m.TileLayer), { ssr: false })
const Marker = dynamic(() => import('react-leaflet').then(m => m.Marker), { ssr: false })
const Polyline = dynamic(() => import('react-leaflet').then(m => m.Polyline), { ssr: false })

function useIcon() {
  const L = useLeaflet()
  return (c) => makeDot(L, c, 14)
}

export default function AgentView({ tick, say, lang }) {
  const [agents, setAgents] = useState([])
  const [aid, setAid] = useState('agent-1')
  const [tasks, setTasks] = useState([])
  const [sites, setSites] = useState([])
  const [qrOpen, setQrOpen] = useState(null)
  const [tempOpen, setTempOpen] = useState(null)
  const [tempC, setTempC] = useState('22.0')
  const [brief, setBrief] = useState('')
  const icon = useIcon()
  useEffect(() => {
    Promise.all([api.agents(), api.tasks(), api.sites()]).then(([a, t, s]) => { setAgents(a); setTasks(t.filter(x => !x.agent_id || x.agent_id === aid)); setSites(s) }).catch(() => {})
  }, [tick, aid])
  if (!agents.length) return <Skeleton />
  const me = agents.find(a => a.id === aid)
  const onShift = me?.status !== 'off_shift'
  const act = async (fn, msg) => { try { const r = await fn; say(msg + (r?.reassigned ? ` → reassigned ${r.reassigned}` : '')) } catch (e) { say(e.message || msg, 'err') } }
  const voiceStatus = (st, task) => { speak(st === 'picked_up' ? `Picked up from ${task.pickup_site}. ${t(lang, 'plateletsCold')}` : `Delivered to ${task.drop_site}.`, lang); act(api.taskStatus(task.id, st), st) }
  return (
    <div className="space-y-3 max-w-2xl">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-sm font-bold">Agent</span>
        <select value={aid} onChange={e => setAid(e.target.value)} className="text-sm bg-white/10 border border-white/20 rounded-xl px-2 py-1.5">{agents.map(a => <option key={a.id} value={a.id} className="text-black">{a.name} · {a.kind === 'partner_c' ? 'courier' : a.vehicle}</option>)}</select>
        <Chip color={onShift ? 'green' : 'slate'}>{me?.kind === 'partner_c' ? 'partner courier' : me?.status}</Chip>
        <Btn small kind={onShift ? 'danger' : 'ok'} onClick={() => act(api.shift(aid, onShift ? 'off_shift' : 'on_shift'), onShift ? 'Shift off' : 'Shift on')}>{onShift ? 'Go off shift' : 'Go on shift'}</Btn>
      </div>
      {!tasks.length && <Empty msg="No tasks. Emergency pre-empts routine — stay on shift!" />}
      {tasks.map(task => {
        const a = sites.find(s => s.id === task.pickup_site), b = sites.find(s => s.id === task.drop_site)
        const remainH = Math.max(0, (task.time_limit || 6) - (Date.now() - new Date(task.assigned_at).getTime()) / 3600000)
        return <GlassCard key={task.id} tilt>
          <div className="flex items-center gap-2 flex-wrap"><span className="font-bold text-sm">{task.id}</span>
            <Chip color={task.status === 'closed' ? 'green' : task.status === 'requested' ? 'amber' : 'blue'}>{task.status}</Chip>
            <Chip color="violet">🤖 AI-dispatched</Chip><div className="flex-1" /><CountdownRing frac={Math.min(1, remainH / (task.time_limit || 6))} label={`${remainH.toFixed(1)}h`} /></div>
          <div className="text-xs opacity-75 mt-1 num">{task.pickup_site} → {task.drop_site} · limit {task.time_limit}h · QR {task.qr_confirmed ? '✓' : 'pending'} · Temp {task.temp_ok ? 'OK' : 'FAIL (Quarantined)'} {task.temperature_log_ref ? `(${task.temperature_log_ref})` : ''} <Chip color="amber">SIMULATED</Chip></div>
          <div className="mt-2"><TransferJourney task={task} /></div>
          {a && b && <div className="mt-2 rounded-xl overflow-hidden"><MapContainer center={[(a.lat + b.lat) / 2, (a.lng + b.lng) / 2]} zoom={12} style={{ height: 170, width: '100%' }} zoomControl={false} dragging={false}><TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" /><Marker position={[a.lat, a.lng]} icon={icon('#38bdf8')} /><Marker position={[b.lat, b.lng]} icon={icon('#fb7185')} /><Polyline positions={[[a.lat, a.lng], [b.lat, b.lng]]} pathOptions={{ color: '#fbbf24', weight: 3, dashArray: '6 6' }} /></MapContainer></div>}
          <div className="flex flex-wrap gap-2 mt-2">
            {(task.status === 'requested' || task.status === 'assigned') && <><Btn small kind="ok" onClick={() => act(api.taskAccept(task.id), 'Accepted')}>Accept</Btn><Btn small kind="danger" onClick={() => act(api.taskDecline(task.id), 'Declined — reassigned')}>Decline</Btn></>}
            {task.status === 'assigned' && <Btn small onClick={() => setQrOpen(task.id)}>📷 Mock QR scan</Btn>}
            {task.status === 'picked_up' && <><Btn small onClick={() => voiceStatus('in_transit', task)}>Start transit 🔊</Btn><Btn small kind="ghost" onClick={async () => { try { const r = await api.aiDispatch(task.transfer_id, lang); setBrief(r.brief); speak(r.brief, lang) } catch (e) { say(e.message, 'err') } }}>🔊 Play nav brief</Btn></>}
            {(task.status === 'picked_up' || task.status === 'in_transit') && <Btn small kind="ghost" onClick={() => setTempOpen(tempOpen === task.id ? null : task.id)}>🌡️ Log Temp (SIMULATED)</Btn>}
            {(task.status === 'picked_up' || task.status === 'in_transit') && <Btn small kind="danger" onClick={() => act(api.taskFail(task.id, { reason: 'Receiver rejected or delayed', decision: 'quarantine' }), 'Delivery marked failed — units quarantined')}>Report Failed</Btn>}
            {task.status === 'in_transit' && <span className="text-xs bg-white/10 border border-white/20 rounded-xl px-2 py-1.5 num">OTP (SIMULATED): <b className="text-amber-300 tracking-widest">{task.otp}</b> (hospital confirms)</span>}
          </div>
          {tempOpen === task.id && (
            <div className="mt-2 bg-white/10 border border-white/20 rounded-xl p-3 flex flex-wrap items-center gap-2 text-xs">
              <span>Reading (°C):</span>
              <input value={tempC} onChange={e => setTempC(e.target.value)} className="w-20 bg-black/30 border border-white/20 rounded-lg px-2 py-1 num" />
              <Btn small kind="ok" onClick={async () => { try { const r = await api.taskTemperature(task.id, { temp_c: parseFloat(tempC) || 22.0 }); say(r.temp_ok ? `Temp ${r.temp_c}°C OK (${r.log_ref})` : `Temp ${r.temp_c}°C OUT OF RANGE — units quarantined!`, r.temp_ok ? 'ok' : 'err'); setTempOpen(null) } catch (e) { say(e.message, 'err') } }}>Save Temp Log (SIMULATED)</Btn>
              <span className="opacity-65">Platelets 20–24°C · Red cells 2–6°C</span>
            </div>
          )}
          {brief && <div className="text-xs opacity-75 mt-2">🤖 {brief}</div>}
          {qrOpen === task.id && <div className="mt-2 bg-black/60 border border-white/20 rounded-xl p-4 text-center"><div className="text-5xl">▦▦</div><div className="text-xs opacity-70 mt-1">Mock QR at pickup…</div><div className="flex gap-2 justify-center mt-2"><Btn small kind="ok" onClick={() => { voiceStatus('picked_up', task); setQrOpen(null) }}>Confirm scan 🔊</Btn><Btn small kind="ghost" onClick={() => setQrOpen(null)}>Cancel</Btn></div></div>}
        </GlassCard>
      })}
    </div>
  )
}
