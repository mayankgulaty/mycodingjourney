'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Search, X } from 'lucide-react'
import type { Live, RouteStat, Vehicle } from '@/lib/transit'

/**
 * The homepage centrepiece: every Dublin bus as a glowing dot, moving, with a plain-language
 * "which bus do you take?" lookup. Data comes from my own pipeline via /api/transit.
 */

const BOX = { latMin: 53.21, latMax: 53.48, lonMin: -6.5, lonMax: -6.04 }
const K = Math.cos((53.35 * Math.PI) / 180)
const CENTRE = { lat: 53.3498, lon: -6.2603 }
const SPEED_MPS = 4 // a Dublin bus averages roughly 15 km/h
const DRIFT_CAP_S = 75
const TWEEN_MS = 2200

const COLORS = {
  ontime: '#3ecf8e',
  late: '#f5a524',
  vlate: '#ff5a4f',
  early: '#4aa3ff',
  none: '#8a8880',
}

function colorFor(d: number | null) {
  if (d === null) return COLORS.none
  if (d < -60) return COLORS.early
  if (d <= 300) return COLORS.ontime
  if (d <= 900) return COLORS.late
  return COLORS.vlate
}

/** "on time", "about 3 min late", "about 2 min early". */
export function plainDelay(s: number | null | undefined) {
  if (s === null || s === undefined) return 'no delay data'
  const m = Math.round(Math.abs(s) / 60)
  if (m < 1) return 'on time'
  return `about ${m} min ${s > 0 ? 'late' : 'early'}`
}

interface Dot {
  route: string
  delay: number | null
  sLat: number
  sLon: number
  tLat: number
  tLon: number
  bearing: number | null
  t0: number
  dying: boolean
  alive: number // fade 0..1 target
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

function posAt(d: Dot, now: number, motion: boolean): [number, number] {
  if (!motion) return [d.tLat, d.tLon]
  const e = ease(Math.min(1, Math.max(0, (now - d.t0) / TWEEN_MS)))
  let lat = d.tLat
  let lon = d.tLon
  if (d.bearing !== null) {
    const secs = Math.min(DRIFT_CAP_S, Math.max(0, (now - d.t0) / 1000))
    const b = (d.bearing * Math.PI) / 180
    lat += (Math.cos(b) * SPEED_MPS * secs) / 111_320
    lon += (Math.sin(b) * SPEED_MPS * secs) / (111_320 * K)
  }
  return [d.sLat + (lat - d.sLat) * e, d.sLon + (lon - d.sLon) * e]
}

const inBox = (v: Vehicle) => v.lat >= BOX.latMin && v.lat <= BOX.latMax && v.lon >= BOX.lonMin && v.lon <= BOX.lonMax
const norm = (s: string) => s.toUpperCase().replace(/\s+/g, '')

function useReducedMotion() {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const on = () => setReduced(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return reduced
}

/** Counts up to a number the first time it scrolls into view. */
export function CountUp({ value, format = (n) => Math.round(n).toLocaleString('en-IE'), ms = 1200 }: { value: number; format?: (n: number) => string; ms?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [shown, setShown] = useState<number | null>(null)
  const started = useRef(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    const run = (from: number) => {
      const t0 = performance.now()
      const step = (t: number) => {
        const p = Math.min(1, (t - t0) / ms)
        setShown(from + (value - from) * (1 - Math.pow(1 - p, 3)))
        if (p < 1) raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    }
    if (started.current) {
      run(shown ?? 0)
      return () => cancelAnimationFrame(raf)
    }
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      started.current = true
      if (reduce) setShown(value)
      else run(0)
    })
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, ms])
  return <span ref={ref}>{format(shown ?? value)}</span>
}

export function LiveDublin({ initial }: { initial: Live | null }) {
  const [live, setLive] = useState<Live | null>(initial)
  const [vehicles, setVehicles] = useState<Vehicle[] | null>(null)
  const [routes, setRoutes] = useState<RouteStat[] | null>(null)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [hover, setHover] = useState<{ x: number; y: number; w: number; v: Dot } | null>(null)
  const reduced = useReducedMotion()

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const dotsRef = useRef<Dot[]>([])
  const selectedRef = useRef<string | null>(null)
  const firstLoad = useRef(true)

  useEffect(() => {
    selectedRef.current = selected
  }, [selected])

  // Poll the pipeline. Positions change every two minutes; the read API is cached.
  useEffect(() => {
    let alive = true
    const get = async <T,>(p: string): Promise<T | null> => {
      try {
        const r = await fetch(`/api/transit/v1/${p}`)
        return r.ok ? ((await r.json()) as T) : null
      } catch {
        return null
      }
    }
    const load = async () => {
      const [v, r, l] = await Promise.all([
        get<{ vehicles: Vehicle[] }>('vehicles'),
        get<{ routes: RouteStat[] }>('routes'),
        get<Live>('live'),
      ])
      if (!alive) return
      if (v) setVehicles(v.vehicles.filter(inBox))
      if (r) setRoutes(r.routes)
      if (l) setLive(l)
    }
    load()
    const t = window.setInterval(load, 60_000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [])

  // New positions: move each existing dot to the nearest new bus on the same route.
  useEffect(() => {
    if (!vehicles) return
    const now = performance.now()
    const motion = !reduced
    const old = dotsRef.current.filter((d) => !d.dying)
    const byRoute = new Map<string, Dot[]>()
    for (const d of old) {
      const list = byRoute.get(d.route) ?? []
      list.push(d)
      byRoute.set(d.route, list)
    }
    const next: Dot[] = []
    const first = firstLoad.current
    for (const v of vehicles) {
      const pool = byRoute.get(v.route)
      let start: [number, number] = [CENTRE.lat, CENTRE.lon]
      let t0 = now
      if (pool && pool.length) {
        let bi = 0
        let bd = Infinity
        pool.forEach((d, i) => {
          const [la, lo] = posAt(d, now, motion)
          const dist = (la - v.lat) ** 2 + ((lo - v.lon) * K) ** 2
          if (dist < bd) {
            bd = dist
            bi = i
          }
        })
        const [m] = pool.splice(bi, 1)
        start = posAt(m, now, motion)
      } else if (first) {
        // Opening animation: every bus bursts out from the city centre, staggered.
        t0 = now + Math.random() * 1400
      } else {
        start = [v.lat, v.lon]
      }
      next.push({ route: v.route, delay: v.delay_s, sLat: start[0], sLon: start[1], tLat: v.lat, tLon: v.lon, bearing: v.bearing, t0, dying: false, alive: 1 })
    }
    // Buses that left the feed fade out where they are.
    for (const list of byRoute.values()) for (const d of list) {
      const [la, lo] = posAt(d, now, motion)
      next.push({ ...d, sLat: la, sLon: lo, tLat: la, tLon: lo, bearing: null, t0: now, dying: true, alive: 0 })
    }
    dotsRef.current = next
    firstLoad.current = false
  }, [vehicles, reduced])

  // Draw loop. Pauses when the map is off screen or the tab is hidden.
  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let raf = 0
    let visible = true
    let w = 0
    let h = 0
    let dpr = 1

    const resize = () => {
      const r = wrap.getBoundingClientRect()
      dpr = Math.min(2, window.devicePixelRatio || 1)
      w = r.width
      h = r.height
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(wrap)

    const proj = () => {
      const spanX = (BOX.lonMax - BOX.lonMin) * K
      const spanY = BOX.latMax - BOX.latMin
      const s = Math.min(w / spanX, h / spanY) * 0.98
      const ox = (w - spanX * s) / 2
      const oy = (h - spanY * s) / 2
      return {
        x: (lon: number) => ox + (lon - BOX.lonMin) * K * s,
        y: (lat: number) => oy + (BOX.latMax - lat) * s,
      }
    }

    const draw = (now: number) => {
      const motion = !reduced
      const p = proj()
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      // City centre marker and the bay.
      const cx = p.x(CENTRE.lon)
      const cy = p.y(CENTRE.lat)
      ctx.strokeStyle = 'rgba(236,235,230,0.10)'
      ctx.lineWidth = 1
      for (const r of [40, 90, 150]) {
        ctx.beginPath()
        ctx.arc(cx, cy, r, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.fillStyle = 'rgba(236,235,230,0.35)'
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace'
      ctx.textAlign = 'center'
      ctx.fillText('city centre', cx, cy - 158)
      ctx.textAlign = 'right'
      ctx.fillText('Dublin Bay →', w - 14, p.y(53.36))

      const sel = selectedRef.current
      const pulse = motion ? (Math.sin(now / 320) + 1) / 2 : 0.5
      ctx.globalCompositeOperation = 'lighter'
      for (const d of dotsRef.current) {
        if (now < d.t0 && !d.dying) {
          continue
        }
        const fade = d.dying ? Math.max(0, 1 - (now - d.t0) / 900) : Math.min(1, (now - d.t0) / 500 + (motion ? 0 : 1))
        if (fade <= 0) continue
        const [la, lo] = posAt(d, now, motion)
        const x = p.x(lo)
        const y = p.y(la)
        const c = colorFor(d.delay)
        const match = sel !== null && d.route === sel
        const dim = sel !== null && !match
        const a = fade * (dim ? 0.12 : 0.9)
        ctx.globalAlpha = a * 0.18
        ctx.fillStyle = c
        ctx.beginPath()
        ctx.arc(x, y, match ? 11 : 5.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.globalAlpha = a
        ctx.beginPath()
        ctx.arc(x, y, match ? 4 : 2, 0, Math.PI * 2)
        ctx.fill()
        if (match) {
          ctx.globalAlpha = 0.6 * (1 - pulse)
          ctx.strokeStyle = c
          ctx.lineWidth = 1.5
          ctx.beginPath()
          ctx.arc(x, y, 6 + pulse * 12, 0, Math.PI * 2)
          ctx.stroke()
        }
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }

    const loop = (t: number) => {
      draw(t)
      if (visible && !document.hidden) raf = requestAnimationFrame(loop)
    }
    const start = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(loop)
    }
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible) start()
    })
    io.observe(wrap)
    const onVis = () => {
      if (!document.hidden && visible) start()
    }
    document.addEventListener('visibilitychange', onVis)

    // Hover: nearest bus within reach shows its route; click selects that route.
    const nearest = (ev: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      const mx = ev.clientX - r.left
      const my = ev.clientY - r.top
      const p = proj()
      const now = performance.now()
      let best: Dot | null = null
      let bd = 14 * 14
      for (const d of dotsRef.current) {
        if (d.dying) continue
        const [la, lo] = posAt(d, now, !reduced)
        const dx = p.x(lo) - mx
        const dy = p.y(la) - my
        const dd = dx * dx + dy * dy
        if (dd < bd) {
          bd = dd
          best = d
        }
      }
      return best ? { x: mx, y: my, w: r.width, v: best } : null
    }
    const onMove = (ev: PointerEvent) => setHover(nearest(ev))
    const onLeave = () => setHover(null)
    const onClick = (ev: PointerEvent) => {
      const n = nearest(ev)
      if (n) {
        setSelected(n.v.route)
        setQuery(n.v.route)
      }
    }
    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerleave', onLeave)
    canvas.addEventListener('pointerup', onClick)

    start()
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerleave', onLeave)
      canvas.removeEventListener('pointerup', onClick)
    }
  }, [reduced])

  const routeSet = useMemo(() => new Set((vehicles ?? []).map((v) => v.route)), [vehicles])
  const busiest = useMemo(() => {
    const c = new Map<string, number>()
    for (const v of vehicles ?? []) c.set(v.route, (c.get(v.route) ?? 0) + 1)
    return [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([r]) => r)
  }, [vehicles])

  const pick = useCallback(
    (raw: string) => {
      const q = norm(raw)
      setQuery(q)
      setSelected(q || null)
    },
    [],
  )

  const f = live?.fleet
  const d = live?.delays
  const selCount = selected ? (vehicles ?? []).filter((v) => v.route === selected).length : 0
  const selStat = selected ? routes?.find((r) => r.route === selected) : undefined
  const suggestions = selected && selCount === 0 ? [...routeSet].filter((r) => { const base = selected.replace(/[A-Z]+$/, ''); return r !== selected && base.length > 0 && r.replace(/[A-Z]+$/, '') === base }).slice(0, 4) : []

  return (
    <section aria-labelledby="live-dublin-h" className="overflow-hidden rounded-2xl bg-[#0d0d0c] text-[#ecebe6] ring-1 ring-white/10">
      <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="order-2 flex flex-col p-6 md:order-none md:p-10">
          <p className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-[#3ecf8e]">
            <span className="live-dot" aria-hidden /> Live right now
          </p>
          <h2 id="live-dublin-h" className="mt-4 text-3xl font-semibold leading-tight tracking-tight md:text-4xl">
            Every dot is a real Dublin bus.
          </h2>
          <p className="mt-4 leading-relaxed text-[#a9a7a0]">
            I built a small data system that collects where every Dublin bus is, and how late it is, every minute. It checks the data and stores it by itself. It&apos;s the same kind of work I do at Citi, on a smaller scale.
          </p>

          <dl className="mt-7 grid grid-cols-3 gap-4 border-y border-white/10 py-5">
            <div>
              <dt className="text-xs text-[#a9a7a0]">Buses out now</dt>
              <dd className="mt-1 font-mono text-2xl md:text-3xl">{f ? <CountUp value={f.vehicles} /> : '–'}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#a9a7a0]">On time</dt>
              <dd className="mt-1 font-mono text-2xl md:text-3xl">{d?.on_time_pct != null ? <CountUp value={d.on_time_pct} format={(n) => `${Math.round(n)}%`} /> : '–'}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#a9a7a0]">Typical bus</dt>
              <dd className="mt-1 text-lg leading-tight md:text-xl">{d ? plainDelay(d.median_s) : '–'}</dd>
            </div>
          </dl>

          <form
            className="mt-7"
            onSubmit={(e) => {
              e.preventDefault()
              pick(query)
            }}
          >
            <label htmlFor="bus-q" className="text-sm font-medium">Which bus do you take?</label>
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 focus-within:border-[#ff8a3d]">
              <Search className="h-4 w-4 flex-none text-[#a9a7a0]" aria-hidden />
              <input
                id="bus-q"
                value={query}
                onChange={(e) => pick(e.target.value)}
                placeholder="Type a route, like 46A or E1"
                autoComplete="off"
                inputMode="text"
                className="h-11 w-full bg-transparent text-base text-[#ecebe6] placeholder:text-[#6f6d67] focus:outline-none"
              />
              {query && (
                <button type="button" onClick={() => pick('')} className="rounded p-1 text-[#a9a7a0] hover:text-white" aria-label="Clear">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            {busiest.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[#6f6d67]">Busiest now:</span>
                {busiest.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => pick(selected === r ? '' : r)}
                    className={`rounded-full border px-2.5 py-1 font-mono transition-colors ${selected === r ? 'border-[#ff8a3d] bg-[#ff8a3d] text-[#0d0d0c]' : 'border-white/15 hover:border-white/40'}`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            )}
          </form>

          <div className="mt-5 min-h-[72px] text-[15px] leading-relaxed" aria-live="polite">
            {!selected ? (
              <p className="text-[#a9a7a0]">Pick a route to light up its buses on the map. You can also tap any dot.</p>
            ) : !vehicles ? (
              <p className="text-[#a9a7a0]">Loading buses…</p>
            ) : selCount === 0 ? (
              <p className="text-[#a9a7a0]">
                No route <b className="text-[#ecebe6]">{selected}</b> buses are on the road right now. It may not run at this hour.
                {suggestions.length > 0 && <> Did you mean {suggestions.map((s, i) => <span key={s}>{i ? ', ' : ''}<button type="button" className="underline" onClick={() => pick(s)}>{s}</button></span>)}?</>}
              </p>
            ) : (
              <p>
                <b className="font-mono text-[#ff8a3d]">Route {selected}</b>: {selCount} {selCount === 1 ? 'bus is' : 'buses are'} on the road.
                {selStat ? (
                  <> The typical one is <b>{plainDelay(selStat.median_s)}</b>, and {Math.round(selStat.on_time_pct)}% are on time.</>
                ) : (
                  <> Not enough delay data yet to say how late they are.</>
                )}
              </p>
            )}
          </div>

          <div className="mt-auto flex flex-wrap items-center justify-between gap-4 pt-6 text-xs text-[#a9a7a0]">
            <span className="flex flex-wrap gap-x-4 gap-y-1">
              {[
                [COLORS.ontime, 'on time'],
                [COLORS.late, '5–15 min late'],
                [COLORS.vlate, '15+ min late'],
                [COLORS.early, 'early'],
              ].map(([c, t]) => (
                <span key={t} className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ background: c }} />
                  {t}
                </span>
              ))}
            </span>
            <Link href="/projects/case-studies/live-transit-pipeline" className="group inline-flex items-center gap-1 text-[#ecebe6] hover:text-[#ff8a3d]">
              How I built it <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>

        <div ref={wrapRef} className="relative order-1 aspect-square min-h-[320px] border-b border-white/10 md:order-none md:aspect-auto md:min-h-[560px] md:border-b-0 md:border-l">
          <canvas
            ref={canvasRef}
            className="absolute inset-0 h-full w-full cursor-crosshair touch-manipulation"
            role="img"
            aria-label={`Live map of ${vehicles?.length ?? 'the'} buses in Greater Dublin, coloured by how late they are${selected ? `, with route ${selected} highlighted` : ''}.`}
          />
          {!vehicles && (
            <p className="absolute inset-0 grid place-items-center font-mono text-xs text-[#6f6d67]">finding buses…</p>
          )}
          {hover && (
            <div
              className="pointer-events-none absolute rounded-md border border-white/15 bg-[#0d0d0c]/90 px-2.5 py-1.5 font-mono text-xs"
              style={{ left: Math.min(hover.x + 12, hover.w - 170), top: Math.max(8, hover.y - 36) }}
            >
              route {hover.v.route} · {plainDelay(hover.v.delay)}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
