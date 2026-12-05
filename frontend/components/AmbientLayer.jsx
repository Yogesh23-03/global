'use client'
import { useEffect, useState } from 'react'

export default function AmbientLayer({ effects = 'medium', dark = true }) {
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    const onVis = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  useEffect(() => {
    if (effects === 'low') return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced) return
    let raf = 0
    const onMove = (e) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const x = (e.clientX / window.innerWidth - 0.5) * 18
        const y = (e.clientY / window.innerHeight - 0.5) * 18 + (window.scrollY || 0) * 0.04
        setOffset({ x, y })
      })
    }
    window.addEventListener('mousemove', onMove, { passive: true })
    return () => { window.removeEventListener('mousemove', onMove); cancelAnimationFrame(raf) }
  }, [effects])

  if (hidden) return null
  const opacity = effects === 'low' ? (dark ? 0.08 : 0.06) : effects === 'high' ? (dark ? 0.22 : 0.16) : (dark ? 0.14 : 0.10)
  const items = effects === 'low'
    ? [
        { k: 'bag', x: '8%', y: '18%', s: 48 },
        { k: 'cell', x: '86%', y: '24%', s: 40 },
        { k: 'drop', x: '78%', y: '76%', s: 36 },
      ]
    : [
        { k: 'bag', x: '6%', y: '16%', s: 52 },
        { k: 'cell', x: '88%', y: '18%', s: 44 },
        { k: 'platelet', x: '14%', y: '72%', s: 38 },
        { k: 'drop', x: '82%', y: '70%', s: 42 },
        { k: 'cooler', x: '50%', y: '12%', s: 46 },
        { k: 'vial', x: '92%', y: '46%', s: 36 },
        { k: 'syringe', x: '4%', y: '44%', s: 40 },
      ]

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden" style={{ opacity }}>
      <div style={{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`, transition: 'transform 0.35s ease-out' }} className="w-full h-full relative">
        {items.map((it, idx) => (
          <div key={idx} className="absolute" style={{ left: it.x, top: it.y, width: it.s, height: it.s }}>
            <AmbientIcon kind={it.k} />
          </div>
        ))}
        {/* Subtle ECG heartbeat line across background */}
        <svg viewBox="0 0 1200 80" className="absolute bottom-12 left-0 w-full h-16" preserveAspectRatio="none">
          <path
            d="M0,40 L260,40 L290,40 L305,18 L320,64 L336,10 L352,55 L368,40 L650,40 L675,40 L690,20 L705,60 L720,12 L735,52 L750,40 L1200,40"
            fill="none" stroke="#f43f5e" strokeWidth="2" strokeDasharray="8 6"
          />
        </svg>
      </div>
    </div>
  )
}

function AmbientIcon({ kind }) {
  if (kind === 'bag') {
    return (
      <svg viewBox="0 0 48 48" fill="none">
        <rect x="12" y="10" width="24" height="30" rx="5" stroke="#fb7185" strokeWidth="2" fill="rgba(244,63,94,0.22)" />
        <path d="M18 10V5M30 10V5M24 40v5" stroke="#fb7185" strokeWidth="2" strokeLinecap="round" />
        <path d="M14 26c4-3 16 3 20 0v10a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3V26Z" fill="#e11d48" fillOpacity="0.45" />
      </svg>
    )
  }
  if (kind === 'cell') {
    return (
      <svg viewBox="0 0 48 48" fill="none">
        <circle cx="24" cy="24" r="16" fill="#e11d48" fillOpacity="0.35" stroke="#fb7185" strokeWidth="2" />
        <ellipse cx="24" cy="24" rx="8" ry="5" fill="#881337" fillOpacity="0.45" />
      </svg>
    )
  }
  if (kind === 'platelet') {
    return (
      <svg viewBox="0 0 48 48" fill="none">
        <path d="M24 6l4 10 10-4-4 10 10 4-10 4 4 10-10-4-4 10-4-10-10 4 4-10-10-4 10-4-4-10 10 4 4-10Z" fill="#f59e0b" fillOpacity="0.35" stroke="#fbbf24" strokeWidth="1.5" />
      </svg>
    )
  }
  if (kind === 'cooler') {
    return (
      <svg viewBox="0 0 48 48" fill="none">
        <rect x="8" y="16" width="32" height="22" rx="4" stroke="#14b8a6" strokeWidth="2" fill="rgba(20,184,166,0.2)" />
        <path d="M16 16v-4a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v4" stroke="#14b8a6" strokeWidth="2" />
      </svg>
    )
  }
  if (kind === 'vial') {
    return (
      <svg viewBox="0 0 48 48" fill="none">
        <rect x="18" y="10" width="12" height="28" rx="4" stroke="#fbbf24" strokeWidth="2" fill="rgba(245,158,11,0.2)" />
        <line x1="16" y1="10" x2="32" y2="10" stroke="#fbbf24" strokeWidth="2.5" />
      </svg>
    )
  }
  if (kind === 'syringe') {
    return (
      <svg viewBox="0 0 48 48" fill="none">
        <path d="M14 34L34 14M28 8l12 12M10 38l-4 4" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 48 48" fill="none">
      <path d="M24 8C18 18 12 24 12 31a12 12 0 0 0 24 0c0-7-6-13-12-23Z" fill="#e11d48" fillOpacity="0.4" stroke="#fb7185" strokeWidth="2" />
    </svg>
  )
}

