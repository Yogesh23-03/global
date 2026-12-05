'use client'
import { useEffect, useState } from 'react'

// Leaflet has no SSR-safe import; load it client-side once and cache.
let cached = null
export function useLeaflet() {
  const [L, setL] = useState(cached)
  useEffect(() => {
    if (cached) { setL(cached); return }
    import('leaflet').then((m) => { cached = m.default || m; setL(cached) }).catch(() => {})
  }, [])
  return L
}

export function makeDot(L, color, size = 16) {
  if (!L) return undefined
  return L.divIcon({
    className: '',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:2px solid white;box-shadow:0 2px 8px rgba(0,0,0,.5)"></div>`,
    iconSize: [size, size],
  })
}
