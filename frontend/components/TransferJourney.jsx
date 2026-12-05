'use client'
import { motion } from 'framer-motion'
import { Chip, CountdownRing } from '@/components/ui'

export default function TransferJourney({ task, transfer }) {
  if (!task) return null
  const pct = task.status === 'closed' || task.status === 'delivered' ? 1
    : task.status === 'in_transit' ? 0.68
    : task.status === 'picked_up' ? 0.38
    : 0.12
  const comp = transfer?.component || 'platelet'
  const tempLabel = comp === 'platelet' ? '20–24°C agitated (SIMULATED)' : '2–6°C cold chain (SIMULATED)'
  const remainH = Math.max(0, (task.time_limit || 6) - (Date.now() - new Date(task.assigned_at).getTime()) / 3600000)

  return (
    <div className="glass-readable p-3 space-y-2">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="text-xs font-bold">Live Transfer Journey · {task.id}</div>
        <div className="flex items-center gap-2">
          <Chip color={task.temp_ok === 0 ? 'red' : 'teal'}>🌡️ {tempLabel}</Chip>
          <Chip color={task.status === 'closed' ? 'green' : 'amber'}>OTP {task.status === 'closed' ? 'Unlocked ✓' : 'Pending'}</Chip>
          <CountdownRing frac={Math.min(1, remainH / (task.time_limit || 6))} label={`${remainH.toFixed(1)}h`} />
        </div>
      </div>
      <div className="relative h-8 flex items-center px-3">
        <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
          <motion.div className="h-full bg-gradient-to-r from-teal-400 via-amber-400 to-rose-500" initial={{ width: 0 }} animate={{ width: `${pct * 100}%` }} transition={{ duration: 0.7 }} />
        </div>
        <motion.div
          className="absolute top-1 text-base"
          animate={{ left: `calc(${pct * 88}% + 8px)` }}
          transition={{ duration: 0.7 }}
          title="Unit in transit"
        >
          🩸
        </motion.div>
      </div>
      <div className="flex justify-between text-[11px] opacity-75 num">
        <span>🏦 {task.pickup_site}</span>
        <span>🛵 Agent ({task.status})</span>
        <span>🏥 {task.drop_site}</span>
      </div>
    </div>
  )
}

