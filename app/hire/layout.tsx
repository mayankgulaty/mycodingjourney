import { pageMetadata } from '@/lib/seo'

export const metadata = pageMetadata({
  title: 'Hire me',
  description: 'Mayank Gulaty is open to senior data engineering and software engineering roles in Dublin or remote. CV, experience, skills and evidence on one page.',
  path: '/hire',
})

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
