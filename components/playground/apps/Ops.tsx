'use client'

import { Fragment, useEffect, useMemo, useState } from 'react'
import type { AppProps } from '../types'
import { useLive, useRoutes, useRuns, useSeries, useVehicles } from '../live'
import { ago, signedMinutes, type RunRow, type Vehicle } from '@/lib/transit'
import { LineChart } from './charts'

type Tab = 'runs' | 'map' | 'trends' | 'routes'

const dublinTime = (ms: number) => new Date(ms).toLocaleTimeString('en-IE', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Europe/Dublin' })

function delayColor(d: number | null) {
  if (d === null) return 'var(--pg-muted)'
  if (d < -60) return 'var(--pg-line-product)'
  if (d <= 300) return 'var(--pg-ok)'
  if (d <= 900) return 'var(--pg-warn)'
  return 'var(--pg-bad)'
}

function RunsTable({ runs }: { runs: RunRow[] }) {
  const [openId, setOpenId] = useState<number | null>(null)
  return (
    <table className="pg-table">
      <thead>
        <tr>
          <th scope="col">time (Dublin)</th><th scope="col">job</th><th scope="col">status</th>
          <th scope="col" className="pg-num">ms</th><th scope="col" className="pg-num">rows in → out</th>
          <th scope="col" className="pg-num">feed age</th><th scope="col">checks</th>
        </tr>
      </thead>
      <tbody>
        {runs.map((r) => {
          const failed = (r.checks ?? []).filter((c) => !c.ok)
          const isOpen = openId === r.id
          return (
            <Fragment key={r.id}>
              <tr onClick={() => setOpenId(isOpen ? null : r.id)} style={{ cursor: 'pointer' }} aria-expanded={isOpen}>
                <td>{dublinTime(r.started_at)}</td>
                <td>{r.job}</td>
                <td><span className="pg-status" data-s={r.status}>{r.status}</span></td>
                <td className="pg-num">{r.duration_ms}</td>
                <td className="pg-num">{r.rows_in ?? '–'} → {r.rows_out ?? '–'}</td>
                <td className="pg-num">{r.lag_s != null ? `${Math.max(0, r.lag_s)}s` : '–'}</td>
                <td>{r.error ? <span style={{ color: 'var(--pg-bad)' }}>{r.error}</span> : failed.length ? <span style={{ color: 'var(--pg-warn)' }}>{failed.length} failed ▸</span> : <span className="pg-muted">{(r.checks ?? []).length} passed ▸</span>}</td>
              </tr>
              {isOpen && (
                <tr>
                  <td colSpan={7} style={{ whiteSpace: 'normal', background: 'var(--pg-panel)' }}>
                    {(r.checks ?? []).length === 0 && <span className="pg-muted">No checks ran (the run stopped before validation).</span>}
                    {(r.checks ?? []).map((c) => (
                      <div key={c.name} style={{ display: 'flex', gap: 10, padding: '2px 0' }}>
                        <span style={{ color: c.ok ? 'var(--pg-ok)' : 'var(--pg-warn)', width: 14 }}>{c.ok ? '✓' : '✗'}</span>
                        <span style={{ width: 190 }}>{c.name}</span>
                        <span className="pg-muted">{c.detail}</span>
                      </div>
                    ))}
                    {r.bytes ? <div className="pg-muted" style={{ marginTop: 4 }}>payload {(r.bytes / 1024).toFixed(0)} KB · feed timestamp {r.feed_ts ? dublinTime(r.feed_ts * 1000) : '–'}</div> : null}
                  </td>
                </tr>
              )}
            </Fragment>
          )
        })}
      </tbody>
    </table>
  )
}

function BusMap({ vehicles, route }: { vehicles: Vehicle[]; route: string }) {
  const [hover, setHover] = useState<Vehicle | null>(null)
  const box = { latMin: 53.21, latMax: 53.48, lonMin: -6.5, lonMax: -6.04 }
  const k = Math.cos((53.4 * Math.PI) / 180)
  const W = 700
  const H = Math.round(((box.latMax - box.latMin) / ((box.lonMax - box.lonMin) * k)) * W)
  const X = (lon: number) => ((lon - box.lonMin) / (box.lonMax - box.lonMin)) * W
  const Y = (lat: number) => (1 - (lat - box.latMin) / (box.latMax - box.latMin)) * H
  const counts = useMemo(() => {
    const c = { early: 0, ontime: 0, late: 0, vlate: 0, unknown: 0 }
    for (const v of vehicles) {
      if (v.delay_s === null) c.unknown++
      else if (v.delay_s < -60) c.early++
      else if (v.delay_s <= 300) c.ontime++
      else if (v.delay_s <= 900) c.late++
      else c.vlate++
    }
    return c
  }, [vehicles])
  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: 12, marginBottom: 8 }}>
        {[
          ['var(--pg-ok)', `on time ${counts.ontime}`],
          ['var(--pg-warn)', `5–15 min late ${counts.late}`],
          ['var(--pg-bad)', `15+ min late ${counts.vlate}`],
          ['var(--pg-line-product)', `early ${counts.early}`],
          ['var(--pg-muted)', `no delay data ${counts.unknown}`],
        ].map(([c, t]) => (
          <span key={t} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 9, height: 9, borderRadius: '50%', background: c }} />{t}</span>
        ))}
      </div>
      <div style={{ position: 'relative' }}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`${vehicles.length} buses in Greater Dublin, coloured by delay`} style={{ display: 'block', background: 'var(--pg-panel)', borderRadius: 8, maxWidth: 640, margin: '0 auto' }}>
          <text x={X(-6.2603)} y={Y(53.3498) + 26} textAnchor="middle" fontSize="11" fill="var(--pg-muted)" fontFamily="var(--pg-mono)">city centre</text>
          <circle cx={X(-6.2603)} cy={Y(53.3498)} r={16} fill="none" stroke="var(--pg-border)" />
          <text x={W - 10} y={20} textAnchor="end" fontSize="11" fill="var(--pg-muted)" fontFamily="var(--pg-mono)">Dublin Bay →</text>
          {vehicles.filter((v) => v.lat >= box.latMin && v.lat <= box.latMax && v.lon >= box.lonMin && v.lon <= box.lonMax).map((v, i) => (
            <circle key={i} cx={X(v.lon)} cy={Y(v.lat)} r={route && v.route === route ? 6 : 3.2} fill={delayColor(v.delay_s)} opacity={route ? (v.route === route ? 1 : 0.12) : 0.85} stroke={route && v.route === route ? 'var(--pg-win-fg)' : undefined} strokeWidth={1.5} onMouseEnter={() => setHover(v)} onMouseLeave={() => setHover(null)} />
          ))}
        </svg>
        {hover && (
          <div className="pg-card pg-mono" style={{ position: 'absolute', left: 10, bottom: 10, padding: '6px 10px', fontSize: 12 }}>
            route {hover.route} · {hover.delay_s === null ? 'no delay data' : signedMinutes(hover.delay_s)}
          </div>
        )}
      </div>
      <p className="pg-muted" style={{ fontSize: 11.5 }}>No basemap: every dot is a bus reporting its GPS position, so the roads draw themselves. Hover a dot for its route.</p>
    </div>
  )
}

export function Ops({ params }: AppProps) {
  const [tab, setTab] = useState<Tab>(params.tab === 'map' || params.tab === 'trends' || params.tab === 'routes' ? params.tab : 'runs')
  const live = useLive()
  const runs = useRuns(60)
  const veh = useVehicles()
  const routes = useRoutes()
  const series = useSeries(24)
  const [sort, setSort] = useState<'trips' | 'median_s' | 'p90_s' | 'on_time_pct'>('trips')

  const l = live.data
  const last = l?.last_run
  const h = l?.health
  const [nowS, setNowS] = useState(() => Math.floor(Date.now() / 1000))
  useEffect(() => {
    const t = window.setInterval(() => setNowS(Math.floor(Date.now() / 1000)), 5_000)
    return () => clearInterval(t)
  }, [])
  const lastLag = runs.data?.runs.find((r) => r.lag_s != null)?.lag_s

  const [q, setQ] = useState(typeof params.route === 'string' ? params.route.toUpperCase() : '')
  const sortedRoutes = useMemo(() => {
    const r = [...(routes.data?.routes ?? [])].filter((x) => (q ? x.route.startsWith(q) : x.trips >= 2))
    return r.sort((a, b) => (sort === 'on_time_pct' ? a.on_time_pct - b.on_time_pct : ((b[sort] ?? 0) as number) - ((a[sort] ?? 0) as number)))
  }, [routes.data, sort, q])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ padding: 14 }}>
        <div className="pg-kpis">
          <div className="pg-kpi"><small>last run</small><b>{last ? <span className="pg-status" data-s={last.status} style={{ fontSize: 20 }}>{last.status}</span> : '–'}</b><small>{last ? `${last.job} · ${ago(Math.floor(last.started_at / 1000), nowS)}` : 'waiting for first run'}</small></div>
          <div className="pg-kpi"><small>feed freshness</small><b>{lastLag != null ? `${Math.max(0, lastLag)}s` : '–'}</b><small>target under 180 s</small></div>
          <div className="pg-kpi"><small>success, 24 h</small><b>{h ? `${h.success_pct_24h}%` : '–'}</b><small>{h ? `${h.runs_24h} runs · ${h.by_status_24h.throttled ?? 0} throttled` : 'computed every 10 min'}</small></div>
          <div className="pg-kpi"><small>buses on the road</small><b>{l?.fleet?.vehicles ?? '–'}</b><small>{l?.fleet ? `${l.fleet.routes} routes` : ''}</small></div>
          <div className="pg-kpi"><small>median delay</small><b>{signedMinutes(l?.delays?.median_s)}</b><small>{l?.delays ? `p90 ${signedMinutes(l.delays.p90_s)} · ${l.delays.trips} buses` : ''}</small></div>
        </div>
      </div>
      <div className="pg-tabs" role="tablist" aria-label="Ops views">
        {(['runs', 'map', 'trends', 'routes'] as Tab[]).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>
            {t === 'runs' ? 'Run history' : t === 'map' ? 'Buses now' : t === 'trends' ? 'Last 24 h' : 'Routes'}
          </button>
        ))}
      </div>
      <div style={{ flex: 1, minHeight: 0, overflow: 'auto', padding: tab === 'runs' ? 0 : 14 }} className="pg-selectable">
        {live.error && !l && <p style={{ padding: 14, color: 'var(--pg-bad)' }}>Can&apos;t reach the pipeline right now ({live.error}).</p>}
        {tab === 'runs' && (runs.data ? <RunsTable runs={runs.data.runs} /> : <p className="pg-muted" style={{ padding: 14 }}>Loading runs…</p>)}
        {(tab === 'map' || tab === 'routes') && (
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, fontSize: 13 }}>
            <span>Find a bus route</span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value.toUpperCase().replace(/\s+/g, ''))}
              placeholder="e.g. 46A, 39A, E1"
              aria-label="Filter by bus route"
              className="pg-mono"
              style={{ flex: '0 1 220px', padding: '6px 10px', borderRadius: 6, border: '1px solid var(--pg-border)', background: 'var(--pg-panel)', color: 'var(--pg-win-fg)' }}
            />
            {q && <button type="button" className="pg-btn pg-ghost" onClick={() => setQ('')}>clear</button>}
            {q && veh.data && <span className="pg-muted">{veh.data.vehicles.filter((v) => v.route === q).length} buses on the road</span>}
          </label>
        )}
        {tab === 'map' && (veh.data ? <BusMap vehicles={veh.data.vehicles} route={q} /> : <p className="pg-muted">Loading positions…</p>)}
        {tab === 'trends' && (
          <div style={{ display: 'grid', gap: 22 }}>
            <div>
              <h3 className="pg-h">Buses on Dublin roads</h3>
              <LineChart label="Buses on Dublin roads over 24 hours" ts={(series.data?.fleet ?? []).map((f) => f.ts)} series={[{ name: 'buses', color: 'var(--pg-line-product)', values: (series.data?.fleet ?? []).map((f) => f.vehicles) }]} />
            </div>
            <div>
              <h3 className="pg-h">Delay (minutes)</h3>
              <LineChart
                label="Median and 90th percentile delay over 24 hours"
                zero
                ts={(series.data?.delays ?? []).map((d) => d.ts)}
                series={[
                  { name: 'median', color: 'var(--pg-line-data)', values: (series.data?.delays ?? []).map((d) => (d.median_s === null ? null : d.median_s / 60)) },
                  { name: 'p90', color: 'var(--pg-bad)', values: (series.data?.delays ?? []).map((d) => (d.p90_s === null ? null : d.p90_s / 60)) },
                ]}
              />
            </div>
            <div>
              <h3 className="pg-h">On time (%)</h3>
              <LineChart label="Share of buses on time over 24 hours" ts={(series.data?.delays ?? []).map((d) => d.ts)} series={[{ name: 'on time', color: 'var(--pg-ok)', values: (series.data?.delays ?? []).map((d) => d.on_time_pct) }]} />
            </div>
          </div>
        )}
        {tab === 'routes' && (
          <>
            <p className="pg-muted" style={{ marginTop: 0, fontSize: 12 }}>Latest trip-updates run, routes with 2+ buses on the road. Click a column to sort.</p>
            <table className="pg-table">
              <thead>
                <tr>
                  <th scope="col">route</th>
                  {([['trips', 'buses'], ['median_s', 'median'], ['p90_s', 'p90'], ['on_time_pct', 'on time']] as const).map(([k, n]) => (
                    <th key={k} scope="col" className="pg-num"><button type="button" onClick={() => setSort(k)} style={{ background: 'none', border: 0, padding: 0, fontWeight: sort === k ? 700 : 400 }}>{n}{sort === k ? ' ▾' : ''}</button></th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sortedRoutes.map((r) => (
                  <tr key={r.route}>
                    <td>{r.route}</td>
                    <td className="pg-num">{r.trips}</td>
                    <td className="pg-num">{signedMinutes(r.median_s)}</td>
                    <td className="pg-num">{signedMinutes(r.p90_s)}</td>
                    <td className="pg-num">{Math.round(r.on_time_pct)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
      <p className="pg-muted" style={{ fontSize: 11.5, padding: '8px 14px', margin: 0, borderTop: '1px solid var(--pg-border)' }}>
        Source: Transport for Ireland GTFS-Realtime. Collected by my own pipeline every minute. <a className="pg-link" href="/projects/case-studies/live-transit-pipeline">How it works</a>
      </p>
    </div>
  )
}
