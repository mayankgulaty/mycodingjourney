import Link from 'next/link'
import { siteConfig } from '@/lib/site'

export function Footer() {
  const year = new Date().getFullYear()
  return (
    <footer className="mt-24 border-t border-border">
      <div className="container grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <p className="text-2xl font-semibold tracking-tight">Let&apos;s talk.</p>
          <p className="mt-2 max-w-sm text-muted-foreground">
            Open to data and software engineering roles in Dublin, or remote.
          </p>
          <a href={`mailto:${siteConfig.author.email}`} className="mt-4 inline-block font-mono text-sm link-underline">
            {siteConfig.author.email}
          </a>
        </div>
        <nav aria-label="Site" className="text-sm">
          <p className="eyebrow mb-3">Site</p>
          <ul className="space-y-2">
            {[
              ['/projects', 'Work'],
              ['/blog', 'Writing'],
              ['/playground', 'Playground'],
              ['/about', 'About'],
              ['/hire', 'Hire me'],
              ['/contact', 'Contact'],
            ].map(([href, label]) => (
              <li key={href}>
                <Link href={href} className="text-muted-foreground hover:text-foreground">{label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Elsewhere" className="text-sm">
          <p className="eyebrow mb-3">Elsewhere</p>
          <ul className="space-y-2">
            <li><a href={siteConfig.links.linkedin} className="text-muted-foreground hover:text-foreground" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a></li>
            <li><a href={siteConfig.links.github} className="text-muted-foreground hover:text-foreground" target="_blank" rel="noopener noreferrer">GitHub ↗</a></li>
            <li><a href="/resume.pdf" className="text-muted-foreground hover:text-foreground">CV (PDF) ↓</a></li>
            <li><Link href="/rss.xml" className="text-muted-foreground hover:text-foreground">RSS</Link></li>
          </ul>
        </nav>
      </div>
      <div className="container flex flex-col gap-2 border-t border-border py-6 font-mono text-[11px] text-muted-foreground sm:flex-row sm:justify-between">
        <span>© {year} {siteConfig.author.name} · Dublin, Ireland</span>
        <span>Next.js on Cloudflare Workers · live data from my own pipeline</span>
      </div>
    </footer>
  )
}
