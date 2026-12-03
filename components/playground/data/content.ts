import type { Row } from './dublin'
import { SHIPPED } from '@/lib/profile'

export interface ProjectInfo {
  id: string
  name: string
  icon: string
  kind: string
  tagline: string
  details: string[]
  stack: string[]
  links: { label: string; href: string }[]
}

// Only real projects, from the same facts the main site uses (lib/profile.ts).
const ICONS: Record<string, string> = { faders: '📻', quarry: '⛏️', voicestudio: '🎙️' }

export const PROJECTS: ProjectInfo[] = [
  {
    id: 'live-pipeline',
    name: 'Live transit pipeline',
    icon: '🚌',
    kind: 'data engineering · live',
    tagline: 'A production pipeline running behind this site',
    details: [
      "Every minute a Cloudflare Worker pulls Transport for Ireland's GTFS-Realtime feed, decodes the protobuf with a hand-written decoder, runs data-quality checks and loads D1.",
      'Every run is recorded, so the Ops Console station shows real run history, freshness and failed checks.',
    ],
    stack: ['Cloudflare Workers', 'D1 / SQLite', 'Protobuf', 'TypeScript'],
    links: [
      { label: 'Case study', href: '/projects/case-studies/live-transit-pipeline' },
      { label: 'Ops console', href: '/playground?open=ops' },
    ],
  },
  ...SHIPPED.map((a) => ({
    id: a.id,
    name: a.name,
    icon: ICONS[a.id] ?? '📦',
    kind: a.kind,
    tagline: a.tagline,
    details: a.points,
    stack: a.stack,
    links: a.links,
  })),
  {
    id: 'dublin-bus',
    name: 'Dublin Bus Pipeline (v1)',
    icon: '🗺️',
    kind: 'data engineering',
    tagline: 'The first, Python version of the transit pipeline',
    details: [
      "Collects real-time bus positions and delays from Transport for Ireland's GTFS-Realtime API into SQLite, computes delay analytics, with a Streamlit dashboard on top.",
    ],
    stack: ['Python', 'GTFS-Realtime', 'SQLite', 'Streamlit'],
    links: [{ label: 'Case study', href: '/projects/case-studies/dublin-bus-pipeline' }],
  },
]

export const SKILLS = [
  'Python', 'SQL', 'Apache Spark', 'Snowflake', 'AWS', 'Airflow', 'Data modelling', 'Data quality', 'TypeScript', 'React / Next.js', 'Swift / SwiftUI', 'Cloudflare Workers',
]

export const FORTUNES = [
  'There are only two hard things in data engineering: cache invalidation, naming things, and exactly-once delivery.',
  "A SQL query walks into a bar, sees two tables and asks: 'Mind if I join you?'",
  'It works on my machine. It also works in prod. Nobody knows why.',
  'The pipeline is green. Be suspicious.',
  "Data quality is like oxygen: nobody notices it until it's missing.",
  "SELECT * FROM life WHERE bugs = 0; -- 0 rows returned.",
  'Idempotency: doing the same thing twice and still being right. Also a good marriage.',
  "Backfills are just time travel with a bigger cloud bill.",
  "There's no such thing as 'just a quick schema change'.",
  'NULL is not zero, not empty, and certainly not your friend.',
  "'We'll fix it in the next sprint' is the 'thoughts and prayers' of tech debt.",
  'A data lake without governance is a data swamp with a nice logo.',
  'Late-arriving data is just data with a different sense of time.',
  'Eventually consistent, eventually correct, eventually promoted.',
  'Friends do not let friends parse CSV by hand.',
  'It was DNS. It is always DNS. Except when it is timezones.',
  'You can tell a senior engineer by how many things they refuse to build.',
  'Premature optimisation is the root of all evil. Premature abstraction is its cousin.',
]

export const PROJECT_ROWS: Row[] = PROJECTS.map((p) => ({ name: p.name, kind: p.kind, stack: p.stack.join(', ') }))

export const SKILL_ROWS: Row[] = SKILLS.map((s, i) => ({ id: i + 1, skill: s }))
