import Link from 'next/link'
import { ArrowRight, Download } from 'lucide-react'
import { EXPERIENCE, SHIPPED } from '@/lib/profile'

const SKILLS = [
  { label: 'Languages', items: ['Python', 'SQL', 'TypeScript', 'Swift'] },
  { label: 'Data', items: ['Apache Spark (PySpark)', 'Airflow', 'Snowflake', 'Redshift', 'Hadoop', 'ETL / ELT design', 'Data modelling'] },
  { label: 'Cloud', items: ['AWS (S3, Glue, Lambda, EMR)', 'Cloudflare Workers and D1', 'Docker', 'CI/CD'] },
  { label: 'Product', items: ['React / Next.js', 'SwiftUI', 'PostgreSQL / Supabase', 'StoreKit 2'] },
  { label: 'Governance', items: ['Data lineage', 'Data-quality frameworks', 'Regulatory compliance'] },
]

const CERTS = [
  'Snowflake: Hands On Essentials (Data Warehouse, Data Applications, Data Sharing)',
  'AWS: Machine Learning Foundations',
  'Udacity: AI Programming with Python Nanodegree',
  'SQL: Writing Advanced SQL Queries',
]

const PRINCIPLES = [
  ['Boring and correct beats clever.', 'A pipeline earns trust by being idempotent, observable and dull to operate.'],
  ['Measure before you argue.', 'Row counts, freshness and a query plan settle most debates faster than opinions.'],
  ['Ship, then sharpen.', 'My apps went out small and got better in public. Feedback from real users beats a perfect plan.'],
  ['Write it down.', 'Runbooks, decision records and blog posts. Future me, and my team, will thank me.'],
]

export default function AboutPage() {
  return (
    <div className="container max-w-5xl pb-10 pt-14 md:pt-20">
      <div className="grid gap-12 md:grid-cols-[1fr_260px]">
        <div>
          <p className="eyebrow">About</p>
          <h1 className="mt-5 text-4xl font-semibold leading-[1.05] tracking-[-0.03em] md:text-6xl">
            I like systems that keep working when nobody is watching.
          </h1>
          <div className="mt-8 space-y-5 text-lg leading-relaxed text-muted-foreground">
            <p>
              I&apos;m Mayank, a data and software engineer in Dublin. I joined <span className="text-foreground">Citi</span> in 2017 as a developer, and today I&apos;m an Assistant Vice President on the data engineering side, leading the move of a legacy data warehouse to <span className="text-foreground">AWS and Snowflake</span>: ETL orchestration, data models and the governance a bank needs around them.
            </p>
            <p>
              Outside work I build products end to end. <span className="text-foreground">Faders</span> is a live radio app I designed, built and shipped on every Apple platform it runs on. <span className="text-foreground">Quarry</span> helps people practise SQL and Python interviews. This site runs on a pipeline I built for fun and operate like production.
            </p>
            <p>
              That mix is the point: I understand data at warehouse scale, and I can ship the product that sits on top of it.
            </p>
          </div>
          <div className="mt-9 flex flex-wrap gap-3">
            <a href="/resume.pdf" className="btn-primary"><Download className="h-4 w-4" /> Download CV</a>
            <Link href="/hire" className="btn-secondary">For recruiters <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </div>
        <figure className="md:pt-16">
          <img src="/me.jpg" alt="Mayank Gulaty" width={260} height={325} className="h-[325px] w-full max-w-[260px] rounded-lg object-cover" style={{ objectPosition: 'center 30%' }} />
        </figure>
      </div>

      <section className="mt-24 grid gap-10 md:grid-cols-[220px_1fr]">
        <h2 className="eyebrow pt-1">How I work</h2>
        <ul className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
          {PRINCIPLES.map(([t, d]) => (
            <li key={t}>
              <p className="font-medium">{t}</p>
              <p className="mt-1 text-muted-foreground">{d}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-20 grid gap-10 md:grid-cols-[220px_1fr]">
        <h2 className="eyebrow pt-1">Experience</h2>
        <ol className="relative space-y-9 border-l border-border pl-6">
          {EXPERIENCE.map((e) => (
            <li key={e.start} className="relative">
              <span className={`absolute -left-[29px] top-2 h-2.5 w-2.5 rounded-full border-2 border-background ${e.end ? 'bg-muted-foreground' : 'bg-signal'}`} aria-hidden />
              <p className="font-mono text-xs text-muted-foreground">
                {e.start.slice(0, 4)}–{e.end ? e.end.slice(0, 4) : 'now'} · {e.company}, {e.place}
              </p>
              <h3 className="mt-1 text-lg font-medium">{e.title}</h3>
              <p className="mt-1 text-muted-foreground">{e.summary}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-20 grid gap-10 md:grid-cols-[220px_1fr]">
        <h2 className="eyebrow pt-1">Things I&apos;ve shipped</h2>
        <ul className="divide-y divide-border border-y border-border">
          {SHIPPED.map((a) => (
            <li key={a.id} className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
              <a href={a.links[0].href} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap font-medium hover:text-signal">{a.name} ↗</a>
              <span className="text-sm text-muted-foreground sm:text-right">{a.tagline}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-20 grid gap-10 md:grid-cols-[220px_1fr]">
        <h2 className="eyebrow pt-1">Skills</h2>
        <dl className="space-y-5">
          {SKILLS.map((g) => (
            <div key={g.label} className="grid gap-1 sm:grid-cols-[140px_1fr]">
              <dt className="text-sm font-medium">{g.label}</dt>
              <dd className="font-mono text-sm leading-relaxed text-muted-foreground">{g.items.join(' · ')}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-20 grid gap-10 md:grid-cols-[220px_1fr]">
        <h2 className="eyebrow pt-1">Certifications</h2>
        <ul className="space-y-2 text-muted-foreground">
          {CERTS.map((c) => <li key={c}>{c}</li>)}
        </ul>
      </section>
    </div>
  )
}
