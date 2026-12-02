import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { findLesson, getLibrary } from '@/lib/folders'
import { PROGRESS_COLUMNS, toLessonProgress } from '@/lib/progress'
import { hasAccessToPremiumContent } from '@/lib/auth-helpers'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const MAX_SECONDS = 24 * 60 * 60
const seconds = z.number().finite().min(0).max(MAX_SECONDS)

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(12),
  vimeoId: z
    .string()
    .regex(/^\d{1,20}$/)
    .optional(),
})

const bodySchema = z.object({
  vimeoId: z.string().regex(/^\d{1,20}$/),
  positionSeconds: seconds,
  durationSeconds: seconds,
  /** Omit to leave the stored flag as it is */
  completed: z.boolean().optional(),
})

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

// GET /api/progress?limit=12[&vimeoId=…] — the current user's most recently watched lessons.
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return json({ error: 'Unauthorized' }, 401)

    const params = request.nextUrl.searchParams
    const query = querySchema.safeParse({
      limit: params.get('limit') ?? undefined,
      vimeoId: params.get('vimeoId') ?? undefined,
    })
    if (!query.success) return json({ error: 'Invalid query', issues: query.error.flatten().fieldErrors }, 400)

    let select = supabase.from('lesson_progress').select(PROGRESS_COLUMNS).eq('user_id', user.id)
    if (query.data.vimeoId) select = select.eq('vimeo_id', query.data.vimeoId)
    const { data, error } = await select.order('updated_at', { ascending: false }).limit(query.data.limit)
    if (error) {
      console.error('[api/progress] read failed:', error.message)
      return json({ error: 'Failed to load progress' }, 500)
    }
    return json({ progress: (data ?? []).map(toLessonProgress) })
  } catch (error) {
    console.error('[api/progress] read failed:', error instanceof Error ? error.message : error)
    return json({ error: 'Failed to load progress' }, 500)
  }
}

// POST /api/progress — upsert the current user's position in one lesson.
// Title, folder and thumbnail are taken from the library, never from the client.
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return json({ error: 'Unauthorized' }, 401)

    let raw: unknown
    try {
      raw = await request.json()
    } catch {
      return json({ error: 'Invalid JSON' }, 400)
    }
    const body = bodySchema.safeParse(raw)
    if (!body.success) return json({ error: 'Invalid body', issues: body.error.flatten().fieldErrors }, 400)

    // Watching is for members; without this a locked account could probe which ids are lessons.
    if (!(await hasAccessToPremiumContent().catch(() => false))) return json({ error: 'Forbidden' }, 403)

    const library = await getLibrary()
    if (!library) return json({ error: 'Library unavailable' }, 503)
    const lesson = findLesson(library, body.data.vimeoId)
    if (!lesson) return json({ error: 'Lesson not found' }, 404)

    const duration = Math.round(body.data.durationSeconds) || Math.round(lesson.duration)
    const position = Math.min(Math.round(body.data.positionSeconds), duration || MAX_SECONDS)

    const { data, error } = await supabase
      .from('lesson_progress')
      .upsert(
        {
          user_id: user.id,
          vimeo_id: lesson.id,
          folder_name: lesson.folderName,
          title: lesson.title,
          thumbnail_url: lesson.thumbnail,
          position_seconds: position,
          duration_seconds: duration,
          updated_at: new Date().toISOString(),
          ...(body.data.completed === undefined ? {} : { completed: body.data.completed }),
        },
        { onConflict: 'user_id,vimeo_id' },
      )
      .select(PROGRESS_COLUMNS)
      .single()
    if (error || !data) {
      console.error('[api/progress] upsert failed:', error?.message)
      return json({ error: 'Failed to save progress' }, 500)
    }
    return json({ progress: toLessonProgress(data) })
  } catch (error) {
    console.error('[api/progress] upsert failed:', error instanceof Error ? error.message : error)
    return json({ error: 'Failed to save progress' }, 500)
  }
}
