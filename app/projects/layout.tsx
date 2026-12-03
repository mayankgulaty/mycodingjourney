import { pageMetadata } from '@/lib/seo'

export const metadata = pageMetadata({
  title: 'Work',
  description: 'Apps Mayank Gulaty has shipped (Faders, Quarry, VoiceStudio) and engineering case studies, including a live Dublin bus data pipeline.',
  path: '/projects',
})

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
