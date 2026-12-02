import { NextResponse } from 'next/server'
import { isAdmin } from '@/lib/auth-helpers'
import { refreshLibrary } from '@/lib/folders'

export const dynamic = 'force-dynamic'

// POST /api/folders/refresh — admin only. Drops the cached Vimeo responses so a
// lesson or folder that was just added, renamed or moved in Vimeo shows on the
// site at once (otherwise it appears by itself within ~5 minutes).
export async function POST() {
  try {
    if (!(await isAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    refreshLibrary()
    return NextResponse.json({ success: true }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('[api/folders/refresh] failed:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Failed to refresh' }, { status: 500 })
  }
}
