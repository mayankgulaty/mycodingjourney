'use client'

/**
 * DuckDB-WASM, loaded on demand (the JS glue is code-split; the wasm and worker come from jsDelivr).
 * Tables are filled from the live pipeline's CSV/JSON exports, so every query runs on real data,
 * inside the visitor's browser. Nothing here can touch the production database.
 */
import type { AsyncDuckDB, AsyncDuckDBConnection } from '@duckdb/duckdb-wasm'
import { API } from './live'
import { PROJECT_ROWS, SKILL_ROWS } from './data/content'

export interface TableInfo { name: string; rows: number; columns: { name: string; type: string }[]; note: string }
export interface QueryResult { columns: string[]; types: string[]; rows: unknown[][]; ms: number; total: number }

let ready: Promise<{ db: AsyncDuckDB; conn: AsyncDuckDBConnection; version: string }> | null = null

async function boot() {
  const duckdb = await import('@duckdb/duckdb-wasm')
  const bundle = await duckdb.selectBundle(duckdb.getJsDelivrBundles())
  const workerUrl = URL.createObjectURL(new Blob([`importScripts("${bundle.mainWorker!}");`], { type: 'text/javascript' }))
  const worker = new Worker(workerUrl)
  const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), worker)
  await db.instantiate(bundle.mainModule, bundle.pthreadWorker)
  URL.revokeObjectURL(workerUrl)
  const conn = await db.connect()
  const version = await db.getVersion()
  return { db, conn, version }
}

export function getDuck() {
  if (!ready) ready = boot().catch((e) => { ready = null; throw e })
  return ready
}

const TABLES: { name: string; src: string; schema: string; time: string; note: string }[] = [
  { name: 'fleet', src: '/v1/export/fleet.csv?days=14', schema: 'ts BIGINT, vehicles INTEGER, routes INTEGER, national INTEGER', time: 'ts', note: 'buses on Dublin roads, every 2 min (14 days)' },
  { name: 'delays', src: '/v1/export/delays.csv?days=14', schema: 'ts BIGINT, trips INTEGER, median_s INTEGER, p90_s INTEGER, on_time_pct DOUBLE, late5_pct DOUBLE, early_pct DOUBLE, cancelled INTEGER', time: 'ts', note: 'network delay, every 2 min (14 days)' },
  { name: 'route_delays', src: '/v1/export/route_delays.csv?days=3', schema: 'ts BIGINT, route VARCHAR, trips INTEGER, median_s INTEGER, p90_s INTEGER, on_time_pct DOUBLE', time: 'ts', note: 'delay per route, every 15 min (3 days)' },
  { name: 'runs', src: '/v1/export/runs.csv?days=3', schema: 'id BIGINT, job VARCHAR, started_at BIGINT, duration_ms INTEGER, status VARCHAR, rows_in INTEGER, rows_out INTEGER, feed_ts BIGINT, lag_s INTEGER, bytes INTEGER, error VARCHAR', time: 'started_at_ms', note: 'every pipeline run (3 days)' },
]

let loaded: Promise<TableInfo[]> | null = null

async function describe(conn: AsyncDuckDBConnection, name: string, note: string): Promise<TableInfo> {
  const cols = (await conn.query(`DESCRIBE ${name}`)).toArray().map((r) => ({ name: String(r.column_name), type: String(r.column_type) }))
  const n = Number((await conn.query(`SELECT count(*) AS n FROM ${name}`)).toArray()[0].n)
  return { name, rows: n, columns: cols, note }
}

export function loadTables(): Promise<TableInfo[]> {
  if (loaded) return loaded
  loaded = (async () => {
    const { db, conn } = await getDuck()
    const out: TableInfo[] = []
    for (const t of TABLES) {
      let text = ''
      try {
        const r = await fetch(`${API}${t.src}`)
        if (r.ok) text = await r.text()
      } catch { /* empty table */ }
      await conn.query(`CREATE OR REPLACE TABLE raw_${t.name} (${t.schema})`)
      if (text.trim().split('\n').length > 1) {
        await db.registerFileText(`${t.name}.csv`, text)
        await conn.query(`INSERT INTO raw_${t.name} SELECT * FROM read_csv_auto('${t.name}.csv', header = true)`)
      }
      const at = t.time === 'started_at_ms' ? 'to_timestamp(started_at / 1000)::TIMESTAMP' : 'to_timestamp(ts)::TIMESTAMP'
      await conn.query(`CREATE OR REPLACE TABLE ${t.name} AS SELECT ${at} AS at, * FROM raw_${t.name}`)
      await conn.query(`DROP TABLE raw_${t.name}`)
      out.push(await describe(conn, t.name, t.note))
    }
    // the latest vehicle positions
    let vehicles: unknown[] = []
    try {
      const r = await fetch(`${API}/v1/vehicles`)
      if (r.ok) vehicles = ((await r.json()) as { vehicles: unknown[] }).vehicles
    } catch { /* empty */ }
    await conn.query('CREATE OR REPLACE TABLE vehicles (route VARCHAR, lat DOUBLE, lon DOUBLE, bearing INTEGER, delay_s INTEGER)')
    if (vehicles.length) {
      await db.registerFileText('vehicles.json', JSON.stringify(vehicles))
      await conn.query("INSERT INTO vehicles SELECT route, lat, lon, bearing, delay_s FROM read_json_auto('vehicles.json')")
    }
    out.unshift(await describe(conn, 'vehicles', 'every bus in Dublin right now'))
    // a little about me
    await db.registerFileText('skills.json', JSON.stringify(SKILL_ROWS))
    await conn.query("CREATE OR REPLACE TABLE skills AS SELECT * FROM read_json_auto('skills.json')")
    await db.registerFileText('projects.json', JSON.stringify(PROJECT_ROWS))
    await conn.query("CREATE OR REPLACE TABLE projects AS SELECT * FROM read_json_auto('projects.json')")
    out.push(await describe(conn, 'projects', 'things I built'), await describe(conn, 'skills', 'my toolbox'))
    return out
  })().catch((e) => { loaded = null; throw e })
  return loaded
}

function cell(v: unknown, type: string): unknown {
  if (v === null || v === undefined) return null
  if (typeof v === 'bigint') return Number(v)
  if (type.startsWith('Timestamp') || type.startsWith('Date')) {
    const d = new Date(typeof v === 'number' ? v : Number(v))
    return isNaN(d.getTime()) ? String(v) : d.toISOString().replace('T', ' ').replace(/\.000Z$|Z$/, '')
  }
  if (typeof v === 'number') return Number.isInteger(v) ? v : Math.round(v * 1000) / 1000
  if (typeof v === 'object') return JSON.stringify(v, (_k, x) => (typeof x === 'bigint' ? Number(x) : x))
  return v
}

export async function runQuery(sql: string, maxRows = 1000): Promise<QueryResult> {
  const { conn } = await getDuck()
  const t0 = performance.now()
  const table = await conn.query(sql)
  const ms = Math.round((performance.now() - t0) * 10) / 10
  const fields = table.schema.fields
  const types = fields.map((f) => String(f.type))
  const rows: unknown[][] = []
  const total = table.numRows
  for (let i = 0; i < Math.min(total, maxRows); i++) {
    const r = table.get(i)
    rows.push(fields.map((f, j) => cell(r?.[f.name], types[j])))
  }
  return { columns: fields.map((f) => f.name), types, rows, ms, total }
}
