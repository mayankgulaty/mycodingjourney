import type { AppId } from './types'

/**
 * The playground is drawn as a transit map. Coordinates are grid units; lines only run
 * horizontally, vertically or at 45 degrees, like a real schematic map.
 */
export type LineId = 'data' | 'product' | 'people'
export type LabelPos = 'n' | 's' | 'e' | 'w' | 'se' | 'sw' | 'ne' | 'nw'

export interface Station {
  id: AppId
  name: string
  sub: string
  x: number
  y: number
  label: LabelPos
}

export interface Line {
  id: LineId
  name: string
  blurb: string
  color: string
  points: [number, number][]
  stops: AppId[]
}

export const STATIONS: Record<AppId, Station> = {
  pipeline: { id: 'pipeline', name: 'Pipeline Panic', sub: 'game · run the DAG', x: 1, y: 2, label: 's' },
  oncall: { id: 'oncall', name: 'On-Call', sub: 'game · 3 a.m. incidents', x: 4, y: 2, label: 's' },
  terminal: { id: 'terminal', name: 'Terminal', sub: 'interchange · all lines', x: 8, y: 5, label: 'se' },
  sql: { id: 'sql', name: 'SQL Lab', sub: 'DuckDB on live data', x: 11, y: 5, label: 'n' },
  ops: { id: 'ops', name: 'Ops Console', sub: 'the live pipeline', x: 14, y: 7, label: 's' },
  faders: { id: 'faders', name: 'Faders', sub: 'how my radio app works', x: 8, y: 1, label: 'e' },
  projects: { id: 'projects', name: 'Projects', sub: 'apps + case studies', x: 8, y: 2.6, label: 'e' },
  blog: { id: 'blog', name: 'Writing', sub: 'blog posts', x: 3, y: 8, label: 's' },
  about: { id: 'about', name: 'About', sub: 'who runs this network', x: 2, y: 5, label: 's' },
  duck: { id: 'duck', name: 'Rubber Duck', sub: 'explain your bug', x: 5, y: 5, label: 's' },
  hire: { id: 'hire', name: 'Hire', sub: 'CV, contact, roles', x: 13, y: 3, label: 'n' },
}

export const LINES: Line[] = [
  {
    id: 'data',
    name: 'Data line',
    blurb: 'Pipelines, SQL and the things that break at 3 a.m.',
    color: 'var(--pg-line-data)',
    points: [[1, 2], [4, 2], [5, 2], [8, 5], [11, 5], [12, 5], [14, 7]],
    stops: ['pipeline', 'oncall', 'terminal', 'sql', 'ops'],
  },
  {
    id: 'product',
    name: 'Product line',
    blurb: 'Things I have shipped and written.',
    color: 'var(--pg-line-product)',
    points: [[8, 1], [8, 3], [8, 5], [8, 6], [6, 8], [3, 8]],
    stops: ['faders', 'projects', 'terminal', 'blog'],
  },
  {
    id: 'people',
    name: 'People line',
    blurb: 'Me, a duck, and how to hire me.',
    color: 'var(--pg-line-people)',
    points: [[2, 5], [5, 5], [8, 5], [10, 3], [13, 3]],
    stops: ['about', 'duck', 'terminal', 'hire'],
  },
]

export const linesOf = (id: AppId) => LINES.filter((l) => l.stops.includes(id))

/** Previous / next stop on the first line through a station (the interchange uses the line you came from). */
export function neighbours(id: AppId, via?: LineId): { line: Line; prev?: AppId; next?: AppId } | null {
  const line = (via && LINES.find((l) => l.id === via && l.stops.includes(id))) || linesOf(id)[0]
  if (!line) return null
  const i = line.stops.indexOf(id)
  return { line, prev: line.stops[i - 1], next: line.stops[i + 1] }
}

export const UNIT = 72
export const BOUNDS = { minX: 1, maxX: 14, minY: 1, maxY: 8 }
export const VIEW = {
  x: (BOUNDS.minX - 1.6) * UNIT,
  y: (BOUNDS.minY - 1.1) * UNIT,
  w: (BOUNDS.maxX - BOUNDS.minX + 3.2) * UNIT,
  h: (BOUNDS.maxY - BOUNDS.minY + 2.3) * UNIT,
}
