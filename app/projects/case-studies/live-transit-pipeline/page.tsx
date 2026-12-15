import Link from 'next/link'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { getLive, signedMinutes } from '@/lib/transit'
import { LiveStrip } from '@/components/live-strip'

export const revalidate = 60

function Diagram() {
  const box = 'fill-[hsl(var(--card))] stroke-[hsl(var(--border))]'
  const label = 'fill-[hsl(var(--foreground))] font-mono text-[11px]'
  const note = 'fill-[hsl(var(--muted-foreground))] font-mono text-[9.5px]'
  const nodes = [
    { x: 10, w: 130, t: 'TFI GTFS-Realtime', n: 'protobuf, 1 req/min' },
    { x: 170, w: 140, t: 'Cron Trigger', n: 'every minute' },
    { x: 340, w: 150, t: 'Worker: extract', n: 'decode in ~3 ms' },
    { x: 520, w: 150, t: 'validate + transform', n: '5–6 checks per run' },
    { x: 700, w: 110, t: 'D1 (SQLite)', n: 'runs · series' },
  ]
  return (
    <svg viewBox="0 0 820 190" className="w-full min-w-[640px]" role="img" aria-label="Architecture: the TFI feed is read by a Worker on a cron trigger, decoded, validated and transformed, loaded into D1, and served by a read API to this site.">
      <defs>
        <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" className="fill-[hsl(var(--muted-foreground))]" />
        </marker>
      </defs>
      {nodes.map((b, i) => (
        <g key={b.t}>
          <rect x={b.x} y={30} width={b.w} height={54} rx={8} className={box} strokeWidth={1.2} />
          <text x={b.x + b.w / 2} y={53} textAnchor="middle" className={label}>{b.t}</text>
          <text x={b.x + b.w / 2} y={70} textAnchor="middle" className={note}>{b.n}</text>
          {i < nodes.length - 1 && <line x1={b.x + b.w + 4} y1={57} x2={nodes[i + 1].x - 6} y2={57} className="stroke-[hsl(var(--muted-foreground))]" strokeWidth={1.2} markerEnd="url(#arr)" />}
        </g>
      ))}
      <rect x={520} y={120} width={150} height={50} rx={8} className={box} strokeWidth={1.2} />
      <text x={595} y={142} textAnchor="middle" className={label}>read API (same Worker)</text>
      <text x={595} y={158} textAnchor="middle" className={note}>JSON + CSV, cached</text>
      <path d="M755 86 V145 H676" fill="none" className="stroke-[hsl(var(--muted-foreground))]" strokeWidth={1.2} markerEnd="url(#arr)" />
      <rect x={300} y={120} width={190} height={50} rx={8} className="fill-[hsl(var(--signal)/0.12)] stroke-[hsl(var(--signal))]" strokeWidth={1.2} />
      <text x={395} y={142} textAnchor="middle" className={label}>mycodingjourney.com</text>
      <text x={395} y={158} textAnchor="middle" className={note}>home strip · ops console · SQL</text>
      <line x1={516} y1={145} x2={496} y2={145} className="stroke-[hsl(var(--muted-foreground))]" strokeWidth={1.2} markerEnd="url(#arr)" />
    </svg>
  )
}

const CHECKS = [
  ['feed_fresh', 'The feed header is less than 3 minutes old. A stale feed is the most common silent failure in real-time data.'],
  ['row_count_in_range', 'Between a lower bound for the hour of the Dublin day, learned from history, and 4,000 vehicles. One fixed minimum made every night-time run warn; see the metadata case study.'],
  ['coordinates_valid', 'Fewer than 2% of positions fall outside Ireland or are missing.'],
  ['route_id_format', 'Route IDs in an unexpected shape are counted, then normalised. Upstream format drift should be visible, not silent.'],
  ['unique_vehicle_ids / unique_trip_ids', 'Duplicates would double-count buses and skew every average.'],
  ['delay_outliers', 'Delays beyond ±2 hours are excluded and counted, not silently averaged in.'],
  ['join_to_vehicles', 'At least half of the buses on Dublin roads match a trip update. If the join collapses, the delay numbers are meaningless.'],
]

export default async function LivePipelineCaseStudy() {
  const live = await getLive(60)
  const d = live?.delays
  return (
    <article className="container max-w-4xl pb-10 pt-12 md:pt-16">
      <Link href="/projects" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Work
      </Link>
      <p className="eyebrow mt-10">Case study · data engineering · running now</p>
      <h1 className="mt-4 text-4xl font-semibold leading-[1.05] tracking-[-0.03em] md:text-6xl">A production pipeline, running on this site</h1>
      <p className="mt-6 text-xl leading-relaxed text-muted-foreground">
        Every minute, a pipeline I built pulls Dublin&apos;s live bus feed, checks it, loads it and records how the run went. The numbers on my homepage come from it, and so does the ops console in the playground. It costs nothing to run.
      </p>

      <div className="mt-10">
        <LiveStrip initial={live} />
      </div>

      <section className="mt-16 space-y-5 text-lg leading-relaxed">
        <h2 className="text-2xl font-semibold tracking-tight">Why build it</h2>
        <p className="text-muted-foreground">
          My first Dublin bus project was a notebook-and-SQLite pipeline that I ran by hand. It proved the analysis, but nothing about operating data in production. Hiring managers ask about the second part: what happens when the feed is late, when a join quietly drops half the rows, when a retry double-counts. So I rebuilt it as a small system that runs by itself, and that I can be paged by.
        </p>
      </section>

      <section className="mt-14">
        <h2 className="text-2xl font-semibold tracking-tight">Architecture</h2>
        <div className="mt-6 overflow-x-auto rounded-xl border border-border bg-background p-4">
          <Diagram />
        </div>
        <ul className="mt-6 space-y-3 text-muted-foreground">
          <li><span className="text-foreground">Source:</span> Transport for Ireland&apos;s GTFS-Realtime API, two feeds: vehicle positions and trip updates (delays). The key allows about one request a minute, so the two feeds take turns: vehicles on even minutes, trip updates on odd minutes.</li>
          <li><span className="text-foreground">Compute:</span> one Cloudflare Worker with a cron trigger. No servers, no containers.</li>
          <li><span className="text-foreground">Storage:</span> D1 (SQLite at the edge): a <code className="font-mono text-sm">runs</code> table, fleet and delay time series, per-route delays every 15 minutes, and the latest snapshots.</li>
          <li><span className="text-foreground">Serving:</span> the same Worker answers a small read-only API (JSON and CSV) that this site proxies.</li>
        </ul>
      </section>

      <section className="mt-14 space-y-5 text-lg leading-relaxed">
        <h2 className="text-2xl font-semibold tracking-tight">Decisions worth explaining</h2>
        <div>
          <h3 className="font-medium">A hand-written protobuf decoder</h3>
          <p className="mt-2 text-muted-foreground">
            The trip-updates feed is 6.7 MB as JSON and 1.1 MB as protobuf. A Worker on the free plan gets about 10 ms of CPU per run, and parsing 6.7 MB of JSON blows through that. So I wrote a decoder that walks the protobuf wire format and reads only the dozen fields the pipeline needs, skipping the rest. It decodes about 3,500 trip updates in 3–5 ms and 1,300 vehicle positions in 1–2 ms. I checked its output against the JSON feed field by field.
          </p>
        </div>
        <div>
          <h3 className="font-medium">Delays only for buses actually on Dublin roads</h3>
          <p className="mt-2 text-muted-foreground">
            The trip-updates feed covers the whole country, including trips that haven&apos;t started. Averaging all of it gives a confident, wrong number. Each run joins trip updates to the latest vehicle snapshot inside a Greater Dublin bounding box, so the median delay describes buses that are out there right now{d ? ` (as I write this, ${signedMinutes(d.median_s)} across ${d.trips} buses)` : ''}.
          </p>
        </div>
        <div>
          <h3 className="font-medium">What the real feed taught me on day one</h3>
          <p className="mt-2 text-muted-foreground">
            The first run flagged 92 &ldquo;duplicate&rdquo; trips. They weren&apos;t duplicates: they were extra services the operator had added that day. They arrive marked ADDED, a value the GTFS-Realtime spec has since deprecated because its behaviour was never specified, and in this feed they carry no trip ID. The fix was to key trips on ID plus service date and count unkeyed added trips separately. Checks need testing against real data too. The same afternoon, the SQL Lab showed a route called &ldquo;1 13 c a#1&rdquo;: route 13&apos;s ID arrives with spaces where every other route has underscores. The parser now normalises both, and a <code className="font-mono text-sm">route_id_format</code> check counts IDs in unexpected shapes on every run.
          </p>
        </div>
        <div>
          <h3 className="font-medium">Idempotent loads</h3>
          <p className="mt-2 text-muted-foreground">
            Time-series rows are keyed by the feed&apos;s own timestamp and written with <code className="font-mono text-sm">INSERT OR IGNORE</code>. If a run is retried, or the feed hasn&apos;t moved since the last poll, nothing is double-counted.
          </p>
        </div>
        <div>
          <h3 className="font-medium">Staying inside free-tier limits on purpose</h3>
          <p className="mt-2 text-muted-foreground">
            D1&apos;s free plan allows 100,000 rows written a day. Storing every vehicle position every minute would be about 1.9 million. So raw positions live only in a snapshot that is overwritten, and history is kept as aggregates: about 26,000 rows a day, with retention jobs that trim old data nightly. Health numbers are computed every 10 minutes into a snapshot, so the homepage reads a handful of rows rather than a day of run history.
          </p>
        </div>
      </section>

      <section className="mt-14">
        <h2 className="text-2xl font-semibold tracking-tight">Data-quality checks on every run</h2>
        <p className="mt-3 text-lg text-muted-foreground">A run is <span className="text-live">ok</span> when every check passes, <span className="text-warn">warn</span> when data loaded but a check failed, <span className="text-destructive">fail</span> when nothing loaded, and <span className="text-foreground">throttled</span> when the feed said &ldquo;slow down&rdquo;.</p>
        <dl className="mt-6 divide-y divide-border border-y border-border">
          {CHECKS.map(([k, v]) => (
            <div key={k} className="grid gap-1 py-4 md:grid-cols-[260px_1fr] md:gap-6">
              <dt className="font-mono text-sm">{k}</dt>
              <dd className="text-muted-foreground">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-14 space-y-5 text-lg leading-relaxed">
        <h2 className="text-2xl font-semibold tracking-tight">What I&apos;d add with a team and a budget</h2>
        <ul className="space-y-3 text-muted-foreground">
          <li>Raw feed archived to object storage (R2 or S3) as Parquet, so history can be reprocessed when the logic changes.</li>
          <li>Alerting on the checks: a page when freshness breaks for 5 minutes, not just a red row.</li>
          <li>The static GTFS timetable joined in, for stop names and scheduled headways, and a proper dimensional model on top.</li>
          <li>Contract tests on the feed schema, so a change upstream fails loudly in CI rather than quietly in production.</li>
        </ul>
      </section>

      <div className="mt-16 flex flex-wrap gap-3">
        <Link href="/playground?open=ops" className="btn-primary">Open the ops console <ArrowRight className="h-4 w-4" /></Link>
        <Link href="/projects/case-studies/transit-metadata" className="btn-secondary">Its metadata catalog</Link>
        <Link href="/playground?open=sql" className="btn-secondary">Query the data with SQL</Link>
        <a href="https://github.com/mayankgulaty/mycodingjourney/tree/main/pipeline" className="btn-secondary" target="_blank" rel="noopener noreferrer">Source on GitHub ↗</a>
      </div>
    </article>
  )
}
