'use client'

import { siteConfig } from '@/lib/site'
import { EXPERIENCE, ROLES_WANTED, type RoleKey } from '@/lib/profile'
import type { AppProps } from '../types'

export function Hire({ os }: AppProps) {
  const now = EXPERIENCE[0]
  return (
    <div style={{ padding: 22, display: 'grid', gap: 22, maxWidth: 760 }} className="pg-selectable">
      <div>
        <p className="pg-h">End of the People line</p>
        <h2 style={{ margin: 0, fontSize: 28, fontWeight: 700, letterSpacing: '-.02em', lineHeight: 1.15 }}>You found the hiring station.</h2>
        <p className="pg-muted" style={{ fontSize: 15, marginBottom: 0 }}>
          I&apos;m {siteConfig.author.name}, {now.title} at {now.company} in {now.place}, at Citi since 2017. I&apos;m open to senior roles in data engineering or software engineering, in Dublin or remote.
        </p>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
        {(Object.keys(ROLES_WANTED) as RoleKey[]).map((k) => {
          const r = ROLES_WANTED[k]
          return (
            <a key={k} href={`/hire?role=${k}`} className="pg-card" style={{ padding: 16, textDecoration: 'none', color: 'inherit', display: 'block' }}>
              <div style={{ fontWeight: 700, fontSize: 16 }}>{r.title} →</div>
              <div className="pg-muted" style={{ marginTop: 4 }}>{r.pitch}</div>
              <ul className="pg-muted" style={{ margin: '10px 0 0', paddingLeft: 18, fontSize: 13 }}>
                {r.focus.map((f) => <li key={f}>{f}</li>)}
              </ul>
            </a>
          )
        })}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <a className="pg-btn" href="/resume.pdf" target="_blank" rel="noopener noreferrer">Download CV (PDF)</a>
        <a className="pg-btn pg-ghost" href={`mailto:${siteConfig.author.email}?subject=Role%20at%20your%20company`}>Email me</a>
        <a className="pg-btn pg-ghost" href={siteConfig.links.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
      </div>
      <div className="pg-card" style={{ padding: 14, fontSize: 13 }}>
        <b>Want proof instead of a pitch?</b>
        <div className="pg-muted" style={{ marginTop: 4 }}>
          The{' '}
          <button type="button" className="pg-linkbtn" onClick={() => os.open('ops')}>Ops Console</button>{' '}
          shows a pipeline I run in production, the{' '}
          <button type="button" className="pg-linkbtn" onClick={() => os.open('sql')}>SQL Lab</button>{' '}
          lets you query its data, and{' '}
          <button type="button" className="pg-linkbtn" onClick={() => os.open('faders')}>Faders</button>{' '}
          is an app I shipped on five Apple platforms.
        </div>
      </div>
      <p className="pg-muted pg-mono" style={{ fontSize: 12, margin: 0 }}>tip: the terminal knows `hire --role data` and `hire --role software` too.</p>
    </div>
  )
}
