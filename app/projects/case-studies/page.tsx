import { permanentRedirect } from 'next/navigation'

// The case studies list now lives on the Work page.
export default function CaseStudiesIndex() {
  permanentRedirect('/projects')
}
