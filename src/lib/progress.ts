// SERVER ONLY — watch progress (`lesson_progress`), read through the cookie-bound
// Supabase client so row-level security applies (a user only ever sees own rows).
import { createClient } from '@/lib/supabase/server'

export interface LessonProgress {
  vimeoId: string
  folderName: string | null
  title: string | null
  thumbnailUrl: string | null
  positionSeconds: number
  durationSeconds: number
  completed: boolean
  updatedAt: string
}

/** What a lesson card needs: ratio 0–1 and the completed flag, keyed by Vimeo id. */
export type ProgressMap = Record<string, { ratio: number; completed: boolean }>

type Row = {
  vimeo_id: string
  folder_name: string | null
  title: string | null
  thumbnail_url: string | null
  position_seconds: number | null
  duration_seconds: number | null
  completed: boolean | null
  updated_at: string
}

export const PROGRESS_COLUMNS =
  'vimeo_id, folder_name, title, thumbnail_url, position_seconds, duration_seconds, completed, updated_at'

export function toLessonProgress(row: Row): LessonProgress {
  return {
    vimeoId: row.vimeo_id,
    folderName: row.folder_name,
    title: row.title,
    thumbnailUrl: row.thumbnail_url,
    positionSeconds: Math.max(0, row.position_seconds ?? 0),
    durationSeconds: Math.max(0, row.duration_seconds ?? 0),
    completed: Boolean(row.completed),
    updatedAt: row.updated_at,
  }
}

export function progressRatio(p: Pick<LessonProgress, 'positionSeconds' | 'durationSeconds' | 'completed'>): number {
  if (p.completed) return 1
  if (p.durationSeconds <= 0) return 0
  return Math.min(1, Math.max(0, p.positionSeconds / p.durationSeconds))
}

/**
 * The user's progress rows, most recently watched first.
 * Fail-soft: any error (table missing, network) yields an empty list — the
 * library still renders, just without marks.
 */
export async function getProgressForUser(userId: string, limit = 500): Promise<LessonProgress[]> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('lesson_progress')
      .select(PROGRESS_COLUMNS)
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
      .limit(limit)
    if (error || !Array.isArray(data)) {
      if (error) console.error('[progress] could not read lesson_progress:', error.message)
      return []
    }
    return (data as Row[]).map(toLessonProgress)
  } catch (error) {
    console.error('[progress] could not read lesson_progress:', error instanceof Error ? error.message : error)
    return []
  }
}

export function toProgressMap(rows: LessonProgress[]): ProgressMap {
  const map: ProgressMap = {}
  for (const row of rows) map[row.vimeoId] = { ratio: progressRatio(row), completed: row.completed }
  return map
}
