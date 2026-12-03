import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight, Download } from 'lucide-react'
import { getPublishedArticles } from '@/lib/articles'
import { formatDate } from '@/lib/utils'
import { siteConfig } from '@/lib/site'
import { getLive } from '@/lib/transit'
import { EXPERIENCE, SHIPPED } from '@/lib/profile'
import { LiveStrip } from '@/components/live-strip'

export const revalidate = 60

export const metadata: Metadata = {
  title: { absolute: siteConfig.title },
  description: siteConfig.description,
  alternates: { canonical: '/' },
}

const CASE_STUDIES = [
  {
    href: '/projects/case-studies/live-transit-pipeline',
    title: 'A production pipeline, running on this site',
    blurb: 'Every minute: pull Dublin’s live bus feed, decode it, check data quality, load it, and record every run. On Cloudflare Workers and D1, for €0 a month.',
    tags: ['Cloudflare Workers', 'D1 / SQLite', 'Protobuf', 'Data quality'],
    badge: 'live',
  },
  {
    href: '/projects/case-studies/dublin-bus-pipeline',
    title: 'Dublin Bus real-time pipeline in Python',
    blurb: 'The first version: GTFS-Realtime collection into SQLite, delay analytics and a Streamlit dashboard.',
    tags: ['Python', 'GTFS-RT', 'SQLite', 'Streamlit'],
  },
  {
    href: '/projects/case-studies/transit-delay-prediction',
    title: 'Predicting bus delays 15 minutes ahead',
    blurb: 'Feature engineering on real-time transit data and an XGBoost model, with an honest look at where it fails.',
    tags: ['Python', 'XGBoost', 'Feature engineering'],
  },
]

function SectionHead({ n, title, href, cta }: { n: string; title: string; href?: string; cta?: string }) {
  return (
    <div className="mb-8 flex items-end justify-between gap-6 border-b border-border pb-3">
      <h2 className="flex items-baseline gap-3 text-sm font-medium">
        <span className="font-mono text-xs text-signal">{n}</span>
        <span className="uppercase tracking-[0.12em]">{title}</span>
      </h2>
      {href && (
        <Link href={href} className="group inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          {cta} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  )
}

function yearOf(ym: string) {
  return ym.slice(0, 4)
}

export default async function HomePage() {
  const [articles, live] = await Promise.all([getPublishedArticles({ pageSize: 3 }).catch(() => ({ data: [] })), getLive(60)])
  const posts = articles.data.map((a) => ({
    slug: a.slug,
    title: a.title,
    date: formatDate(a.published_at || a.created_at),
    readingTime: a.reading_time,
  }))
  const [faders, ...otherApps] = SHIPPED
  const citi = EXPERIENCE.filter((e) => e.company === 'Citi')
  const earlier = EXPERIENCE.filter((e) => e.company !== 'Citi')

  return (
    <div className="container">
      {/* Hero */}
      <section className="grid gap-10 pb-14 pt-14 md:grid-cols-[1fr_auto] md:items-end md:pb-20 md:pt-24">
        <div className="reveal max-w-3xl">
          <p className="eyebrow flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-live" aria-hidden /> Dublin, Ireland · open to new roles
          </p>
          <h1 className="mt-6 text-[2.6rem] font-semibold leading-[1.02] tracking-[-0.035em] sm:text-6xl md:text-7xl">
            Data &amp; software engineer who <span className="font-serif font-normal italic tracking-normal">ships</span>.
          </h1>
          <p className="mt-7 max-w-2xl text-lg leading-relaxed text-muted-foreground md:text-xl">
            I&apos;ve built data systems at <span className="text-foreground">Citi</span> since 2017, and today I lead the move of a legacy data warehouse to{' '}
            <span className="text-foreground">AWS and Snowflake</span>. On my own time I ship products, like{' '}
            <a href="#shipped" className="text-foreground link-underline">Faders</a>, a live radio app on five Apple platforms.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <a href="/resume.pdf" className="btn-primary">
              <Download className="h-4 w-4" /> Download CV
            </a>
            <a href={`mailto:${siteConfig.author.email}`} className="btn-secondary">Email me</a>
            <Link href="/hire" className="group ml-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              For recruiters <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>
        <figure className="reveal hidden md:block" style={{ animationDelay: '120ms' }}>
          <img src="/me.jpg" alt="Mayank Gulaty" width={220} height={275} className="h-[275px] w-[220px] rounded-lg object-cover grayscale-[15%]" style={{ objectPosition: 'center 30%' }} />
        </figure>
      </section>

      {/* Live */}
      <div className="reveal" style={{ animationDelay: '200ms' }}>
        <LiveStrip initial={live} />
      </div>

      {/* Shipped */}
      <section id="shipped" className="scroll-mt-24 pt-24">
        <SectionHead n="01" title="Shipped" />
        <article className="grid gap-10 rounded-xl border border-border bg-card p-6 md:grid-cols-[1.15fr_1fr] md:p-10">
          <div className="flex flex-col">
            <div className="flex items-center gap-4">
              {faders.icon && <img src={faders.icon} alt="" width={56} height={56} className="h-14 w-14 rounded-[14px]" />}
              <div>
                <h3 className="text-2xl font-semibold tracking-tight">{faders.name}</h3>
                <p className="font-mono text-xs text-muted-foreground">{faders.kind}</p>
              </div>
            </div>
            <p className="mt-6 text-lg leading-relaxed">{faders.tagline}</p>
            <ul className="mt-6 space-y-3 text-[15px] text-muted-foreground">
              {faders.points.map((p) => (
                <li key={p} className="flex gap-3">
                  <span className="mt-2.5 h-1 w-3 flex-none bg-signal" aria-hidden />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
            <p className="mt-6 font-mono text-xs leading-relaxed text-muted-foreground">{faders.stack.join(' · ')}</p>
            <div className="mt-auto flex flex-wrap gap-3 pt-8">
              {faders.links.map((l, i) => (
                <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className={i === 0 ? 'btn-primary' : 'btn-secondary'}>
                  {l.label} <ArrowUpRight className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>
          <div className="flex items-end justify-center gap-4">
            {faders.shots?.map((s, i) => (
              <img
                key={s.src}
                src={s.src}
                alt={s.alt}
                width={330}
                height={717}
                loading="lazy"
                className={`w-[44%] max-w-[220px] rounded-[22px] border border-border shadow-[0_20px_50px_-20px_rgba(0,0,0,.45)] ${i === 1 ? 'mb-0' : 'mb-10'}`}
              />
            ))}
          </div>
        </article>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {otherApps.map((app) => (
            <article key={app.id} className="flex flex-col rounded-xl border border-border p-6">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="text-xl font-semibold tracking-tight">{app.name}</h3>
                <span className="font-mono text-[11px] text-muted-foreground">{app.kind}</span>
              </div>
              <p className="mt-3 text-muted-foreground">{app.tagline}</p>
              <p className="mt-2 text-sm text-muted-foreground">{app.points[0]}</p>
              <div className="mt-auto flex flex-wrap gap-x-5 gap-y-2 pt-5 text-sm">
                {app.links.map((l) => (
                  <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 link-underline">
                    {l.label} <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Engineering */}
      <section className="pt-24">
        <SectionHead n="02" title="Engineering" href="/projects" cta="All work" />
        <ul className="divide-y divide-border border-b border-border">
          {CASE_STUDIES.map((c) => (
            <li key={c.href}>
              <Link href={c.href} className="group grid gap-3 py-6 md:grid-cols-[1fr_auto] md:items-center md:gap-10">
                <div>
                  <h3 className="flex flex-wrap items-center gap-3 text-xl font-medium tracking-tight group-hover:text-signal">
                    {c.title}
                    {c.badge && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-live">
                        <span className="h-1.5 w-1.5 rounded-full bg-live" aria-hidden /> {c.badge}
                      </span>
                    )}
                  </h3>
                  <p className="mt-2 max-w-2xl text-muted-foreground">{c.blurb}</p>
                  <p className="mt-3 font-mono text-[11px] text-muted-foreground">{c.tags.join(' · ')}</p>
                </div>
                <ArrowRight className="hidden h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-foreground md:block" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Experience */}
      <section className="pt-24">
        <SectionHead n="03" title="Experience" href="/about" cta="More about me" />
        <div className="grid gap-10 md:grid-cols-[220px_1fr]">
          <div>
            <p className="text-3xl font-semibold tracking-tight">Citi</p>
            <p className="mt-1 font-mono text-xs text-muted-foreground">Dublin · 2017 to now</p>
          </div>
          <ol className="space-y-7">
            {citi.map((r) => (
              <li key={r.start} className="grid gap-1 md:grid-cols-[1fr_auto] md:gap-8">
                <div>
                  <h3 className="font-medium">{r.title}</h3>
                  <p className="mt-1 max-w-2xl text-muted-foreground">{r.summary}</p>
                </div>
                <p className="font-mono text-xs text-muted-foreground md:pt-1">
                  {yearOf(r.start)}–{r.end ? yearOf(r.end) : 'now'}
                </p>
              </li>
            ))}
          </ol>
          {earlier.map((r) => (
            <div key={r.start} className="contents">
              <div>
                <p className="text-xl font-semibold tracking-tight">{r.company}</p>
                <p className="mt-1 font-mono text-xs text-muted-foreground">{r.place} · {yearOf(r.start)}</p>
              </div>
              <div>
                <h3 className="font-medium">{r.title}</h3>
                <p className="mt-1 text-muted-foreground">{r.summary}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Writing */}
      <section className="pt-24">
        <SectionHead n="04" title="Writing" href="/blog" cta="All posts" />
        {posts.length === 0 ? (
          <p className="text-muted-foreground">New posts are on the way.</p>
        ) : (
          <ul className="divide-y divide-border border-b border-border">
            {posts.map((p) => (
              <li key={p.slug}>
                <Link href={`/blog/${p.slug}`} className="group flex flex-col gap-1 py-5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-8">
                  <span className="text-lg group-hover:text-signal">{p.title}</span>
                  <span className="flex-none font-mono text-xs text-muted-foreground">
                    {p.date}
                    {p.readingTime ? ` · ${p.readingTime} min` : ''}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Playground */}
      <section className="pt-24">
        <Link
          href="/playground"
          className="group relative block overflow-hidden rounded-xl bg-[#0d0d0c] px-6 py-12 text-[#ecebe6] md:px-12 md:py-16"
        >
          <svg className="pointer-events-none absolute -right-10 top-0 hidden h-full w-[48%] opacity-50 md:block" viewBox="0 0 400 240" aria-hidden preserveAspectRatio="xMaxYMid slice">
            <path d="M0 60 H140 L190 110 H400" stroke="#ff8a3d" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M40 200 H160 L190 170 V110 L230 70 H400" stroke="#4aa3ff" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M190 240 V110" stroke="#3ecf8e" strokeWidth="6" fill="none" strokeLinecap="round" />
            {[[140, 60], [190, 110], [300, 110], [160, 200], [230, 70], [330, 70], [190, 170]].map(([x, y]) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r="7" fill="#0d0d0c" stroke="#ecebe6" strokeWidth="3" />
            ))}
          </svg>
          <p className="relative font-mono text-xs uppercase tracking-[0.14em] text-[#ff8a3d]">The playground</p>
          <p className="relative mt-4 max-w-xl text-3xl font-semibold leading-tight tracking-tight md:text-5xl">
            It&apos;s 3 a.m. and the dashboard is wrong. Can you find out why?
          </p>
          <p className="relative mt-4 max-w-lg text-[#a9a7a0]">
            On-Call is a debugging game on real bus data. The playground also has a terminal, live SQL and my pipeline&apos;s ops console.
          </p>
          <span className="relative mt-8 inline-flex items-center gap-2 rounded-md bg-[#ecebe6] px-5 py-2.5 text-sm font-medium text-[#0d0d0c]">
            Enter the playground <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
      </section>
    </div>
  )
}
