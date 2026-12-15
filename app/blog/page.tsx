import { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { getPublishedArticles } from '@/lib/articles'
import { formatDate } from '@/lib/utils'
import { pageMetadata } from '@/lib/seo'

export const metadata: Metadata = pageMetadata({
  title: 'Writing',
  description: 'Notes on data engineering: pipelines, analytics on Dublin transit data, and lessons learned.',
  path: '/blog',
})

export const revalidate = 60

export default async function BlogPage() {
  const { data: articles } = await getPublishedArticles({ pageSize: 20 })

  return (
    <div className="container max-w-4xl pb-16 pt-12 md:pt-20">
      <p className="eyebrow">Writing</p>
      <h1 className="mt-4 text-4xl font-semibold leading-[1.05] tracking-[-0.03em] md:text-6xl">Notes from building things.</h1>
      <p className="mt-6 max-w-2xl text-xl leading-relaxed text-muted-foreground">
        Pipelines, analysis on Dublin&apos;s transit data, and what I learned along the way.
      </p>

      {articles.length === 0 ? (
        <p className="mt-16 text-muted-foreground">No posts yet.</p>
      ) : (
        <ul className="mt-14 divide-y divide-border border-y border-border">
          {articles.map((a) => (
            <li key={a.id}>
              <Link href={`/blog/${a.slug}`} className="group grid gap-2 py-7 md:grid-cols-[150px_1fr_auto] md:gap-8">
                <span className="font-mono text-xs text-muted-foreground md:pt-1.5">
                  {formatDate(a.published_at || a.created_at)}
                </span>
                <span>
                  <span className="block text-xl font-medium tracking-tight group-hover:text-signal">{a.title}</span>
                  {a.excerpt && <span className="mt-2 block leading-relaxed text-muted-foreground line-clamp-2">{a.excerpt}</span>}
                  <span className="mt-3 block font-mono text-xs text-muted-foreground">
                    {[...a.tags.slice(0, 3), `${a.reading_time} min read`].join(' · ')}
                  </span>
                </span>
                <ArrowRight className="hidden h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-foreground md:mt-2 md:block" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
