import { pageMetadata } from '@/lib/seo'

export const metadata = pageMetadata({
  title: 'About',
  description: 'Mayank Gulaty: data and software engineer in Dublin. AVP, Data Engineer at Citi since 2017, and maker of Faders and Quarry.',
  path: '/about',
})

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
