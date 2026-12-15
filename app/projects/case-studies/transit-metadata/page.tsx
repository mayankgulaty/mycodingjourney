import Link from 'next/link'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import catalog from '@/lib/metadata-catalog.json'
import report from '@/lib/metadata-report.json'
import drift from '@/lib/metadata-drift.json'
import { MetadataBrowser, type CatalogDataset, type Vocabulary } from '@/components/metadata-browser'

type Finding = { id: string; dimension: string; severity: string; title: string; field: string; evidence: string; explanation: string; action: string }

const byId = Object.fromEntries((report.findings as Finding[]).map((f) => [f.id, f]))
const src = report.source as null | {
  read_at: string
  trip_updates?: { entities: number; schedule_relationship: Record<string, number>; without_trip_id: Record<string, number> }
  vehicles?: { entities: number; route_id_shapes: Record<string, number> }
}
const fieldCount = (catalog.datasets as CatalogDataset[]).reduce((n, d) => n + d.fields.length, 0)
const rowsProfiled = Object.values(report.profiles as Record<string, { rows: number }>).reduce((n, p) => n + p.rows, 0)
const fmt = (n: number) => n.toLocaleString('en-IE')

const STORIES: { tag: string; title: string; body: React.ReactNode; fix: React.ReactNode }[] = [
  {
    tag: 'accuracy · fixed',
    title: 'A quarter of my alerts meant nothing',
    body: <>{byId.night_false_alarms?.evidence}. A check that fires every night teaches you to ignore it, and a real outage at 3 a.m. would look exactly like a normal night.</>,
    fix: <>Expected volume is now metadata, not a constant: a lower bound for each hour of the Dublin day, learned from 14 days of history (half the 5th percentile seen in that hour). Replayed over the same three days it raises 0 false alarms instead of 1,002, and by day it is stricter than before (434 buses at noon instead of 200), so a partial outage is caught sooner. It went live on 14 December: between midnight and 7 a.m. that night there were 12 warnings instead of the previous night’s 327, and none of the 12 was a row-count alarm.</>,
  },
  {
    tag: 'consistency · documented',
    title: 'One table, two scopes',
    body: <>{byId.mixed_scope?.evidence}. Nothing in the column name says so.</>,
    fix: <>Every field in the registry now carries a scope from a controlled vocabulary (Dublin buses on the road, or the national feed), and the field browser flags the odd one out. The next step is renaming the column.</>,
  },
  {
    tag: 'validity · fixed',
    title: '0% on time, when nothing was measured',
    body: <>{byId.zero_vs_null?.evidence}. With no buses measured the honest answer is “unknown”. Stored as 0, every chart and average reads it as the worst punctuality possible.</>,
    fix: <>The pipeline now stores an empty value when no buses were measured, and the registry says so.</>,
  },
  {
    tag: 'semantics · documented',
    title: 'Names that promise more than they deliver',
    body: <>The health numbers include <code className="font-mono text-sm">total_runs</code> and <code className="font-mono text-sm">first_run_at</code>. Both are computed from a table that keeps 14 days, so from 17 December “total” quietly means “the last 14 days”. And <code className="font-mono text-sm">success_pct_24h</code> counts throttled runs as failures, although throttling is the source’s planned rate limit.</>,
    fix: <>The registry’s definitions now say exactly what each number is, with a note on each. Renaming them is a breaking change for anything that reads the API, which is what the change-impact query below is for.</>,
  },
  {
    tag: 'source metadata',
    title: 'The duplicates that weren’t, and a deprecated value still in use',
    body: (
      <>
        On day one the uniqueness check flagged 92 duplicate trips. They were trips the operator had added that day, which arrive with schedule relationship ADDED and no trip ID.
        {src?.trip_updates ? <> Profiling the raw feed today: {fmt(src.trip_updates.schedule_relationship.ADDED ?? 0)} ADDED trips, all {fmt(src.trip_updates.without_trip_id.ADDED ?? 0)} without an ID, alongside {fmt(src.trip_updates.schedule_relationship.CANCELED ?? 0)} cancelled.</> : null} Reading the spec for the vocabulary showed ADDED is <b>deprecated</b>, because its behaviour was never specified.
      </>
    ),
    fix: <>Trips are keyed on ID plus service date, ADDED trips without an ID are counted separately, and the vocabulary records ADDED as deprecated with the reason, so the next person doesn’t rediscover it.</>,
  },
  {
    tag: 'documentation · fixed',
    title: 'My own catalog was incomplete',
    body: <>The drift check compares the registry with what the API actually returns. Its first run: 26 of 58 served fields documented (45%). The live summary endpoint was at 31%.</>,
    fix: <>Every served field is now documented ({drift.endpoints.every((e) => e.coverage_pct === 100) ? '100% on every endpoint' : 'see the drift report'}). Run in CI, the same check would fail a build that adds an undocumented field.</>,
  },
]

const SHACL_SNIPPET = `# A reusable rule: the value must be a notation in a SKOS scheme.
mcj:InVocabulary a sh:ConstraintComponent ;
  sh:parameter [ sh:path mcj:scheme ] ;
  sh:propertyValidator [ a sh:SPARQLSelectValidator ;
    sh:message "{?value} is not a value in the {$scheme} vocabulary" ;
    sh:select """SELECT $this ?value WHERE {
      $this $PATH ?value .
      FILTER NOT EXISTS { ?c skos:inScheme $scheme ; skos:notation ?n .
                          FILTER (str(?n) = str(?value)) } }""" ] .

mcj:RunShape a sh:NodeShape ; sh:targetClass mcj:Run ;
  sh:property [ sh:path mcj:status ; sh:minCount 1 ; mcj:scheme voc:RunStatus ] ;
  sh:property [ sh:path mcj:lag_s ; sh:datatype xsd:integer ; sh:minInclusive 0 ] .`

const SPARQL_SNIPPET = `# If this field changes, what breaks?
SELECT DISTINCT ?apiField ?page WHERE {
  ?node prov:wasDerivedFrom+ mcj:field/delays.on_time_pct ;   # walk lineage downstream
        rdfs:label ?apiField ; dct:isPartOf ?service .
  OPTIONAL { ?p mcj:reads ?service ; dct:title ?page . }
}`

const PIPE_BOX = 'fill-[hsl(var(--card))] stroke-[hsl(var(--border))]'
const PIPE_LABEL = 'fill-[hsl(var(--foreground))] font-mono text-[11px]'
const PIPE_NOTE = 'fill-[hsl(var(--muted-foreground))] font-mono text-[9.5px]'

function B({ x, y, w, t, n, hi }: { x: number; y: number; w: number; t: string; n: string; hi?: boolean }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={50} rx={8} className={hi ? 'fill-[hsl(var(--signal)/0.12)] stroke-[hsl(var(--signal))]' : PIPE_BOX} strokeWidth={1.2} />
      <text x={x + w / 2} y={y + 22} textAnchor="middle" className={PIPE_LABEL}>{t}</text>
      <text x={x + w / 2} y={y + 38} textAnchor="middle" className={PIPE_NOTE}>{n}</text>
    </g>
  )
}

function Pipeline() {
  const arrow = 'stroke-[hsl(var(--muted-foreground))]'
  return (
    <svg viewBox="0 0 820 250" className="w-full min-w-[660px]" role="img" aria-label="The registry and vocabularies build a knowledge graph. Three tools use it: profiling with SHACL validation against the live API, drift checks against the database and API, and change impact by SPARQL. Their reports feed this page.">
      <defs>
        <marker id="ar2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" className="fill-[hsl(var(--muted-foreground))]" />
        </marker>
      </defs>
      <B x={10} y={40} w={150} t="fields.yaml" n="49 fields, 8 datasets" />
      <B x={10} y={140} w={150} t="vocab.ttl (SKOS)" n="5 controlled vocabularies" />
      <B x={225} y={90} w={170} t="knowledge graph" n="DCAT · PROV · SKOS · DQV" hi />
      <B x={460} y={10} w={180} t="profile + SHACL" n="live API, 14 days of history" />
      <B x={460} y={100} w={180} t="drift" n="D1 schema, API keys, CSVs" />
      <B x={460} y={190} w={180} t="change impact" n="SPARQL over lineage" />
      <B x={700} y={100} w={110} t="reports" n="this page" />
      <path d="M160 65 C195 65 195 115 223 115" fill="none" className={arrow} strokeWidth={1.2} markerEnd="url(#ar2)" />
      <path d="M160 165 C195 165 195 115 223 115" fill="none" className={arrow} strokeWidth={1.2} markerEnd="url(#ar2)" />
      {[35, 125, 215].map((y) => (
        <g key={y}>
          <path d={`M395 115 C430 115 425 ${y} 458 ${y}`} fill="none" className={arrow} strokeWidth={1.2} markerEnd="url(#ar2)" />
          <path d={`M640 ${y} C670 ${y} 670 125 698 125`} fill="none" className={arrow} strokeWidth={1.2} markerEnd="url(#ar2)" />
        </g>
      ))}
    </svg>
  )
}

export default function TransitMetadataCaseStudy() {
  const shacl = report.shacl
  const impact = drift.impact.find((i) => i.field === 'delays.on_time_pct')
  return (
    <article className="container max-w-4xl pb-10 pt-12 md:pt-16">
      <Link href="/projects" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Work
      </Link>
      <p className="eyebrow mt-10">Case study · metadata and data quality</p>
      <h1 className="mt-4 text-4xl font-semibold leading-[1.05] tracking-[-0.03em] md:text-6xl">Describing data so people can trust it</h1>
      <p className="mt-6 text-xl leading-relaxed text-muted-foreground">
        A number is only useful if people know what it means and can trust it. I wrote down what every piece of data in my{' '}
        <Link href="/projects/case-studies/live-transit-pipeline" className="link-underline text-foreground">live Dublin bus pipeline</Link> means, then had programs check the real data against it.
      </p>

      <dl className="mt-10 divide-y divide-border rounded-xl border border-border bg-card">
        {[
          ['The problem', 'The pipeline checked its data every minute, but nobody had written down what each field means. Every check relied on guesses, and a quarter of its alerts were false alarms.'],
          ['What I built', 'A catalog that describes all 49 fields: what each one means, which values are allowed, where it comes from and what uses it. Automatic checks compare the live data with it.'],
          ['What it found', 'Six real problems: false alarms at night, a column that silently mixed Dublin and national figures, “0%” stored where the true answer was “unknown”, and more.'],
          ['The result', 'Each problem fixed or documented. After the fix went live, warnings between midnight and 7 a.m. fell from 327 to 12 the next night.'],
        ].map(([k, v]) => (
          <div key={k} className="grid gap-1 p-5 md:grid-cols-[10rem_1fr] md:gap-6">
            <dt className="eyebrow pt-1">{k}</dt>
            <dd className="leading-relaxed">{v}</dd>
          </div>
        ))}
      </dl>

      <dl className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-4">
        {[
          ['Fields described', `${fieldCount}`, 'every field the pipeline stores or serves'],
          ['Problems found', `${STORIES.length}`, `from checking ${fmt(rowsProfiled)} real rows`],
          ['Night-time warnings', '327 → 12', 'the night before and after the fix, live'],
          ['API fields documented', '45% → 100%', 'measured by an automatic check'],
        ].map(([k, v, n]) => (
          <div key={k} className="bg-card p-5">
            <dt className="eyebrow">{k}</dt>
            <dd className="mt-2 font-mono text-2xl">{v}</dd>
            <dd className="mt-1 text-xs text-muted-foreground">{n}</dd>
          </div>
        ))}
      </dl>

      <section className="mt-14">
        <p className="eyebrow">The technical detail, for engineers</p>
        <h2 className="mt-3 text-2xl font-semibold tracking-tight">How it fits together</h2>
        <div className="mt-6 overflow-x-auto rounded-xl border border-border bg-background p-4">
          <Pipeline />
        </div>
        <ul className="mt-6 space-y-3 text-muted-foreground">
          <li><span className="text-foreground">Field registry:</span> one YAML file with every field’s definition, type, unit, valid values, scope, source field in the GTFS-Realtime feed, the checks that guard it, and who reads it.</li>
          <li><span className="text-foreground">Controlled vocabularies (SKOS):</span> run status, job type, a small delay taxonomy, measurement scope, and the feed’s own schedule-relationship codes, mirrored from the spec with deprecated and experimental values marked.</li>
          <li><span className="text-foreground">Knowledge graph:</span> the registry compiled to {fmt(catalog.triples)} RDF triples. Datasets and API services are described with DCAT, lineage with PROV (from feed field to table to endpoint to page), checks with the W3C Data Quality Vocabulary.</li>
          <li><span className="text-foreground">Tools (Python, rdflib, pyshacl):</span> a profiler, SHACL validation, a drift check and a change-impact query. They read the live system from outside; nothing in the pipeline depends on them.</li>
        </ul>
      </section>

      <section className="mt-14">
        <h2 className="text-2xl font-semibold tracking-tight">Browse the catalog</h2>
        <p className="mt-3 text-lg text-muted-foreground">Every field, what it means, which values it may take, and its lineage from the feed to the pages of this site. Fields with an orange dot carry a warning for whoever uses them.</p>
        <div className="mt-6">
          <MetadataBrowser datasets={catalog.datasets as CatalogDataset[]} vocabularies={catalog.vocabularies as Vocabulary[]} />
        </div>
      </section>

      <section className="mt-16">
        <h2 className="text-2xl font-semibold tracking-tight">What it found</h2>
        <p className="mt-3 text-lg text-muted-foreground">From profiling {fmt(rowsProfiled)} rows and reading the raw feed. Each one is real, with the fix or the next step.</p>
        <ol className="mt-8 space-y-5">
          {STORIES.map((s, i) => (
            <li key={s.title} className="rounded-xl border border-border p-6">
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                <span className="text-signal">{String(i + 1).padStart(2, '0')}</span> · {s.tag}
              </p>
              <h3 className="mt-2 text-xl font-medium tracking-tight">{s.title}</h3>
              <p className="mt-3 leading-relaxed text-muted-foreground">{s.body}</p>
              <p className="mt-3 leading-relaxed"><span className="font-medium">What I did: </span>{s.fix}</p>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-sm text-muted-foreground">
          Also measured: {byId.series_completeness?.evidence}. {byId.join_coverage?.evidence}. {byId.negative_feed_age?.evidence}.
        </p>
      </section>

      <section className="mt-16 space-y-5 text-lg leading-relaxed">
        <h2 className="text-2xl font-semibold tracking-tight">Validating against the vocabulary, with SHACL</h2>
        <p className="text-muted-foreground">
          Live records are converted to RDF and validated with SHACL shapes. Status and job values are checked against the SKOS vocabularies themselves, not a copy of the list in code, so adding a concept to the vocabulary is the only change needed.
        </p>
        <pre className="overflow-x-auto rounded-xl border border-border bg-card p-5 font-mono text-[12.5px] leading-relaxed">{SHACL_SNIPPET}</pre>
        <p className="text-muted-foreground">
          Latest run: {fmt(shacl.focus_nodes)} records ({fmt(shacl.triples)} triples), {shacl.violations} violations
          {shacl.by_field.length ? <>, all in <code className="font-mono text-sm">{shacl.by_field.map((v) => v.field).join(', ')}</code>: the feed’s clock running a few seconds ahead of mine</> : null}.
        </p>
      </section>

      <section className="mt-14 space-y-5 text-lg leading-relaxed">
        <h2 className="text-2xl font-semibold tracking-tight">Change impact, by asking the graph</h2>
        <p className="text-muted-foreground">Lineage is only useful if you can query it. Before changing a field, one SPARQL query walks the lineage downstream to every API field and page that depends on it.</p>
        <pre className="overflow-x-auto rounded-xl border border-border bg-card p-5 font-mono text-[12.5px] leading-relaxed">{SPARQL_SNIPPET}</pre>
        {impact && (
          <p className="text-muted-foreground">
            Answer for <code className="font-mono text-sm">delays.on_time_pct</code>: {impact.api_fields.map((a) => a.replace(/^api_/, '/v1/').replace(':', ' → ')).join(', ')}; used on {impact.pages.join(', ')}.
          </p>
        )}
      </section>

      <section className="mt-14 space-y-5 text-lg leading-relaxed">
        <h2 className="text-2xl font-semibold tracking-tight">Where AI could help, safely</h2>
        <p className="text-muted-foreground">
          Not built yet, but the catalog makes it straightforward. A language model could draft definitions for new fields from their names, sample values and the source spec, or suggest which vocabulary concept a value belongs to. The model would only propose; a person approves, and the SHACL shapes and drift check gate what goes in. I’d measure it against definitions written by hand before trusting it with anything.
        </p>
      </section>

      <section className="mt-14 space-y-5 text-lg leading-relaxed">
        <h2 className="text-2xl font-semibold tracking-tight">Next</h2>
        <ul className="space-y-3 text-muted-foreground">
          <li>Run the drift check in CI, so an undocumented field fails the build.</li>
          <li>Rename <code className="font-mono text-sm">cancelled</code> and the health counters, using the impact query to update every consumer in the same change.</li>
          <li>Publish the vocabularies and catalog at stable URLs, so the identifiers in the graph resolve.</li>
          <li>Re-learn the hourly volume bounds monthly, and after timetable changes.</li>
        </ul>
      </section>

      <div className="mt-16 flex flex-wrap gap-3">
        <Link href="/projects/case-studies/live-transit-pipeline" className="btn-primary">The pipeline it describes <ArrowRight className="h-4 w-4" /></Link>
        <a href="https://github.com/mayankgulaty/mycodingjourney/tree/main/pipeline/metadata" className="btn-secondary" target="_blank" rel="noopener noreferrer">Source on GitHub ↗</a>
      </div>
      <p className="mt-6 font-mono text-xs text-muted-foreground">Report generated {report.generated_at.replace('T', ' ').replace('+00:00', ' UTC')} by pipeline/metadata/tools/profile.py.</p>
    </article>
  )
}
