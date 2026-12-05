'use client'
import { useRef, useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { CheckCircle2, AlertTriangle, AlertOctagon, Clock, ShieldAlert, Droplets, Disc, Sparkles } from 'lucide-react'

export function Chip({ children, color = 'slate', className = '' }) {
  const map = {
    green: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 border-emerald-500/40',
    amber: 'bg-amber-500/20 text-amber-800 dark:text-amber-200 border-amber-500/40',
    red: 'bg-rose-500/20 text-rose-700 dark:text-rose-200 border-rose-500/40',
    blue: 'bg-sky-500/20 text-sky-700 dark:text-sky-200 border-sky-500/40',
    teal: 'bg-teal-500/20 text-teal-700 dark:text-teal-200 border-teal-500/40',
    slate: 'bg-slate-500/15 text-slate-700 dark:text-white/90 border-slate-400/30',
    violet: 'bg-violet-500/20 text-violet-700 dark:text-violet-200 border-violet-500/40',
    gold: 'bg-yellow-500/20 text-yellow-800 dark:text-yellow-200 border-yellow-500/40',
  }
  return <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border num font-medium ${map[color] || map.slate} ${className}`}>{children}</span>
}

const STATUS_CFG = {
  safe: { color: 'green', Icon: CheckCircle2, label: 'Safe' },
  expiring: { color: 'amber', Icon: AlertTriangle, label: 'Expiring' },
  critical: { color: 'red', Icon: AlertOctagon, label: 'Critical' },
  stale: { color: 'slate', Icon: Clock, label: 'Stale 12h+', extra: 'stale-stripe' },
  quarantined: { color: 'violet', Icon: ShieldAlert, label: 'Quarantined' },
  redcell: { color: 'red', Icon: Droplets, label: 'Red cells' },
  platelet: { color: 'amber', Icon: Disc, label: 'Platelets' },
  plasma: { color: 'gold', Icon: Sparkles, label: 'Plasma' },
}

export function StatusChip({ status, text }) {
  const cfg = STATUS_CFG[status] || STATUS_CFG.safe
  const Icon = cfg.Icon
  return (
    <Chip color={cfg.color} className={cfg.extra || ''}>
      <Icon size={12} aria-hidden="true" />
      <span>{text || cfg.label}</span>
    </Chip>
  )
}

export function ColourLegend() {
  return (
    <div className="glass-readable px-3 py-1.5 text-[11px] flex flex-wrap items-center gap-2">
      <span className="font-bold opacity-75">Legend:</span>
      <StatusChip status="redcell" />
      <StatusChip status="platelet" />
      <StatusChip status="plasma" />
      <span className="opacity-30">|</span>
      <StatusChip status="safe" />
      <StatusChip status="expiring" />
      <StatusChip status="critical" />
      <StatusChip status="stale" />
      <StatusChip status="quarantined" />
    </div>
  )
}

export function Btn({ children, onClick, kind = 'primary', disabled, small, className = '' }) {
  const k = {
    primary: 'bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/30',
    ghost: 'bg-white/10 hover:bg-white/20 border border-white/20',
    danger: 'bg-rose-500/20 hover:bg-rose-500/35 text-rose-700 dark:text-rose-100 border border-rose-400/40',
    ok: 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-900/25',
  }[kind]
  return <button disabled={disabled} onClick={onClick} className={`${k} ${small ? 'text-xs px-2.5 py-1.5' : 'text-sm px-4 py-2'} rounded-xl font-semibold transition active:scale-[0.98] disabled:opacity-40 ${className}`}>{children}</button>
}

export function GlowButton({ children, onClick, disabled, className = '' }) {
  return (
    <button disabled={disabled} onClick={onClick} className={`relative overflow-hidden bg-gradient-to-r from-rose-600 via-rose-500 to-amber-500 hover:brightness-110 text-white text-sm px-5 py-2.5 rounded-xl font-bold shadow-lg shadow-rose-600/30 transition active:scale-[0.98] disabled:opacity-40 ${className}`}>
      {children}
    </button>
  )
}

export function GlassCard({ children, className = '', tilt = false, threeD = false, spotlight = false, readable = false }) {
  const ref = useRef(null)
  const onMove = (e) => {
    if (!(tilt && threeD) || !ref.current) return
    const r = ref.current.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5
    ref.current.style.transform = `rotateY(${x * 6}deg) rotateX(${-y * 6}deg) translateZ(4px)`
  }
  const reset = () => { if (ref.current) ref.current.style.transform = '' }
  return (
    <div className={tilt && threeD ? 'tilt-wrap' : ''}>
      <div ref={ref} onMouseMove={onMove} onMouseLeave={reset} className={`${readable ? 'glass-readable' : 'glass'} ${tilt && threeD ? 'tilt' : ''} ${spotlight ? 'beam' : ''} p-4 ${className}`}>
        {children}
      </div>
    </div>
  )
}

export function TiltCard({ children, className = '' }) {
  return <GlassCard tilt threeD className={className}>{children}</GlassCard>
}

export function Spotlight({ children, className = '' }) {
  return <GlassCard spotlight className={className}>{children}</GlassCard>
}

export function BorderBeam({ children, className = '' }) {
  return <div className={`beam rounded-2xl p-[1px] ${className}`}><div className="glass-readable p-4 rounded-2xl relative z-10">{children}</div></div>
}

export function PulseRing({ children, className = '' }) {
  return <span className={`pulse-ring inline-flex ${className}`}>{children}</span>
}

export function Skeleton({ h = 80 }) { return <div className="skel glass" style={{ height: h }} /> }
export function Empty({ msg }) { return <div className="glass-readable p-6 text-center text-sm opacity-75">{msg}</div> }

export function NumberTicker({ value, className = '' }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    let r
    const t0 = performance.now()
    const step = (t) => {
      const p = Math.min(1, (t - t0) / 800)
      setV(Math.round((Number(value) || 0) * (1 - Math.pow(1 - p, 3))))
      if (p < 1) r = requestAnimationFrame(step)
    }
    r = requestAnimationFrame(step)
    return () => cancelAnimationFrame(r)
  }, [value])
  return <motion.span key={value} initial={{ scale: 1.1, opacity: 0.7 }} animate={{ scale: 1, opacity: 1 }} className={`num ${className}`}>{v}</motion.span>
}

export function CountdownRing({ frac, label }) {
  const R = 22, C = 2 * Math.PI * R
  return (
    <div className="flex items-center gap-2">
      <svg width="56" height="56" viewBox="0 0 56 56">
        <circle cx="28" cy="28" r={R} fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="6" />
        <circle cx="28" cy="28" r={R} fill="none" stroke="#f43f5e" strokeWidth="6" strokeDasharray={C} strokeDashoffset={C * (1 - Math.max(0, Math.min(1, frac)))} strokeLinecap="round" className="count-ring" />
        <text x="28" y="33" textAnchor="middle" fill="currentColor" fontSize="13" fontWeight="700">{label}</text>
      </svg>
    </div>
  )
}

export function RulesStrip({ lang, t }) {
  return (
    <div className="glass-readable px-3 py-2 text-[11px] leading-5 flex flex-wrap gap-x-4 gap-y-1">
      <span>🛡️ {t(lang, 'approveHuman')}</span>
      <span>🏥 Only licensed sites; no donor or cross-hospital patient data.</span>
      <span>❄️ {t(lang, 'plateletsCold')}</span>
      <span>💰 {t(lang, 'fee')}</span>
      <span className="font-semibold text-amber-400">⚠️ All TTI, temps, OTPs &amp; notifications are SIMULATED</span>
    </div>
  )
}

/* ============================================================================
 * Signature Design System Primitives
 * ========================================================================== */

export function GlassPanel({ children, className = '' }) {
  return (
    <div className={`glass-readable rounded-3xl p-4 md:p-5 border border-white/15 shadow-2xl ${className}`}>
      {children}
    </div>
  )
}

export function MagneticButton({ children, onClick, disabled, kind = 'primary', className = '', ariaLabel }) {
  const ref = useRef(null)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const onMove = (e) => {
    if (disabled || !ref.current) return
    const r = ref.current.getBoundingClientRect()
    setPos({ x: (e.clientX - r.left - r.width / 2) * 0.18, y: (e.clientY - r.top - r.height / 2) * 0.18 })
  }
  const palette = kind === 'ghost'
    ? 'bg-white/10 hover:bg-white/20 border border-white/20'
    : 'bg-gradient-to-r from-rose-600 via-rose-500 to-amber-500 text-white shadow-lg shadow-rose-600/35'
  return (
    <motion.button
      ref={ref}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onClick}
      onMouseMove={onMove}
      onMouseLeave={() => setPos({ x: 0, y: 0 })}
      animate={{ x: pos.x, y: pos.y }}
      whileHover={{ y: -2, scale: 1.02 }}
      whileTap={{ scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 260, damping: 28 }}
      className={`${palette} rounded-2xl px-4 py-2 text-xs font-bold transition disabled:opacity-40 ${className}`}
    >
      {children}
    </motion.button>
  )
}

export function OdometerNumber({ value, suffix = '', className = '' }) {
  return (
    <span className={`inline-flex items-baseline font-heading num ${className}`}>
      <NumberTicker value={value} />
      {suffix && <span className="ml-0.5 text-xs opacity-70">{suffix}</span>}
    </span>
  )
}

export function FreshnessChip({ hours, threshold = 12 }) {
  const h = Number(hours) || 0
  const stale = h > threshold
  const warn = !stale && h > threshold * 0.5
  const color = stale ? 'red' : warn ? 'amber' : 'green'
  return (
    <Chip color={color} className={stale ? 'stale-stripe' : ''}>
      <Clock size={11} aria-hidden="true" />
      <span>{stale ? `Stale ${h.toFixed(0)}h (>12h)` : `Fresh ${h.toFixed(1)}h`}</span>
    </Chip>
  )
}

export function AIBadge({ label = 'AI Proposed' }) {
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-gradient-to-r from-violet-500/30 via-fuchsia-500/25 to-sky-500/30 border border-violet-400/40 text-violet-200 shadow-sm">
      <Sparkles size={11} /> {label}
    </span>
  )
}

export function HumanBadge({ label = 'Human Approved' }) {
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200">
      <CheckCircle2 size={11} /> {label}
    </span>
  )
}

export function PulseDivider({ bpm = 68, color = '#f43f5e', className = '' }) {
  const dur = Math.max(0.8, 60 / Math.max(40, bpm))
  return (
    <div className={`w-full overflow-hidden py-1 ${className}`} aria-hidden="true">
      <svg viewBox="0 0 600 28" className="w-full h-5" preserveAspectRatio="none">
        <motion.path
          d="M0,14 L180,14 L200,14 L212,4 L222,25 L234,2 L245,21 L255,14 L420,14 L432,6 L442,22 L452,4 L462,19 L472,14 L600,14"
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="160 440"
          animate={{ strokeDashoffset: [0, -600] }}
          transition={{ repeat: Infinity, duration: dur * 2.2, ease: 'linear' }}
          opacity="0.7"
        />
      </svg>
    </div>
  )
}

export function BloodDropMascot({ mood = 'happy', size = 44, label }) {
  const isWorried = mood === 'worried'
  const fill = isWorried ? '#f59e0b' : '#e11d48'
  return (
    <motion.div
      className="inline-flex items-center gap-2"
      animate={{ y: [0, -3, 0] }}
      transition={{ repeat: Infinity, duration: isWorried ? 1.4 : 2.8, ease: 'easeInOut' }}
    >
      <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Plasma the blood-drop mascot">
        <path d="M24 5C16 17 10 24 10 31a14 14 0 0 0 28 0c0-7-6-14-14-26Z" fill={fill} stroke="#fda4af" strokeWidth="2" />
        <ellipse cx="19" cy="24" rx="2.2" ry="3.2" fill="#fff" opacity="0.5" />
        <circle cx="19" cy="29" r="2.1" fill="#0f172a" />
        <circle cx="29" cy="29" r="2.1" fill="#0f172a" />
        {isWorried
          ? <path d="M19 36q5-4 10 0" fill="none" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
          : <path d="M19 34q5 4 10 0" fill="none" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />}
      </svg>
      {label && <span className="text-xs font-semibold opacity-85">{label}</span>}
    </motion.div>
  )
}

export function FloatingProps({ count = 8 }) {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    const onVis = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])
  if (hidden) return null
  const propsList = [
    { t: '🩸', x: '6%', y: '14%' }, { t: '🧪', x: '90%', y: '18%' },
    { t: '🩺', x: '12%', y: '76%' }, { t: '💊', x: '84%', y: '78%' },
    { t: '🏥', x: '48%', y: '10%' }, { t: '🪙', x: '74%', y: '28%' },
  ].slice(0, Math.min(14, count))
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden opacity-[0.10] z-0">
      {propsList.map((p, i) => (
        <motion.div
          key={i}
          className="absolute text-2xl blur-[0.5px]"
          style={{ left: p.x, top: p.y }}
          animate={{ y: [0, -10, 0], rotate: [0, 6, -6, 0] }}
          transition={{ repeat: Infinity, duration: 18 + i * 3, ease: 'easeInOut' }}
        >
          {p.t}
        </motion.div>
      ))}
    </div>
  )
}

export function ExpandableGlassDrawer({ title, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="glass-readable rounded-2xl overflow-hidden">
      <button onClick={() => setOpen(!open)} className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold">
        <span>{title}</span>
        <span className="opacity-70">{open ? '▲ Hide' : '▼ Expand'}</span>
      </button>
      {open && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="px-3.5 pb-3 text-xs space-y-1.5 border-t border-white/10 pt-2">
          {children}
        </motion.div>
      )}
    </div>
  )
}

export function OTPInput({ value = '', onChange, error = false }) {
  const digits = [0, 1, 2, 3]
  return (
    <motion.div animate={error ? { x: [-6, 6, -4, 4, 0] } : {}} transition={{ duration: 0.3 }} className="flex gap-2">
      {digits.map((i) => (
        <input
          key={i}
          maxLength={1}
          inputMode="numeric"
          aria-label={`OTP digit ${i + 1}`}
          value={value[i] || ''}
          onChange={(e) => {
            const arr = value.split('')
            arr[i] = e.target.value.replace(/\D/g, '')
            onChange && onChange(arr.join('').slice(0, 4))
          }}
          className={`w-10 h-11 text-center text-base font-extrabold num rounded-xl bg-white/10 border ${error ? 'border-rose-500' : 'border-white/25'} outline-none focus:border-teal-400`}
        />
      ))}
    </motion.div>
  )
}
