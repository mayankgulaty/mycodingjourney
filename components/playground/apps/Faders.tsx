'use client'

import { useEffect, useRef, useState } from 'react'
import { SHIPPED } from '@/lib/profile'
import type { AppProps } from '../types'

const faders = SHIPPED.find((a) => a.id === 'faders')!

const STEPS = [
  {
    id: 'stream',
    title: 'Read the stream',
    text: 'Many stations send the song inside the audio stream itself (ICY metadata). It is free and instant, but often empty, stale, or just the station name.',
    found: false,
    sample: 'StreamTitle=\'Your Favourite Station - Live\'',
  },
  {
    id: 'feeds',
    title: 'Ask the station',
    text: 'Plenty of stations publish what is on air through their own now-playing feeds and broadcast platforms. Faders knows several of these formats and polls the right one.',
    found: false,
    sample: 'GET /nowplaying → { "artist": null, "title": "News" }',
  },
  {
    id: 'listen',
    title: 'Listen to it',
    text: 'If neither source names a song, Faders recognises the audio that is actually playing, the way a music-ID app would.',
    found: true,
    sample: 'match: "What Lingers" by Ziv Moran (confidence high)',
  },
  {
    id: 'enrich',
    title: 'Fill in the rest',
    text: 'The song is matched in the music catalogue for artwork, album and year, and synced lyrics are fetched. One tap saves it to a list you can open in your music app.',
    found: true,
    sample: 'artwork ✓ · album ✓ · synced lyrics ✓',
  },
]

const PLATFORMS = ['iPhone', 'iPad', 'Apple Watch', 'CarPlay', 'Apple TV', 'Mac', 'Apple Vision Pro']

export function Faders({ os }: AppProps) {
  const [step, setStep] = useState(-1)
  const [level, setLevel] = useState(-12)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const play = () => {
    window.clearTimeout(timer.current)
    if (os.reduceMotion) { setStep(STEPS.length - 1); return }
    let i = 0
    setStep(0)
    const tick = () => {
      i++
      if (i < STEPS.length) { setStep(i); timer.current = window.setTimeout(tick, 1100) }
    }
    timer.current = window.setTimeout(tick, 1100)
  }

  // Loudness: aim for about -18 dB RMS, never boost, cut at most 12 dB.
  const target = -18
  const cut = Math.max(-12, Math.min(0, target - level))
  const out = level + cut

  return (
    <div style={{ padding: 22, display: 'grid', gap: 28 }} className="pg-selectable">
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 20, alignItems: 'center' }}>
        <div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <img src="/work/faders-icon.png" alt="" width={52} height={52} style={{ borderRadius: 12 }} />
            <div>
              <h2 style={{ margin: 0, fontSize: 24, fontWeight: 700, letterSpacing: '-.02em' }}>Faders</h2>
              <div className="pg-muted pg-mono" style={{ fontSize: 12 }}>{faders.kind}</div>
            </div>
          </div>
          <p style={{ fontSize: 15.5, marginBottom: 8 }}>{faders.tagline}</p>
          <p className="pg-muted" style={{ margin: 0 }}>I designed, built and shipped it on my own. This station shows two problems I enjoyed solving.</p>
          <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
            {faders.links.map((l, i) => <a key={l.href} className={i ? 'pg-btn pg-ghost' : 'pg-btn'} href={l.href} target="_blank" rel="noopener noreferrer">{l.label} ↗</a>)}
          </div>
        </div>
        <img src="/work/faders-player.webp" alt="Faders player screen" width={150} height={326} style={{ borderRadius: 18, border: '1px solid var(--pg-border)' }} />
      </div>

      <section>
        <h3 className="pg-h">1 · What song is this?</h3>
        <p style={{ marginTop: 0 }}>Radio streams rarely say what is playing, and every station does it differently. Faders works down a cascade until one source answers:</p>
        <ol style={{ listStyle: 'none', padding: 0, margin: '12px 0', display: 'grid', gap: 8 }}>
          {STEPS.map((s, i) => {
            const state = step < 0 ? 'idle' : i < step ? 'done' : i === step ? 'active' : 'idle'
            return (
              <li key={s.id} className="pg-card" style={{ padding: '10px 14px', borderColor: state === 'active' ? 'var(--pg-accent)' : undefined, opacity: step >= 0 && i > step ? 0.5 : 1, transition: 'opacity .3s, border-color .3s' }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'baseline' }}>
                  <span className="pg-mono" style={{ color: 'var(--pg-accent)' }}>{i + 1}</span>
                  <b>{s.title}</b>
                  {step >= i && <span className="pg-mono" style={{ marginLeft: 'auto', fontSize: 12, color: s.found ? 'var(--pg-ok)' : 'var(--pg-muted)' }}>{s.found ? (i === 2 ? 'found it' : 'done') : 'nothing useful, next'}</span>}
                </div>
                <div className="pg-muted" style={{ marginTop: 4, fontSize: 13 }}>{s.text}</div>
                {step >= i && <div className="pg-mono" style={{ marginTop: 6, fontSize: 11.5, background: 'var(--pg-term-bg)', color: 'var(--pg-term-fg)', padding: '6px 8px', borderRadius: 6 }}>{s.sample}</div>}
              </li>
            )
          })}
        </ol>
        <button type="button" className="pg-btn" onClick={play}>▶ Tune in and watch the cascade</button>
      </section>

      <section>
        <h3 className="pg-h">2 · Why does every station sound different?</h3>
        <p style={{ marginTop: 0 }}>
          Stations broadcast at very different loudness, so switching can blast your ears. Faders measures each station&apos;s long-term level from its own audio engine and eases in a cut towards a target (about −18 dB RMS, close to what music apps use). It never boosts, so quiet stations keep their dynamics.
        </p>
        <label htmlFor="pg-lvl" className="pg-muted" style={{ fontSize: 12 }}>This station&apos;s measured level: <b className="pg-mono" style={{ color: 'var(--pg-win-fg)' }}>{level} dB</b></label>
        <input id="pg-lvl" type="range" min={-28} max={-6} step={1} value={level} onChange={(e) => setLevel(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--pg-accent)' }} />
        <div style={{ display: 'grid', gap: 6, marginTop: 8 }}>
          {[
            ['as broadcast', level, 'var(--pg-muted)'],
            ['after Faders', out, 'var(--pg-accent)'],
          ].map(([name, v, c]) => (
            <div key={name as string} style={{ display: 'grid', gridTemplateColumns: '110px 1fr 70px', gap: 10, alignItems: 'center', fontSize: 12 }}>
              <span>{name}</span>
              <span style={{ height: 12, background: 'var(--pg-border)', borderRadius: 3, position: 'relative' }}>
                <span style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${(((v as number) + 30) / 26) * 100}%`, background: c as string, borderRadius: 3, transition: 'width .3s' }} />
                <span style={{ position: 'absolute', top: -3, bottom: -3, left: `${((target + 30) / 26) * 100}%`, width: 2, background: 'var(--pg-win-fg)' }} title="target" />
              </span>
              <span className="pg-mono">{(v as number).toFixed(0)} dB</span>
            </div>
          ))}
        </div>
        <p className="pg-muted pg-mono" style={{ fontSize: 12 }}>
          {cut < 0 ? `cut ${cut} dB, eased in at 1 dB every 2 s` : 'quieter than the target: left alone (Faders never boosts)'}
        </p>
      </section>

      <section>
        <h3 className="pg-h">3 · One codebase, every screen</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {PLATFORMS.map((p) => <span key={p} className="pg-chip">{p}</span>)}
        </div>
        <p className="pg-muted" style={{ fontSize: 13 }}>{faders.stack.join(' · ')}</p>
      </section>
    </div>
  )
}
