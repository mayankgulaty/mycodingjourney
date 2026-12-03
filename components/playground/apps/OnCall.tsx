'use client'

import { useEffect, useMemo, useState } from 'react'
import type { AppProps } from '../types'
import { INCIDENTS, type Choice, type Incident } from '../data/incidents'

const WRONG_PENALTY = 60
const HINT_PENALTY = 30
const BEST_KEY = 'mcj-oncall-best'

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

function rating(s: number) {
  if (s < 240) return ['Principal on-call', 'Calm, fast and right. Can I learn from you?']
  if (s < 420) return ['Staff on-call', 'You read the evidence before you guessed. That is the job.']
  if (s < 720) return ['Senior on-call', 'All four fixed, the right way. The 10:00 report is safe.']
  return ['Survived the night', 'Every incident closed. Coffee earned.']
}

function MiniChart({ c }: { c: Incident['chart'] }) {
  const w = 560
  const h = 150
  const pad = { l: 40, r: 10, t: 12, b: 24 }
  let min = Math.min(0, ...c.values)
  let max = Math.max(...c.values)
  if (min === max) max += 1
  const span = max - min
  min -= span * 0.08
  max += span * 0.08
  const X = (i: number) => pad.l + (i / (c.values.length - 1)) * (w - pad.l - pad.r)
  const Y = (v: number) => pad.t + (1 - (v - min) / (max - min)) * (h - pad.t - pad.b)
  const d = c.values.map((v, i) => `${i ? 'L' : 'M'}${X(i)} ${Y(v)}`).join(' ')
  return (
    <figure style={{ margin: 0 }}>
      <figcaption className="pg-h">{c.title}</figcaption>
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" role="img" aria-label={`${c.title}: ${c.labels.map((l, i) => `${l} ${c.values[i]}${c.unit}`).join(', ')}`}>
        <rect x={X(c.markFrom) - 8} y={pad.t} width={w - pad.r - X(c.markFrom) + 8} height={h - pad.t - pad.b} fill="color-mix(in srgb, var(--pg-bad) 12%, transparent)" />
        {min < 0 && <line x1={pad.l} x2={w - pad.r} y1={Y(0)} y2={Y(0)} stroke="var(--pg-border)" />}
        {[min + (max - min) * 0.15, max - (max - min) * 0.15].map((v) => (
          <text key={v} x={pad.l - 6} y={Y(v) + 4} textAnchor="end" fontSize="10" fill="var(--pg-muted)" fontFamily="var(--pg-mono)">{Math.round(v)}</text>
        ))}
        <path d={d} fill="none" stroke="var(--pg-accent)" strokeWidth={2.2} strokeLinejoin="round" />
        {c.values.map((v, i) => <circle key={i} cx={X(i)} cy={Y(v)} r={3} fill={i >= c.markFrom ? 'var(--pg-bad)' : 'var(--pg-accent)'} />)}
        {c.labels.map((l, i) => (i % 2 === 0 || i === c.labels.length - 1) && (
          <text key={l} x={X(i)} y={h - 6} textAnchor="middle" fontSize="10" fill="var(--pg-muted)" fontFamily="var(--pg-mono)">{l}</text>
        ))}
      </svg>
    </figure>
  )
}

type Stage = 'investigate' | 'cause' | 'fix' | 'debrief'

function shuffled(n: number) {
  const a = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function ChoiceList({ choices, order, onPick, picked }: { choices: Choice[]; order: number[]; onPick: (i: number) => void; picked: Set<number> }) {
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {order.map((i, pos) => {
        const c = choices[i]
        const wrong = picked.has(i) && !c.correct
        return (
          <div key={i}>
            <button
              type="button"
              disabled={wrong}
              onClick={() => onPick(i)}
              className="pg-card"
              style={{ width: '100%', textAlign: 'left', padding: '10px 14px', color: 'inherit', opacity: wrong ? 0.6 : 1, borderColor: wrong ? 'var(--pg-bad)' : undefined, cursor: wrong ? 'default' : 'pointer' }}
            >
              <span className="pg-mono" style={{ color: 'var(--pg-accent)', marginRight: 10 }}>{String.fromCharCode(65 + pos)}</span>
              {c.text}
            </button>
            {wrong && <div style={{ fontSize: 12.5, color: 'var(--pg-bad)', padding: '4px 14px 0' }}>✗ {c.why} (+{WRONG_PENALTY}s)</div>}
          </div>
        )
      })}
    </div>
  )
}

export function OnCall({ os }: AppProps) {
  const [started, setStarted] = useState<number | null>(null)
  const [idx, setIdx] = useState(0)
  const [stage, setStage] = useState<Stage>('investigate')
  const [tab, setTab] = useState<'dash' | 'logs' | 'data'>('dash')
  const [revealed, setRevealed] = useState<Set<number>>(new Set())
  const [pickedCause, setPickedCause] = useState<Set<number>>(new Set())
  const [pickedFix, setPickedFix] = useState<Set<number>>(new Set())
  const [penalty, setPenalty] = useState(0)
  const [hinted, setHinted] = useState(false)
  const [order, setOrder] = useState<{ causes: number[]; fixes: number[] }>({ causes: [], fixes: [] })
  const shuffleFor = (i: number) => setOrder({ causes: shuffled(INCIDENTS[i].causes.length), fixes: shuffled(INCIDENTS[i].fixes.length) })
  const [finishedAt, setFinishedAt] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [best, setBest] = useState<number | null>(() => { try { const b = localStorage.getItem(BEST_KEY); return b ? Number(b) : null } catch { return null } })

  useEffect(() => {
    if (!started || finishedAt) return
    const id = window.setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [started, finishedAt])

  const inc = INCIDENTS[idx]
  const elapsed = started ? ((finishedAt ?? now) - started) / 1000 + penalty : 0
  const correctCause = useMemo(() => inc.causes.find((c) => c.correct)!, [inc])
  const correctFix = useMemo(() => inc.fixes.find((c) => c.correct)!, [inc])

  const reset = () => {
    setStarted(Date.now()); setNow(Date.now()); setIdx(0); setStage('investigate'); setTab('dash'); setRevealed(new Set())
    setPickedCause(new Set()); setPickedFix(new Set()); setPenalty(0); setHinted(false); setFinishedAt(null)
    shuffleFor(0)
  }

  const next = () => {
    if (idx + 1 >= INCIDENTS.length) {
      const end = Date.now()
      setFinishedAt(end)
      const total = Math.round((end - (started ?? end)) / 1000 + penalty)
      if (!best || total < best) { setBest(total); try { localStorage.setItem(BEST_KEY, String(total)) } catch { /* ignore */ } }
      return
    }
    shuffleFor(idx + 1)
    setIdx(idx + 1); setStage('investigate'); setTab('dash'); setRevealed(new Set()); setPickedCause(new Set()); setPickedFix(new Set()); setHinted(false)
  }

  const pickCause = (i: number) => {
    setPickedCause((p) => new Set(p).add(i))
    if (inc.causes[i].correct) setStage('fix')
    else setPenalty((x) => x + WRONG_PENALTY)
  }
  const pickFix = (i: number) => {
    setPickedFix((p) => new Set(p).add(i))
    if (inc.fixes[i].correct) setStage('debrief')
    else setPenalty((x) => x + WRONG_PENALTY)
  }

  // ---------- intro ----------
  if (!started) {
    return (
      <div style={{ padding: 26, maxWidth: 720 }}>
        <p className="pg-h">The Data line · game</p>
        <h2 style={{ fontSize: 30, margin: '0 0 10px', letterSpacing: '-.02em', lineHeight: 1.1 }}>It&apos;s 3 a.m. Your pager just went off.</h2>
        <p style={{ fontSize: 15.5 }}>
          You&apos;re on call for Dublin&apos;s transit data platform. Four incidents are waiting. For each one: read the alert, look at the dashboard, the logs and the query results, then name the root cause and choose the fix.
        </p>
        <ul className="pg-muted" style={{ paddingLeft: 18 }}>
          <li>The clock runs from the first page. A wrong answer costs {WRONG_PENALTY} s, and asking the duck costs {HINT_PENALTY} s.</li>
          <li>Every incident is a bug that really happens in data pipelines. One of them is a weakness in my own live pipeline.</li>
          <li>No SQL needed to play. If you know SQL, you&apos;ll be faster.</li>
        </ul>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 18 }}>
          <button type="button" className="pg-btn" style={{ fontSize: 15, padding: '9px 18px' }} onClick={reset}>Acknowledge the page →</button>
          {best && <span className="pg-muted pg-mono" style={{ fontSize: 12 }}>your best: {fmt(best)}</span>}
        </div>
      </div>
    )
  }

  // ---------- finished ----------
  if (finishedAt) {
    const total = Math.round(elapsed)
    const [title, line] = rating(total)
    const shareUrl = 'https://www.mycodingjourney.com/playground?open=oncall'
    const shareText = `I fixed 4 data-pipeline incidents in ${fmt(total)} on Mayank Gulaty's On-Call game (${title}). Can you beat it? ${shareUrl}`
    return (
      <div style={{ padding: 26, maxWidth: 720 }}>
        <p className="pg-h">All incidents resolved</p>
        <div className="pg-card" style={{ padding: 22, marginBottom: 18 }}>
          <div className="pg-mono" style={{ fontSize: 44, fontWeight: 600 }}>{fmt(total)}</div>
          <div style={{ fontSize: 20, fontWeight: 700, marginTop: 2 }}>{title}</div>
          <div className="pg-muted">{line}</div>
          <div className="pg-muted pg-mono" style={{ fontSize: 12, marginTop: 8 }}>including {penalty}s of penalties{best ? ` · best ${fmt(best)}` : ''}</div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="pg-btn" onClick={() => navigator.clipboard?.writeText(shareText).then(() => os.toast('Copied. Paste it anywhere.'))}>Copy my result</button>
          <a className="pg-btn pg-ghost" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`} target="_blank" rel="noopener noreferrer">Share on LinkedIn</a>
          <button type="button" className="pg-btn pg-ghost" onClick={reset}>Play again</button>
        </div>
        <div className="pg-card" style={{ padding: 16, marginTop: 22 }}>
          <b>Hiring someone who thinks like this?</b>
          <p className="pg-muted" style={{ margin: '6px 0 10px' }}>I wrote these incidents from the kinds of failures I design pipelines against. The Ops Console shows how my own live pipeline handles them.</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="pg-btn pg-ghost" onClick={() => os.open('ops')}>Ops Console</button>
            <button type="button" className="pg-btn pg-ghost" onClick={() => os.open('hire')}>Hire station</button>
          </div>
        </div>
      </div>
    )
  }

  // ---------- incident ----------
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 16px', borderBottom: '1px solid var(--pg-border)', flexWrap: 'wrap' }}>
        <span className="pg-mono" style={{ fontSize: 12, color: 'var(--pg-muted)' }}>incident {idx + 1}/{INCIDENTS.length}</span>
        <div style={{ display: 'flex', gap: 4 }} aria-hidden>
          {INCIDENTS.map((_, i) => <span key={i} style={{ width: 22, height: 4, borderRadius: 2, background: i < idx ? 'var(--pg-ok)' : i === idx ? 'var(--pg-accent)' : 'var(--pg-border)' }} />)}
        </div>
        <span style={{ marginLeft: 'auto' }} className="pg-mono" aria-label="Time on the clock">⏱ {fmt(elapsed)}</span>
        {penalty > 0 && <span className="pg-mono" style={{ fontSize: 12, color: 'var(--pg-bad)' }}>+{penalty}s</span>}
      </div>

      <div style={{ flex: 1, overflow: 'auto', padding: 16, display: 'grid', gap: 16, alignContent: 'start' }} className="pg-selectable">
        <div className="pg-card" style={{ padding: 14, borderColor: 'var(--pg-bad)', background: 'color-mix(in srgb, var(--pg-bad) 7%, var(--pg-panel))' }}>
          <div className="pg-mono" style={{ fontSize: 11.5, color: 'var(--pg-bad)', letterSpacing: '.06em' }}>▲ {inc.sev} · PAGED · {inc.when}</div>
          <h2 style={{ margin: '6px 0 6px', fontSize: 21, letterSpacing: '-.015em' }}>{inc.title}</h2>
          <p style={{ margin: 0 }}>{inc.page}</p>
        </div>

        {stage === 'investigate' && (
          <>
            <div className="pg-tabs" role="tablist" style={{ padding: 0 }}>
              {([['dash', 'Dashboard'], ['logs', 'Logs'], ['data', `Queries (${revealed.size}/${inc.evidence.length} run)`]] as const).map(([k, n]) => (
                <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{n}</button>
              ))}
            </div>
            {tab === 'dash' && <MiniChart c={inc.chart} />}
            {tab === 'logs' && (
              <pre className="pg-mono" style={{ margin: 0, padding: 12, borderRadius: 8, background: 'var(--pg-term-bg)', color: 'var(--pg-term-fg)', fontSize: 12, whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>
                {inc.logs.map((l, i) => <div key={i} style={{ color: l.includes('WARN') ? 'var(--pg-warn)' : l.includes('ERROR') ? 'var(--pg-bad)' : l.startsWith('#') ? 'var(--pg-muted)' : undefined }}>{l}</div>)}
              </pre>
            )}
            {tab === 'data' && (
              <div style={{ display: 'grid', gap: 12 }}>
                {inc.evidence.map((e, i) => (
                  <div key={e.title} className="pg-card" style={{ padding: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'space-between' }}>
                      <b style={{ fontSize: 13.5 }}>{e.title}</b>
                      {!revealed.has(i) && <button type="button" className="pg-btn" onClick={() => setRevealed((r) => new Set(r).add(i))}>▶ Run</button>}
                    </div>
                    <pre className="pg-mono" style={{ margin: '8px 0 0', fontSize: 11.5, whiteSpace: 'pre-wrap', color: 'var(--pg-muted)' }}>{e.sql}</pre>
                    {revealed.has(i) && (
                      <div style={{ marginTop: 8, overflowX: 'auto' }}>
                        <table className="pg-table">
                          <thead><tr>{e.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
                          <tbody>{e.rows.map((r, j) => <tr key={j}>{r.map((v, k) => <td key={k} className={typeof v === 'number' ? 'pg-num' : ''}>{v === null ? <span className="pg-muted">NULL</span> : String(v)}</td>)}</tr>)}</tbody>
                        </table>
                        {e.note && <p className="pg-muted" style={{ fontSize: 12.5, margin: '8px 0 0' }}>{e.note}</p>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <button type="button" className="pg-btn" onClick={() => setStage('cause')}>I know what happened →</button>
              {!hinted ? (
                <button type="button" className="pg-btn pg-ghost" onClick={() => { setHinted(true); setPenalty((p) => p + HINT_PENALTY) }}>🦆 Ask the duck (+{HINT_PENALTY}s)</button>
              ) : (
                <span style={{ fontSize: 13 }}>🦆 {inc.hint}</span>
              )}
            </div>
          </>
        )}

        {stage === 'cause' && (
          <div>
            <h3 className="pg-h">What is the root cause?</h3>
            <ChoiceList choices={inc.causes} order={order.causes} picked={pickedCause} onPick={pickCause} />
            <button type="button" className="pg-btn pg-ghost" style={{ marginTop: 12 }} onClick={() => setStage('investigate')}>← Back to the evidence</button>
          </div>
        )}

        {stage === 'fix' && (
          <div>
            <div style={{ fontSize: 13.5, color: 'var(--pg-ok)', marginBottom: 12 }}>✓ Root cause: {correctCause.text} <span className="pg-muted">{correctCause.why}</span></div>
            <h3 className="pg-h">What do you ship?</h3>
            <ChoiceList choices={inc.fixes} order={order.fixes} picked={pickedFix} onPick={pickFix} />
          </div>
        )}

        {stage === 'debrief' && (
          <div className="pg-card" style={{ padding: 16 }}>
            <div style={{ color: 'var(--pg-ok)', fontWeight: 700 }}>✓ Resolved</div>
            <p style={{ margin: '6px 0' }}><b>Fix:</b> {correctFix.text} <span className="pg-muted">{correctFix.why}</span></p>
            <h3 className="pg-h" style={{ marginTop: 14 }}>Debrief</h3>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6 }}>
              {inc.debrief.map((d) => <li key={d}>{d}</li>)}
            </ul>
            <button type="button" className="pg-btn" style={{ marginTop: 14 }} onClick={next}>
              {idx + 1 >= INCIDENTS.length ? 'Close the last incident →' : 'Next page →'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
