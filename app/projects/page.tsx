import Link from 'next/link'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { SHIPPED } from '@/lib/profile'
import { CASE_STUDIES } from '@/lib/case-studies'

export default function WorkPage() {
  return (
    <div className="container max-w-5xl pb-10 pt-14 md:pt-20">
      <p className="eyebrow">Work</p>
      <h1 className="mt-5 max-w-3xl text-4xl font-semibold leading-[1.05] tracking-[-0.03em] md:text-6xl">
        Things I&apos;ve shipped, and how I built them.
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
        My day job is data engineering at Citi, which I can&apos;t show here. Everything on this page is my own work, built outside it.
      </p>

      <section className="mt-16">
        <h2 className="mb-6 flex items-baseline gap-3 border-b border-border pb-3 text-sm font-medium">
          <span className="font-mono text-xs text-signal">01</span><span className="uppercase tracking-[0.12em]">Apps</span>
        </h2>
        <div className="grid gap-4">
          {SHIPPED.map((a) => (
            <article key={a.id} className="grid gap-6 rounded-xl border border-border p-6 md:grid-cols-[1fr_1.3fr] md:p-8">
              <div>
                <div className="flex items-center gap-3">
                  {a.icon && <img src={a.icon} alt="" width={44} height={44} className="h-11 w-11 rounded-[11px]" />}
                  <div>
                    <h3 className="text-2xl font-semibold tracking-tight">{a.name}</h3>
                    <p className="font-mono text-xs text-muted-foreground">{a.kind}</p>
                  </div>
                </div>
                <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                  {a.links.map((l) => (
                    <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 link-underline">
                      {l.label} <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-lg">{a.tagline}</p>
                <ul className="mt-4 space-y-2 text-muted-foreground">
                  {a.points.map((p) => (
                    <li key={p} className="flex gap-3"><span className="mt-2.5 h-1 w-3 flex-none bg-signal" aria-hidden />{p}</li>
                  ))}
                </ul>
                <p className="mt-4 font-mono text-xs text-muted-foreground">{a.stack.join(' · ')}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-20">
        <h2 className="mb-2 flex items-baseline gap-3 border-b border-border pb-3 text-sm font-medium">
          <span className="font-mono text-xs text-signal">02</span><span className="uppercase tracking-[0.12em]">Case studies</span>
        </h2>
        <ul className="divide-y divide-border border-b border-border">
          {CASE_STUDIES.map((c) => (
            <li key={c.slug}>
              <Link href={`/projects/case-studies/${c.slug}`} className="group grid gap-2 py-6 md:grid-cols-[1fr_auto] md:items-center md:gap-10">
                <div>
                  <h3 className="flex flex-wrap items-center gap-3 text-xl font-medium tracking-tight group-hover:text-signal">
                    {c.title}
                    {c.live && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-live">
                        <span className="h-1.5 w-1.5 rounded-full bg-live" aria-hidden /> live
                      </span>
                    )}
                  </h3>
                  <p className="mt-2 max-w-2xl text-muted-foreground">{c.blurb}</p>
                  <p className="mt-3 font-mono text-[11px] text-muted-foreground">{c.tags.join(' · ')}</p>
                </div>
                <ArrowRight className="hidden h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1 md:block" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-20">
        <Link href="/playground" className="group flex flex-col justify-between gap-6 rounded-xl border border-border p-8 md:flex-row md:items-center">
          <div>
            <p className="eyebrow">03 · Playground</p>
            <p className="mt-3 text-2xl font-semibold tracking-tight">A terminal, live SQL, my pipeline&apos;s ops console and a 3 a.m. debugging game.</p>
          </div>
          <span className="btn-primary flex-none">Enter <ArrowRight className="h-4 w-4" /></span>
        </Link>
      </section>
    </div>
  )
}
