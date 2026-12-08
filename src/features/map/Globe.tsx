import { useEffect, useRef } from 'react'
import { geoContains, geoGraticule10, geoOrthographic, geoPath, type GeoPermissibleObjects } from 'd3-geo'
import { PALETTES, type GlobeTheme } from './mapData'

export interface GeoFeature {
  type: 'Feature'
  id: string
  properties: { name: string }
  geometry: GeoJSON.Geometry
}

interface Props {
  features: GeoFeature[]
  theme: GlobeTheme
  /** Fill colour per ISO2. Countries without a market keep the base colour. */
  fill: (iso2: string) => string
  selected?: string | null
  onSelect?: (iso2: string | null) => void
  /** [lng, lat] to turn the globe to. */
  focus?: [number, number] | null
  interactive?: boolean
  /** Slow idle spin (home preview). */
  spin?: boolean
  className?: string
}

const TAP_SLOP = 7

/**
 * A light orthographic globe on canvas (d3-geo). The site runs MapLibre; inside a Telegram web view
 * a 2D canvas starts instantly, costs no GPU context and stays smooth on low-end phones.
 * Drag turns it, pinch or wheel zooms, a tap picks a country.
 */
export function Globe({ features, theme, fill, selected, onSelect, focus, interactive = true, spin, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const state = useRef({ rot: [-15, -20] as [number, number], zoom: 1, w: 0, h: 0, raf: 0, tween: 0 })
  const props = useRef({ features, theme, fill, selected, onSelect })
  props.current = { features, theme, fill, selected, onSelect }
  const drawRef = useRef<() => void>(() => {})

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const s = state.current
    const projection = geoOrthographic().clipAngle(90).precision(0.4)
    const path = geoPath(projection, ctx)
    const graticule = geoGraticule10()

    const draw = () => {
      s.raf = 0
      const { features, theme, fill, selected } = props.current
      const p = PALETTES[theme]
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
      const r = (Math.min(s.w, s.h) / 2 - 6) * s.zoom
      projection.translate([s.w / 2, s.h / 2]).scale(r).rotate([s.rot[0], s.rot[1], 0])
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, s.w, s.h)

      // Atmosphere, then the ocean disc.
      ctx.beginPath()
      ctx.arc(s.w / 2, s.h / 2, r + 5, 0, Math.PI * 2)
      ctx.fillStyle = p.halo
      ctx.fill()
      ctx.beginPath()
      path({ type: 'Sphere' })
      ctx.fillStyle = p.ocean
      ctx.fill()

      ctx.beginPath()
      path(graticule)
      ctx.strokeStyle = p.graticule
      ctx.lineWidth = 0.6
      ctx.stroke()

      // Countries grouped by fill colour: one path per colour keeps a frame cheap.
      const groups = new Map<string, GeoFeature[]>()
      for (const f of features) {
        const c = fill(f.id)
        const g = groups.get(c)
        if (g) g.push(f)
        else groups.set(c, [f])
      }
      for (const [color, list] of groups) {
        ctx.beginPath()
        for (const f of list) path(f as unknown as GeoPermissibleObjects)
        ctx.fillStyle = color
        ctx.fill()
      }
      ctx.beginPath()
      for (const f of features) path(f as unknown as GeoPermissibleObjects)
      ctx.strokeStyle = p.border
      ctx.globalAlpha = theme === 'dark' ? 0.75 : 0.9
      ctx.lineWidth = 0.5
      ctx.stroke()
      ctx.globalAlpha = 1

      if (selected) {
        const f = features.find((x) => x.id === selected)
        if (f) {
          ctx.beginPath()
          path(f as unknown as GeoPermissibleObjects)
          ctx.strokeStyle = p.selected
          ctx.lineWidth = 1.8
          ctx.lineJoin = 'round'
          ctx.stroke()
        }
      }
    }
    const schedule = () => {
      if (!s.raf) s.raf = requestAnimationFrame(draw)
    }
    drawRef.current = schedule

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
      s.w = rect.width
      s.h = rect.height
      canvas.width = Math.round(rect.width * dpr)
      canvas.height = Math.round(rect.height * dpr)
      schedule()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    resize()

    // Pointer handling: one finger turns, two fingers zoom, a short tap picks.
    const pointers = new Map<number, { x: number; y: number }>()
    let start: { x: number; y: number; moved: boolean } | null = null
    let pinch = 0
    const dist = () => {
      const [a, b] = [...pointers.values()]
      return Math.hypot(a.x - b.x, a.y - b.y)
    }
    const down = (e: PointerEvent) => {
      if (!interactive) return
      cancelAnimationFrame(s.tween)
      canvas.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pointers.size === 1) start = { x: e.clientX, y: e.clientY, moved: false }
      if (pointers.size === 2) pinch = dist()
    }
    const move = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId)
      if (!prev) return
      const dx = e.clientX - prev.x
      const dy = e.clientY - prev.y
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pointers.size === 2) {
        const d = dist()
        if (pinch > 0) s.zoom = Math.max(1, Math.min(6, s.zoom * (d / pinch)))
        pinch = d
        if (start) start.moved = true
        schedule()
        return
      }
      if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > TAP_SLOP) start.moved = true
      const k = 0.32 / s.zoom
      s.rot = [s.rot[0] + dx * k, Math.max(-80, Math.min(80, s.rot[1] - dy * k))]
      schedule()
    }
    const up = (e: PointerEvent) => {
      const had = pointers.delete(e.pointerId)
      if (pointers.size < 2) pinch = 0
      if (!had || pointers.size > 0 || !start) return
      const tap = !start.moved
      start = null
      if (!tap) return
      const rect = canvas.getBoundingClientRect()
      const ll = projection.invert?.([e.clientX - rect.left, e.clientY - rect.top])
      const { features, onSelect } = props.current
      if (!ll || Number.isNaN(ll[0])) return onSelect?.(null)
      const hit = features.find((f) => geoContains(f as unknown as GeoPermissibleObjects, ll))
      onSelect?.(hit ? hit.id : null)
    }
    const wheel = (e: WheelEvent) => {
      if (!interactive) return
      e.preventDefault()
      s.zoom = Math.max(1, Math.min(6, s.zoom * (e.deltaY < 0 ? 1.12 : 0.89)))
      schedule()
    }
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', up)
    canvas.addEventListener('wheel', wheel, { passive: false })

    let spinTimer = 0
    if (spin && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      let last = performance.now()
      const tick = (t: number) => {
        s.rot = [s.rot[0] + ((t - last) / 1000) * 4, s.rot[1]]
        last = t
        draw()
        spinTimer = requestAnimationFrame(tick)
      }
      spinTimer = requestAnimationFrame(tick)
    }

    return () => {
      ro.disconnect()
      cancelAnimationFrame(s.raf)
      cancelAnimationFrame(s.tween)
      cancelAnimationFrame(spinTimer)
      s.raf = 0
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
      canvas.removeEventListener('wheel', wheel)
    }
  }, [interactive, spin])

  // Redraw when the data, colours or selection change.
  useEffect(() => drawRef.current(), [features, theme, fill, selected])

  // Turn to the focused point along the short way round.
  useEffect(() => {
    if (!focus) return
    const s = state.current
    cancelAnimationFrame(s.tween)
    const from = [...s.rot] as [number, number]
    const to: [number, number] = [-focus[0], Math.max(-70, Math.min(70, -focus[1]))]
    let dl = ((to[0] - from[0] + 540) % 360) - 180
    if (Math.abs(dl) < 0.01) dl = 0
    const z0 = s.zoom
    const z1 = Math.max(s.zoom, 1.7)
    const t0 = performance.now()
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 650)
      const e = 1 - Math.pow(1 - k, 3)
      s.rot = [from[0] + dl * e, from[1] + (to[1] - from[1]) * e]
      s.zoom = z0 + (z1 - z0) * e
      drawRef.current()
      if (k < 1) s.tween = requestAnimationFrame(step)
    }
    s.tween = requestAnimationFrame(step)
    return () => cancelAnimationFrame(s.tween)
  }, [focus?.[0], focus?.[1]]) // eslint-disable-line react-hooks/exhaustive-deps

  return <canvas ref={canvasRef} className={className} style={{ touchAction: interactive ? 'none' : 'auto', display: 'block', width: '100%', height: '100%' }} role="img" aria-label="Globe of markets" />
}

let geoPromise: Promise<GeoFeature[]> | null = null
/** Country shapes: the site's own world-low.json (amCharts geodata), so borders match pay.wiki. */
export function loadGeo(base: string): Promise<GeoFeature[]> {
  if (!geoPromise) {
    geoPromise = fetch(`${base}geo/world-low.json`)
      .then((r) => r.json())
      .then((fc: { features: GeoFeature[] }) => fc.features.filter((f) => f.id !== 'AQ'))
    geoPromise.catch(() => {
      geoPromise = null
    })
  }
  return geoPromise
}
