'use client'

import { useEffect, useState } from 'react'
import type { Live, RunRow, Vehicle, RouteStat, FleetRow, DelayRow } from '@/lib/transit'

export const API = '/api/transit'

export async function getJson<T>(path: string): Promise<T> {
  const r = await fetch(`${API}${path}`)
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`)
  return (await r.json()) as T
}

/** Polls a pipeline endpoint. Keeps the last good value when a poll fails. */
export function usePoll<T>(path: string, everyMs: number): { data: T | null; error: string | null; at: number } {
  const [state, setState] = useState<{ data: T | null; error: string | null; at: number }>({ data: null, error: null, at: 0 })
  useEffect(() => {
    let alive = true
    const load = () =>
      getJson<T>(path)
        .then((data) => alive && setState({ data, error: null, at: Date.now() }))
        .catch((e: Error) => alive && setState((s) => ({ ...s, error: e.message })))
    load()
    const id = window.setInterval(load, everyMs)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [path, everyMs])
  return state
}

export const useLive = () => usePoll<Live>('/v1/live', 30_000)
export const useRuns = (limit = 60) => usePoll<{ runs: RunRow[] }>(`/v1/runs?limit=${limit}`, 20_000)
export const useVehicles = () => usePoll<{ ts: number | null; delays_ts: number | null; vehicles: Vehicle[] }>('/v1/vehicles', 30_000)
export const useRoutes = () => usePoll<{ ts: number | null; routes: RouteStat[] }>('/v1/routes', 60_000)
export const useSeries = (hours = 24) => usePoll<{ hours: number; fleet: FleetRow[]; delays: DelayRow[] }>(`/v1/series?hours=${hours}`, 120_000)
