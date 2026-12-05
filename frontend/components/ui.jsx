'use client'
import { useRef, useState, useEffect } from 'react'
import { motion } from 'framer-motion'

export function Chip({ children, color = 'slate' }) {
  const map = { green: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40', amber: 'bg-amber-500/20 text-amber-200 border-amber-400/40', red: 'bg-rose-500/20 text-rose-200 border-rose-400/40', blue: 'bg-sky-500/20 text-sky-200 border-sky-400/40', slate: 'bg-white/10 text-white/90 border-white/20', violet: 'bg-violet-500/20 text-violet-200 border-violet-400/40' }
  return <span className={`text-xs px-2 py-0.5 rounded-full border num ${map[color]}`}>{children}</span>
}
export function Btn({ children, onClick, kind = 'primary', disabled, small }) {
  const k = { primary: 'bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/40', ghost: 'bg-white/10 hover:bg-white/20 text-white border border-white/20', danger: 'bg-white/10 hover:bg-rose-500/30 text-rose-100 border border-rose-300/30', ok: 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-900/30' }[kind]
  return <button disabled={disabled} onClick={onClick} className={`${k} ${small ? 'text-xs px-2.5 py-1.5' : 'text-sm px-4 py-2'} rounded-xl font-semibold transition disabled:opacity-40`}>{children}</button>
}
export function GlassCard({ children, className = '', tilt = false, threeD = false, spotlight = false }) {
  const ref = useRef(null)
  const onMove = (e) => {
    if (!(tilt && threeD) || !ref.current) return
    const r = ref.current.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5
    ref.current.style.transform = `rotateY(${x * 6}deg) rotateX(${-y * 6}deg) translateZ(4px)`
  }
  const reset = () => { if (ref.current) ref.current.style.transform = '' }
  return <div className={tilt && threeD ? 'tilt-wrap' : ''}><div ref={ref} onMouseMove={onMove} onMouseLeave={reset} className={`glass ${tilt && threeD ? 'tilt' : ''} ${spotlight ? 'beam' : ''} p-4 ${className}`}>{children}</div></div>
}
export function Skeleton({ h = 80 }) { return <div className="skel glass" style={{ height: h }} /> }
export function Empty({ msg }) { return <div className="glass p-6 text-center text-sm opacity-70">{msg}</div> }
export function NumberTicker({ value, className = '' }) {
  const [v, setV] = useState(0)
  useEffect(() => { let r; const t0 = performance.now(); const step = (t) => { const p = Math.min(1, (t - t0) / 900); setV(Math.round(value * (1 - Math.pow(1 - p, 3)))); if (p < 1) r = requestAnimationFrame(step) }; r = requestAnimationFrame(step); return () => cancelAnimationFrame(r) }, [value])
  return <motion.span key={value} initial={{ scale: 1.12, opacity: 0.6 }} animate={{ scale: 1, opacity: 1 }} className={`num ${className}`}>{v}</motion.span>
}
export function CountdownRing({ frac, label }) {
  const R = 22, C = 2 * Math.PI * R
  return <div className="flex items-center gap-2"><svg width="56" height="56" viewBox="0 0 56 56"><circle cx="28" cy="28" r={R} fill="none" stroke="rgba(255,255,255,.2)" strokeWidth="6" /><circle cx="28" cy="28" r={R} fill="none" stroke="#f43f5e" strokeWidth="6" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} strokeLinecap="round" className="count-ring" /><text x="28" y="33" textAnchor="middle" fill="white" fontSize="13" fontWeight="700">{label}</text></svg></div>
}
export function RulesStrip({ lang, t }) {
  return <div className="glass px-3 py-2 text-[11px] leading-5 flex flex-wrap gap-x-4 gap-y-1 opacity-95">
    <span>🛡️ {t(lang, 'approveHuman')}</span><span>🏥 Only licensed sites; no donor or cross-hospital patient data.</span>
    <span>❄️ {t(lang, 'plateletsCold')}</span><span>💰 {t(lang, 'fee')}</span></div>
}
