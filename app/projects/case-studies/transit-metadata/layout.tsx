import { pageMetadata } from '@/lib/seo'

export const metadata = pageMetadata({
  title: 'Describing data so people can trust it',
  description: 'Case study: a metadata catalog and knowledge graph for a live data pipeline. Field registry, SKOS vocabularies, SHACL validation, lineage, drift detection and the data-quality problems it found.',
  path: '/projects/case-studies/transit-metadata',
})

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
