/**
 * Read side of the live Dublin bus pipeline (the `mcj-transit` Worker in /pipeline).
 * Server code calls the Worker directly; browser code goes through /api/transit/*
 * so it stays same-origin.
 */
import { readEnv } from './env'

export const TRANSIT_DEFAULT_URL = 'https://mcj-transit.mayankgulaty.workers.dev'
export const transitBase = () => readEnv('TRANSIT_API_URL') ?? TRANSIT_DEFAULT_URL

export interface FleetRow { ts: number; vehicles: number; routes: number; national?: number }
export interface DelayRow {
  ts: number
  trips: number
  median_s: number | null
  p90_s: number | null
  on_time_pct: number | null
  late5_pct: number | null
  early_pct?: number | null
  cancelled: number
}
export interface RunRow {
  id: number
  job: string
  started_at: number
  duration_ms: number
  status: 'ok' | 'warn' | 'fail' | 'throttled'
  rows_in?: number | null
  rows_out?: number | null
  feed_ts?: number | null
  lag_s?: number | null
  bytes?: number | null
  checks?: { name: string; ok: boolean; detail: string }[]
  error: string | null
}
export interface Health {
  ts: number
  runs_24h: number
  by_status_24h: Record<string, number>
  success_pct_24h: number
  first_run_at: number | null
  total_runs: number
  jobs: { job: string; avg_ms: number; max_ms: number }[]
}
export interface Live {
  now: number
  fleet: FleetRow | null
  delays: DelayRow | null
  last_run: RunRow | null
  health: Health | null
}
export interface Vehicle { route: string; lat: number; lon: number; bearing: number | null; delay_s: number | null }
export interface RouteStat { route: string; trips: number; median_s: number | null; p90_s: number | null; on_time_pct: number }

/** Server-side fetch with ISR caching. Returns null when the pipeline can't be reached. */
export async function getLive(revalidate = 60): Promise<Live | null> {
  try {
    const res = await fetch(`${transitBase()}/v1/live`, { next: { revalidate } })
    if (!res.ok) return null
    return (await res.json()) as Live
  } catch {
    return null
  }
}

export const minutes = (s: number | null | undefined) => (s === null || s === undefined ? null : Math.round((s / 60) * 10) / 10)

export function signedMinutes(s: number | null | undefined): string {
  const m = minutes(s)
  if (m === null) return '–'
  if (Math.abs(m) < 0.05) return '0 min'
  return `${m > 0 ? '+' : '−'}${Math.abs(m).toFixed(1)} min`
}

export function ago(fromS: number, nowS = Math.floor(Date.now() / 1000)): string {
  const d = Math.max(0, nowS - fromS)
  if (d < 90) return `${d}s ago`
  if (d < 5400) return `${Math.round(d / 60)} min ago`
  return `${Math.round(d / 3600)} h ago`
}
