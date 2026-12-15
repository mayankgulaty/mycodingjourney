'use client'

/** Small dependency-free SVG charts for the playground. */

export interface Series {
  name: string
  color: string
  values: (number | null)[]
}

const fmtTime = (ts: number) => new Date(ts * 1000).toLocaleTimeString('en-IE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Dublin' })

export function LineChart({
  ts,
  series,
  height = 160,
  unit = '',
  zero = false,
  label,
}: {
  ts: number[]
  series: Series[]
  height?: number
  unit?: string
  zero?: boolean
  label: string
}) {
  const w = 640
  const h = height
  const pad = { l: 44, r: 10, t: 10, b: 22 }
  const all = series.flatMap((s) => s.values.filter((v): v is number => v !== null))
  if (ts.length < 2 || all.length < 2) {
    return <div className="pg-muted" style={{ fontSize: 12, padding: '24px 0' }}>Collecting history… check back in a few minutes.</div>
  }
  let min = Math.min(...all)
  let max = Math.max(...all)
  if (zero) min = Math.min(0, min)
  if (min === max) { min -= 1; max += 1 }
  const span = max - min
  min -= span * 0.05
  max += span * 0.05
  const t0 = ts[0]
  const t1 = ts[ts.length - 1]
  const X = (t: number) => pad.l + ((t - t0) / Math.max(1, t1 - t0)) * (w - pad.l - pad.r)
  const Y = (v: number) => pad.t + (1 - (v - min) / (max - min)) * (h - pad.t - pad.b)
  const ticks = [min + (max - min) * 0.1, (min + max) / 2, max - (max - min) * 0.1]
  const xticks = [t0, t0 + (t1 - t0) / 2, t1]
  return (
    <figure style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" role="img" aria-label={label} style={{ display: 'block' }}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={w - pad.r} y1={Y(v)} y2={Y(v)} stroke="var(--pg-border)" />
            <text x={pad.l - 6} y={Y(v) + 4} textAnchor="end" fontSize="10" fill="var(--pg-muted)" fontFamily="var(--pg-mono)">
              {Math.abs(v) >= 100 ? Math.round(v) : v.toFixed(1)}{unit}
            </text>
          </g>
        ))}
        {zero && min < 0 && <line x1={pad.l} x2={w - pad.r} y1={Y(0)} y2={Y(0)} stroke="var(--pg-muted)" strokeDasharray="3 3" />}
        {xticks.map((t, i) => (
          <text key={i} x={X(t)} y={h - 6} textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'} fontSize="10" fill="var(--pg-muted)" fontFamily="var(--pg-mono)">{fmtTime(t)}</text>
        ))}
        {series.map((s) => {
          let d = ''
          s.values.forEach((v, i) => {
            if (v === null) return
            d += `${d && s.values[i - 1] !== null ? 'L' : 'M'}${X(ts[i]).toFixed(1)} ${Y(v).toFixed(1)} `
          })
          return <path key={s.name} d={d} fill="none" stroke={s.color} strokeWidth={1.8} strokeLinejoin="round" />
        })}
      </svg>
      {series.length > 1 && (
        <figcaption style={{ display: 'flex', gap: 14, fontSize: 11.5, marginTop: 4 }} className="pg-muted">
          {series.map((s) => (
            <span key={s.name} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 14, height: 3, background: s.color, borderRadius: 2 }} />{s.name}
            </span>
          ))}
        </figcaption>
      )}
    </figure>
  )
}

export function Bars({ data, color = 'var(--pg-accent)', unit = '', label }: { data: { k: string; v: number }[]; color?: string; unit?: string; label: string }) {
  const max = Math.max(1, ...data.map((d) => Math.abs(d.v)))
  return (
    <div role="img" aria-label={label} style={{ display: 'grid', gap: 4 }}>
      {data.map((d) => (
        <div key={d.k} style={{ display: 'grid', gridTemplateColumns: '64px 1fr 64px', alignItems: 'center', gap: 8, fontSize: 12 }}>
          <span className="pg-mono" style={{ textAlign: 'right' }}>{d.k}</span>
          <span style={{ height: 10, background: 'var(--pg-border)', borderRadius: 2, overflow: 'hidden' }}>
            <span style={{ display: 'block', height: '100%', width: `${(Math.abs(d.v) / max) * 100}%`, background: color }} />
          </span>
          <span className="pg-mono pg-muted">{d.v}{unit}</span>
        </div>
      ))}
    </div>
  )
}
