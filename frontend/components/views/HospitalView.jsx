'use client'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { api, speak, listenOnce } from '@/components/api'
import { t } from '@/components/i18n'
import { GlassCard, Btn, Chip, Empty, Skeleton } from '@/components/ui'

const schema = z.object({ component: z.string(), abo_rh: z.string(), units: z.coerce.number().min(1).max(20), urgency: z.string(), delivery_mode: z.string(), needs_fresh: z.boolean() })

export default function HospitalView({ tick, say, lang }) {
  const [sites, setSites] = useState([])
  const [hosp, setHosp] = useState('hosp-1')
  const { register, watch, setValue, getValues } = useForm({ defaultValues: { component: 'platelet', abo_rh: 'O+', units: 2, urgency: 'routine', delivery_mode: 'agent', needs_fresh: false } })
  const v = watch()
  const [ranks, setRanks] = useState([])
  const [reqs, setReqs] = useState([])
  const [tasks, setTasks] = useState([])
  const [otpMap, setOtpMap] = useState({})
  const [ret, setRet] = useState([])
  const [typed, setTyped] = useState('')
  const [parsed, setParsed] = useState(null)
  const [listening, setListening] = useState(false)

  useEffect(() => {
    api.sites().then(setSites).catch(() => {})
    api.rank(hosp, { component: v.component, abo_rh: v.abo_rh, urgency: v.urgency, needs_fresh: v.needs_fresh }).then(setRanks).catch(() => {})
    api.requests().then(q => setReqs(q.filter(r => r.hospital_id === hosp))).catch(() => {})
    api.tasks().then(setTasks).catch(() => {})
    api.units(hosp).then(u => setRet(u.filter(x => x.status === 'available'))).catch(() => {})
  }, [tick, hosp, v.component, v.abo_rh, v.urgency, v.needs_fresh])

  if (!sites.length) return <Skeleton />
  const send = async (bank_id, multi = false) => {
    try {
      schema.parse({ ...getValues(), needs_fresh: !!getValues().needs_fresh })
      if (multi) {
        for (const r of ranks.slice(0, 3)) await api.createReq({ hospital_id: hosp, bank_id: r.bank_id, component: v.component, abo_rh: v.abo_rh, units: v.units, urgency: v.urgency, delivery_mode: v.delivery_mode, needs_fresh: !!v.needs_fresh, source: 'form' })
        say('Emergency broadcast to 3 banks — first to accept wins')
      } else {
        await api.createReq({ hospital_id: hosp, bank_id, component: v.component, abo_rh: v.abo_rh, units: v.units, urgency: v.urgency, delivery_mode: v.delivery_mode, needs_fresh: !!v.needs_fresh, source: parsed ? 'voice' : 'form' })
        say(`Request sent to ${bank_id} · fee Rs 400`)
      }
    } catch (e) { say(e.message, 'err') }
  }
  const speakOrType = async (text) => {
    try {
      const p = await api.aiParse(text, lang)
      const r = schema.parse({ component: p.component, abo_rh: p.abo_rh, units: p.units, urgency: p.urgency, delivery_mode: p.delivery_mode || 'agent', needs_fresh: !!p.needs_fresh })
      Object.entries(r).forEach(([k, val]) => setValue(k, val))
      setParsed(p)
      say(`Parsed: ${r.units}× ${r.component} ${r.abo_rh}, ${r.urgency}${p._mock ? ' (offline parse)' : ''} — review & edit, then send`)
    } catch (e) { say('Could not parse — adjust the form manually', 'err') }
  }
  const mic = () => {
    setListening(true)
    listenOnce(lang === 'en' ? 'en-IN' : lang, async (text, fin) => { setTyped(text); if (fin) { setListening(false); speakOrType(text) } }, () => { setListening(false); say('Mic unavailable', 'err') })
    setTimeout(() => setListening(false), 15000)
  }
  const voiceQuery = async () => {
    try {
      const r = await api.aiVoice(typed || `${v.units} units ${v.component} ${v.abo_rh} ${v.urgency}`, lang, hosp)
      setRanks(r.ranks); setParsed(r.parsed); speak(r.spoken, lang); say('Spoken answer played + transcript below')
    } catch (e) { say(e.message, 'err') }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-sm font-bold">Hospital</span>
        <select value={hosp} onChange={e => setHosp(e.target.value)} className="text-sm bg-white/10 border border-white/20 rounded-xl px-2 py-1.5">
          {sites.filter(s => s.type === 'hospital').map(s => <option key={s.id} value={s.id} className="text-black">{s.name}</option>)}
        </select>
        {v.urgency === 'emergency' && <Chip color="red">EMERGENCY — top of queue</Chip>}
      </div>
      <GlassCard>
        <div className="font-bold text-sm">🎙️ Speak or type your request (AI intake parser)</div>
        <div className="flex gap-2 mt-2">
          <input value={typed} onChange={e => setTyped(e.target.value)} placeholder='e.g. "2 units O+ platelets urgent, agent delivery"' className="flex-1 bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-sm" />
          <Btn small kind="ghost" onClick={() => speakOrType(typed)}>Parse</Btn>
          <Btn small kind="ghost" onClick={mic}>{listening ? '🎙️… (speak now)' : '🎙️ Hold to talk'}</Btn>
          <Btn small onClick={voiceQuery}>🔊 Voice availability query</Btn>
        </div>
        {listening && <div className="wave mt-2 h-6"><span /><span /><span /><span /><span /></div>}
        {parsed && <div className="text-xs opacity-75 mt-2">Parsed JSON (confirm & edit below before sending): <code className="num">{JSON.stringify(parsed)}</code></div>}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-2 mt-3 text-sm">
          <label className="text-xs">Component<br /><select {...register('component')} className="mt-1 w-full bg-white/10 border border-white/20 rounded-xl px-2 py-1.5"><option value="platelet" className="text-black">Platelets (5d, 20–24°C, never refrigerated)</option><option value="redcell" className="text-black">Red cells (35d, 2–6°C)</option></select></label>
          <label className="text-xs">Group<br /><select {...register('abo_rh')} className="mt-1 w-full bg-white/10 border border-white/20 rounded-xl px-2 py-1.5">{['O+','O-','A+','A-','B+','B-','AB+','AB-'].map(g => <option key={g} className="text-black">{g}</option>)}</select></label>
          <label className="text-xs">Units<br /><input type="number" min={1} {...register('units')} className="mt-1 w-full bg-white/10 border border-white/20 rounded-xl px-2 py-1.5 num" /></label>
          <label className="text-xs">Urgency<br /><select {...register('urgency')} className="mt-1 w-full bg-white/10 border border-white/20 rounded-xl px-2 py-1.5"><option className="text-black" value="routine">routine</option><option className="text-black" value="emergency">emergency</option></select></label>
          <label className="text-xs">Delivery<br /><select {...register('delivery_mode')} className="mt-1 w-full bg-white/10 border border-white/20 rounded-xl px-2 py-1.5"><option className="text-black" value="agent">agent</option><option className="text-black" value="collect">collect</option></select></label>
          <label className="text-xs flex items-end gap-2 pb-2"><input type="checkbox" {...register('needs_fresh')} /> needs-fresh</label>
        </div>
        <div className="text-xs opacity-70 mt-2">Fee preview: <b className="num">Rs 400</b> (blood free). {t(lang, 'confirmFirst')}</div>
      </GlassCard>
      <GlassCard>
        <div className="font-bold text-sm">Ranked banks</div>
        {!ranks.length && <div className="mt-2"><Empty msg="No eligible bank with enough post-travel shelf life." /></div>}
        {ranks.map(r => (
          <div key={r.bank_id} className="mt-2 flex flex-wrap items-center gap-2 bg-white/10 border border-white/15 rounded-xl p-3 text-sm">
            <span className="font-semibold">{r.bank}</span><Chip color="green">{r.available} eligible</Chip>
            <span className="text-xs opacity-70 num">nearest {r.nearest_expiry_days}d · {r.km} km · {r.travel_h}h</span>
            {r.stale ? <Chip color="amber">stale &gt;6h</Chip> : <Chip color="blue">fresh</Chip>}
            <div className="flex-1" /><Btn small onClick={() => send(r.bank_id)}>Send to this bank · Rs 400</Btn>
          </div>
        ))}
        {v.urgency === 'emergency' && ranks.length > 1 && <Btn kind="danger" small onClick={() => send('', true)}>Broadcast emergency to top 3</Btn>}
      </GlassCard>
      <GlassCard>
        <div className="font-bold text-sm">Live request timeline</div>
        {!reqs.length && <div className="mt-2"><Empty msg="No requests yet." /></div>}
        {reqs.slice(0, 6).map(r => {
          const tsk = tasks.find(x => x.drop_site === hosp && ['assigned','picked_up','in_transit','delivered','closed'].includes(x.status))
          return <div key={r.id} className="mt-2 bg-white/10 border border-white/15 rounded-xl p-3 text-sm">
            <div className="flex gap-2 items-center flex-wrap"><Chip color={r.status === 'approved' ? 'green' : r.status === 'declined' ? 'red' : 'blue'}>{r.status}</Chip>
              <span className="num">{r.units}× {r.component} {r.abo_rh}</span><span className="text-xs opacity-60">→ {r.bank_id || '…'} · {r.delivery_mode} · {r.source}</span></div>
            {tsk && <div className="text-xs opacity-80 mt-1">Task {tsk.id}: <b>{tsk.status}</b> {t(lang,'otpAsk')}
              <input value={otpMap[tsk.id] || ''} onChange={e => setOtpMap({ ...otpMap, [tsk.id]: e.target.value })} placeholder="4-digit OTP" className="ml-2 w-32 bg-white/10 border border-white/20 rounded-lg px-2 py-1 num" />
              <button className="ml-2 bg-emerald-600 rounded-lg px-2 py-1 font-bold" onClick={async () => { try { await api.otp(tsk.id, otpMap[tsk.id] || ''); say('Receipt confirmed — units moved, ledger settled') } catch { say('Wrong OTP — rejected', 'err') } }}>Confirm</button></div>}
          </div>
        })}
      </GlassCard>
      <GlassCard>
        <div className="font-bold text-sm">Return unused valid units → bank</div>
        {!ret.length && <div className="mt-2"><Empty msg="No unused units here." /></div>}
        {ret.map(u => <div key={u.id} className="text-xs opacity-75 mt-1 flex gap-2 items-center"><span className="num">{u.component} {u.abo_rh}</span>
          <Btn small kind="ghost" onClick={async () => { try { const r = await api.requestAgent({ from_site: hosp, to_site: 'bank-a', units: 1, type: 'hospital_return', requested_by: hosp }); say(r.ok ? `Return agent ${r.agent_id}` : `No agent — ${r.fallback}`) } catch (e) { say(e.message, 'err') } }}>Request agent</Btn></div>)}
      </GlassCard>
    </div>
  )
}
