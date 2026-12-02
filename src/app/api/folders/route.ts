import { NextResponse } from 'next/server'
import { FoldersConfigError, getTopLevelFolders } from '@/lib/folders'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

// Top-level folders from Vimeo, combined with metadata and folder_settings.
// The loading logic lives in src/lib/folders.ts (shared with the homepage).
export async function GET() {
  try {
    // Always fresh here: the admin edits folder settings and expects to see them at once.
    // Hidden folders are left out — this endpoint is public.
    const folders = await getTopLevelFolders({
      revalidate: 0,
      settingsClient: await createClient(),
      includeHidden: false,
    })

    return NextResponse.json({
      success: true,
      folders,
      total: folders.length,
    })
  } catch (error) {
    if (error instanceof FoldersConfigError) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    console.error('Error fetching folders:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Failed to fetch folders' }, { status: 500 })
  }
}
