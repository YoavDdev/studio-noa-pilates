// The short silent preview that plays inside a folder's picture on the homepage.
// Pure (no I/O) so it can be used on the server and in tests.
//
// Which lesson: the one the admin picked (folder_settings.preview_video_id) if it is
// still in the folder, else the folder's newest lesson — so a new folder gets a preview
// by itself. Where it starts: the admin's second, else a little way into the lesson.

/** How long a preview plays before the picture comes back. */
export const PREVIEW_SECONDS = 12

export interface PreviewSetting {
  /** Vimeo id picked in the admin, or null for "newest lesson" */
  videoId: string | null
  /** Start second picked in the admin, or null for automatic */
  start: number | null
  /** false = picture only */
  enabled: boolean
}

export interface FolderPreview {
  /** Vimeo video id (digits only) */
  videoId: string
  /** Second to start from */
  start: number
  /** width / height of the video (16:9 when Vimeo did not report it) */
  aspect: number
  /** Large still of the same lesson */
  poster: string | null
  /** true when the lesson was picked by the admin (not the automatic newest one) */
  picked: boolean
}

type PreviewLesson = {
  id: string
  duration: number
  width: number
  height: number
  poster: string | null
  thumbnail: string | null
}

/** A little way in (past the "hello" at the start), never so late that the clip runs out. */
export function defaultPreviewStart(duration: number): number {
  if (!(duration > 0)) return 0
  const wanted = Math.min(60, Math.max(5, Math.round(duration * 0.15)))
  return clampPreviewStart(wanted, duration)
}

export function clampPreviewStart(start: number, duration: number): number {
  const s = Math.max(0, Math.floor(start))
  if (!(duration > 0)) return s
  return Math.max(0, Math.min(s, Math.floor(duration) - PREVIEW_SECONDS - 1))
}

/** `lessons` newest first. null = no preview (switched off, or the folder has no lessons). */
export function resolveFolderPreview(setting: PreviewSetting | undefined, lessons: PreviewLesson[]): FolderPreview | null {
  if (setting && !setting.enabled) return null
  const chosen = setting?.videoId ? lessons.find((l) => l.id === setting.videoId) : undefined
  const lesson = chosen ?? lessons[0]
  if (!lesson || !/^\d+$/.test(lesson.id)) return null
  // The saved second belongs to the picked lesson; if that lesson is gone, start automatically.
  const useSaved = typeof setting?.start === 'number' && (chosen !== undefined || !setting.videoId)
  return {
    videoId: lesson.id,
    start: useSaved ? clampPreviewStart(setting.start as number, lesson.duration) : defaultPreviewStart(lesson.duration),
    aspect: lesson.width > 0 && lesson.height > 0 ? lesson.width / lesson.height : 16 / 9,
    poster: lesson.poster || lesson.thumbnail,
    picked: chosen !== undefined,
  }
}

/** "90" | "1:30" | "01:02:03" → seconds; null when empty; NaN when it is not a time. */
export function parseTimecode(text: string): number | null {
  const t = text.trim()
  if (!t) return null
  if (!/^\d{1,5}(:\d{1,2}){0,2}$/.test(t)) return NaN
  const parts = t.split(':').map(Number)
  if (parts.slice(1).some((p) => p > 59)) return NaN
  return parts.reduce((total, p) => total * 60 + p, 0)
}

/** 90 → "1:30" */
export function formatTimecode(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}
