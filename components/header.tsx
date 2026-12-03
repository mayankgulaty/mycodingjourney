'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Menu, X } from 'lucide-react'
import { ThemeToggle } from './theme-toggle'

const NAV = [
  { href: '/projects', label: 'Work' },
  { href: '/blog', label: 'Writing' },
  { href: '/playground', label: 'Playground' },
  { href: '/about', label: 'About' },
]

export function Header() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // close the mobile menu on navigation
  const [lastPath, setLastPath] = useState(pathname)
  if (pathname !== lastPath) {
    setLastPath(pathname)
    setOpen(false)
  }

  const active = (href: string) => pathname === href || pathname.startsWith(href + '/')

  return (
    <header className={`sticky top-0 z-50 border-b transition-colors ${scrolled || open ? 'border-border bg-background/90 backdrop-blur-md' : 'border-transparent bg-background'}`}>
      <div className="container flex h-16 items-center justify-between gap-6">
        <Link href="/" className="group flex items-baseline gap-2.5" aria-label="Mayank Gulaty, home">
          <span className="text-[17px] font-semibold tracking-tight">Mayank Gulaty</span>
          <span className="hidden font-mono text-[11px] text-muted-foreground sm:inline">data &amp; software engineer</span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={active(n.href) ? 'page' : undefined}
              className={`rounded-md px-3 py-1.5 text-sm transition-colors ${active(n.href) ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
            >
              {n.label}
            </Link>
          ))}
          <span className="mx-2 h-4 w-px bg-border" aria-hidden />
          <ThemeToggle />
          <Link href="/hire" className="ml-2 inline-flex items-center gap-2 rounded-md bg-foreground px-3.5 py-1.5 text-sm font-medium text-background transition hover:opacity-85">
            Hire me
          </Link>
        </nav>

        <div className="flex items-center gap-1 md:hidden">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
            className="rounded-md p-2 text-foreground"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <nav id="mobile-nav" className="container border-t border-border pb-6 pt-2 md:hidden" aria-label="Main">
          {[...NAV, { href: '/contact', label: 'Contact' }].map((n) => (
            <Link key={n.href} href={n.href} className="block border-b border-border py-3 text-lg" aria-current={active(n.href) ? 'page' : undefined}>
              {n.label}
            </Link>
          ))}
          <Link href="/hire" className="btn-primary mt-5 w-full">Hire me</Link>
        </nav>
      )}
    </header>
  )
}
