'use client'
import { useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { motion, AnimatePresence } from 'framer-motion'
import { LineChart, Line, ResponsiveContainer } from 'recharts'
import { api, daysLeft, bucket } from '@/components/api'
import { useLeaflet, makeDot } from '@/components/leafletIcon'
import {
  GlassPanel, GlassCard, Chip, Skeleton, FreshnessChip, AIBadge,
  PulseDivider, BloodDropMascot, FloatingProps, ExpandableGlassDrawer, OdometerNumber, MagneticButton,
} from '@/components/ui'

const MapContainer = dynamic(() => import('react-leaflet').then(m => m.MapContainer), { ssr: false })
const TileLayer = dynamic(() => import('react-leaflet').then(m => m.TileLayer), { ssr: false })
const Marker = dynamic(() => import('react-leaflet').then(m => m.Marker), { ssr: false })
const Popup = dynamic(() => import('react-leaflet').then(m => m.Popup), { ssr: false })
const CircleMarker = dynamic(() => import('react-leaflet').then(m => m.CircleMarker), { ssr: false })
const Polyline = dynamic(() => import('react-leaflet').then(m => m.Polyline), { ssr: false })

function makeHexIcon(L, color, label, isHospital, isStale) {
  if (!L) return undefined
  const glow = isStale ? '#64748b' : color
  const html = isHospital
    ? `<div style="position:relative;width:30px;height:30px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 0 8px ${glow})">
         <div style="width:24px;height:24px;border-radius:8px;background:rgba(15,23,42,0.88);border:2px solid ${glow};display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:800">🏥</div>
       </div>`
    : `<div style="position:relative;width:32px;height:32px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 0 9px ${glow})">
         <svg width="30" height="30" viewBox="0 0 32 32">
           <polygon points="16,2 28,9 28,23 16,30 4,23 4,9" fill="rgba(10,15,30,0.85)" stroke="${glow}" stroke-width="2.2"/>
           <path d="M16 9C13 14 11 16.5 11 19a5 5 0 0 0 10 0c0-2.5-2-5-5-10Z" fill="${glow}"/>
         </svg>
         <span style="position:absolute;bottom:-12px;background:rgba(10,15,30,0.85);color:#fff;font-size:9px;padding:0 4px;border-radius:4px;white-space:nowrap;border:1px solid rgba(255,255,255,0.18)">${label}</span>
       </div>`
  return L.divIcon({ className: '', html, iconSize: [32, 32], iconAnchor: [16, 16] })
}

function bezierPoints(a, b, steps = 16) {
  const midLat = (a.lat + b.lat) / 2 + 0.014
  const midLng = (a.lng + b.lng) / 2 + 0.014
  const pts = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const inv = 1 - t
    pts.push([
      inv * inv * a.lat + 2 * inv * t * midLat + t * t * b.lat,
      inv * inv * a.lng + 2 * inv * t * midLng + t * t * b.lng,
    ])
  }
  return pts
}

export default function MapView({ tick, say, speed }) {
  const [sites, setSites] = useState([])
  const [units, setUnits] = useState([])
  const [agents, setAgents] = useState([])
  const [tasks, setTasks] = useState([])
  const [sel, setSel] = useState(null)
  const [fc, setFc] = useState([])
  const [pulsePhase, setPulsePhase] = useState(0)
  const L = useLeaflet()

  useEffect(() => {
    Promise.all([api.sites(), api.units(), api.agents(), api.tasks()])
      .then(([s, u, a, t]) => { setSites(s); setUnits(u); setAgents(a); setTasks(t) })
      .catch(() => {})
  }, [tick])

  useEffect(() => {
    if (sel) api.forecast(sel.id, 'platelet', 7).then(f => setFc(f.points)).catch(() => {})
  }, [sel && sel.id])

  useEffect(() => {
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced) return
    const id = setInterval(() => setPulsePhase(p => (p + 0.06) % 1), speed === 10 ? 120 : 350)
    return () => clearInterval(id)
  }, [speed])

  const bySite = useMemo(() => {
    const m = {}
    units.forEach(u => { (m[u.site_id] ||= []).push(u) })
    return m
  }, [units])

  if (!sites.length) return <Skeleton h={480} />

  const staleCount = sites.filter(s => s.stale).length
  const urgentSites = sites.filter(s => (bySite[s.id] || []).some(u => u.status === 'available' && daysLeft(u.expires_at) <= 2.1))
  const mascotMood = staleCount > 0 || urgentSites.length > 0 ? 'worried' : 'happy'

  const activeTasks = tasks.filter(t => ['assigned', 'picked_up', 'in_transit', 'failed'].includes(t.status))

  const selUnits = sel ? (bySite[sel.id] || []) : []
  const buck = {
    green: selUnits.filter(u => bucket(daysLeft(u.expires_at)) === 'green').length,
    amber: selUnits.filter(u => bucket(daysLeft(u.expires_at)) === 'amber').length,
    red: selUnits.filter(u => bucket(daysLeft(u.expires_at)) === 'red').length,
  }
  const staleH = sel ? (sel.stale_hours ?? (Date.now() - new Date(sel.last_updated).getTime()) / 3600000) : 0

  return (
    <div className="relative space-y-3 overflow-hidden rounded-3xl">
      <FloatingProps count={8} />

      <div className="relative z-10 grid lg:grid-cols-3 gap-3">
        {/* Full-bleed desaturated dark map with floating HUD */}
        <div className="lg:col-span-2 relative glass-readable !p-1.5 overflow-hidden rounded-3xl">
          <style>{`.leaflet-tile-pane { filter: saturate(0.28) contrast(1.08) brightness(0.76); }`}</style>

          {/* Top-left stacked freshness glass pills */}
          <div className="absolute top-3 left-3 z-[500] flex flex-wrap gap-1.5 pointer-events-none">
            <div className="pointer-events-auto glass-readable px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>{sites.length - staleCount} Fresh</span>
            </div>
            {staleCount > 0 && (
              <div className="pointer-events-auto glass-readable px-2.5 py-1 rounded-full text-[11px] font-bold text-amber-300 border-amber-400/40 stale-stripe">
                ⏳ {staleCount} Stale 12h+
              </div>
            )}
            {speed === 10 && <Chip color="amber">⚡ Trips x10</Chip>}
          </div>

          {/* Floating expiry tiles (top-right inside map HUD) */}
          <div className="hidden sm:flex flex-col gap-1.5 absolute top-3 right-3 z-[500] max-w-[200px] pointer-events-none">
            {urgentSites.slice(0, 3).map((s, idx) => {
              const su = (bySite[s.id] || []).filter(u => u.status === 'available')
              const minD = Math.min(...su.map(u => daysLeft(u.expires_at)))
              return (
                <motion.button
                  key={s.id}
                  onClick={() => setSel(s)}
                  animate={{ y: [0, -4, 0] }}
                  transition={{ repeat: Infinity, duration: 3.2 + idx * 0.6, ease: 'easeInOut' }}
                  className="pointer-events-auto text-left glass-readable px-2.5 py-1.5 rounded-2xl border border-amber-400/40 text-[11px] shadow-lg"
                >
                  <div className="font-bold truncate">{String(s.name).split('·')[0]}</div>
                  <div className="num text-amber-300">{su.length}u · {minD.toFixed(1)}d left · {s.daily_demand}/day</div>
                </motion.button>
              )
            })}
          </div>

          <MapContainer center={[12.965, 77.62]} zoom={11} style={{ height: 500, width: '100%' }}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="© OpenStreetMap" />
            {sites.map(s => {
              const su = bySite[s.id] || []
              const minD = su.length ? Math.min(...su.map(u => daysLeft(u.expires_at))) : 5
              const bColor = s.type === 'hospital' ? '#f43f5e' : minD <= 2.1 ? '#f59e0b' : '#14b8a6'
              const shortLabel = String(s.name).split('·')[0].trim()
              return (
                <Marker
                  key={s.id}
                  position={[s.lat, s.lng]}
                  icon={makeHexIcon(L, bColor, shortLabel, s.type === 'hospital', s.stale)}
                  eventHandlers={{ click: () => setSel(s) }}
                >
                  <Popup>
                    <div className="text-xs font-semibold">{s.name}</div>
                    <div className="text-[11px]">{su.length} units · demand {s.daily_demand}/day</div>
                  </Popup>
                </Marker>
              )
            })}

            {agents.filter(a => a.status !== 'off_shift').map(a => (
              <Marker
                key={a.id}
                position={[a.last_lat, a.last_lng]}
                icon={makeDot(L, a.kind === 'partner_c' ? '#c084fc' : '#fbbf24', 14)}
              >
                <Popup>{a.name} · {a.kind === 'partner_c' ? 'partner courier' : a.status} · {a.vehicle}</Popup>
              </Marker>
            ))}

            {activeTasks.map(t => {
              const a = sites.find(s => s.id === t.pickup_site)
              const b = sites.find(s => s.id === t.drop_site)
              if (!a || !b) return null
              const pts = bezierPoints(a, b, 16)
              const isFailed = t.status === 'failed'
              const idx = Math.min(pts.length - 1, Math.floor(((t.progress || 0.2) + pulsePhase * 0.5) % 1 * pts.length))
              const dot = pts[idx]
              return (
                <span key={t.id}>
                  <Polyline
                    positions={pts}
                    pathOptions={{ color: isFailed ? '#ef4444' : '#14b8a6', weight: 2.5, dashArray: '6 6', opacity: 0.9 }}
                  />
                  <CircleMarker
                    center={dot}
                    radius={6}
                    pathOptions={{ color: '#fff', fillColor: isFailed ? '#ef4444' : '#f43f5e', fillOpacity: 1 }}
                  />
                </span>
              )
            })}
          </MapContainer>
        </div>

        {/* Right glass command column */}
        <div className="space-y-3">
          <GlassPanel className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <BloodDropMascot
                mood={mascotMood}
                size={40}
                label={mascotMood === 'worried' ? 'Expiry or stale risk detected' : 'All network sites fresh'}
              />
              <AIBadge label="Live Telemetry" />
            </div>
            <PulseDivider bpm={mascotMood === 'worried' ? 96 : 66} color={mascotMood === 'worried' ? '#f59e0b' : '#14b8a6'} />
          </GlassPanel>

          <ExpandableGlassDrawer title="Map Legend & Colour Language" defaultOpen={false}>
            <div>⬢ <b>Teal / Amber Hex</b>: Blood Bank (grey = stale 12h+)</div>
            <div>🏥 <b>Crimson Tower</b>: Hospital · 🟡 Human Agent · 🟣 Partner Courier</div>
            <div>〰️ <b>Curved Arc</b>: Active transfer (crimson = suspended/failed)</div>
            <div className="flex flex-wrap gap-1 pt-1">
              <Chip color="green">Safe &gt;3d</Chip>
              <Chip color="amber">Expiring 2–3d</Chip>
              <Chip color="red">Critical ≤1d</Chip>
            </div>
          </ExpandableGlassDrawer>

          <AnimatePresence mode="wait">
            {sel ? (
              <motion.div
                key={sel.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ type: 'spring', stiffness: 260, damping: 28 }}
              >
                <GlassCard readable tilt threeD className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="font-bold text-sm font-heading">{sel.name}</div>
                    <FreshnessChip hours={staleH} threshold={12} />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-white/10 rounded-xl p-2">
                      <div className="opacity-65">Stock on hand</div>
                      <div className="text-lg font-extrabold"><OdometerNumber value={selUnits.length} suffix="u" /></div>
                    </div>
                    <div className="bg-white/10 rounded-xl p-2">
                      <div className="opacity-65">Daily demand</div>
                      <div className="text-lg font-extrabold"><OdometerNumber value={sel.daily_demand} suffix="/d" /></div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Chip color="green">{buck.green} safe</Chip>
                    <Chip color="amber">{buck.amber} watch</Chip>
                    <Chip color="red">{buck.red} urgent</Chip>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {selUnits.slice(0, 24).map(u => (
                      <span
                        key={u.id}
                        title={`${u.component} ${u.abo_rh} · ${daysLeft(u.expires_at).toFixed(1)}d · TTI: ${u.tti_cleared ? 'SIMULATED CLEARED' : 'PENDING'}`}
                        className={`w-4 h-4 rounded ${bucket(daysLeft(u.expires_at)) === 'green' ? 'bg-emerald-400' : bucket(daysLeft(u.expires_at)) === 'amber' ? 'bg-amber-400' : 'bg-rose-500'} ${u.needs_fresh ? 'ring-2 ring-white' : ''}`}
                      />
                    ))}
                  </div>
                  <div className="text-xs opacity-75 font-semibold pt-1">7-day platelet forecast</div>
                  <div style={{ height: 70 }}>
                    <ResponsiveContainer>
                      <LineChart data={fc}>
                        <Line type="monotone" dataKey="demand" stroke="#fb7185" strokeWidth={2} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  {sel.stale && (
                    <MagneticButton onClick={() => api.refreshSite(sel.id).then(() => say && say(`Stock refreshed for ${sel.name}`))}>
                      Refresh Stock (Unlock Swaps)
                    </MagneticButton>
                  )}
                </GlassCard>
              </motion.div>
            ) : (
              <GlassCard readable>
                <div className="text-sm opacity-75">Click any bank hexagon or hospital marker to inspect stock tiles, freshness, and 7-day forecast sparkline.</div>
              </GlassCard>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
