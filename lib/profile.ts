/**
 * One source of truth for the facts the site states about Mayank.
 * Home, About, Hire and the playground all read from here.
 * Keep it factual: nothing here should be a claim that can't be backed up in an interview.
 */

export interface Role {
  title: string
  company: string
  place: string
  start: string
  end: string | null
  summary: string
}

export const EXPERIENCE: Role[] = [
  {
    title: 'Assistant Vice President, Data Engineer',
    company: 'Citi',
    place: 'Dublin',
    start: '2022-01',
    end: null,
    summary: 'Leading the migration of a legacy data warehouse to AWS and Snowflake: ETL orchestration, data modelling and data governance for a global bank.',
  },
  {
    title: 'Apps Dev Intermediate Programmer Analyst',
    company: 'Citi',
    place: 'Dublin',
    start: '2021-02',
    end: '2022-01',
    summary: 'Brought cloud technologies into existing platforms and led cross-functional development work.',
  },
  {
    title: 'Apps Dev Programmer Analyst',
    company: 'Citi',
    place: 'Dublin',
    start: '2017-01',
    end: '2021-02',
    summary: 'Built and maintained core applications, refactored codebases for performance and resolved production issues.',
  },
  {
    title: 'Junior Associate, Technology',
    company: 'Nagarro',
    place: 'Gurugram',
    start: '2015-08',
    end: '2015-11',
    summary: 'Troubleshooting on enterprise projects and rapid prototyping.',
  },
]

export const YEARS_AT_CITI = Math.floor((Date.UTC(2026, 11, 1) - Date.UTC(2017, 0, 1)) / (365.25 * 86400_000))

export interface ShippedApp {
  id: string
  name: string
  kind: string
  tagline: string
  points: string[]
  stack: string[]
  links: { label: string; href: string }[]
  icon?: string
  shots?: { src: string; alt: string }[]
}

export const SHIPPED: ShippedApp[] = [
  {
    id: 'faders',
    name: 'Faders',
    kind: 'Live radio app · App Store',
    tagline: '50,000+ live radio stations on iPhone, iPad, Mac, Apple Watch, CarPlay, Apple TV and Apple Vision Pro.',
    points: [
      'Designed, built and shipped solo: one codebase for every Apple platform it runs on.',
      'Finds the song on air from the stream itself, from station data feeds, or by recognising the audio, then adds artwork and synced lyrics.',
      'Its own audio engine matches loudness across stations, so switching never blasts your ears.',
      'No account and no ads. One optional purchase unlocks Faders Plus.',
    ],
    stack: ['Swift', 'SwiftUI', 'AVAudioEngine', 'CarPlay', 'watchOS', 'tvOS', 'StoreKit 2', 'CloudKit'],
    links: [
      { label: 'App Store', href: 'https://apps.apple.com/app/id6825091695' },
      { label: 'faders.app', href: 'https://faders.app' },
    ],
    icon: '/work/faders-icon.png',
    shots: [
      { src: '/work/faders-listen.webp', alt: 'Faders Listen screen with moods and saved stations' },
      { src: '/work/faders-player.webp', alt: 'Faders player showing the song on air with artwork' },
    ],
  },
  {
    id: 'labnest',
    name: 'Labnest',
    kind: 'iPhone, iPad and Apple Watch app · App Store',
    tagline: 'A dashboard for people who run their own home server: see what needs attention and control it from your phone.',
    points: [
      'Connects to 60 kinds of self-hosted service, talking straight to each one, with no Labnest server or account.',
      'Widgets, Live Activities, an Apple Watch app and sharing with people at home. One optional purchase unlocks Labnest Pro.',
      'Labnest downloads nothing itself: it only manages services you run, and is not affiliated with them.',
    ],
    stack: ['Swift', 'SwiftUI', 'WidgetKit', 'watchOS', 'CloudKit', 'StoreKit 2'],
    links: [
      { label: 'App Store', href: 'https://apps.apple.com/app/id6818868825' },
      { label: 'labnest.ie', href: 'https://labnest.ie' },
    ],
  },
  {
    id: 'quarry',
    name: 'Quarry',
    kind: 'iOS app · App Store',
    tagline: 'Practise SQL, pandas and Python interview problems on your phone.',
    points: [
      '168 problems in version 1.1, graded on the device.',
      'Runs Python in the app (Pyodide), so practice works fully offline.',
    ],
    stack: ['Swift', 'Pyodide'],
    links: [{ label: 'App Store', href: 'https://apps.apple.com/us/app/quarry-sql-data-interview/id6785931623' }],
  },
]

export const SKILL_GROUPS: { label: string; items: string[] }[] = [
  { label: 'Data engineering', items: ['Python', 'SQL', 'Apache Spark', 'Airflow', 'Snowflake', 'AWS', 'Data modelling', 'ETL / ELT', 'Data quality'] },
  { label: 'Software engineering', items: ['TypeScript', 'React / Next.js', 'Node.js', 'Swift / SwiftUI', 'PostgreSQL', 'Cloudflare Workers', 'Docker'] },
]

export const ROLES_WANTED = {
  data: {
    title: 'Senior Data Engineer',
    pitch: 'Data platforms, pipelines and warehouses that people can trust.',
    focus: ['Batch and streaming pipelines', 'Warehouse migrations (AWS, Snowflake)', 'Data modelling and data quality', 'Orchestration and observability'],
  },
  software: {
    title: 'Senior Software Engineer',
    pitch: 'Product engineering end to end: back end, front end and mobile.',
    focus: ['APIs and back-end services', 'Web apps in TypeScript / React', 'Native Apple apps in Swift', 'Shipping and running things in production'],
  },
} as const

export type RoleKey = keyof typeof ROLES_WANTED
