'use client'
import { useEffect, useRef, useState } from 'react'
import { api } from '@/components/api'
import { GlassCard, Chip } from '@/components/ui'

export default function Network3D({ tick }) {
  const [sites, setSites] = useState([])
  const [tasks, setTasks] = useState([])
  const [agents, setAgents] = useState([])
  const [selected, setSelected] = useState(null)
  const [fail, setFail] = useState(false)
  const [mods, setMods] = useState(null)
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    const onVis = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  useEffect(() => {
    Promise.all([api.sites(), api.tasks(), api.agents()])
      .then(([s, t, a]) => { setSites(s); setTasks(t); setAgents(a) })
      .catch(() => setFail(true))
  }, [tick])

  useEffect(() => {
    let dead = false
    Promise.all([import('@react-three/fiber'), import('@react-three/drei'), import('three')])
      .then(([fiber, drei, three]) => { if (!dead) setMods({ ...fiber, ...drei, THREE: three }) })
      .catch(() => { if (!dead) setFail(true) })
    return () => { dead = true }
  }, [])

  if (fail) return <GlassCard readable>3D failed (WebGL unavailable) — switch 3D off to use the 2D Leaflet map.</GlassCard>
  if (!mods || !sites.length) return <div className="glass p-8 text-center text-sm">Loading 3D Network…</div>
  return (
    <div className="space-y-2">
      <Scene mods={mods} sites={sites} tasks={tasks} agents={agents} hidden={hidden} onSelect={setSelected} />
      {selected && (
        <GlassCard readable className="text-xs flex flex-wrap items-center gap-2">
          <span className="font-bold text-sm">{selected.name}</span>
          <Chip color={selected.type === 'hospital' ? 'red' : 'blue'}>{selected.type}</Chip>
          <span className="num">Demand {selected.daily_demand}/day · Safety stock {selected.safety_stock}</span>
          {selected.stale && <Chip color="amber">Stale 12h+</Chip>}
        </GlassCard>
      )}
    </div>
  )
}

function Scene({ mods, sites, tasks, agents, hidden, onSelect }) {
  const { Canvas, useFrame, OrbitControls, Html } = mods
  const X = (lng) => (lng - 77.6) * 8
  const Z = (lat) => -(lat - 12.96) * 8
  const moving = tasks.filter((t) => ['assigned', 'picked_up', 'in_transit'].includes(t.status)).slice(0, 6)
  const reduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  function Flow({ a, b, phase }) {
    const ref = useRef()
    const [dummy] = useState({ t: phase })
    useFrame((_, dt) => {
      dummy.t = (dummy.t + dt * 0.28) % 1
      if (ref.current) {
        const p = dummy.t
        ref.current.position.set(
          X(a.lng) + (X(b.lng) - X(a.lng)) * p,
          0.22 + Math.sin(p * Math.PI) * 0.45,
          Z(a.lat) + (Z(b.lat) - Z(a.lat)) * p
        )
      }
    })
    return (
      <mesh ref={ref}>
        <boxGeometry args={[0.09, 0.12, 0.05]} />
        <meshStandardMaterial color="#fb7185" emissive="#a855f7" emissiveIntensity={0.85} />
      </mesh>
    )
  }

  return (
    <div className="glass !p-2 overflow-hidden">
      <div style={{ height: 480 }}>
        <Canvas dpr={[1, 1.5]} frameloop={hidden ? 'never' : 'always'} camera={{ position: [3.2, 3.6, 4.6], fov: 48 }}>
          <ambientLight intensity={0.7} />
          <pointLight position={[4, 6, 4]} intensity={1.2} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
            <planeGeometry args={[11, 11]} />
            <meshStandardMaterial color="#0b1120" transparent opacity={0.92} />
          </mesh>
          <gridHelper args={[11, 22, '#f43f5e', '#1e293b']} position={[0, -0.04, 0]} />
          {sites.map((s) => {
            const isHosp = s.type === 'hospital'
            const x = X(s.lng), z = Z(s.lat)
            return (
              <group key={s.id} position={[x, 0, z]} onClick={() => onSelect(s)}>
                {isHosp ? (
                  <mesh position={[0, 0.22, 0]}>
                    <boxGeometry args={[0.18, 0.44, 0.18]} />
                    <meshStandardMaterial color="#f43f5e" emissive="#e11d48" emissiveIntensity={0.65} />
                  </mesh>
                ) : (
                  <group position={[0, 0.12, 0]}>
                    <mesh><boxGeometry args={[0.24, 0.22, 0.1]} /><meshStandardMaterial color={s.stale ? '#64748b' : '#14b8a6'} emissive={s.stale ? '#475569' : '#0d9488'} emissiveIntensity={0.6} /></mesh>
                    <mesh><boxGeometry args={[0.1, 0.22, 0.24]} /><meshStandardMaterial color={s.stale ? '#64748b' : '#14b8a6'} emissive={s.stale ? '#475569' : '#0d9488'} emissiveIntensity={0.6} /></mesh>
                  </group>
                )}
                <Html distanceFactor={8} center position={[0, isHosp ? 0.52 : 0.35, 0]}>
                  <div className="text-[11px] text-white bg-black/65 px-1.5 py-0.5 rounded whitespace-nowrap pointer-events-none">{String(s.name).split('·')[0]}</div>
                </Html>
              </group>
            )
          })}
          {agents.filter((a) => a.status !== 'off_shift').map((ag) => (
            <mesh key={ag.id} position={[X(ag.last_lng || 77.61), 0.08, Z(ag.last_lat || 12.95)]}>
              <coneGeometry args={[0.07, 0.16, 12]} />
              <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.7} />
            </mesh>
          ))}
          {moving.map((tk, k) => {
            const a = sites.find((s) => s.id === tk.pickup_site), b = sites.find((s) => s.id === tk.drop_site)
            if (!a || !b) return null
            return <Flow key={tk.id} a={a} b={b} phase={k * 0.2} />
          })}
          <OrbitControls autoRotate={!reduced} autoRotateSpeed={0.7} />
        </Canvas>
      </div>
      <div className="text-[11px] opacity-70 px-2 py-1.5">3D Living Network: teal cross = blood bank (grey = stale 12h+), crimson tower = hospital, amber = agent, glowing bag = AI-dispatched transfer. Click a site to inspect.</div>
    </div>
  )
}
