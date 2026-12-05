'use client'
import { useEffect, useRef, useState } from 'react'

export default function HeroScene3D({ effects = 'medium' }) {
  const [mods, setMods] = useState(null)
  const [fail, setFail] = useState(false)
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    const onVis = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  useEffect(() => {
    if (effects === 'low') return
    let dead = false
    Promise.all([import('@react-three/fiber'), import('@react-three/drei'), import('three')])
      .then(([fiber, drei, three]) => { if (!dead) setMods({ ...fiber, ...drei, THREE: three }) })
      .catch(() => { if (!dead) setFail(true) })
    return () => { dead = true }
  }, [effects])

  if (effects === 'low' || fail || !mods) {
    return (
      <div className="relative h-64 rounded-2xl glass-readable flex flex-col items-center justify-center overflow-hidden p-4">
        <div className="pulse-ring w-20 h-24 rounded-2xl bg-gradient-to-b from-rose-500/40 to-rose-700/80 border-2 border-rose-400/70 flex items-center justify-center shadow-xl">
          <span className="text-2xl font-extrabold text-white">O+</span>
        </div>
        <div className="mt-3 text-xs opacity-75">2D Living Blood Network Preview {effects === 'low' ? '(Low effects)' : '(WebGL fallback)'}</div>
      </div>
    )
  }

  const { Canvas, useFrame } = mods
  function BloodBagAndCells() {
    const bagRef = useRef()
    const orbitRef = useRef()
    useFrame((state, dt) => {
      if (bagRef.current) {
        bagRef.current.rotation.y += dt * 0.45
        bagRef.current.position.y = Math.sin(state.clock.elapsedTime * 1.4) * 0.08
      }
      if (orbitRef.current) {
        orbitRef.current.rotation.y -= dt * 0.65
        orbitRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.5) * 0.12
      }
    })
    return (
      <group>
        <group ref={bagRef}>
          {/* Blood bag body */}
          <mesh>
            <boxGeometry args={[0.9, 1.35, 0.28]} />
            <meshStandardMaterial color="#e11d48" emissive="#881337" emissiveIntensity={0.5} roughness={0.25} metalness={0.1} transparent opacity={0.9} />
          </mesh>
          {/* Top port */}
          <mesh position={[0, 0.82, 0]}>
            <cylinderGeometry args={[0.08, 0.08, 0.25, 16]} />
            <meshStandardMaterial color="#fda4af" />
          </mesh>
        </group>
        <group ref={orbitRef}>
          {[0, 1, 2, 3, 4].map((i) => {
            const ang = (i / 5) * Math.PI * 2
            const isPlt = i % 2 === 1
            return (
              <mesh key={i} position={[Math.cos(ang) * 1.6, Math.sin(ang * 2) * 0.35, Math.sin(ang) * 1.6]}>
                {isPlt ? <octahedronGeometry args={[0.14, 0]} /> : <torusGeometry args={[0.14, 0.06, 12, 24]} />}
                <meshStandardMaterial color={isPlt ? '#f59e0b' : '#f43f5e'} emissive={isPlt ? '#d97706' : '#e11d48'} emissiveIntensity={0.6} />
              </mesh>
            )
          })}
        </group>
        {/* Pulse ring */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.05, 0]}>
          <ringGeometry args={[1.1, 1.22, 48]} />
          <meshBasicMaterial color="#14b8a6" transparent opacity={0.55} />
        </mesh>
      </group>
    )
  }

  return (
    <div className="relative h-64 rounded-2xl overflow-hidden glass">
      <Canvas dpr={[1, 1.5]} frameloop={hidden ? 'never' : 'always'} camera={{ position: [0, 0.6, 4.2], fov: 42 }}>
        <ambientLight intensity={0.75} />
        <pointLight position={[4, 5, 4]} intensity={1.3} color="#fda4af" />
        <pointLight position={[-4, -2, 3]} intensity={0.8} color="#14b8a6" />
        <BloodBagAndCells />
      </Canvas>
    </div>
  )
}

