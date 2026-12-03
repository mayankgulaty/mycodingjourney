import { pageMetadata } from '@/lib/seo'

export const metadata = pageMetadata({
  title: 'A production pipeline, running on this site',
  description: 'Case study: a live Dublin bus data pipeline on Cloudflare Workers and D1. Protobuf decoding in under 5 ms, data-quality checks on every run, run history and a public read API.',
  path: '/projects/case-studies/live-transit-pipeline',
})

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
