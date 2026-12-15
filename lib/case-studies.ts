export interface CaseStudy {
  slug: string
  title: string
  blurb: string
  tags: string[]
  kind: 'data' | 'software'
  live?: boolean
}

export const CASE_STUDIES: CaseStudy[] = [
  {
    slug: 'transit-metadata',
    title: 'Describing data so people can trust it',
    blurb: 'A metadata catalog for my live pipeline: field registry, controlled vocabularies, SHACL validation and lineage. It found six real problems, including alerts that fired every night for nothing.',
    tags: ['Metadata', 'Knowledge graph', 'SKOS', 'SHACL', 'Data quality', 'Python'],
    kind: 'data',
  },
  {
    slug: 'live-transit-pipeline',
    title: 'A production pipeline, running on this site',
    blurb: 'Every minute: pull Dublin’s live bus feed, decode it, check data quality, load it, and record every run. Cloudflare Workers and D1, €0 a month.',
    tags: ['Cloudflare Workers', 'D1 / SQLite', 'Protobuf', 'Data quality', 'Observability'],
    kind: 'data',
    live: true,
  },
  {
    slug: 'dublin-bus-pipeline',
    title: 'Dublin Bus real-time pipeline in Python',
    blurb: 'The first version: GTFS-Realtime collection into SQLite, delay analytics and a Streamlit dashboard.',
    tags: ['Python', 'GTFS-RT', 'SQLite', 'Streamlit'],
    kind: 'data',
  },
  {
    slug: 'transit-delay-prediction',
    title: 'Predicting bus delays 15 minutes ahead',
    blurb: 'An exploratory XGBoost model on real-time transit features, with an honest look at its limits.',
    tags: ['Python', 'XGBoost', 'Feature engineering'],
    kind: 'data',
  },
  {
    slug: 'route-optimization',
    title: 'Which Dublin bus routes are reliable?',
    blurb: 'Ranking routes by delay and consistency from real-time data, and what the numbers can and can’t say.',
    tags: ['SQL', 'Pandas', 'Analysis'],
    kind: 'data',
  },
  {
    slug: 'peak-hours-analysis',
    title: 'When are Dublin buses latest?',
    blurb: 'Finding time-of-day delay patterns in the bus data.',
    tags: ['Python', 'Time series', 'Analysis'],
    kind: 'data',
  },
  {
    slug: 'portfolio-website',
    title: 'This site',
    blurb: 'Next.js 16 on Cloudflare Workers, a Supabase-backed blog with its own CMS, and a playground built from scratch.',
    tags: ['Next.js', 'TypeScript', 'Supabase', 'Cloudflare'],
    kind: 'software',
  },
]
