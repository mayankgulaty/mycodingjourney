import Link from 'next/link'
import { ArrowRight, ArrowUpRight, Download, Mail } from 'lucide-react'
import { siteConfig } from '@/lib/site'
import { EXPERIENCE, ROLES_WANTED, SKILL_GROUPS, type RoleKey } from '@/lib/profile'

const EVIDENCE: Record<RoleKey, { title: string; text: string; href?: string; external?: boolean; note?: string }[]> = {
  data: [
    { title: 'A metadata catalog for live data', text: 'Every field’s meaning, valid values and lineage in one place, checked against the real data. It found six problems, including alerts that fired every night for nothing.', href: '/projects/case-studies/transit-metadata' },
    { title: 'Warehouse migration at Citi', text: 'Leading the move of a bank’s old data warehouse to the cloud (AWS and Snowflake): moving the data, modelling it, and keeping it correct.', note: 'My day job, so there is no public write-up. I’m happy to talk it through.' },
    { title: 'Live Dublin bus data on this site', text: 'A system I built that collects every Dublin bus’s position and delay each minute, checks the data and stores it, by itself.', href: '/projects/case-studies/live-transit-pipeline' },
    { title: 'Its control room', text: 'Every run of that system, whether its checks passed, and a map you can filter by bus route.', href: '/playground?open=ops' },
    { title: 'Quarry', text: 'An iPhone app I built for practising data interview questions (SQL and Python).', href: 'https://apps.apple.com/us/app/quarry-sql-data-interview/id6785931623', external: true },
  ],
  software: [
    { title: 'Faders', text: 'A live radio app on iPhone, iPad, Mac, Apple Watch, CarPlay, Apple TV and Apple Vision Pro. Designed, built and shipped solo.', href: 'https://apps.apple.com/app/id6825091695', external: true },
    { title: 'Labnest', text: 'An iPhone, iPad and Apple Watch app for managing your own home server, with no server or account of its own.', href: 'https://labnest.ie', external: true },
    { title: 'This site', text: 'Designed and built by me: the pages, the blog and its editor, and the interactive playground.', href: '/projects/case-studies/portfolio-website' },
    { title: 'Live Dublin bus data on this site', text: 'A small back-end service that runs every minute and feeds the live map on my homepage.', href: '/projects/case-studies/live-transit-pipeline' },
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
        <h2 className="eyebrow pt-1">Examples of my work</h2>
        <ul className="divide-y divide-border border-y border-border">
          {EVIDENCE[role].map((e) => {
            const inner = (
              <>
                <div>
                  <h3 className="font-medium group-hover:text-signal">{e.title}</h3>
                  <p className="mt-1 text-muted-foreground">{e.text}</p>
                  {e.note && <p className="mt-2 font-mono text-[11px] text-muted-foreground">{e.note}</p>}
                </div>
                {!e.href ? null : e.external ? <ArrowUpRight className="h-4 w-4 flex-none text-muted-foreground" /> : <ArrowRight className="h-4 w-4 flex-none text-muted-foreground" />}
              </>
            )
            return (
              <li key={e.title}>
                {!e.href ? (
                  <div className="flex items-start justify-between gap-6 py-5">{inner}</div>
                ) : e.external ? (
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
