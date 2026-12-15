import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight, Download, Mail } from 'lucide-react'
import { getPublishedArticles } from '@/lib/articles'
import { formatDate } from '@/lib/utils'
import { siteConfig } from '@/lib/site'
import { getLive } from '@/lib/transit'
import { EXPERIENCE, SHIPPED, SKILL_GROUPS, YEARS_AT_CITI } from '@/lib/profile'
import { LiveDublin } from '@/components/live-dublin'
import { Reveal } from '@/components/reveal'

export const revalidate = 60

export const metadata: Metadata = {
  title: { absolute: siteConfig.title },
  description: siteConfig.description,
  alternates: { canonical: '/' },
}

const WRITEUPS = [
  {
    href: '/projects/case-studies/transit-metadata',
    title: 'Describing data so people can trust it',
    blurb: 'A catalog that says what every field means and where it comes from, then checks the live data against it. It found six real problems.',
    tags: ['Metadata', 'Knowledge graph', 'Data quality'],
  },
  {
    href: '/projects/case-studies/live-transit-pipeline',
    title: 'How the live bus data on this site works',
    blurb: 'The system behind the numbers above: how it collects, checks and stores the data every minute, for free.',
    tags: ['Cloudflare Workers', 'SQLite', 'Data quality'],
  },
  {
    href: '/projects/case-studies/dublin-bus-pipeline',
    title: 'My first Dublin bus data project',
    blurb: 'A Python version that collected bus data and showed delays on a dashboard.',
    tags: ['Python', 'SQLite', 'Streamlit'],
  },
  {
    href: '/projects/case-studies/transit-delay-prediction',
    title: 'Predicting bus delays 15 minutes ahead',
    blurb: 'A machine-learning experiment, and an honest look at where it gets things wrong.',
    tags: ['Python', 'Machine learning'],
  },
]

const DO = [
  {
    title: 'Data engineering',
    plain: 'I build the systems that collect, clean and move a company’s data, so the reports and decisions built on it can be trusted.',
    examples: [
      'Moving a bank’s data warehouse to the cloud (AWS and Snowflake)',
      'Automatic checks that catch bad data before it reaches a report',
      'Writing down what data means, which values are allowed and where it comes from, so people can trust it',
      'Data pipelines in Python, SQL, Spark and Airflow',
    ],
    href: '/hire?role=data',
  },
  {
    title: 'Software engineering',
    plain: 'I build products people use, from the first idea to launch: websites, back-end services and iPhone apps.',
    examples: [
      'Faders, a radio app I built alone and launched on the App Store',
      'Websites and web apps in TypeScript and React',
      'Running what I build, after launch, by myself',
    ],
    href: '/hire?role=software',
  },
]

function SectionHead({ title, href, cta, note }: { title: string; href?: string; cta?: string; note?: string }) {
  return (
    <div className="mb-8 border-b border-border pb-3">
      <div className="flex items-end justify-between gap-6">
        <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h2>
        {href && (
          <Link href={href} className="group inline-flex flex-none items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            {cta} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        )}
      </div>
      {note && <p className="mt-2 max-w-2xl text-muted-foreground">{note}</p>}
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
  const current = EXPERIENCE[0]
  const skills = SKILL_GROUPS.flatMap((g) => g.items)
  const headline = ['Data', 'engineer', 'at', 'Citi.', 'I', 'also', 'build', 'apps.']

  return (
    <div className="container">
      {/* Hero: who, what, where, and how to reach me, in plain words */}
      <section className="grid gap-10 pb-12 pt-14 md:grid-cols-[1fr_auto] md:items-end md:pb-16 md:pt-24">
        <div className="max-w-3xl">
          <p className="eyebrow reveal flex items-center gap-2">
            <span className="live-dot" aria-hidden /> Open to new roles · Dublin, Ireland
          </p>
          <p className="reveal mt-6 text-lg text-muted-foreground" style={{ animationDelay: '60ms' }}>Hi, I&apos;m Mayank Gulaty.</p>
          <h1 className="word-rise mt-2 text-[2.6rem] font-semibold leading-[1.02] tracking-[-0.035em] sm:text-6xl md:text-7xl">
            {headline.map((w, i) => (
              <span key={i} style={{ animationDelay: `${120 + i * 70}ms` }} className={w === 'apps.' ? 'font-serif font-normal italic tracking-normal text-signal' : ''}>
                {w}
                {i < headline.length - 1 ? '\u00a0' : ''}
              </span>
            ))}
          </h1>
          <p className="reveal mt-7 max-w-2xl text-lg leading-relaxed text-muted-foreground md:text-xl" style={{ animationDelay: '700ms' }}>
            For {YEARS_AT_CITI}+ years at <span className="text-foreground">Citi</span> I&apos;ve built the systems that move and check a global bank&apos;s data. Today I lead the move of an old data warehouse to the cloud. In my own time I build apps, including <span className="text-foreground">Faders</span>, a radio app on the App Store.
          </p>
          <div className="reveal mt-9 flex flex-wrap items-center gap-3" style={{ animationDelay: '820ms' }}>
            <a href="/resume.pdf" className="btn-primary"><Download className="h-4 w-4" /> Download my CV</a>
            <a href={`mailto:${siteConfig.author.email}`} className="btn-secondary"><Mail className="h-4 w-4" /> Email me</a>
            <a href={siteConfig.links.linkedin} target="_blank" rel="noopener noreferrer" className="btn-secondary">LinkedIn <ArrowUpRight className="h-4 w-4" /></a>
          </div>
        </div>
        <figure className="reveal hidden md:block" style={{ animationDelay: '300ms' }}>
          <img src="/me.jpg" alt="Mayank Gulaty" width={220} height={275} className="h-[275px] w-[220px] rounded-lg object-cover" style={{ objectPosition: '62% 35%' }} />
        </figure>
      </section>

      {/* Quick facts: the things a recruiter scans for */}
      <Reveal>
        <dl className="grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Current role', `${current.title}, ${current.company}`],
            ['Experience', `${YEARS_AT_CITI}+ years at Citi, since 2017`],
            ['Looking for', 'Senior data engineering or software engineering roles'],
            ['Location', 'Dublin, Ireland. Hybrid or remote'],
          ].map(([k, v]) => (
            <div key={k} className="bg-card p-5">
              <dt className="eyebrow">{k}</dt>
              <dd className="mt-2 text-[15px] leading-snug">{v}</dd>
            </div>
          ))}
        </dl>
      </Reveal>
      <Reveal className="marquee mt-6" delay={100}>
        <div className="marquee-track" aria-label={`Skills: ${skills.join(', ')}`}>
          {[0, 1].map((k) => (
            <ul key={k} className="flex flex-none gap-3 pr-3" aria-hidden={k === 1}>
              {skills.map((s) => (
                <li key={s} className="whitespace-nowrap rounded-full border border-border px-4 py-1.5 text-sm text-muted-foreground">{s}</li>
              ))}
            </ul>
          ))}
        </div>
      </Reveal>

      {/* Latest project: one result, in plain words */}
      <Reveal as="section" className="pt-16">
        <Link href="/projects/case-studies/transit-metadata" className="lift group grid gap-8 rounded-xl border border-border bg-card p-7 md:grid-cols-[1fr_auto] md:items-center md:p-9">
          <div>
            <p className="eyebrow">Latest project · data quality and metadata</p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight md:text-3xl">Describing data so people can trust it</h2>
            <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">
              I wrote down what every piece of data in my live bus pipeline means, then had programs check the real data against it. It found six real problems. One fix cut night-time warnings from 327 to 12.
            </p>
            <span className="mt-5 inline-flex items-center gap-1 text-sm font-medium">
              Read the case study <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </span>
          </div>
          <div className="md:border-l md:border-border md:pl-10">
            <p className="font-mono text-4xl tracking-tight md:text-5xl">327 <span className="text-muted-foreground">→</span> <span className="text-signal">12</span></p>
            <p className="mt-2 max-w-[16rem] text-sm text-muted-foreground">warnings between midnight and 7 a.m., the night before and after the fix</p>
          </div>
        </Link>
      </Reveal>

      {/* Live map */}
      <Reveal as="section" className="pt-20">
        <LiveDublin initial={live} />
      </Reveal>

      {/* What I do, in everyday words */}
      <section className="pt-24">
        <Reveal><SectionHead title="What I can do for your team" href="/hire" cta="Recruiter summary" /></Reveal>
        <div className="grid gap-4 md:grid-cols-2">
          {DO.map((d, i) => (
            <Reveal key={d.title} delay={i * 120}>
              <Link href={d.href} className="lift group flex h-full flex-col rounded-xl border border-border bg-card p-7">
                <h3 className="text-xl font-semibold tracking-tight">{d.title}</h3>
                <p className="mt-3 leading-relaxed text-muted-foreground">{d.plain}</p>
                <ul className="mt-5 space-y-2.5 text-[15px]">
                  {d.examples.map((e) => (
                    <li key={e} className="flex gap-3">
                      <span className="mt-2.5 h-1 w-3 flex-none bg-signal" aria-hidden />
                      {e}
                    </li>
                  ))}
                </ul>
                <span className="mt-auto inline-flex items-center gap-1 pt-6 text-sm text-muted-foreground group-hover:text-foreground">
                  Hiring for this? <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Experience */}
      <section className="pt-24">
        <Reveal><SectionHead title="Experience" href="/about" cta="More about me" /></Reveal>
        <ol className="relative space-y-8 border-l border-border pl-6 md:ml-2">
          {EXPERIENCE.map((r, i) => (
            <Reveal as="li" key={r.start} delay={i * 80} className="relative">
              <span className={`absolute -left-[29.5px] top-2 h-2.5 w-2.5 rounded-full ${r.end ? 'bg-border' : 'bg-signal'}`} aria-hidden />
              <p className="font-mono text-xs text-muted-foreground">
                {yearOf(r.start)}–{r.end ? yearOf(r.end) : 'now'} · {r.company}, {r.place}
              </p>
              <h3 className="mt-1 text-lg font-medium">{r.title}</h3>
              <p className="mt-1 max-w-2xl text-muted-foreground">{r.summary}</p>
            </Reveal>
          ))}
        </ol>
      </section>

      {/* Apps */}
      <section id="shipped" className="scroll-mt-24 pt-24">
        <Reveal><SectionHead title="Apps I've built and launched" note="Built on my own, outside my day job, and used by real people." /></Reveal>
        <Reveal>
          <article className="grid gap-10 overflow-hidden rounded-xl border border-border bg-card p-6 md:grid-cols-[1.15fr_1fr] md:p-10">
            <div className="flex flex-col">
              <div className="flex items-center gap-4">
                {faders.icon && <img src={faders.icon} alt="" width={56} height={56} className="h-14 w-14 rounded-[14px]" />}
                <div>
                  <h3 className="text-2xl font-semibold tracking-tight">{faders.name}</h3>
                  <p className="text-sm text-muted-foreground">Live radio app on the App Store</p>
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
              <div className="mt-auto flex flex-wrap gap-3 pt-8">
                {faders.links.map((l, i) => (
                  <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className={i === 0 ? 'btn-primary' : 'btn-secondary'}>
                    {l.label} <ArrowUpRight className="h-4 w-4" />
                  </a>
                ))}
              </div>
            </div>
            <div className="phones flex items-end justify-center gap-4">
              {faders.shots?.map((s, i) => (
                <img
                  key={s.src}
                  src={s.src}
                  alt={s.alt}
                  width={330}
                  height={717}
                  loading="lazy"
                  className={`phone w-[44%] max-w-[220px] rounded-[22px] border border-border shadow-[0_20px_50px_-20px_rgba(0,0,0,.45)] ${i === 1 ? 'phone-b mb-0' : 'phone-a mb-10'}`}
                />
              ))}
            </div>
          </article>
        </Reveal>
        <div className={`mt-4 grid gap-4 ${otherApps.length > 1 ? 'md:grid-cols-2' : ''}`}>
          {otherApps.map((app, i) => (
            <Reveal key={app.id} delay={i * 120}>
              <article className="lift flex h-full flex-col rounded-xl border border-border p-6">
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="text-xl font-semibold tracking-tight">{app.name}</h3>
                  <span className="text-xs text-muted-foreground">{app.kind}</span>
                </div>
                <p className="mt-3 text-muted-foreground">{app.tagline}</p>
                <div className="mt-auto flex flex-wrap gap-x-5 gap-y-2 pt-5 text-sm">
                  {app.links.map((l) => (
                    <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 link-underline">
                      {l.label} <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  ))}
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Technical depth, clearly labelled and last */}
      <section className="pt-24">
        <Reveal><SectionHead title="For engineers" note="Technical write-ups and things to play with, if you want the detail." href="/projects" cta="All work" /></Reveal>
        <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
          <Reveal>
            <ul className="divide-y divide-border border-y border-border">
              {WRITEUPS.map((c) => (
                <li key={c.href}>
                  <Link href={c.href} className="group grid gap-2 py-5 md:grid-cols-[1fr_auto] md:items-center md:gap-8">
                    <div>
                      <h3 className="text-lg font-medium tracking-tight group-hover:text-signal">{c.title}</h3>
                      <p className="mt-1 text-muted-foreground">{c.blurb}</p>
                      <p className="mt-2 font-mono text-[11px] text-muted-foreground">{c.tags.join(' · ')}</p>
                    </div>
                    <ArrowRight className="hidden h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-foreground md:block" />
                  </Link>
                </li>
              ))}
              {posts.slice(0, 2).map((p) => (
                <li key={p.slug}>
                  <Link href={`/blog/${p.slug}`} className="group flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:justify-between sm:gap-8">
                    <span className="group-hover:text-signal">
                      <span className="mr-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Blog</span>
                      {p.title}
                    </span>
                    <span className="flex-none font-mono text-xs text-muted-foreground">{p.readingTime ? `${p.readingTime} min` : p.date}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={150}>
            <Link href="/playground" className="group relative flex h-full flex-col overflow-hidden rounded-xl bg-[#0d0d0c] p-7 text-[#ecebe6]">
              <svg className="pointer-events-none absolute -right-6 -top-4 h-48 w-64 opacity-60" viewBox="0 0 400 240" aria-hidden>
                <path className="draw" d="M0 60 H140 L190 110 H400" stroke="#ff8a3d" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                <path className="draw" style={{ animationDelay: '0.3s' }} d="M40 200 H160 L190 170 V110 L230 70 H400" stroke="#4aa3ff" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                <path className="draw" style={{ animationDelay: '0.6s' }} d="M190 240 V110" stroke="#3ecf8e" strokeWidth="6" fill="none" strokeLinecap="round" />
                <circle r="6" fill="#ecebe6">
                  <animateMotion dur="6s" repeatCount="indefinite" path="M0 60 H140 L190 110 H400" />
                </circle>
                <circle r="6" fill="#ecebe6">
                  <animateMotion dur="7s" begin="1s" repeatCount="indefinite" path="M40 200 H160 L190 170 V110 L230 70 H400" />
                </circle>
              </svg>
              <p className="relative mt-24 font-mono text-xs uppercase tracking-[0.14em] text-[#ff8a3d]">Just for fun</p>
              <p className="relative mt-3 text-2xl font-semibold leading-tight tracking-tight">The playground</p>
              <p className="relative mt-2 text-[#a9a7a0]">My work as a transit map, with a 3 a.m. debugging game and a terminal.</p>
              <span className="relative mt-auto inline-flex items-center gap-2 pt-6 text-sm">
                Take a look <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          </Reveal>
        </div>
      </section>
    </div>
  )
}
