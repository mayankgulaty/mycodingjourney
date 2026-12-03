import Link from 'next/link'
import { ArrowRight, ArrowUpRight, Download, Mail } from 'lucide-react'
import { siteConfig } from '@/lib/site'
import { EXPERIENCE, ROLES_WANTED, SKILL_GROUPS, type RoleKey } from '@/lib/profile'

const EVIDENCE: Record<RoleKey, { title: string; text: string; href: string; external?: boolean }[]> = {
  data: [
    { title: 'Warehouse migration at Citi', text: 'Leading the move of a legacy data warehouse to AWS and Snowflake: ETL orchestration, modelling, governance.', href: '/about' },
    { title: 'A live pipeline on this site', text: 'Extract, validate, load and observe Dublin’s bus feed every minute, with data-quality checks and run history.', href: '/projects/case-studies/live-transit-pipeline' },
    { title: 'The ops console', text: 'Real runs, freshness and failed checks from that pipeline, plus SQL on its data in your browser.', href: '/playground?open=ops' },
    { title: 'Quarry', text: 'An iOS app for practising SQL, pandas and Python interview problems, graded on the device.', href: 'https://apps.apple.com/us/app/quarry-sql-data-interview/id6785931623', external: true },
  ],
  software: [
    { title: 'Faders', text: 'A live radio app on iPhone, iPad, Apple Watch, CarPlay and Apple TV. Designed, built and shipped solo.', href: 'https://apps.apple.com/app/id6825091695', external: true },
    { title: 'This site', text: 'Next.js 16 on Cloudflare Workers, a Supabase-backed blog with its own CMS, and a playground built from scratch.', href: '/projects/case-studies/portfolio-website' },
    { title: 'A live pipeline on this site', text: 'A Worker on a cron trigger, a hand-written protobuf decoder, D1, and a small read API.', href: '/projects/case-studies/live-transit-pipeline' },
    { title: 'VoiceStudio', text: 'Open-source, fully local voice cloning, dubbing and dictation.', href: 'https://github.com/mayankgulaty/voicestudio', external: true },
  ],
}

export default async function HirePage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const { role: raw } = await searchParams
  const role: RoleKey = raw === 'software' ? 'software' : 'data'
  const r = ROLES_WANTED[role]
  const current = EXPERIENCE[0]
  const skills = role === 'data' ? SKILL_GROUPS : [...SKILL_GROUPS].reverse()
  const subject = encodeURIComponent(`${r.title} role`)

  return (
    <div className="container max-w-5xl pb-10 pt-14 md:pt-20">
      <p className="eyebrow">For recruiters and hiring managers</p>

      <div className="mt-6 inline-flex rounded-lg border border-border p-1 text-sm" role="tablist" aria-label="Role">
        {(Object.keys(ROLES_WANTED) as RoleKey[]).map((k) => (
          <Link
            key={k}
            href={`/hire?role=${k}`}
            role="tab"
            aria-selected={k === role}
            scroll={false}
            className={`rounded-md px-4 py-1.5 transition-colors ${k === role ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground'}`}
          >
            {k === 'data' ? 'Data engineering' : 'Software engineering'}
          </Link>
        ))}
      </div>

      <h1 className="mt-8 text-4xl font-semibold leading-[1.05] tracking-[-0.03em] md:text-6xl">
        Hiring a {r.title.toLowerCase()}?
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-muted-foreground md:text-xl">{r.pitch}</p>

      <dl className="mt-12 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Now', `${current.title}, ${current.company}`],
          ['Experience', 'At Citi since 2017, after Nagarro'],
          ['Location', 'Dublin, Ireland. Hybrid or remote'],
          ['Looking for', r.title],
        ].map(([k, v]) => (
          <div key={k} className="bg-card p-5">
            <dt className="eyebrow">{k}</dt>
            <dd className="mt-2 text-[15px] leading-snug">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-8 flex flex-wrap gap-3">
        <a href="/resume.pdf" className="btn-primary"><Download className="h-4 w-4" /> Download CV (PDF)</a>
        <a href={`mailto:${siteConfig.author.email}?subject=${subject}`} className="btn-secondary"><Mail className="h-4 w-4" /> Email me</a>
        <a href={siteConfig.links.linkedin} target="_blank" rel="noopener noreferrer" className="btn-secondary">LinkedIn <ArrowUpRight className="h-4 w-4" /></a>
      </div>

      <section className="mt-20 grid gap-10 md:grid-cols-[220px_1fr]">
        <h2 className="eyebrow pt-1">What I&apos;d focus on</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {r.focus.map((f) => (
            <li key={f} className="flex gap-3 text-lg">
              <span className="mt-3 h-1 w-3 flex-none bg-signal" aria-hidden />
              {f}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-16 grid gap-10 md:grid-cols-[220px_1fr]">
        <h2 className="eyebrow pt-1">Evidence</h2>
        <ul className="divide-y divide-border border-y border-border">
          {EVIDENCE[role].map((e) => {
            const inner = (
              <>
                <div>
                  <h3 className="font-medium group-hover:text-signal">{e.title}</h3>
                  <p className="mt-1 text-muted-foreground">{e.text}</p>
                </div>
                {e.external ? <ArrowUpRight className="h-4 w-4 flex-none text-muted-foreground" /> : <ArrowRight className="h-4 w-4 flex-none text-muted-foreground" />}
              </>
            )
            return (
              <li key={e.title}>
                {e.external ? (
                  <a href={e.href} target="_blank" rel="noopener noreferrer" className="group flex items-start justify-between gap-6 py-5">{inner}</a>
                ) : (
                  <Link href={e.href} className="group flex items-start justify-between gap-6 py-5">{inner}</Link>
                )}
              </li>
            )
          })}
        </ul>
      </section>

      <section className="mt-16 grid gap-10 md:grid-cols-[220px_1fr]">
        <h2 className="eyebrow pt-1">Skills</h2>
        <div className="space-y-6">
          {skills.map((g) => (
            <div key={g.label}>
              <h3 className="text-sm font-medium">{g.label}</h3>
              <p className="mt-2 font-mono text-sm leading-relaxed text-muted-foreground">{g.items.join(' · ')}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-16 grid gap-10 md:grid-cols-[220px_1fr]">
        <h2 className="eyebrow pt-1">Career</h2>
        <ol className="space-y-5">
          {EXPERIENCE.map((e) => (
            <li key={e.start} className="grid gap-1 sm:grid-cols-[1fr_auto] sm:gap-6">
              <div>
                <p className="font-medium">{e.title} <span className="text-muted-foreground">· {e.company}, {e.place}</span></p>
                <p className="mt-1 text-sm text-muted-foreground">{e.summary}</p>
              </div>
              <p className="font-mono text-xs text-muted-foreground sm:pt-1">{e.start.slice(0, 4)}–{e.end ? e.end.slice(0, 4) : 'now'}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
