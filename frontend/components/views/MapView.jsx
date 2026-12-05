'use client'
import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { LineChart, Line, ResponsiveContainer } from 'recharts'
import { api, daysLeft, bucket } from '@/components/api'
import { useLeaflet, makeDot } from '@/components/leafletIcon'
import { GlassCard, Chip, Skeleton } from '@/components/ui'
const MapContainer = dynamic(() => import('react-leaflet').then(m => m.MapContainer), { ssr: false })
const TileLayer = dynamic(() => import('react-leaflet').then(m => m.TileLayer), { ssr: false })
const Marker = dynamic(() => import('react-leaflet').then(m => m.Marker), { ssr: false })
const Popup = dynamic(() => import('react-leaflet').then(m => m.Popup), { ssr: false })
const CircleMarker = dynamic(() => import('react-leaflet').then(m => m.CircleMarker), { ssr: false })
const Polyline = dynamic(() => import('react-leaflet').then(m => m.Polyline), { ssr: false })

function useIcon() {
  const L = useLeaflet()
  return (color) => makeDot(L, color, 16)
}

export default function MapView({ tick, say, speed }) {
  const [sites, setSites] = useState([])
  const [units, setUnits] = useState([])
  const [agents, setAgents] = useState([])
  const [tasks, setTasks] = useState([])
  const [sel, setSel] = useState(null)
  const [fc, setFc] = useState([])
  const icon = useIcon()
  useEffect(() => {
    Promise.all([api.sites(), api.units(), api.agents(), api.tasks()]).then(([s, u, a, t]) => { setSites(s); setUnits(u); setAgents(a); setTasks(t) }).catch(() => {})
  }, [tick])
  useEffect(() => { if (sel) api.forecast(sel.id, 'platelet', 7).then(f => setFc(f.points)).catch(() => {}) }, [sel && sel.id])
  if (!sites.length) return <Skeleton h={420} />
  const bySite = {}
  units.forEach(u => { (bySite[u.site_id] ||= []).push(u) })
  const arcs = tasks.filter(t => ['assigned', 'picked_up', 'in_transit'].includes(t.status)).map(t => {
    const a = sites.find(s => s.id === t.pickup_site), b = sites.find(s => s.id === t.drop_site)
    if (!a || !b) return null
    const p = t.progress || 0.15
    const mid = [(a.lat + b.lat) / 2 + 0.01, (a.lng + b.lng) / 2 + 0.01]
    const mx = a.lat + (b.lat - a.lat) * p, my = a.lng + (b.lng - a.lng) * p
    return <span key={t.id}>
      <Polyline positions={[[a.lat, a.lng], mid, [b.lat, b.lng]]} pathOptions={{ color: '#fb7185', weight: 2, dashArray: '6 6', opacity: 0.8 }} />
      <CircleMarker center={[mx, my]} radius={6} pathOptions={{ color: '#fff', fillColor: '#f43f5e', fillOpacity: 1 }} />
    </span>
  })
  const selUnits = sel ? bySite[sel.id] || [] : []
  const buck = { green: selUnits.filter(u => bucket(daysLeft(u.expires_at)) === 'green').length, amber: selUnits.filter(u => bucket(daysLeft(u.expires_at)) === 'amber').length, red: selUnits.filter(u => bucket(daysLeft(u.expires_at)) === 'red').length }
  const staleH = sel ? (Date.now() - new Date(sel.last_updated).getTime()) / 3600000 : 0
  return (
    <div className="grid md:grid-cols-3 gap-3">
      <div className="md:col-span-2 glass !p-2 overflow-hidden">
        <MapContainer center={[12.965, 77.62]} zoom={11} style={{ height: 480, width: '100%' }}>
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="© OpenStreetMap" />
          {sites.map(s => <Marker key={s.id} position={[s.lat, s.lng]} icon={icon(s.type === 'hospital' ? '#fb7185' : '#38bdf8')} eventHandlers={{ click: () => setSel(s) }}><Popup>{s.name}</Popup></Marker>)}
          {agents.filter(a => a.status !== 'off_shift').map(a => <Marker key={a.id} position={[a.last_lat, a.last_lng]} icon={icon(a.kind === 'partner_c' ? '#c084fc' : '#fbbf24')}><Popup>{a.name} · {a.kind === 'partner_c' ? 'partner courier' : a.status} · {a.vehicle}</Popup></Marker>)}
          {arcs}
        </MapContainer>
      </div>
      <div className="space-y-3">
        <GlassCard>
          <div className="text-sm font-bold">Legend</div>
          <div className="text-xs opacity-80 mt-1 space-y-1">
            <div>🔵 Bank · 🔴 Hospital · 🟡 Human agent · 🟣 Partner courier {speed === 10 && <Chip color="amber">trips x10</Chip>}</div>
            <div>Unit tiles: <Chip color="green">green &gt;3</Chip> <Chip color="amber">amber 2–3</Chip> <Chip color="red">red ≤1</Chip></div>
            <div className="opacity-60">Dashed arcs = units moving. AI-dispatched tasks carry an 🤖 badge.</div>
          </div>
        </GlassCard>
        {sel ? (
          <GlassCard tilt threeD={false}>
            <div className="flex items-center gap-2"><div className="font-bold text-sm">{sel.name}</div>
              {staleH > 6 ? <Chip color="amber">stale data {staleH.toFixed(0)}h</Chip> : <Chip color="green">fresh · {staleH.toFixed(1)}h</Chip>}</div>
            <div className="text-xs opacity-70 mt-1 num">Demand {sel.daily_demand}/day · safety stock {sel.safety_stock}</div>
            <div className="flex gap-2 mt-2"><Chip color="green">{buck.green} fresh</Chip><Chip color="amber">{buck.amber} watch</Chip><Chip color="red">{buck.red} urgent</Chip></div>
            <div className="flex flex-wrap gap-1 mt-2">
              {selUnits.slice(0, 24).map(u => <span key={u.id} title={`${u.component} ${u.abo_rh} · ${daysLeft(u.expires_at).toFixed(1)}d${u.needs_fresh ? ' · needs-fresh' : ''}`} className={`w-4 h-4 rounded ${bucket(daysLeft(u.expires_at)) === 'green' ? 'bg-emerald-400' : bucket(daysLeft(u.expires_at)) === 'amber' ? 'bg-amber-400' : 'bg-rose-500'} ${u.needs_fresh ? 'ring-2 ring-white' : ''}`} />)}
            </div>
            <div className="text-xs opacity-70 mt-3 mb-1 font-semibold">7-day forecast (platelets)</div>
            <div style={{ height: 70 }}><ResponsiveContainer><LineChart data={fc}><Line type="monotone" dataKey="demand" stroke="#fb7185" strokeWidth={2} dot={false} /></LineChart></ResponsiveContainer></div>
          </GlassCard>
        ) : <GlassCard><div className="text-sm opacity-70">Click any marker for stock, forecast sparkline and freshness.</div></GlassCard>}
      </div>
    </div>
  )
}
