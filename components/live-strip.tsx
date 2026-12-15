'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { DelayRow, FleetRow, Live } from '@/lib/transit'
import { ago, signedMinutes } from '@/lib/transit'

interface Series {
  fleet: FleetRow[]
  delays: DelayRow[]
}

function Spark({ values, label }: { values: number[]; label: string }) {
  if (values.length < 3) return null
  const w = 220
  const h = 36
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * w).toFixed(1)},${(h - 2 - ((v - min) / span) * (h - 4)).toFixed(1)}`)
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-9 w-full max-w-[220px]" role="img" aria-label={label} preserveAspectRatio="none">
      <polyline points={pts.join(' ')} fill="none" stroke="hsl(var(--signal))" strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  )
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="min-w-0">
      <div className="eyebrow">{label}</div>
      <div className="mt-1 font-mono text-2xl font-medium tabular md:text-3xl">{value}</div>
      {note && <div className="mt-0.5 truncate text-xs text-muted-foreground">{note}</div>}
    </div>
  )
}

export function LiveStrip({ initial }: { initial: Live | null }) {
  const [live, setLive] = useState<Live | null>(initial)
  const [series, setSeries] = useState<Series | null>(null)
  const [now, setNow] = useState(() => initial?.now ?? 0)

  useEffect(() => {
    let alive = true
    const load = async () => {
      try {
        const r = await fetch('/api/transit/v1/live')
        if (r.ok && alive) {
          const j = (await r.json()) as Live
          setLive(j)
        }
      } catch {
        /* keep the last good value */
      }
    }
    const loadSeries = async () => {
      try {
        const r = await fetch('/api/transit/v1/series?hours=24')
        if (r.ok && alive) setSeries((await r.json()) as Series)
      } catch {
        /* optional */
      }
    }
    load()
    loadSeries()
    const a = window.setInterval(load, 30_000)
    const tick = () => setNow(Math.floor(Date.now() / 1000))
    const b = window.setInterval(tick, 5_000)
    const c = window.setTimeout(tick, 0)
    return () => {
      alive = false
      clearInterval(a)
      clearInterval(b)
      clearTimeout(c)
    }
  }, [])

  const f = live?.fleet
  const d = live?.delays
  const run = live?.last_run
  const health = live?.health
  const warming = !f && !d

  return (
    <section aria-labelledby="live-h" className="rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
        <h2 id="live-h" className="flex items-center gap-2.5 font-mono text-xs uppercase tracking-[0.14em]">
          <span className="live-dot" aria-hidden />
          Live · Dublin buses, right now
        </h2>
        <p className="font-mono text-[11px] text-muted-foreground">
          {run ? (
            <>
              last pipeline run {ago(Math.floor(run.started_at / 1000), now || undefined)} ·{' '}
              <span className={run.status === 'ok' ? 'text-live' : run.status === 'fail' ? 'text-destructive' : 'text-warn'}>{run.status}</span>
            </>
          ) : (
            'pipeline starting up'
          )}
        </p>
      </div>

      {warming ? (
        <p className="px-5 py-6 text-sm text-muted-foreground">
          The pipeline has just started collecting. Numbers appear here within a couple of minutes.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-x-6 gap-y-5 px-5 py-5 md:grid-cols-4">
          <Stat label="Buses on the road" value={f ? f.vehicles.toLocaleString('en-IE') : '–'} note={f ? `${f.routes} routes running` : undefined} />
          <Stat label="Median delay" value={d ? signedMinutes(d.median_s) : '–'} note={d ? `1 in 10 is ${signedMinutes(d.p90_s)} or worse` : undefined} />
          <Stat label="On time" value={d?.on_time_pct != null ? `${Math.round(d.on_time_pct)}%` : '–'} note="1 min early to 5 min late" />
          <div className="min-w-0">
            <div className="eyebrow">Buses, last 24 h</div>
            <div className="mt-2">
              {series && series.fleet.length > 2 ? (
                <Spark values={series.fleet.map((x) => x.vehicles)} label="Buses on the road over the last 24 hours" />
              ) : (
                <div className="text-xs text-muted-foreground">building history…</div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3 text-xs text-muted-foreground">
        <span>
          Collected every minute by a pipeline I built and run.
          {health ? ` ${health.success_pct_24h}% of runs succeeded in the last 24 h.` : ''}
        </span>
        <span className="flex gap-4">
          <Link href="/projects/case-studies/live-transit-pipeline" className="link-underline text-foreground">How it works</Link>
          <Link href="/playground?open=ops" className="link-underline text-foreground">Ops console</Link>
        </span>
      </div>
    </section>
  )
}
