'use client'

import dynamic from 'next/dynamic'
import type { PostLite } from './types'

function Loading() {
  return (
    <div role="status" style={{ position: 'fixed', inset: 0, zIndex: 100000, background: '#0d0d0c', color: '#ffb347', display: 'grid', placeItems: 'center', fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13, letterSpacing: '.08em' }}>
      <div>NEXT SERVICE: THE PLAYGROUND · BOARDING</div>
    </div>
  )
}

// The whole playground is lazy-loaded so the rest of the site never pays for it.
const Network = dynamic(() => import('./Network'), { ssr: false, loading: Loading })

export function PlaygroundLoader({ posts }: { posts: PostLite[] }) {
  return <Network posts={posts} />
}
