import type { Theme } from './themes'

export type AppId = 'terminal' | 'projects' | 'blog' | 'about' | 'pipeline' | 'sql' | 'duck' | 'ops' | 'oncall' | 'faders' | 'hire'

export interface PostLite {
  slug: string
  title: string
  excerpt: string
  date: string
  tags: string[]
  readingTime: number | null
  /** first part of the markdown, enough for an in-panel preview */
  preview: string
}

export type Params = Record<string, unknown>

export interface OsApi {
  posts: PostLite[]
  open: (app: AppId, params?: Params) => void
  close: (app: AppId) => void
  themes: Theme[]
  themeId: string
  setTheme: (id: string) => void
  toast: (msg: string) => void
  matrix: () => void
  party: () => void
  unlockArcade: () => void
  reduceMotion: boolean
  startedAt: number
}

export interface AppProps {
  os: OsApi
  params: Params
}
