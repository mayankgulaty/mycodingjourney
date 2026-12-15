/**
 * mcj-transit: a small, real data pipeline behind mycodingjourney.com.
 *
 * Every minute a Cron Trigger runs one job:
 *   even minutes  -> vehicles      (where every bus is)
 *   odd minutes   -> trip_updates  (how late every trip is)
 * The TFI feed allows about one request a minute per key, so the two feeds take turns.
 *
 * Each run: extract (protobuf) -> validate (data-quality checks) -> transform -> load (D1),
 * and every run is recorded in `runs`, so the site can show real run history,
 * freshness and failed checks. A small read-only JSON/CSV API serves the site.
 */
import { decodeTripUpdates, decodeVehicles, routeName, standardRouteId, type TripUpdateRow, type VehicleRow } from './gtfsrt'
// Expected feed volume for each Dublin hour, learned from history by metadata/tools/expected_volume.py.
import expected from '../metadata/expected_volume.json'

export interface Env {
  DB: D1Database
  TFI_API_KEY: string
}

const FEED = 'https://api.nationaltransport.ie/gtfsr/v2'
// Greater Dublin, roughly Swords to Bray, Maynooth to Howth.
const DUBLIN = { latMin: 53.2, latMax: 53.62, lonMin: -6.65, lonMax: -5.95 }
const IRELAND = { latMin: 51.3, latMax: 55.5, lonMin: -10.8, lonMax: -5.3 }
const MAX_ABS_DELAY_S = 2 * 3600

const dublinHour = (ms: number) => Number(new Intl.DateTimeFormat('en-IE', { timeZone: 'Europe/Dublin', hour: 'numeric', hourCycle: 'h23' }).format(ms)) % 24
/** Lower bound on rows for this hour of the Dublin day; service is far smaller at night than at noon. */
const minRows = (job: 'vehicles' | 'trip_updates', ms: number) => expected.min_rows[job][dublinHour(ms)]

interface Check {
  name: string
  ok: boolean
  detail: string
}
interface RunRecord {
  job: string
  started_at: number
  duration_ms: number
  status: 'ok' | 'warn' | 'fail' | 'throttled'
  rows_in: number | null
  rows_out: number | null
  feed_ts: number | null
  lag_s: number | null
  bytes: number | null
  checks: Check[]
  error: string | null
}

class Throttled extends Error {}

async function fetchFeed(env: Env, path: string): Promise<Uint8Array> {
  const res = await fetch(`${FEED}/${path}`, { headers: { 'x-api-key': env.TFI_API_KEY, accept: 'application/x-protobuf' } })
  if (res.status === 429) throw new Throttled('feed rate limit (429)')
  if (!res.ok) throw new Error(`feed returned HTTP ${res.status}`)
  return new Uint8Array(await res.arrayBuffer())
}

const pct = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : 0)
function quantile(sorted: number[], q: number): number | null {
  if (!sorted.length) return null
  const i = Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))))
  return sorted[i]
}
const inBox = (b: typeof DUBLIN, lat: number, lon: number) => lat >= b.latMin && lat <= b.latMax && lon >= b.lonMin && lon <= b.lonMax
const r5 = (x: number) => Math.round(x * 1e5) / 1e5

// ---------------------------------------------------------------- vehicles job

interface VehiclesSnapshot {
  ts: number
  /** [route, lat, lon, bearing, tripId] */
  v: [string, number, number, number | null, string][]
}

async function runVehicles(env: Env, run: RunRecord) {
  const buf = await fetchFeed(env, 'Vehicles')
  run.bytes = buf.length
  const { header, rows } = decodeVehicles(buf)
  const nowS = Math.floor(Date.now() / 1000)
  run.feed_ts = header.timestamp
  run.lag_s = header.timestamp ? nowS - header.timestamp : null
  run.rows_in = rows.length

  const ids = new Set<string>()
  let dupes = 0
  let badCoords = 0
  let withTrip = 0
  let stale = 0
  let oddIds = 0
  const dublin: VehicleRow[] = []
  for (const v of rows) {
    const id = v.vehicleId || v.entityId
    if (ids.has(id)) dupes++
    ids.add(id)
    const valid = Number.isFinite(v.lat) && Number.isFinite(v.lon) && inBox(IRELAND, v.lat, v.lon)
    if (!valid) badCoords++
    if (v.trip?.tripId) withTrip++
    if (v.trip?.routeId && !standardRouteId(v.trip.routeId)) oddIds++
    const old = header.timestamp && v.timestamp && header.timestamp - v.timestamp > 600
    if (old) stale++
    if (valid && !old && v.trip?.tripId && inBox(DUBLIN, v.lat, v.lon)) dublin.push(v)
  }

  run.checks = [
    { name: 'feed_fresh', ok: run.lag_s !== null && run.lag_s < 180, detail: `feed is ${run.lag_s ?? '?'} s old (limit 180 s)` },
    {
      name: 'row_count_in_range',
      ok: rows.length >= minRows('vehicles', run.started_at) && rows.length <= 4000,
      detail: `${rows.length} vehicles nationwide (expected ${minRows('vehicles', run.started_at)} to 4,000 at ${dublinHour(run.started_at)}:00)`,
    },
    { name: 'coordinates_valid', ok: badCoords <= rows.length * 0.02, detail: `${badCoords} positions outside Ireland or missing` },
    { name: 'unique_vehicle_ids', ok: dupes === 0, detail: `${dupes} duplicate vehicle ids` },
    { name: 'trip_attached', ok: withTrip >= rows.length * 0.7, detail: `${pct(withTrip, rows.length)}% of vehicles carry a trip` },
    { name: 'route_id_format', ok: oddIds <= rows.length * 0.05, detail: `${oddIds} route ids not in the usual agency_route_variant shape (normalised)` },
    { name: 'positions_recent', ok: stale <= rows.length * 0.25, detail: `${stale} positions older than 10 min (dropped)` },
  ]

  const snap: VehiclesSnapshot = {
    ts: header.timestamp,
    v: dublin.map((v) => [routeName(v.trip!.routeId), r5(v.lat), r5(v.lon), v.bearing === null ? null : Math.round(v.bearing), v.trip!.tripId]),
  }
  const routes = new Set(snap.v.map((x) => x[0]))
  run.rows_out = dublin.length

  await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO fleet (ts, vehicles, routes, national) VALUES (?, ?, ?, ?)').bind(header.timestamp, dublin.length, routes.size, rows.length),
    env.DB.prepare('INSERT OR REPLACE INTO snapshots (key, ts, body) VALUES (?, ?, ?)').bind('vehicles', header.timestamp, JSON.stringify(snap)),
  ])
}

// ---------------------------------------------------------------- trip updates job

interface RouteStat {
  route: string
  trips: number
  median_s: number | null
  p90_s: number | null
  on_time_pct: number
}

function stats(delays: number[]) {
  const s = [...delays].sort((a, b) => a - b)
  const onTime = s.filter((d) => d >= -60 && d <= 300).length
  return {
    n: s.length,
    median: quantile(s, 0.5),
    p90: quantile(s, 0.9),
    // With no buses measured the answer is unknown, not 0%: store NULL so charts and averages skip it.
    onTimePct: s.length ? pct(onTime, s.length) : null,
    late5Pct: s.length ? pct(s.filter((d) => d > 300).length, s.length) : null,
    earlyPct: s.length ? pct(s.filter((d) => d < -60).length, s.length) : null,
  }
}

async function runTripUpdates(env: Env, run: RunRecord, nowMs: number) {
  const snapRow = await env.DB.prepare("SELECT body FROM snapshots WHERE key = 'vehicles'").first<{ body: string }>()
  const buf = await fetchFeed(env, 'TripUpdates')
  run.bytes = buf.length
  const { header, rows } = decodeTripUpdates(buf)
  const nowS = Math.floor(nowMs / 1000)
  run.feed_ts = header.timestamp
  run.lag_s = header.timestamp ? nowS - header.timestamp : null
  run.rows_in = rows.length

  const onRoad = new Map<string, string>() // tripId -> route name, for Dublin buses on the road
  if (snapRow) for (const v of (JSON.parse(snapRow.body) as VehiclesSnapshot).v) onRoad.set(v[4], v[0])

  const seen = new Set<string>()
  let dupes = 0
  let outliers = 0
  let cancelled = 0
  let unkeyed = 0
  const matched: { trip: TripUpdateRow; route: string; delay: number }[] = []
  for (const r of rows) {
    // ADDED trips (extra services; a deprecated GTFS-RT value) arrive with no trip id in this feed, so they cannot be duplicates.
    // A trip id can run on two service dates around midnight, so the key is trip + date.
    if (!r.trip.tripId) {
      unkeyed++
    } else {
      const key = `${r.trip.tripId}|${r.trip.startDate}`
      if (seen.has(key)) dupes++
      seen.add(key)
    }
    if (r.trip.rel === 3) {
      cancelled++
      continue
    }
    if (r.delay === null) continue
    if (Math.abs(r.delay) > MAX_ABS_DELAY_S) {
      outliers++
      continue
    }
    const route = onRoad.get(r.trip.tripId)
    if (route) matched.push({ trip: r, route, delay: r.delay })
  }

  run.checks = [
    { name: 'feed_fresh', ok: run.lag_s !== null && run.lag_s < 180, detail: `feed is ${run.lag_s ?? '?'} s old (limit 180 s)` },
    {
      name: 'row_count_in_range',
      ok: rows.length >= minRows('trip_updates', nowMs) && rows.length <= 12000,
      detail: `${rows.length} trip updates (expected ${minRows('trip_updates', nowMs)} to 12,000 at ${dublinHour(nowMs)}:00)`,
    },
    { name: 'delay_outliers', ok: outliers <= rows.length * 0.05, detail: `${outliers} delays beyond ±2 h (excluded)` },
    { name: 'unique_trip_ids', ok: dupes === 0, detail: `${dupes} repeated (trip id, service date) pairs; ${unkeyed} added trips without an id` },
    {
      name: 'join_to_vehicles',
      // With no Dublin buses on the road (a quiet night) there is nothing to join, which is not a failure.
      ok: onRoad.size === 0 ? !!snapRow : matched.length >= onRoad.size * 0.5,
      detail: onRoad.size === 0 ? 'no Dublin buses on the road to match' : `${matched.length} of ${onRoad.size} Dublin buses matched to a trip update`,
    },
  ]

  const net = stats(matched.map((m) => m.delay))
  const byRoute = new Map<string, number[]>()
  for (const m of matched) {
    const a = byRoute.get(m.route)
    if (a) a.push(m.delay)
    else byRoute.set(m.route, [m.delay])
  }
  const routeStats: RouteStat[] = [...byRoute.entries()]
    .map(([route, d]) => {
      const s = stats(d)
      // Every route here has at least one matched bus, so its percentage is always measured.
      return { route, trips: s.n, median_s: s.median, p90_s: s.p90, on_time_pct: s.onTimePct ?? 0 }
    })
    .sort((a, b) => b.trips - a.trips || a.route.localeCompare(b.route, 'en', { numeric: true }))
  const tripDelay: Record<string, number> = {}
  for (const m of matched) tripDelay[m.trip.trip.tripId] = m.delay
  run.rows_out = matched.length

  const ts = header.timestamp
  const stmts = [
    env.DB.prepare('INSERT OR IGNORE INTO delays (ts, trips, median_s, p90_s, on_time_pct, late5_pct, early_pct, cancelled) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(
      ts, net.n, net.median, net.p90, net.onTimePct, net.late5Pct, net.earlyPct, cancelled,
    ),
    env.DB.prepare('INSERT OR REPLACE INTO snapshots (key, ts, body) VALUES (?, ?, ?)').bind('routes', ts, JSON.stringify({ ts, routes: routeStats })),
    env.DB.prepare('INSERT OR REPLACE INTO snapshots (key, ts, body) VALUES (?, ?, ?)').bind('trip_delay', ts, JSON.stringify({ ts, d: tripDelay })),
  ]
  // per-route history: once per 15-minute bucket (the first trip_updates run in the bucket)
  if (Math.floor(nowMs / 900_000) !== Math.floor((nowMs - 120_000) / 900_000)) {
    const bucket = Math.floor(nowMs / 900_000) * 900
    for (const r of routeStats) {
      stmts.push(
        env.DB.prepare('INSERT OR IGNORE INTO route_delays (ts, route, trips, median_s, p90_s, on_time_pct) VALUES (?, ?, ?, ?, ?, ?)').bind(
          bucket, r.route, r.trips, r.median_s, r.p90_s, r.on_time_pct,
        ),
      )
    }
  }
  await env.DB.batch(stmts)
}

// ---------------------------------------------------------------- health + maintenance

async function refreshHealth(env: Env, nowMs: number) {
  const since = nowMs - 24 * 3600_000
  const [byStatus, first, avg] = await env.DB.batch([
    env.DB.prepare('SELECT status, COUNT(*) AS n FROM runs WHERE started_at > ? GROUP BY status').bind(since),
    env.DB.prepare('SELECT MIN(started_at) AS first, COUNT(*) AS total FROM runs'),
    env.DB.prepare('SELECT job, ROUND(AVG(duration_ms)) AS avg_ms, MAX(duration_ms) AS max_ms FROM runs WHERE started_at > ? AND status != ? GROUP BY job').bind(since, 'throttled'),
  ])
  const counts: Record<string, number> = {}
  for (const r of byStatus.results as { status: string; n: number }[]) counts[r.status] = r.n
  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  const f = (first.results[0] ?? {}) as { first: number | null; total: number }
  const body = {
    ts: Math.floor(nowMs / 1000),
    runs_24h: total,
    by_status_24h: counts,
    success_pct_24h: pct((counts.ok ?? 0) + (counts.warn ?? 0), total),
    first_run_at: f.first,
    total_runs: f.total,
    jobs: avg.results,
  }
  await env.DB.prepare('INSERT OR REPLACE INTO snapshots (key, ts, body) VALUES (?, ?, ?)').bind('health', body.ts, JSON.stringify(body)).run()
}

async function maintenance(env: Env, nowMs: number, run: RunRecord) {
  const s = Math.floor(nowMs / 1000)
  const res = await env.DB.batch([
    env.DB.prepare('DELETE FROM runs WHERE started_at < ?').bind(nowMs - 14 * 86400_000),
    env.DB.prepare('DELETE FROM route_delays WHERE ts < ?').bind(s - 30 * 86400),
    env.DB.prepare('DELETE FROM fleet WHERE ts < ?').bind(s - 90 * 86400),
    env.DB.prepare('DELETE FROM delays WHERE ts < ?').bind(s - 90 * 86400),
  ])
  const removed = res.reduce((a, r) => a + (r.meta.changes ?? 0), 0)
  run.rows_in = removed
  run.rows_out = 0
  run.checks = [{ name: 'retention', ok: true, detail: `removed ${removed} rows past retention (runs 14 d, routes 30 d, series 90 d)` }]
}

async function record(env: Env, run: RunRecord) {
  if (run.status !== 'fail' && run.status !== 'throttled') run.status = run.checks.every((c) => c.ok) ? 'ok' : 'warn'
  console.log(JSON.stringify({ msg: 'run', ...run }))
  await env.DB.prepare(
    'INSERT INTO runs (job, started_at, duration_ms, status, rows_in, rows_out, feed_ts, lag_s, bytes, checks, error) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  )
    .bind(run.job, run.started_at, run.duration_ms, run.status, run.rows_in, run.rows_out, run.feed_ts, run.lag_s, run.bytes, JSON.stringify(run.checks), run.error)
    .run()
}

async function runJob(env: Env, job: string, nowMs: number) {
  const run: RunRecord = { job, started_at: nowMs, duration_ms: 0, status: 'ok', rows_in: null, rows_out: null, feed_ts: null, lag_s: null, bytes: null, checks: [], error: null }
  const t0 = Date.now()
  try {
    if (job === 'vehicles') await runVehicles(env, run)
    else if (job === 'trip_updates') await runTripUpdates(env, run, nowMs)
    else await maintenance(env, nowMs, run)
  } catch (e) {
    run.status = e instanceof Throttled ? 'throttled' : 'fail'
    run.error = e instanceof Error ? e.message : String(e)
  }
  run.duration_ms = Date.now() - t0
  await record(env, run)
}

async function scheduled(env: Env, when: number) {
  const d = new Date(when)
  const minute = d.getUTCMinutes()
  await runJob(env, minute % 2 === 0 ? 'vehicles' : 'trip_updates', when)
  if (d.getUTCHours() === 3 && minute === 7) await runJob(env, 'maintenance', when)
  if (minute % 10 === 0) await refreshHealth(env, when)
}

// ---------------------------------------------------------------- read API

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
}
const memo = new Map<string, { exp: number; res: { body: string; type: string } }>()

async function cached(key: string, ttlMs: number, make: () => Promise<{ body: string; type: string }>) {
  const hit = memo.get(key)
  if (hit && hit.exp > Date.now()) return hit.res
  const res = await make()
  memo.set(key, { exp: Date.now() + ttlMs, res })
  if (memo.size > 64) memo.delete(memo.keys().next().value!)
  return res
}

function json(data: unknown) {
  return { body: JSON.stringify(data), type: 'application/json; charset=utf-8' }
}

function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return ''
  const cols = Object.keys(rows[0])
  const esc = (v: unknown) => {
    if (v === null || v === undefined) return ''
    const s = String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n') + '\n'
}

async function snapshot<T>(env: Env, key: string): Promise<T | null> {
  const r = await env.DB.prepare('SELECT body FROM snapshots WHERE key = ?').bind(key).first<{ body: string }>()
  return r ? (JSON.parse(r.body) as T) : null
}

const EXPORTS: Record<string, { sql: string; maxDays: number; ms: boolean }> = {
  fleet: { sql: 'SELECT ts, vehicles, routes, national FROM fleet WHERE ts > ? ORDER BY ts', maxDays: 14, ms: false },
  delays: { sql: 'SELECT ts, trips, median_s, p90_s, on_time_pct, late5_pct, early_pct, cancelled FROM delays WHERE ts > ? ORDER BY ts', maxDays: 14, ms: false },
  route_delays: { sql: 'SELECT ts, route, trips, median_s, p90_s, on_time_pct FROM route_delays WHERE ts > ? ORDER BY ts, route', maxDays: 3, ms: false },
  runs: { sql: 'SELECT id, job, started_at, duration_ms, status, rows_in, rows_out, feed_ts, lag_s, bytes, error FROM runs WHERE started_at > ? ORDER BY id', maxDays: 3, ms: true },
}

async function handle(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url)
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS })
  if (req.method !== 'GET') return new Response('method not allowed', { status: 405, headers: CORS })
  const p = url.pathname
  const now = Date.now()
  let out: { body: string; type: string } | null = null
  let maxAge = 30

  if (p === '/' || p === '/v1') {
    out = json({
      name: 'mcj-transit',
      about: 'Live Dublin bus pipeline behind mycodingjourney.com. Source: TFI GTFS-Realtime (Transport for Ireland).',
      endpoints: ['/v1/live', '/v1/vehicles', '/v1/routes', '/v1/runs?limit=50', '/v1/series?hours=24', '/v1/export/{fleet|delays|route_delays|runs}.csv?days=1'],
    })
    maxAge = 3600
  } else if (p === '/v1/live') {
    out = await cached('live', 20_000, async () => {
      const [fleet, delays, last, health] = await Promise.all([
        env.DB.prepare('SELECT * FROM fleet ORDER BY ts DESC LIMIT 1').first(),
        env.DB.prepare('SELECT * FROM delays ORDER BY ts DESC LIMIT 1').first(),
        env.DB.prepare('SELECT id, job, started_at, duration_ms, status, error FROM runs ORDER BY id DESC LIMIT 1').first(),
        snapshot(env, 'health'),
      ])
      return json({ now: Math.floor(Date.now() / 1000), fleet, delays, last_run: last, health })
    })
  } else if (p === '/v1/vehicles') {
    out = await cached('vehicles', 20_000, async () => {
      const [v, d] = await Promise.all([snapshot<VehiclesSnapshot>(env, 'vehicles'), snapshot<{ ts: number; d: Record<string, number> }>(env, 'trip_delay')])
      if (!v) return json({ ts: null, vehicles: [] })
      return json({ ts: v.ts, delays_ts: d?.ts ?? null, vehicles: v.v.map(([route, lat, lon, bearing, trip]) => ({ route, lat, lon, bearing, delay_s: d?.d[trip] ?? null })) })
    })
  } else if (p === '/v1/routes') {
    out = await cached('routes', 20_000, async () => json((await snapshot(env, 'routes')) ?? { ts: null, routes: [] }))
  } else if (p === '/v1/runs') {
    const limit = Math.min(200, Math.max(1, Number(url.searchParams.get('limit')) || 50))
    out = await cached(`runs:${limit}`, 15_000, async () => {
      const r = await env.DB.prepare('SELECT * FROM runs ORDER BY id DESC LIMIT ?').bind(limit).all()
      return json({ runs: r.results.map((x) => ({ ...x, checks: x.checks ? JSON.parse(x.checks as string) : [] })) })
    })
    maxAge = 15
  } else if (p === '/v1/series') {
    const hours = Math.min(72, Math.max(1, Number(url.searchParams.get('hours')) || 24))
    out = await cached(`series:${hours}`, 60_000, async () => {
      const since = Math.floor(Date.now() / 1000) - hours * 3600
      const [f, d] = await env.DB.batch([
        env.DB.prepare('SELECT ts, vehicles, routes FROM fleet WHERE ts > ? ORDER BY ts').bind(since),
        env.DB.prepare('SELECT ts, trips, median_s, p90_s, on_time_pct, late5_pct, cancelled FROM delays WHERE ts > ? ORDER BY ts').bind(since),
      ])
      return json({ hours, fleet: f.results, delays: d.results })
    })
    maxAge = 60
  } else {
    const m = p.match(/^\/v1\/export\/([a-z_]+)\.csv$/)
    const spec = m && EXPORTS[m[1]]
    if (spec) {
      const days = Math.min(spec.maxDays, Math.max(1, Number(url.searchParams.get('days')) || 1))
      out = await cached(`csv:${m![1]}:${days}`, 300_000, async () => {
        const since = spec.ms ? Date.now() - days * 86400_000 : Math.floor(Date.now() / 1000) - days * 86400
        const r = await env.DB.prepare(spec.sql).bind(since).all()
        return { body: toCsv(r.results), type: 'text/csv; charset=utf-8' }
      })
      maxAge = 300
    }
  }

  if (!out) return new Response(JSON.stringify({ error: 'not found' }), { status: 404, headers: { ...CORS, 'content-type': 'application/json' } })
  return new Response(out.body, { headers: { ...CORS, 'content-type': out.type, 'cache-control': `public, max-age=${maxAge}`, 'x-generated-at': String(now) } })
}

export default {
  async scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(scheduled(env, controller.scheduledTime))
  },
  async fetch(req: Request, env: Env): Promise<Response> {
    try {
      return await handle(req, env)
    } catch (e) {
      console.error(e)
      return new Response(JSON.stringify({ error: 'internal error' }), { status: 500, headers: { ...CORS, 'content-type': 'application/json' } })
    }
  },
} satisfies ExportedHandler<Env>
