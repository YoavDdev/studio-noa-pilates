import { NextResponse, type NextRequest } from 'next/server'
import { FoldersConfigError, getFolderWithSubfolders } from '@/lib/folders'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

// One folder with its direct subfolders (used by /admin/folders).
// Signed-in users only. Lessons are not listed here — pages read them
// server-side through src/lib/folders.ts.
export async function GET(_request: NextRequest, { params }: { params: Promise<{ folderName: string }> }) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { folderName } = await params
    let decoded = folderName
    try {
      decoded = decodeURIComponent(folderName)
    } catch {
      return NextResponse.json({ error: 'Folder not found' }, { status: 404 })
    }

    // Always fresh here: the admin edits folder settings and expects to see them at once.
    const result = await getFolderWithSubfolders(decoded, { revalidate: 0, settingsClient: supabase })
    if (!result) return NextResponse.json({ error: 'Folder not found' }, { status: 404 })

    return NextResponse.json({ success: true, folder: result.folder, subfolders: result.subfolders })
  } catch (error) {
    if (error instanceof FoldersConfigError) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    console.error('Error fetching folder contents:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Failed to fetch folder contents' }, { status: 500 })
  }
}
