'use client'

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { ComponentType, CSSProperties } from 'react'
import Link from 'next/link'
import './playground.css'
import { DEFAULT_THEME, THEMES, THEME_KEY, getTheme } from './themes'
import type { AppId, AppProps, OsApi, Params, PostLite } from './types'
import { LINES, STATIONS, UNIT, VIEW, linesOf, neighbours, type LabelPos, type LineId } from './map'
import { useLive } from './live'
import { signedMinutes } from '@/lib/transit'
import { MatrixRain } from './MatrixRain'
import { About } from './apps/About'
import { Blog } from './apps/Blog'
import { Duck } from './apps/Duck'
import { Pipeline } from './apps/Pipeline'
import { Projects } from './apps/Projects'
import { Sql } from './apps/Sql'
import { Terminal } from './apps/Terminal'
import { Ops } from './apps/Ops'
import { OnCall } from './apps/OnCall'
import { Faders } from './apps/Faders'
import { Hire } from './apps/Hire'

const APPS: Record<AppId, ComponentType<AppProps>> = {
  terminal: Terminal, projects: Projects, blog: Blog, about: About, pipeline: Pipeline,
  sql: Sql, duck: Duck, ops: Ops, oncall: OnCall, faders: Faders, hire: Hire,
}

const KONAMI = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a']

const mobileQuery = '(max-width: 820px)'
const useMedia = (q: string) =>
  useSyncExternalStore(
    (cb) => { const m = window.matchMedia(q); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb) },
    () => window.matchMedia(q).matches,
    () => false,
  )

function readLS(key: string): string | null { try { return localStorage.getItem(key) } catch { return null } }
function writeLS(key: string, v: string) { try { localStorage.setItem(key, v) } catch { /* storage blocked */ } }

const px = (v: number) => v * UNIT

function labelAnchor(pos: LabelPos, x: number, y: number, interchange: boolean) {
  const d = interchange ? 30 : 20
  switch (pos) {
    case 'n': return { x, y: y - d - 16, anchor: 'middle' as const }
    case 's': return { x, y: y + d + 6, anchor: 'middle' as const }
    case 'e': return { x: x + d, y: y - 4, anchor: 'start' as const }
    case 'w': return { x: x - d, y: y - 4, anchor: 'end' as const }
    case 'se': return { x: x + d - 4, y: y + d + 4, anchor: 'start' as const }
    case 'sw': return { x: x - d + 4, y: y + d + 4, anchor: 'end' as const }
    case 'ne': return { x: x + d - 4, y: y - d - 12, anchor: 'start' as const }
    case 'nw': return { x: x - d + 4, y: y - d - 12, anchor: 'end' as const }
  }
}

/** Little vehicles running back and forth on each line. Driven by rAF so it behaves the same everywhere. */
function Trains({ hover }: { hover: AppId | null }) {
  const refs = useRef<(SVGCircleElement | null)[]>([])
  const paths = useMemo(() => LINES.map((l) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    el.setAttribute('d', l.points.map(([x, y], i) => `${i ? 'L' : 'M'}${px(x)} ${px(y)}`).join(' '))
    return { el, len: el.getTotalLength() }
  }), [])
  useEffect(() => {
    let raf = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      const s = (t - t0) / 1000
      LINES.forEach((_, li) => {
        const { el, len } = paths[li]
        const period = 18 + li * 5
        ;[0, 0.5].forEach((off, k) => {
          const c = refs.current[li * 2 + k]
          if (!c) return
          const phase = ((s / period + off) % 1)
          const f = phase < 0.5 ? phase * 2 : 2 - phase * 2
          const eased = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2
          const p = el.getPointAtLength(eased * len)
          c.setAttribute('cx', p.x.toFixed(1))
          c.setAttribute('cy', p.y.toFixed(1))
        })
      })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [paths])
  return (
    <g aria-hidden>
      {LINES.flatMap((l, li) => [0, 1].map((k) => (
        <circle
          key={`${l.id}-${k}`}
          ref={(el) => { refs.current[li * 2 + k] = el }}
          r={4.5}
          fill="var(--pg-station-stroke)"
          stroke={l.color}
          strokeWidth={2.5}
          className="pg-train"
          opacity={hover && !l.stops.includes(hover) ? 0.25 : 1}
        />
      )))}
    </g>
  )
}

interface Open { app: AppId; params: Params; via?: LineId }

export default function Network({ posts }: { posts: PostLite[] }) {
  const reduceMotion = useMedia('(prefers-reduced-motion: reduce)')
  const mobile = useMedia(mobileQuery)
  const [unlocked, setUnlocked] = useState(() => readLS('mcj-playground-arcade') === '1')
  const themes = useMemo(() => THEMES.filter((t) => !t.hidden || unlocked), [unlocked])
  const [themeId, setThemeId] = useState<string>(() => {
    const s = readLS(THEME_KEY)
    return getTheme(s && (s !== 'arcade' || readLS('mcj-playground-arcade') === '1') ? s : DEFAULT_THEME).id
  })
  const theme = getTheme(themeId)
  const [open, setOpen] = useState<Open | null>(() => {
    const sp = new URLSearchParams(window.location.search)
    const q = sp.get('open') as AppId | null
    // Extra query params (tab, route, role) go to the app, so links like ?open=ops&tab=routes&route=46A work.
    const extra: Record<string, string> = {}
    for (const k of ['tab', 'route', 'role']) {
      const v = sp.get(k)
      if (v) extra[k] = v.slice(0, 24)
    }
    return q && q in STATIONS ? { app: q, params: { ...extra, nonce: 1 } } : null
  })
  const [hover, setHover] = useState<AppId | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [rain, setRain] = useState(false)
  const [party, setParty] = useState(false)
  const [clock, setClock] = useState(() => new Date())
  const [startedAt] = useState(() => Date.now())
  const toastTimer = useRef<number | undefined>(undefined)
  const live = useLive().data

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [])
  useEffect(() => { const id = window.setInterval(() => setClock(new Date()), 15000); return () => clearInterval(id) }, [])

  // keep ?open= in the URL so a station can be linked to directly
  useEffect(() => {
    const url = new URL(window.location.href)
    if (open) url.searchParams.set('open', open.app)
    else url.searchParams.delete('open')
    window.history.replaceState(null, '', url.toString())
  }, [open])

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 4200)
  }, [])
  const setTheme = useCallback((id: string) => { setThemeId(id); writeLS(THEME_KEY, id) }, [])
  const openApp = useCallback((app: AppId, params?: Params, via?: LineId) => {
    setOpen((cur) => ({ app, params: { ...(params ?? {}), nonce: Date.now() }, via: via ?? (cur && linesOf(app).some((l) => l.id === cur.via) ? cur.via : undefined) }))
  }, [])
  const close = useCallback((app: AppId) => setOpen((o) => (o?.app === app ? null : o)), [])
  const doParty = useCallback(() => { setParty(true); window.setTimeout(() => setParty(false), 6000) }, [])
  const unlockArcade = useCallback(() => { writeLS('mcj-playground-arcade', '1'); setUnlocked(true) }, [])

  const os: OsApi = useMemo(() => ({
    posts, open: openApp, close, themes, themeId, setTheme, toast: showToast,
    matrix: () => { if (reduceMotion) showToast('Matrix rain skipped (reduced motion).'); else setRain(true) },
    party: doParty, unlockArcade, reduceMotion, startedAt,
  }), [posts, openApp, close, themes, themeId, setTheme, showToast, reduceMotion, doParty, unlockArcade, startedAt])

  // keyboard: Esc closes, "/" opens the terminal, Konami unlocks Arcade
  useEffect(() => {
    let i = 0
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement
      const k = e.key.toLowerCase()
      if (i >= 8 && k === KONAMI[i] && typing) e.preventDefault()
      i = k === KONAMI[i] ? i + 1 : k === KONAMI[0] ? 1 : 0
      if (i === KONAMI.length) {
        i = 0
        const first = readLS('mcj-playground-arcade') !== '1'
        unlockArcade()
        setTheme('arcade')
        if (!reduceMotion) doParty()
        showToast(first ? '🎮 KONAMI! Secret Arcade theme unlocked.' : '🎮 KONAMI! (again)')
        return
      }
      if (e.key === 'Escape' && !typing) setOpen(null)
      if (e.key === '/' && !typing) { e.preventDefault(); openApp('terminal') }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [doParty, reduceMotion, showToast, unlockArcade, openApp, setTheme])

  const nextTheme = () => {
    const visible = themes
    const idx = visible.findIndex((t) => t.id === themeId)
    setTheme(visible[(idx + 1) % visible.length].id)
  }

  const timeStr = clock.toLocaleTimeString('en-IE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Dublin' })
  const board = live?.fleet
    ? `${live.fleet.vehicles} buses on Dublin roads · median delay ${signedMinutes(live.delays?.median_s)} · ${live.delays?.on_time_pct != null ? Math.round(live.delays.on_time_pct) + '% on time' : 'delays loading'} · pipeline ${live.last_run?.status ?? '…'}`
    : 'Connecting to the live pipeline…'

  const active = open?.app ?? null
  const nb = active ? neighbours(active, open?.via) : null
  const App = active ? APPS[active] : null
  const station = active ? STATIONS[active] : null

  return (
    <div className={`pg-root${party ? ' pg-party' : ''}${open && !mobile ? ' pg-has-panel' : ''}`} data-theme={theme.id} style={theme.vars as CSSProperties}>
      {/* top bar: departure board */}
      <header className="pg-topbar">
        <Link href="/" className="pg-brand" aria-label="Back to mycodingjourney.com">
          <span className="pg-brand-bars" aria-hidden><i /><i /><i /></span>
          <span>MCJ Network</span>
        </Link>
        <div className="pg-board" role="status" aria-live="off" title="Live data from my Dublin bus pipeline">
          <span className="pg-board-dot" data-ok={live?.last_run?.status === 'ok' || live?.last_run?.status === 'warn' ? 'true' : 'false'} aria-hidden />
          <span className="pg-board-text">{board}</span>
        </div>
        <div className="pg-top-actions">
          <span className="pg-clock" aria-label="Time in Dublin">{timeStr}</span>
          <button type="button" className="pg-iconbtn" onClick={nextTheme} aria-label={`Theme: ${theme.name}. Switch theme`} title={`Theme: ${theme.name}`}>
            {theme.id === 'day' ? '☀' : theme.id === 'arcade' ? '★' : '☾'}
          </button>
          <button type="button" className="pg-iconbtn" onClick={() => openApp('terminal', { run: 'help' })} aria-label="Help" title="Help">?</button>
          <Link href="/" className="pg-exit">Exit</Link>
        </div>
      </header>

      {/* the map (desktop) */}
      {!mobile && (
        <div className="pg-mapwrap">
          <svg className="pg-map" viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`} preserveAspectRatio="xMidYMid meet" role="group" aria-label="Playground map. Each station opens an app.">
            <defs>
              <pattern id="pg-dots" width={UNIT / 2} height={UNIT / 2} patternUnits="userSpaceOnUse">
                <circle cx={1} cy={1} r={1.2} fill="var(--pg-map-dot)" />
              </pattern>
            </defs>
            <rect x={VIEW.x} y={VIEW.y} width={VIEW.w} height={VIEW.h} fill="url(#pg-dots)" />
            {LINES.map((l, li) => {
              const d = l.points.map(([x, y], i) => `${i ? 'L' : 'M'}${px(x)} ${px(y)}`).join(' ')
              const dim = hover && !l.stops.includes(hover)
              return (
                <g key={l.id} opacity={dim ? 0.25 : 1} style={{ transition: 'opacity .2s' }}>
                  <path d={d} className="pg-line" stroke={l.color} style={{ animationDelay: `${li * 180}ms` }} />
                </g>
              )
            })}
            {!reduceMotion && <Trains hover={hover} />}
            {Object.values(STATIONS).map((s) => {
              const lines = linesOf(s.id)
              const inter = lines.length > 1
              const x = px(s.x)
              const y = px(s.y)
              const lab = labelAnchor(s.label, x, y, inter)
              const isActive = active === s.id
              return (
                <g
                  key={s.id}
                  className="pg-station"
                  data-active={isActive}
                  role="button"
                  tabIndex={0}
                  aria-label={`${s.name}: ${s.sub}`}
                  aria-pressed={isActive}
                  onClick={() => openApp(s.id, {}, lines[0]?.id)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openApp(s.id, {}, lines[0]?.id) } }}
                  onMouseEnter={() => setHover(s.id)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(s.id)}
                  onBlur={() => setHover(null)}
                >
                  <circle cx={x} cy={y} r={inter ? 34 : 26} fill="transparent" />
                  {inter ? (
                    <rect x={x - 22} y={y - 22} width={44} height={44} rx={22} className="pg-stop pg-inter" />
                  ) : (
                    <circle cx={x} cy={y} r={11} className="pg-stop" style={{ stroke: lines[0]?.color }} />
                  )}
                  {inter && <text x={x} y={y + 5} textAnchor="middle" className="pg-inter-glyph">$_</text>}
                  <text x={lab.x} y={lab.y} textAnchor={lab.anchor} className="pg-label">{s.name}</text>
                  <text x={lab.x} y={lab.y + 17} textAnchor={lab.anchor} className="pg-sublabel">{s.sub}</text>
                </g>
              )
            })}
          </svg>

          <div className="pg-legend" aria-label="Lines">
            {LINES.map((l) => (
              <div key={l.id} className="pg-legend-row">
                <span className="pg-legend-swatch" style={{ background: l.color }} aria-hidden />
                <span><b>{l.name}</b> <span className="pg-muted">{l.blurb}</span></span>
              </div>
            ))}
          </div>
          {!open && (
            <p className="pg-hint">
              Click a station. Press <kbd>/</kbd> for the terminal.{' '}
              <button type="button" className="pg-linkbtn" onClick={() => openApp('oncall', {}, 'data')}>New here? Try On-Call →</button>
            </p>
          )}
        </div>
      )}

      {/* mobile: one strip per line */}
      {mobile && (
        <div className="pg-strips">
          <p className="pg-strips-intro">A map of things I&apos;ve built. Tap a stop.</p>
          {LINES.map((l) => (
            <section key={l.id} className="pg-strip" aria-label={l.name}>
              <h2><span className="pg-legend-swatch" style={{ background: l.color }} aria-hidden /> {l.name}</h2>
              <ol style={{ ['--line' as string]: l.color } as CSSProperties}>
                {l.stops.map((id) => {
                  const s = STATIONS[id]
                  const inter = linesOf(id).length > 1
                  return (
                    <li key={id}>
                      <button type="button" onClick={() => openApp(id, {}, l.id)} data-inter={inter}>
                        <span className="pg-strip-stop" aria-hidden />
                        <span className="pg-strip-text"><b>{s.name}</b><span>{s.sub}</span></span>
                        <span aria-hidden>›</span>
                      </button>
                    </li>
                  )
                })}
              </ol>
            </section>
          ))}
        </div>
      )}

      {/* the open station */}
      {open && App && station && (
        <section className="pg-panel-wrap" role="dialog" aria-label={station.name}>
          <div className="pg-panel-head">
            <div className="pg-panel-lines" aria-hidden>
              {linesOf(open.app).map((l) => <span key={l.id} style={{ background: l.color }} />)}
            </div>
            <div className="pg-panel-title">
              <h1>{station.name}</h1>
              <p>{station.sub}</p>
            </div>
            <div className="pg-panel-nav">
              {nb?.prev && (
                <button type="button" className="pg-chipbtn" onClick={() => openApp(nb.prev!, {}, nb.line.id)} title={`Previous stop on the ${nb.line.name}`}>
                  ‹ {STATIONS[nb.prev].name}
                </button>
              )}
              {nb?.next && (
                <button type="button" className="pg-chipbtn" onClick={() => openApp(nb.next!, {}, nb.line.id)} title={`Next stop on the ${nb.line.name}`}>
                  {STATIONS[nb.next].name} ›
                </button>
              )}
              <button type="button" className="pg-iconbtn pg-close" onClick={() => setOpen(null)} aria-label="Close and go back to the map">✕</button>
            </div>
          </div>
          <div className="pg-panel-body">
            <App key={open.app} os={os} params={open.params} />
          </div>
        </section>
      )}

      {rain && <MatrixRain onDone={() => setRain(false)} />}
      {toast && <div className="pg-toast" role="status">{toast}</div>}
    </div>
  )
}
