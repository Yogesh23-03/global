'use client'
// Lazy 3D network. Loaded only when the 3D toggle is on (dynamic import, ssr:false
// in page.jsx). Falls back to a message if WebGL fails. Respects reduced-motion
// via OrbitControls autoRotate (disabled when the OS asks for less motion).
import { useEffect, useRef, useState } from 'react'
import { api } from '@/components/api'
import { GlassCard } from '@/components/ui'

export default function Network3D({ tick, say }) {
  const [sites, setSites] = useState([])
  const [tasks, setTasks] = useState([])
  const [fail, setFail] = useState(false)
  const [mods, setMods] = useState(null)
  useEffect(() => { Promise.all([api.sites(), api.tasks()]).then(([s, t]) => { setSites(s); setTasks(t) }).catch(() => setFail(true)) }, [tick])
  useEffect(() => {
    let dead = false
    Promise.all([import('@react-three/fiber'), import('@react-three/drei'), import('three')])
      .then(([fiber, drei, three]) => { if (!dead) setMods({ ...fiber, ...drei, THREE: three }) })
      .catch(() => { if (!dead) setFail(true) })
    return () => { dead = true }
  }, [])
  if (fail) return <GlassCard>3D failed (WebGL unavailable?) — falling back to flat map is recommended.</GlassCard>
  if (!mods || !sites.length) return <div className="glass p-8 text-center text-sm">Loading 3D…</div>
  return <Scene mods={mods} sites={sites} tasks={tasks} />
}

function Scene({ mods, sites, tasks }) {
  const { Canvas, useFrame } = mods
  const OrbitControls = mods.OrbitControls
  const Html = mods.Html
  const X = (lng) => (lng - 77.6) * 8
  const Z = (lat) => -(lat - 12.96) * 8
  const moving = tasks.filter((t) => ['assigned', 'picked_up', 'in_transit'].includes(t.status)).slice(0, 5)
  const reduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  function Flow({ a, b, phase }) {
    const ref = useRef()
    const [dummy] = useState({ t: phase })
    useFrame((_, dt) => {
      dummy.t = (dummy.t + dt * 0.25) % 1
      if (ref.current) {
        const p = dummy.t
        ref.current.position.set(
          X(a.lng) + (X(b.lng) - X(a.lng)) * p,
          0.25 + Math.sin(p * Math.PI) * 0.35,
          Z(a.lat) + (Z(b.lat) - Z(a.lat)) * p)
      }
    })
    return <mesh ref={ref}><sphereGeometry args={[0.045, 16, 16]} /><meshBasicMaterial color="#fecdd3" /></mesh>
  }
  return (
    <div className="glass !p-2 overflow-hidden">
      <div style={{ height: 480 }}>
        <Canvas camera={{ position: [3, 3.4, 4.4], fov: 50 }} onCreated={({ gl }) => { if (!gl.getContext()) throw new Error('nogl') }}>
          <ambientLight intensity={0.7} /><pointLight position={[4, 6, 4]} intensity={1.2} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
            <planeGeometry args={[10, 10]} /><meshStandardMaterial color="#1e1b4b" transparent opacity={0.9} />
          </mesh>
          <gridHelper args={[10, 20, '#f43f5e', '#4c1d95']} position={[0, -0.04, 0]} />
          {sites.map((s) => (
            <mesh key={s.id} position={[X(s.lng), 0.1, Z(s.lat)]}>
              <sphereGeometry args={[0.09, 24, 24]} />
              <meshStandardMaterial color={s.type === 'hospital' ? '#fb7185' : '#38bdf8'} emissive={s.type === 'hospital' ? '#fb7185' : '#38bdf8'} emissiveIntensity={0.7} />
              <Html distanceFactor={8} center><div style={{ color: '#fff', fontSize: 11, background: 'rgba(0,0,0,.55)', padding: '2px 6px', borderRadius: 8, whiteSpace: 'nowrap' }}>{String(s.name).split('·')[0]}</div></Html>
            </mesh>
          ))}
          {moving.map((tk, k) => {
            const a = sites.find((s) => s.id === tk.pickup_site), b = sites.find((s) => s.id === tk.drop_site)
            if (!a || !b) return null
            return <Flow key={tk.id} a={a} b={b} phase={k * 0.2} />
          })}
          {!reduced && <OrbitControls autoRotate autoRotateSpeed={0.8} />}
          {reduced && <OrbitControls />}
        </Canvas>
      </div>
      <div className="text-[11px] opacity-60 px-2 py-1.5">3D network: banks (blue), hospitals (red), flowing units. Drag to orbit. Reduced-motion respected.</div>
    </div>
  )
}
