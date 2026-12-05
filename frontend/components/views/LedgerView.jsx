'use client'
import { useEffect, useState } from 'react'
import { api } from '@/components/api'
import { GlassCard, Btn, Chip, Empty, Skeleton } from '@/components/ui'

export default function LedgerView({ tick, say }) {
  const [rows, setRows] = useState([])
  useEffect(() => { api.ledger().then(setRows).catch(() => {}) }, [tick])
  if (!rows) return <Skeleton />
  const sites = [...new Set([...rows.map(r => r.creditor), ...rows.map(r => r.debtor)])]
  const bal = {}
  rows.filter(r => r.status !== 'settled').forEach(r => { bal[r.creditor] = (bal[r.creditor] || 0) + r.units; bal[r.debtor] = (bal[r.debtor] || 0) - r.units })
  return (
    <div className="space-y-3">
      <GlassCard>
        <div className="font-bold text-sm">Balance matrix <span className="font-normal opacity-60">(+ owed to you · give creates credit · swap nets to zero · 30-day window then overdue · creditor first call on debtor stock)</span></div>
        <div className="flex flex-wrap gap-2 mt-2">
          {!sites.length && <span className="text-xs opacity-60">No entries — approve a recommendation to create credit.</span>}
          {sites.map(s => <span key={s}><Chip color={(bal[s] || 0) > 0 ? 'green' : (bal[s] || 0) < 0 ? 'red' : 'slate'}>{s}: {(bal[s] || 0) > 0 ? '+' : ''}{bal[s] || 0}</Chip></span>)}
        </div>
      </GlassCard>
      <GlassCard>
        <div className="font-bold text-sm">Entries</div>
        {!rows.length && <div className="mt-2"><Empty msg="Ledger is empty." /></div>}
        {rows.map(r => (
          <div key={r.id} className="mt-2 flex flex-wrap items-center gap-2 bg-white/10 border border-white/15 rounded-xl p-3 text-sm">
            <Chip color={r.status === 'settled' ? 'green' : r.status === 'overdue' ? 'red' : 'amber'}>{r.status}</Chip>
            <span><b>{r.creditor}</b> lent <b className="num">{r.units}× {r.component}</b> to <b>{r.debtor}</b></span>
            <span className="text-xs opacity-60 num">due {new Date(r.due_by).toLocaleDateString()}</span>
            <div className="flex-1" />
            {r.status !== 'settled' && <Btn small kind="ok" onClick={async () => { try { await api.settle(r.id); say('Settled — min shelf life verified at handover') } catch (e) { say(e.message, 'err') } }}>Claim / settle</Btn>}
          </div>
        ))}
        <div className="mt-3"><Btn small onClick={async () => { try { await api.claim({ creditor: 'bank-a', debtor: 'bank-b', component: 'platelet', units: 2 }); say('Bank A claimed 2u credit') } catch (e) { say(e.message, 'err') } }}>Demo: Bank A claims 2u from Bank B</Btn></div>
      </GlassCard>
    </div>
  )
}
