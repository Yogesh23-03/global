'use client'
import { useEffect, useState } from 'react'
import { api, daysLeft, listenOnce } from '@/components/api'
import { t } from '@/components/i18n'
import { GlassCard, Btn, Chip, Empty, Skeleton } from '@/components/ui'
import InventoryVault3D from '@/components/InventoryVault3D'

export default function BankView({ tick, say, lang, threeD }) {
  const [sites, setSites] = useState([])
  const [units, setUnits] = useState([])
  const [recs, setRecs] = useState([])
  const [reqs, setReqs] = useState([])
  const [transfers, setTransfers] = useState([])
  const [bank, setBank] = useState('bank-a')
  const [reason, setReason] = useState('')
  const [explain, setExplain] = useState('')
  const [listening, setListening] = useState(false)
  useEffect(() => {
    Promise.all([api.sites(), api.units(), api.recs(), api.requests(), api.transfers()]).then(([s, u, r, q, tr]) => {
      setSites(s); setUnits(u); setRecs(r); setReqs(q.filter(x => x.status === 'pending')); setTransfers(tr)
    }).catch(() => { })
  }, [tick])
  if (!sites.length) return <Skeleton />
  const curSite = sites.find(s => s.id === bank)
  const stock = units.filter(u => u.site_id === bank)
  const atRisk = stock.filter(u => u.component === 'platelet' && daysLeft(u.expires_at) <= 3 && u.status === 'available')
  const myRecs = recs.filter(r => r.from_site === bank || r.to_site === bank)
  const myTransfers = transfers.filter(tr => tr.from_site === bank || tr.to_site === bank)
  const inbox = reqs.filter(r => !r.bank_id || r.bank_id === bank)
  const act = async (fn, msg) => { try { await fn; say(msg) } catch (e) { say(e.message, 'err') } }
  const voiceSwap = () => {
    setListening(true)
    listenOnce(lang === 'en' ? 'en-IN' : lang, async (text, fin) => {
      if (!fin) return
      setListening(false)
      say('Heard: ' + text)
      try {
        const recs2 = await api.recs()
        if (recs2.length) { setExplain(recs2[0].explanation + ' — ' + t(lang, 'confirmFirst')); say(recs2[0].explanation) }
      } catch (e) { say(e.message, 'err') }
    }, () => { setListening(false); say('Mic unavailable — type instead', 'err') })
    setTimeout(() => setListening(false), 12000)
  }
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-sm font-bold">Acting as</span>
        <select value={bank} onChange={e => setBank(e.target.value)} className="text-sm bg-white/10 border border-white/20 rounded-xl px-2 py-1.5">
          {sites.filter(s => s.type !== 'hospital').map(s => <option key={s.id} value={s.id} className="text-black">{s.name}</option>)}
        </select>
        <Chip color="red">Fee Rs 400 · agent cost Rs 225</Chip>
        <Btn small kind="ok" onClick={() => act(api.refreshSite(bank), `Stock refreshed for ${bank}`)}>Refresh stock</Btn>
        <Btn small kind="ghost" onClick={voiceSwap}>{listening ? '🎙️ listening… (speak: "Bank A has 4 platelets expiring in 2 days")' : '🎙️ Voice swap agent'}</Btn>
      </div>
      {curSite?.stale && (
        <GlassCard className="border-amber-400/50 bg-amber-500/15">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Chip color="amber">STALE ({curSite.stale_hours}h &gt; {curSite.stale_threshold_h}h)</Chip>
            <span className="font-bold">Stock update required to unlock swaps</span>
            <span className="text-xs opacity-75">Excluded from swap/give recommendations until refreshed (configurable 12h prototype rule).</span>
            <div className="flex-1" />
            <Btn small kind="ok" onClick={() => act(api.refreshSite(bank), 'Stock refreshed — swaps unlocked')}>Update stock now</Btn>
          </div>
        </GlassCard>
      )}
      {explain && <GlassCard spotlight><div className="text-sm">🤖 {explain}</div></GlassCard>}
      <div className="grid md:grid-cols-3 gap-3">
        <GlassCard tilt threeD={threeD}>
          <div className="font-bold text-sm">Stock @ {sites.find(s => s.id === bank)?.name}</div>
          <div className="text-3xl font-extrabold num mt-1">{stock.length} <span className="text-sm font-medium opacity-60">units</span></div>
          <div className="text-xs opacity-70 mt-1 num">Platelets {stock.filter(u => u.component === 'platelet').length} · Red cells {stock.filter(u => u.component === 'redcell').length}</div>
          <div className="mt-2 text-xs font-semibold opacity-80">At-risk platelets (≤3d): {atRisk.length}</div>
          {atRisk.slice(0, 8).map(u => <div key={u.id} className="text-xs opacity-70 num">{u.abo_rh} · {daysLeft(u.expires_at).toFixed(1)}d left {u.needs_fresh ? '· needs-fresh (never forced)' : ''}</div>)}
          <Btn small kind="ghost" onClick={async () => { try { const r = await api.aiExplain(bank, lang); setExplain(r.reply) } catch (e) { say(e.message, 'err') } }}>🤖 Why is {bank} at risk? (forecast explainer)</Btn>
        </GlassCard>
        <GlassCard tilt threeD={threeD} className="md:col-span-2">
          <div className="font-bold text-sm">AI recommendations <span className="font-normal opacity-60">(max ~3/day, waste avoided)</span></div>
          {!myRecs.length && <div className="mt-2"><Empty msg="No waste-avoiding moves right now." /></div>}
          {myRecs.map((r, i) => (
            <div key={i} className="mt-2 bg-white/10 border border-white/15 rounded-xl p-3">
              <div className="text-sm font-semibold">{r.type.toUpperCase()}: {r.units}× {r.component} {r.from_name} → {r.to_name} <Chip color="violet">🤖 AI + solver</Chip></div>
              <div className="text-xs opacity-80 mt-1">{r.explanation}</div>
              <div className="text-xs opacity-60 mt-1 num">Waste {r.waste_before} → {r.waste_after} · {r.km} km · shelf-life ✓ · fee Rs 400</div>
              <div className="flex gap-2 mt-2 flex-wrap">
                <Btn small kind="ok" onClick={() => act(api.approveRec({ from_site: r.from_site, to_site: r.to_site, component: r.component, units: r.units }), 'Approved by human — ledger credited')}>Approve (human)</Btn>
                <input value={reason} onChange={e => setReason(e.target.value)} placeholder="Decline reason…" className="text-xs bg-white/10 border border-white/20 rounded-xl px-2 py-1 flex-1 text-white" />
                <Btn small kind="danger" onClick={() => act(api.declineRec({ from_site: r.from_site, to_site: r.to_site, component: r.component, units: r.units, reason }), 'Declined with reason')}>Decline</Btn>
              </div>
            </div>
          ))}
        </GlassCard>
      </div>
      <GlassCard>
        <div className="font-bold text-sm">Incoming hospital requests (emergency first; 30s decline/timeout auto-offers next bank)</div>
        {!inbox.length && <div className="mt-2"><Empty msg="No pending hospital requests for this bank." /></div>}
        {inbox.slice(0, 10).map(r => (
          <div key={r.id} className="mt-2 flex flex-wrap items-center gap-2 bg-white/10 border border-white/15 rounded-xl p-3 text-sm">
            <Chip color={r.urgency === 'emergency' ? 'red' : 'blue'}>{r.urgency}</Chip>
            <span className="font-semibold">{r.hospital_id}</span><span className="num">{r.units}× {r.component} {r.abo_rh}</span>
            <span className="text-xs opacity-60">{r.delivery_mode} · {r.source} · needed {new Date(r.needed_by).toLocaleString()}</span>
            <div className="flex-1" />
            <Btn small kind="ok" onClick={() => act(api.reqAccept(r.id), 'Accepted — transfer created')}>Accept</Btn>
            <Btn small onClick={() => act(api.reqPartial(r.id, Math.max(1, r.units - 1)), 'Partly accepted')}>Partly accept</Btn>
            <Btn small kind="danger" onClick={async () => { try { await api.reqDecline(r.id); const n = await api.aiNegotiate(r.id, lang); say('Declined — negotiator drafted next-bank message'); setExplain('🤖 Negotiator: ' + n.draft) } catch (e) { say(e.message, 'err') } }}>Decline (AI drafts next)</Btn>
          </div>
        ))}
      </GlassCard>
      <GlassCard>
        <div className="font-bold text-sm">Run AI allocation over competing requests</div>
        <AllocPanel say={say} lang={lang} />
      </GlassCard>
      <GlassCard>
        <div className="font-bold text-sm">Request agent (bank → bank / bank → hospital)</div>
        <AgentReq say={say} from={bank} lang={lang} />
      </GlassCard>
      <GlassCard>
        <div className="font-bold text-sm mb-2">Inventory Vault (click a unit to inspect · 🌀 platelets agitated · ❄️ red cells cold)</div>
        <InventoryVault3D units={stock} threeD={threeD} />
      </GlassCard>
      <GlassCard>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="font-bold text-sm">Unit traceability &amp; TTI screening</div>
          <Chip color="amber">TTI: SIMULATED</Chip>
          <div className="flex-1" />
          <Btn small kind="ghost" onClick={() => act(api.addUnit({ site_id: bank, component: 'platelet', abo_rh: 'O+', days_left: 5 }), 'Added 1 O+ platelet unit')}>+ Add O+ platelet (5d)</Btn>
        </div>
        <div className="mt-2 overflow-auto max-h-56">
          <table className="w-full text-xs">
            <thead><tr className="text-left opacity-60 border-b border-white/10"><th className="py-1">Unit ID</th><th>Origin</th><th>Component</th><th>Group</th><th>Expiry</th><th>TTI (SIMULATED)</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>{stock.slice(0, 20).map(u => (
              <tr key={u.id} className="border-b border-white/5">
                <td className="py-1 num font-semibold">{u.id}</td>
                <td className="opacity-75">{u.origin_site_id || u.site_id}</td>
                <td>{u.component}</td>
                <td className="font-bold">{u.abo_rh}</td>
                <td className="num">{daysLeft(u.expires_at).toFixed(1)}d</td>
                <td><Chip color={u.tti_cleared ? 'green' : 'red'}>{u.tti_cleared ? 'SIMULATED CLEARED' : 'PENDING'}</Chip> <span className="opacity-60">{u.tti_report_ref}</span></td>
                <td><Chip color={u.status === 'available' ? 'green' : u.status === 'quarantined' ? 'violet' : 'slate'}>{u.status}</Chip></td>
                <td className="flex gap-1 py-1">
                  {u.status === 'available' && <button onClick={() => act(api.unitStatus(u.id, 'quarantined'), `${u.id} quarantined`)} className="underline opacity-70 hover:opacity-100">Quarantine</button>}
                  {u.status === 'quarantined' && <button onClick={() => act(api.unitStatus(u.id, 'available'), `${u.id} cleared`)} className="underline text-emerald-300">Release</button>}
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </GlassCard>
      <GlassCard>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="font-bold text-sm">Transfers &amp; Compliance Manifests</div>
          <Chip color="amber">SIMULATED</Chip>
        </div>
        <div className="text-xs opacity-65 mt-1">Generating a manifest creates a printable record only — it does not submit a notification to SBTC.</div>
        {!myTransfers.length && <div className="mt-2"><Empty msg="No transfers for this bank yet." /></div>}
        {myTransfers.slice(0, 8).map(tr => (
          <div key={tr.id} className="mt-2 flex flex-wrap items-center gap-2 bg-white/10 rounded-xl p-2.5 text-xs">
            <span className="font-bold num">{tr.id}</span>
            <Chip color={tr.status === 'closed' ? 'green' : tr.status === 'failed' ? 'red' : 'blue'}>{tr.status}</Chip>
            <span>{tr.units}× {tr.component} {tr.from_site} → {tr.to_site}</span>
            {tr.manifest_id && <Chip color="violet">{tr.manifest_id}</Chip>}
            <div className="flex-1" />
            <Btn small kind="ghost" onClick={() => act(api.generateManifest(tr.id), `Manifest generated for ${tr.id}`)}>{tr.manifest_id ? 'View Manifest' : 'Generate Manifest'}</Btn>
            <a href={api.manifestPrintUrl(tr.id)} target="_blank" rel="noreferrer" className="text-xs bg-rose-600/80 hover:bg-rose-500 text-white rounded-xl px-2.5 py-1.5 font-semibold">Print / PDF</a>
          </div>
        ))}
      </GlassCard>
    </div>
  )
}
function AllocPanel({ say, lang }) {
  const [out, setOut] = useState(null)
  return <div className="mt-2">
    <Btn small onClick={async () => { try { const r = await api.aiAllocExplain(lang); setOut(r); say('Allocation proposed — human approval needed') } catch (e) { say(e.message, 'err') } }}>🤖 Run allocation (emergency &gt; fresh-only &gt; routine)</Btn>
    {out && <div className="mt-2 text-xs space-y-1">
      <div className="font-bold">AI proposal vs constraints check (deterministic allocate())</div>
      {(out.reasoning || []).map((l, i) => <div key={i} className="bg-white/10 rounded-lg p-2">• {l}</div>)}
      {(out.unmet || []).length > 0 && <div className="text-amber-300">Unmet: {out.unmet.map(u => `${u.request_id} short ${u.short}`).join(', ')}</div>}
      {out.explanation && <div className="opacity-70">LLM: {String(out.explanation).slice(0, 300)}</div>}
      <div className="opacity-60">Auto-approval NOT implemented — needs regulatory review. Coordinator approves in AI Assistant → Recent proposals.</div>
    </div>}
  </div>
}
export function AgentReq({ say, from, lang }) {
  const [sites, setSites] = useState([])
  const [to, setTo] = useState('bank-b')
  const [n, setN] = useState(2)
  useEffect(() => { api.sites().then(setSites).catch(() => { }) }, [])
  return <div className="flex flex-wrap gap-2 mt-2 items-center text-sm">
    <select value={to} onChange={e => setTo(e.target.value)} className="bg-white/10 border border-white/20 rounded-xl px-2 py-1.5">{sites.filter(s => s.id !== from).map(s => <option key={s.id} value={s.id} className="text-black">{s.name}</option>)}</select>
    <input type="number" min={1} value={n} onChange={e => setN(+e.target.value)} className="w-16 bg-white/10 border border-white/20 rounded-xl px-2 py-1.5 num" />
    <Btn small onClick={async () => { try { const r = await api.requestAgent({ from_site: from, to_site: to, units: n, type: 'give', requested_by: from }); if (r.task_id) { api.aiDispatch(r.task_id, lang).catch(() => null) } say(r.ok ? `Agent ${r.agent_id} (${r.kind === 'partner_c' ? 'partner courier' : 'human'}, ETA ${r.eta_h}h)` : `No agent — ${r.fallback}: ${r.reason || ''}`) } catch (e) { say(e.message, 'err') } }}>Request agent · Rs 400</Btn>
  </div>
}
