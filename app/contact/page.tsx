'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Download, Mail } from 'lucide-react'
import { siteConfig } from '@/lib/site'

const field =
  'w-full rounded-lg border border-border bg-background px-4 py-3 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-[hsl(var(--signal))]'

export default function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', message: '', website: '' /* honeypot */ })
  const [sending, setSending] = useState(false)
  const [status, setStatus] = useState<'idle' | 'success' | 'error' | 'unavailable'>('idle')
  const [errorText, setErrorText] = useState('')
  const email = siteConfig.author.email

  const onChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }))

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSending(true)
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.delivered) {
        setStatus('success')
        setForm({ name: '', email: '', message: '', website: '' })
      } else if (res.status === 503) {
        setStatus('unavailable')
      } else {
        setErrorText(typeof data.error === 'string' ? data.error : '')
        setStatus('error')
      }
    } catch {
      setStatus('error')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="container max-w-5xl pb-16 pt-12 md:pt-20">
      <p className="eyebrow">Contact</p>
      <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-[1.05] tracking-[-0.03em] md:text-6xl">
        Hiring, or want to talk data? Write to me.
      </h1>
      <p className="mt-6 max-w-2xl text-xl leading-relaxed text-muted-foreground">
        I&apos;m open to data engineering and software engineering roles in Dublin or remote. Email is quickest; I reply within a couple of days.
      </p>

      <div className="mt-12 grid gap-12 md:grid-cols-[1fr_1.2fr]">
        <div className="space-y-8">
          <div className="flex flex-wrap gap-3">
            <a href={`mailto:${email}`} className="btn-primary"><Mail className="h-4 w-4" /> {email}</a>
          </div>
          <dl className="divide-y divide-border border-y border-border text-sm">
            {[
              ['LinkedIn', siteConfig.links.linkedin, 'linkedin.com/in/mayankgulaty'],
              ['GitHub', siteConfig.links.github, 'github.com/mayankgulaty'],
            ].map(([k, href, label]) => (
              <div key={k} className="flex items-baseline justify-between gap-6 py-3">
                <dt className="font-mono text-xs uppercase tracking-[0.14em] text-muted-foreground">{k}</dt>
                <dd><a href={href} target="_blank" rel="noopener noreferrer" className="hover:text-signal">{label} ↗</a></dd>
              </div>
            ))}
            <div className="flex items-baseline justify-between gap-6 py-3">
              <dt className="font-mono text-xs uppercase tracking-[0.14em] text-muted-foreground">Based in</dt>
              <dd>{siteConfig.author.location}</dd>
            </div>
          </dl>
          <div className="flex flex-wrap gap-3">
            <a href={siteConfig.author.resume} className="btn-secondary" download><Download className="h-4 w-4" /> CV (PDF)</a>
            <Link href="/hire" className="btn-secondary">For recruiters <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </div>

        <form onSubmit={onSubmit} className="relative space-y-5 rounded-xl border border-border bg-card p-6 md:p-8">
          <h2 className="text-lg font-medium">Or send a message here</h2>
          <div>
            <label htmlFor="name" className="mb-2 block text-sm font-medium">Name</label>
            <input id="name" name="name" type="text" required value={form.name} onChange={onChange} className={field} placeholder="Your name" />
          </div>
          <div>
            <label htmlFor="email" className="mb-2 block text-sm font-medium">Email</label>
            <input id="email" name="email" type="email" required value={form.email} onChange={onChange} className={field} placeholder="you@company.com" />
          </div>
          <div>
            <label htmlFor="message" className="mb-2 block text-sm font-medium">Message</label>
            <textarea id="message" name="message" required rows={6} value={form.message} onChange={onChange} className={`${field} resize-none`} placeholder="The role, the team, or the question" />
          </div>
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label htmlFor="website">Leave this field empty</label>
            <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" value={form.website} onChange={onChange} />
          </div>
          <button type="submit" disabled={sending} className="btn-primary w-full justify-center disabled:cursor-not-allowed disabled:opacity-50">
            {sending ? 'Sending…' : 'Send message'}
          </button>
          <div aria-live="polite">
            {status === 'success' && (
              <p className="rounded-lg border border-border p-4 text-sm"><span className="text-live">Sent.</span> Thanks, I&apos;ll get back to you soon.</p>
            )}
            {status === 'error' && (
              <p className="rounded-lg border border-border p-4 text-sm text-destructive">{errorText || `Something went wrong. Please email me at ${email}.`}</p>
            )}
            {status === 'unavailable' && (
              <p role="alert" className="rounded-lg border border-border p-4 text-sm">
                <span className="text-warn">Not sent:</span> the form isn&apos;t connected yet. Please email me at{' '}
                <a className="underline" href={`mailto:${email}?subject=Hello%20from%20mycodingjourney.com&body=${encodeURIComponent(form.message)}`}>{email}</a>.
              </p>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}
