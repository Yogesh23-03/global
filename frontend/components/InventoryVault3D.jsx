'use client'
import { useEffect, useState } from 'react'
import { daysLeft } from '@/components/api'
import { Chip, StatusChip } from '@/components/ui'

export default function InventoryVault3D({ units = [], threeD = false, effects = 'medium', onSelect }) {
  const [mods, setMods] = useState(null)
  const [fail, setFail] = useState(false)
  const [selected, setSelected] = useState(null)

  useEffect(() => {
    if (!threeD || effects === 'low') return
    let dead = false
    Promise.all([import('@react-three/fiber'), import('@react-three/drei'), import('three')])
      .then(([fiber, drei, three]) => { if (!dead) setMods({ ...fiber, ...drei, THREE: three }) })
      .catch(() => { if (!dead) setFail(true) })
    return () => { dead = true }
  }, [threeD, effects])

  const colorFor = (u) => {
    if (u.status === 'quarantined') return '#8b5cf6'
    const d = daysLeft(u.expires_at)
    return d > 3 ? '#10b981' : d >= 2 ? '#f59e0b' : '#f43f5e'
  }
  const statusFor = (u) => {
    if (u.status === 'quarantined') return 'quarantined'
    const d = daysLeft(u.expires_at)
    return d > 3 ? 'safe' : d >= 2 ? 'expiring' : 'critical'
  }

  const pick = (u) => { setSelected(u); onSelect && onSelect(u) }

  if (threeD && effects !== 'low' && mods && !fail) {
    const { Canvas, OrbitControls, Html } = mods
    return (
      <div className="space-y-2">
        <div className="h-56 rounded-xl overflow-hidden glass">
          <Canvas dpr={[1, 1.5]} camera={{ position: [0, 1.6, 4.4], fov: 45 }}>
            <ambientLight intensity={0.8} />
            <pointLight position={[3, 4, 3]} intensity={1.1} />
            <mesh position={[0, -0.55, 0]}>
              <boxGeometry args={[5.4, 0.1, 1.8]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
            {units.slice(0, 12).map((u, idx) => {
              const col = (idx % 6) - 2.5
              const row = Math.floor(idx / 6) * 0.9 - 0.1
              return (
                <mesh key={u.id} position={[col * 0.85, row, 0]} onClick={() => pick(u)}>
                  <boxGeometry args={[0.45, 0.65, 0.18]} />
                  <meshStandardMaterial color={colorFor(u)} emissive={colorFor(u)} emissiveIntensity={0.35} />
                  <Html distanceFactor={7} center>
                    <div className="text-[10px] bg-black/75 text-white px-1.5 py-0.5 rounded whitespace-nowrap pointer-events-none">
                      {u.abo_rh} {u.component === 'platelet' ? '🌀' : '❄️'}
                    </div>
                  </Html>
                </mesh>
              )
            })}
            <OrbitControls enableZoom={false} />
          </Canvas>
        </div>
        {selected && <SelectedDetail u={selected} statusFor={statusFor} />}
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {units.slice(0, 18).map((u) => {
          const d = daysLeft(u.expires_at)
          const st = statusFor(u)
          return (
            <button
              key={u.id}
              onClick={() => pick(u)}
              title={`${u.id} · ${u.abo_rh} ${u.component} · ${d.toFixed(1)}d · TTI: ${u.tti_cleared ? 'SIMULATED CLEARED' : 'PENDING'}`}
              className={`text-left p-2 rounded-xl border transition hover:scale-[1.03] ${
                st === 'quarantined' ? 'bg-violet-500/20 border-violet-400/50'
                  : st === 'critical' ? 'bg-rose-500/20 border-rose-400/50'
                  : st === 'expiring' ? 'bg-amber-500/20 border-amber-400/50'
                  : 'bg-emerald-500/15 border-emerald-400/40'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold">
                <span>{u.abo_rh}</span>
                <span title={u.component === 'platelet' ? 'Agitator 20-24C' : 'Cold 2-6C'}>{u.component === 'platelet' ? '🌀' : '❄️'}</span>
              </div>
              <div className="text-[11px] num opacity-80">{d.toFixed(1)}d</div>
              <div className="text-[10px] opacity-65 truncate">{u.id}</div>
            </button>
          )
        })}
      </div>
      {selected && <SelectedDetail u={selected} statusFor={statusFor} />}
    </div>
  )
}

function SelectedDetail({ u, statusFor }) {
  return (
    <div className="glass-readable p-2.5 text-xs flex flex-wrap items-center gap-2">
      <span className="font-bold num">{u.id}</span>
      <StatusChip status={statusFor(u)} />
      <span>{u.component === 'platelet' ? '🌀 Platelets (20–24°C agitated)' : '❄️ Red cells (2–6°C)'}</span>
      <span className="num">Group {u.abo_rh} · {daysLeft(u.expires_at).toFixed(1)}d left</span>
      <Chip color="amber">TTI: {u.tti_cleared ? 'SIMULATED CLEARED' : 'PENDING'} ({u.tti_report_ref || 'SIM'})</Chip>
    </div>
  )
}

