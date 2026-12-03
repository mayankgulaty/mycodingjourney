import { transitBase } from '@/lib/transit'

// Same-origin read-only proxy to the pipeline Worker, for browser code (homepage strip, playground).
const ALLOWED = /^(v1\/(live|vehicles|routes|runs|series)|v1\/export\/(fleet|delays|route_delays|runs)\.csv)$/

export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params
  const p = path.join('/')
  if (!ALLOWED.test(p)) return Response.json({ error: 'not found' }, { status: 404 })
  const search = new URL(req.url).search
  try {
    const upstream = await fetch(`${transitBase()}/${p}${search}`, { cache: 'no-store' })
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        'content-type': upstream.headers.get('content-type') ?? 'application/json',
        'cache-control': upstream.headers.get('cache-control') ?? 'public, max-age=30',
      },
    })
  } catch {
    return Response.json({ error: 'pipeline unreachable' }, { status: 502 })
  }
}
