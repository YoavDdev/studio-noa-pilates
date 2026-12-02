import { revalidatePath } from 'next/cache'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { refreshLibrary } from '@/lib/folders'
import { jsonError, logFailure, parseJson, requireAdmin } from '../_lib/guard'

export const dynamic = 'force-dynamic'

const FOLDER_COLUMNS = 'folder_name, subtitle, sort_order, image_url, is_visible, preview_video_id, preview_start, preview_enabled'

/** Cover images must live in our own public bucket — no arbitrary URLs. */
function isFolderImageUrl(url: string) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  return !!base && url.startsWith(`${base.replace(/\/$/, '')}/storage/v1/object/public/folder-images/`)
}

const bodySchema = z
  .object({
    folder_name: z.string({ required_error: 'חסר שם תיקייה' }).trim().min(1, 'חסר שם תיקייה').max(200, 'שם התיקייה ארוך מדי'),
    subtitle: z.string().trim().max(300, 'כותרת המשנה ארוכה מדי (עד 300 תווים)').optional(),
    is_visible: z.boolean({ invalid_type_error: 'ערך תצוגה לא תקין' }).optional(),
    image_url: z
      .string()
      .max(1000, 'כתובת התמונה לא תקינה')
      .refine(isFolderImageUrl, 'כתובת התמונה לא תקינה')
      .nullable()
      .optional(),
    // Homepage preview (see src/lib/folder-preview.ts). null = automatic.
    preview_video_id: z.string().regex(/^\d{1,20}$/, 'שיעור לא תקין').nullable().optional(),
    preview_start: z
      .number({ invalid_type_error: 'שניית ההתחלה לא תקינה' })
      .int('שניית ההתחלה לא תקינה')
      .min(0, 'שניית ההתחלה לא תקינה')
      .max(86400, 'שניית ההתחלה לא תקינה')
      .nullable()
      .optional(),
    preview_enabled: z.boolean({ invalid_type_error: 'ערך תצוגה לא תקין' }).optional(),
  })
  .refine((v) => Object.entries(v).some(([key, value]) => key !== 'folder_name' && value !== undefined), {
    message: 'אין מה לשמור',
  })

// Saves only the fields that were sent; everything else on the row stays as it is.
export async function POST(request: Request) {
  const guard = await requireAdmin()
  if (!guard.ok) return guard.response

  const body = await parseJson(request, bodySchema)
  if (!body.ok) return body.response

  try {
    const { data, error } = await guard.supabase
      .from('folder_settings')
      .upsert(body.data, { onConflict: 'folder_name' })
      .select(FOLDER_COLUMNS)
      .maybeSingle()
    if (error) throw error
    if (!data) return jsonError('השינוי לא נשמר. נסי שוב', 500)

    // The library caches folder settings together with the Vimeo responses (5 minutes):
    // drop that cache too, so a hidden / reordered folder changes on the site right away.
    refreshLibrary()
    revalidatePath('/')
    return NextResponse.json({ setting: data })
  } catch (error) {
    logFailure('folder-settings POST', error)
    return jsonError('השינוי לא נשמר. נסי שוב', 500)
  }
}
