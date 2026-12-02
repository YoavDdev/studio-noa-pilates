import type { Metadata } from 'next'
import { FoldersManager, type FolderRow } from '@/components/admin/FoldersManager'
import { LoadError } from '@/components/admin/LoadError'
import { requireAdminPage } from '@/components/admin/server'
import { PageShell } from '@/components/site'
import { getFolderDefaults } from '@/config/folder-metadata'
import { getLibrary, getTopLevelFoldersSafe } from '@/lib/folders'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'תיקיות' }
export const dynamic = 'force-dynamic'

type SettingRow = {
  folder_name: string
  subtitle: string | null
  sort_order: number | null
  image_url: string | null
  is_visible: boolean | null
  preview_video_id: string | null
  preview_start: number | null
  preview_enabled: boolean | null
}

async function loadFolders(): Promise<{ folders: FolderRow[]; subSubtitles: Record<string, string> } | null> {
  const supabase = await createClient()
  const [folders, settings, library] = await Promise.all([
    getTopLevelFoldersSafe({ revalidate: 0, settingsClient: supabase }),
    supabase
      .from('folder_settings')
      .select('folder_name, subtitle, sort_order, image_url, is_visible, preview_video_id, preview_start, preview_enabled'),
    // Lessons per folder, for the "which lesson plays on the homepage" picker (cached; hidden folders are not in it).
    getLibrary(),
  ])
  if (!folders || settings.error) return null

  const byName = new Map((settings.data as SettingRow[]).map((row) => [row.folder_name, row]))
  const subSubtitles: Record<string, string> = {}
  for (const folder of folders) {
    for (const sub of folder.subfolderNames) subSubtitles[sub] = byName.get(sub)?.subtitle ?? ''
  }

  return {
    // getTopLevelFolders already returns them in display order.
    folders: folders.map((folder) => {
      const row = byName.get(folder.name)
      return {
        name: folder.name,
        lessons: folder.totalVideoCount,
        subfolders: folder.subfolderNames,
        subtitle: row?.subtitle ?? '',
        fallbackSubtitle: getFolderDefaults(folder.name).subtitle,
        imageUrl: row?.image_url ?? null,
        visible: row?.is_visible ?? true,
        lessonOptions: (library?.folders.find((f) => f.name === folder.name)?.lessons ?? []).map((l) => ({
          id: l.id,
          title: l.category ? `${l.title} · ${l.category}` : l.title,
          duration: l.duration,
        })),
        previewVideoId: row?.preview_video_id ?? null,
        previewStart: row?.preview_start ?? null,
        previewEnabled: row?.preview_enabled ?? true,
      }
    }),
    subSubtitles,
  }
}

export default async function AdminFoldersPage() {
  await requireAdminPage()
  const loaded = await loadFolders().catch(() => null)

  return (
    <PageShell
      width="content"
      eyebrow="ניהול"
      title="תיקיות"
      lead="תמונה, תיאור וסדר לכל תיקייה. השם והשיעורים מגיעים מ־Vimeo."
    >
      {loaded ? (
        <FoldersManager initialFolders={loaded.folders} initialSubSubtitles={loaded.subSubtitles} />
      ) : (
        <LoadError href="/admin/folders" what="התיקיות" />
      )}
    </PageShell>
  )
}
