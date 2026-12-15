'use client'

import { useMemo, useState } from 'react'
import { Search, X } from 'lucide-react'

export interface CatalogField {
  name: string
  type: string
  unit?: string | null
  nullable?: boolean | null
  min?: number | null
  max?: number | null
  pattern?: string | null
  definition: string
  derived?: string | null
  source?: string | null
  scope?: string | null
  vocabulary?: string | null
  vocabulary_concept?: string | null
  note?: string | null
  checks: string[]
  upstream: string[]
  endpoints: string[]
  pages: string[]
}
export interface CatalogDataset {
  id: string
  kind: string
  title: string
  description: string
  grain: string
  retention: string
  fields: CatalogField[]
}
export interface VocabConcept {
  notation: string
  label: string
  definition: string
  broader: string | null
  deprecated: boolean
  note: string | null
}
export interface Vocabulary {
  id: string
  label: string
  definition: string
  concepts: VocabConcept[]
}

const SCOPE_LABEL: Record<string, string> = { dublin_on_road: 'Dublin buses on the road', national: 'whole national feed' }

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 border-t border-border py-2.5 sm:grid-cols-[130px_1fr] sm:gap-4">
      <dt className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground sm:pt-0.5">{k}</dt>
      <dd className="text-sm leading-relaxed">{children}</dd>
    </div>
  )
}

const Chip = ({ children, tone }: { children: React.ReactNode; tone?: 'warn' | 'live' }) => (
  <span className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[11px] ${tone === 'warn' ? 'border-warn/50 text-warn' : tone === 'live' ? 'border-live/50 text-live' : 'border-border text-muted-foreground'}`}>
    {children}
  </span>
)

export function MetadataBrowser({ datasets, vocabularies, initial = 'delays.cancelled' }: { datasets: CatalogDataset[]; vocabularies: Vocabulary[]; initial?: string }) {
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(initial)

  const all = useMemo(() => datasets.flatMap((d) => d.fields.map((f) => ({ d, f, id: `${d.id}.${f.name}` }))), [datasets])
  const hits = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s) return all
    return all.filter(({ id, f }) =>
      [id, f.definition, f.source, f.derived, f.note, f.scope && `scope ${f.scope}`, f.vocabulary && `vocabulary ${f.vocabulary}`]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(s),
    )
  }, [all, q])
  const current = all.find((x) => x.id === sel) ?? all[0]
  const vocab = current?.f.vocabulary ? vocabularies.find((v) => v.id === current.f.vocabulary) : undefined
  const concept = current?.f.vocabulary_concept
    ? (() => {
        const [scheme, notation] = current.f.vocabulary_concept!.split('/')
        const v = vocabularies.find((x) => x.id === scheme)
        return v ? { scheme: v.label, c: v.concepts.find((c) => c.notation === notation || c.label === notation) } : undefined
      })()
    : undefined

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center gap-2 border-b border-border px-4">
        <Search className="h-4 w-4 flex-none text-muted-foreground" aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search 49 fields: try 'delay', 'scope', 'route_id' or 'vocabulary'"
          aria-label="Search fields"
          className="h-12 w-full bg-transparent text-[15px] placeholder:text-muted-foreground focus:outline-none"
        />
        {q && (
          <button type="button" onClick={() => setQ('')} aria-label="Clear search" className="rounded p-1 text-muted-foreground hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <div className="grid md:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
        <ul className="max-h-[260px] overflow-y-auto border-b border-border py-2 md:max-h-[560px] md:border-b-0 md:border-r" aria-label="Fields">
          {datasets.map((d) => {
            const fs = hits.filter((h) => h.d.id === d.id)
            if (!fs.length) return null
            return (
              <li key={d.id} className="pb-2">
                <p className="px-4 pb-1 pt-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                  {d.id} <span className="normal-case tracking-normal">· {d.kind}</span>
                </p>
                <ul>
                  {fs.map(({ f, id }) => (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => setSel(id)}
                        aria-current={id === current?.id}
                        className={`flex w-full items-center justify-between gap-2 px-4 py-1.5 text-left font-mono text-[13px] transition-colors ${id === current?.id ? 'bg-signal/10 text-signal' : 'hover:bg-muted'}`}
                      >
                        {f.name}
                        {f.note && <span className="h-1.5 w-1.5 flex-none rounded-full bg-warn" title="Has a note" aria-label="has a note" />}
                      </button>
                    </li>
                  ))}
                </ul>
              </li>
            )
          })}
          {!hits.length && <li className="px-4 py-3 text-sm text-muted-foreground">No field matches “{q}”.</li>}
        </ul>

        {current && (
          <div className="min-w-0 p-5 md:p-6" aria-live="polite">
            <p className="font-mono text-xs text-muted-foreground">{current.d.title}</p>
            <h3 className="mt-1 font-mono text-xl">{current.id}</h3>
            <p className="mt-3 text-[15px] leading-relaxed">{current.f.definition}</p>
            {current.f.note && (
              <p className="mt-3 rounded-lg border border-warn/40 bg-warn/5 p-3 text-sm leading-relaxed">
                <span className="font-medium text-warn">Note: </span>
                {current.f.note}
              </p>
            )}
            <dl className="mt-5">
              <Row k="Type">
                <span className="font-mono">{current.f.type}</span>
                {current.f.unit ? ` · ${current.f.unit}` : ''}
                {current.f.nullable === false ? ' · required' : ' · may be empty'}
              </Row>
              {(current.f.min != null || current.f.max != null || current.f.pattern) && (
                <Row k="Valid values">
                  {current.f.pattern ? <code className="font-mono">{current.f.pattern}</code> : `${current.f.min ?? '−∞'} to ${current.f.max ?? '∞'}`}
                </Row>
              )}
              {current.f.scope && (
                <Row k="Describes">
                  <Chip tone={current.f.scope === 'national' ? 'warn' : undefined}>{SCOPE_LABEL[current.f.scope] ?? current.f.scope}</Chip>
                </Row>
              )}
              {current.f.source && <Row k="From the feed"><code className="font-mono">{current.f.source}</code></Row>}
              {current.f.derived && <Row k="Computed as">{current.f.derived}</Row>}
              {vocab && (
                <Row k="Vocabulary">
                  <span className="text-muted-foreground">{vocab.label}: </span>
                  <span className="inline-flex flex-wrap gap-1.5 align-middle">
                    {vocab.concepts.map((c) => (
                      <Chip key={c.notation} tone={c.deprecated ? 'warn' : undefined}>
                        {c.notation}
                        {c.deprecated ? ' (deprecated)' : ''}
                      </Chip>
                    ))}
                  </span>
                </Row>
              )}
              {concept?.c && (
                <Row k="Concept">
                  {concept.scheme}: <b>{concept.c.label}</b>. {concept.c.definition}
                </Row>
              )}
              {current.f.checks.length > 0 && (
                <Row k="Guarded by">
                  <span className="inline-flex flex-wrap gap-1.5">{current.f.checks.map((c) => <Chip key={c} tone="live">{c}</Chip>)}</span>
                </Row>
              )}
              <Row k="Comes from">{current.f.upstream.length ? current.f.upstream.join(', ') : <span className="text-muted-foreground">computed by the pipeline</span>}</Row>
              <Row k="Served at">{current.f.endpoints.length ? <span className="font-mono">{current.f.endpoints.join(', ')}</span> : <span className="text-muted-foreground">not served directly</span>}</Row>
              <Row k="Used on">{current.f.pages.length ? current.f.pages.join(' · ') : <span className="text-muted-foreground">no page reads it</span>}</Row>
            </dl>
          </div>
        )}
      </div>
    </div>
  )
}
