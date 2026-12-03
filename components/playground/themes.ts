/**
 * Playground themes. Everything visual is driven by these CSS variables (see playground.css).
 * Night is the default, Day matches the site's paper look, Arcade is unlocked by the Konami code.
 */
export interface Theme {
  id: string
  name: string
  blurb: string
  /** colour used for the swatch */
  swatch: string
  /** hidden themes are unlocked by an Easter egg */
  hidden?: boolean
  vars: Record<string, string>
}

const SANS = `var(--font-inter-tight), ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`
const MONO = `var(--font-jetbrains), ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`

const common = {
  '--pg-font': SANS,
  '--pg-mono': MONO,
  '--pg-radius': '10px',
}

export const THEMES: Theme[] = [
  {
    id: 'night',
    name: 'Night',
    blurb: 'Ink and signal lights',
    swatch: '#ff8a3d',
    vars: {
      ...common,
      '--pg-wallpaper': '#0d0d0c',
      '--pg-map-dot': 'rgba(236,235,230,.07)',
      '--pg-win-bg': '#141413',
      '--pg-win-fg': '#ecebe6',
      '--pg-muted': '#99978f',
      '--pg-border': 'rgba(236,235,230,.12)',
      '--pg-title-bg': '#141413',
      '--pg-title-fg': '#ecebe6',
      '--pg-accent': '#ff8a3d',
      '--pg-accent-fg': '#140a02',
      '--pg-panel': '#1a1a18',
      '--pg-menubar-bg': 'rgba(13,13,12,.86)',
      '--pg-menubar-fg': '#ecebe6',
      '--pg-term-bg': '#0f0f0e',
      '--pg-term-fg': '#e6e4dc',
      '--pg-shadow': '0 30px 80px rgba(0,0,0,.6), 0 0 0 1px rgba(236,235,230,.08)',
      '--pg-station': '#0d0d0c',
      '--pg-station-stroke': '#ecebe6',
      '--pg-line-data': '#ff8a3d',
      '--pg-line-product': '#4aa3ff',
      '--pg-line-people': '#3ecf8e',
      '--pg-ok': '#3ecf8e',
      '--pg-warn': '#f5b83d',
      '--pg-bad': '#ff6b6b',
      '--pg-board-bg': '#060605',
      '--pg-board-fg': '#ffb347',
    },
  },
  {
    id: 'day',
    name: 'Day',
    blurb: 'Paper map',
    swatch: '#d9480f',
    vars: {
      ...common,
      '--pg-wallpaper': '#f6f5f1',
      '--pg-map-dot': 'rgba(20,20,18,.08)',
      '--pg-win-bg': '#ffffff',
      '--pg-win-fg': '#141412',
      '--pg-muted': '#62615b',
      '--pg-border': 'rgba(20,20,18,.13)',
      '--pg-title-bg': '#ffffff',
      '--pg-title-fg': '#141412',
      '--pg-accent': '#d9480f',
      '--pg-accent-fg': '#ffffff',
      '--pg-panel': '#f1efe9',
      '--pg-menubar-bg': 'rgba(246,245,241,.9)',
      '--pg-menubar-fg': '#141412',
      '--pg-term-bg': '#161614',
      '--pg-term-fg': '#e6e4dc',
      '--pg-shadow': '0 30px 70px rgba(20,20,18,.18), 0 0 0 1px rgba(20,20,18,.08)',
      '--pg-station': '#ffffff',
      '--pg-station-stroke': '#141412',
      '--pg-line-data': '#e8590c',
      '--pg-line-product': '#1c7ed6',
      '--pg-line-people': '#2b8a3e',
      '--pg-ok': '#2b8a3e',
      '--pg-warn': '#c27c0e',
      '--pg-bad': '#d6336c',
      '--pg-board-bg': '#141412',
      '--pg-board-fg': '#ffb347',
    },
  },
  {
    id: 'arcade',
    name: 'Arcade',
    blurb: 'Insert coin (secret)',
    swatch: '#ff2bd6',
    hidden: true,
    vars: {
      ...common,
      '--pg-wallpaper': 'radial-gradient(1000px 600px at 50% 120%, rgba(255,43,214,.25), transparent 60%), #0a0014',
      '--pg-map-dot': 'rgba(0,255,240,.12)',
      '--pg-win-bg': '#12001f',
      '--pg-win-fg': '#f3e9ff',
      '--pg-muted': '#b28cd9',
      '--pg-border': 'rgba(0,255,240,.25)',
      '--pg-title-bg': '#1b0030',
      '--pg-title-fg': '#00fff0',
      '--pg-accent': '#00fff0',
      '--pg-accent-fg': '#12001f',
      '--pg-panel': '#1b0030',
      '--pg-menubar-bg': 'rgba(18,0,31,.9)',
      '--pg-menubar-fg': '#00fff0',
      '--pg-term-bg': '#0a0014',
      '--pg-term-fg': '#00fff0',
      '--pg-shadow': '0 0 0 2px #ff2bd6, 0 0 40px rgba(255,43,214,.5)',
      '--pg-station': '#12001f',
      '--pg-station-stroke': '#00fff0',
      '--pg-line-data': '#ff2bd6',
      '--pg-line-product': '#00fff0',
      '--pg-line-people': '#c6ff00',
      '--pg-ok': '#c6ff00',
      '--pg-warn': '#ffe600',
      '--pg-bad': '#ff2b5e',
      '--pg-board-bg': '#000',
      '--pg-board-fg': '#ff2bd6',
    },
  },
]

export const THEME_KEY = 'mcj-playground-theme-v2'
export const DEFAULT_THEME = 'night'

export function getTheme(id: string | null | undefined): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0]
}
