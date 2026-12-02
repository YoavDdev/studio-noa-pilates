import { revalidatePath } from 'next/cache'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { refreshLibrary } from '@/lib/folders'
import { jsonError, logFailure, parseJson, requireAdmin } from '../../_lib/guard'

export const dynamic = 'force-dynamic'

const bodySchema = z.object({
  names: z
    .array(z.string().trim().min(1, 'שם תיקייה לא תקין').max(200, 'שם תיקייה לא תקין'), {
      required_error: 'חסר סדר התיקיות',
      invalid_type_error: 'סדר התיקיות לא תקין',
    })
    .min(1, 'חסר סדר התיקיות')
    .max(100, 'יותר מדי תיקיות')
    .refine((names) => new Set(names).size === names.length, 'תיקייה מופיעה פעמיים'),
})

// Stores the display order of the folders: first name → 10, second → 20, …
export async function POST(request: Request) {
  const guard = await requireAdmin()
  if (!guard.ok) return guard.response

  const body = await parseJson(request, bodySchema)
  if (!body.ok) return body.response

  try {
    const rows = body.data.names.map((folder_name, i) => ({ folder_name, sort_order: (i + 1) * 10 }))
    const { data, error } = await guard.supabase
      .from('folder_settings')
      .upsert(rows, { onConflict: 'folder_name' })
      .select('folder_name, sort_order')
    if (error) throw error
    if (!data || data.length !== rows.length) return jsonError('הסדר לא נשמר. נסי שוב', 500)

    // The library caches folder settings together with the Vimeo responses (5 minutes):
    // drop that cache too, so a hidden / reordered folder changes on the site right away.
    refreshLibrary()
    revalidatePath('/')
    return NextResponse.json({ order: data })
  } catch (error) {
    logFailure('folder-settings/order POST', error)
    return jsonError('הסדר לא נשמר. נסי שוב', 500)
  }
}
