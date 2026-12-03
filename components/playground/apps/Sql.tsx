'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { AppProps } from '../types'
import { getDuck, loadTables, runQuery, type QueryResult, type TableInfo } from '../duck'
import { Bars } from './charts'

export const EXAMPLES: { title: string; sql: string }[] = [
  {
    title: 'Busiest routes right now',
    sql: `-- every bus on Dublin roads right now, by route
SELECT route,
       count(*)                          AS buses,
       round(median(delay_s) / 60.0, 1)  AS median_delay_min
FROM vehicles
GROUP BY route
ORDER BY buses DESC
LIMIT 12;`,
  },
  {
    title: 'The latest buses right now',
    sql: `SELECT route,
       round(delay_s / 60.0, 1) AS late_min,
       round(lat, 4) AS lat, round(lon, 4) AS lon
FROM vehicles
WHERE delay_s IS NOT NULL
ORDER BY delay_s DESC
LIMIT 10;`,
  },
  {
    title: 'Fleet size by hour',
    sql: `-- times are UTC (Irish time in winter)
SELECT date_trunc('hour', at) AS hour,
       round(avg(vehicles))   AS buses_on_road
FROM fleet
GROUP BY 1
ORDER BY 1;`,
  },
  {
    title: 'Least reliable routes (3 days)',
    sql: `SELECT route,
       sum(trips)                     AS observations,
       round(avg(p90_s) / 60.0, 1)    AS avg_p90_min,
       round(avg(on_time_pct), 1)     AS on_time_pct
FROM route_delays
GROUP BY route
HAVING sum(trips) >= 20
ORDER BY avg_p90_min DESC
LIMIT 10;`,
  },
  {
    title: 'Delay by hour of day',
    sql: `SELECT hour(at)                         AS hour_utc,
       round(median(median_s) / 60.0, 1) AS median_delay_min,
       round(avg(on_time_pct), 1)        AS on_time_pct
FROM delays
GROUP BY 1
ORDER BY 1;`,
  },
  {
    title: 'Pipeline reliability',
    sql: `SELECT job, status,
       count(*)                  AS runs,
       round(avg(duration_ms))   AS avg_ms,
       max(duration_ms)          AS max_ms
FROM runs
GROUP BY ALL
ORDER BY job, runs DESC;`,
  },
  {
    title: 'Window function: run streaks',
    sql: `-- longest unbroken streak of healthy runs per job
WITH r AS (
  SELECT job, id, status IN ('ok', 'warn') AS healthy,
         row_number() OVER (PARTITION BY job ORDER BY id)
       - row_number() OVER (PARTITION BY job, status IN ('ok', 'warn') ORDER BY id) AS grp
  FROM runs
)
SELECT job, max(n) AS longest_healthy_streak
FROM (SELECT job, grp, count(*) AS n FROM r WHERE healthy GROUP BY ALL)
GROUP BY job;`,
  },
  { title: 'Query plan', sql: `EXPLAIN\nSELECT route, count(*) FROM vehicles GROUP BY route;` },
  { title: 'About me', sql: `SELECT * FROM skills;` },
]

function toCsv(r: QueryResult) {
  const esc = (v: unknown) => (v === null ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v))
  return [r.columns.join(','), ...r.rows.map((row) => row.map(esc).join(','))].join('\n')
}

export function Sql({ params, os }: AppProps) {
  const initial = typeof params.query === 'string' ? params.query : EXAMPLES[0].sql
  const [q, setQ] = useState(initial)
  const [tables, setTables] = useState<TableInfo[] | null>(null)
  const [version, setVersion] = useState('')
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading')
  const [loadError, setLoadError] = useState('')
  const [result, setResult] = useState<QueryResult | null>(null)
  const [error, setError] = useState('')
  const [running, setRunning] = useState(false)
  const [chart, setChart] = useState(false)

  const run = useCallback(async (text: string) => {
    setRunning(true)
    setError('')
    try {
      const r = await runQuery(text)
      setResult(r)
    } catch (e) {
      setResult(null)
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setRunning(false)
    }
  }, [])

  useEffect(() => {
    let alive = true
    getDuck()
      .then((d) => { if (alive) setVersion(d.version) })
      .then(() => loadTables())
      .then((t) => {
        if (!alive) return
        setTables(t)
        setPhase('ready')
        run(initial)
      })
      .catch((e: Error) => { if (alive) { setPhase('error'); setLoadError(e.message) } })
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const explain = result && result.columns.includes('explain_value')
  const chartable = useMemo(() => {
    if (!result || result.rows.length < 2 || result.rows.length > 40 || result.columns.length < 2) return null
    const vi = result.rows[0].findIndex((v, i) => i > 0 && typeof v === 'number')
    if (vi < 0) return null
    return result.rows.map((r) => ({ k: String(r[0]).slice(0, 16), v: r[vi] as number })).filter((d) => typeof d.v === 'number')
  }, [result])

  return (
    <div className="pg-split" style={{ display: 'flex', height: '100%', minHeight: 0 }}>
      <aside className="pg-panel" style={{ width: 230, flex: 'none', padding: 12, borderRight: '1px solid var(--pg-border)', overflow: 'auto', fontSize: 12 }}>
        <h3 className="pg-h">Tables</h3>
        {!tables && <div className="pg-muted">{phase === 'error' ? 'unavailable' : 'loading live data…'}</div>}
        {tables?.map((t) => (
          <details key={t.name} style={{ marginBottom: 4 }}>
            <summary className="pg-mono" style={{ cursor: 'pointer', padding: '2px 0' }} title={t.note}>
              {t.name} <span className="pg-muted">{t.rows.toLocaleString('en-IE')}</span>
            </summary>
            <div className="pg-muted" style={{ margin: '2px 0 4px 12px' }}>{t.note}</div>
            <ul className="pg-mono" style={{ listStyle: 'none', margin: '0 0 6px 12px', padding: 0, fontSize: 11 }}>
              {t.columns.map((c) => <li key={c.name}>{c.name} <span className="pg-muted">{c.type.toLowerCase()}</span></li>)}
            </ul>
            <button type="button" className="pg-btn pg-ghost" style={{ marginLeft: 12, padding: '2px 8px', fontSize: 11 }} onClick={() => { const s = `SELECT * FROM ${t.name} LIMIT 50;`; setQ(s); run(s) }}>preview</button>
          </details>
        ))}
        <h3 className="pg-h" style={{ marginTop: 16 }}>Examples</h3>
        {EXAMPLES.map((e) => (
          <button key={e.title} type="button" disabled={phase !== 'ready'} onClick={() => { setQ(e.sql); run(e.sql) }} style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 0, padding: '4px 0', color: 'var(--pg-win-fg)' }}>
            ▸ {e.title}
          </button>
        ))}
      </aside>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: 12, borderBottom: '1px solid var(--pg-border)' }}>
          <label htmlFor="pg-sql" className="pg-muted" style={{ fontSize: 11.5 }}>
            {phase === 'ready' ? `DuckDB ${version} running in your browser · live data loaded from my pipeline · ⌘/Ctrl+Enter runs` : phase === 'loading' ? 'Starting DuckDB in your browser (about 3 MB, once)…' : 'DuckDB could not start'}
          </label>
          <textarea
            id="pg-sql"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); if (phase === 'ready') run(q) } }}
            spellCheck={false}
            rows={8}
            className="pg-mono"
            style={{ display: 'block', width: '100%', resize: 'vertical', marginTop: 6, padding: 10, borderRadius: 8, border: '1px solid var(--pg-border)', background: 'var(--pg-term-bg)', color: 'var(--pg-term-fg)', fontSize: 13, lineHeight: 1.5 }}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8, flexWrap: 'wrap' }}>
            <button type="button" className="pg-btn" disabled={phase !== 'ready' || running} onClick={() => run(q)}>{running ? 'Running…' : '▶ Run'}</button>
            {chartable && <button type="button" className="pg-btn pg-ghost" onClick={() => setChart((c) => !c)}>{chart ? 'Table' : 'Chart'}</button>}
            {result && !explain && (
              <button type="button" className="pg-btn pg-ghost" onClick={() => { navigator.clipboard?.writeText(toCsv(result)).then(() => os.toast('Copied as CSV.')) }}>Copy CSV</button>
            )}
            <span className="pg-muted" style={{ fontSize: 12 }}>
              {result ? `${result.total.toLocaleString('en-IE')} row${result.total === 1 ? '' : 's'}${result.total > result.rows.length ? ` (showing ${result.rows.length})` : ''} · ${result.ms} ms` : ''}
            </span>
          </div>
        </div>
        <div style={{ flex: 1, overflow: 'auto' }} className="pg-selectable">
          {phase === 'error' && (
            <div style={{ padding: 14 }}>
              <p style={{ color: 'var(--pg-bad)', marginTop: 0 }}>DuckDB didn&apos;t load: {loadError}</p>
              <p className="pg-muted">It needs WebAssembly and access to cdn.jsdelivr.net. The Ops Console station shows the same live data without it.</p>
            </div>
          )}
          {error && <div role="alert" className="pg-mono" style={{ padding: 14, color: 'var(--pg-bad)', whiteSpace: 'pre-wrap' }}>{error}</div>}
          {result && explain && (
            <pre className="pg-mono" style={{ margin: 0, padding: 14, fontSize: 11.5, lineHeight: 1.35 }}>{result.rows.map((r) => String(r[result.columns.indexOf('explain_value')])).join('\n')}</pre>
          )}
          {result && !explain && chart && chartable && <div style={{ padding: 14 }}><Bars data={chartable} label="Query result as a bar chart" /></div>}
          {result && !explain && !(chart && chartable) && (
            <table className="pg-table">
              <thead><tr>{result.columns.map((c, i) => <th key={i} scope="col" className={result.types[i].match(/Int|Float|Decimal/) ? 'pg-num' : undefined}>{c}</th>)}</tr></thead>
              <tbody>
                {result.rows.map((r, i) => (
                  <tr key={i}>{r.map((v, j) => <td key={j} className={typeof v === 'number' ? 'pg-num' : ''}>{v === null ? <span className="pg-muted">NULL</span> : String(v)}</td>)}</tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
