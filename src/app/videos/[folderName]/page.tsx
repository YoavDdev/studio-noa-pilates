// /videos/[folderName] — one folder: title block, subfolder filter strip, lesson grid.
import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { ButtonLink, PageShell } from '@/components/site'
import { BackLink } from '@/components/library/BackLink'
import { FolderLessons } from '@/components/library/FolderLessons'
import { lessonsLabel, safeDecode } from '@/components/library/format'
import { LibraryNotice } from '@/components/library/LibraryNotice'
import { getViewer } from '@/components/library/viewer'
import '@/components/library/library.css'
import { findFolder, findParentOfSubfolder, folderHref, getLibrary } from '@/lib/folders'
import { getProgressForUser, toProgressMap } from '@/lib/progress'

interface Props {
  params: Promise<{ folderName: string }>
  searchParams: Promise<{ sub?: string | string[] }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { folderName } = await params
  return { title: safeDecode(folderName) ?? 'ספריית השיעורים' }
}

export default async function FolderPage({ params, searchParams }: Props) {
  const [{ folderName }, { sub }] = await Promise.all([params, searchParams])
  const name = safeDecode(folderName)
  if (!name) notFound()

  const [viewer, library] = await Promise.all([getViewer(), getLibrary()])

  if (!library) {
    return (
      <PageShell width="site" eyebrow="ספריית השיעורים" title={name}>
        <LibraryNotice
          kind="error"
          title="השיעורים לא נטענו כרגע"
          action={
            <ButtonLink href={folderHref(name)} variant="secondary">
              לנסות שוב
            </ButtonLink>
          }
        >
          משהו השתבש בדרך אל השיעורים. זה בדרך כלל חולף תוך דקה — נסי לרענן.
        </LibraryNotice>
      </PageShell>
    )
  }

  const folder = findFolder(library, name)
  if (!folder) {
    // Old links pointed at subfolders directly — send them to the parent, filtered.
    const parent = findParentOfSubfolder(library, name)
    if (parent) redirect(`${parent.href}?sub=${encodeURIComponent(name)}`)
    notFound()
  }

  const rows = viewer.userId ? await getProgressForUser(viewer.userId) : []
  const initialFilter = (Array.isArray(sub) ? sub[0] : sub) ?? null

  return (
    <PageShell
      width="site"
      eyebrow="ספריית השיעורים"
      title={folder.name}
      lead={folder.subtitle || undefined}
      actions={
        <>
          <span className="lib-head-meta">{lessonsLabel(folder.lessons.length)}</span>
          <BackLink href="/videos">לכל סוגי השיעורים</BackLink>
        </>
      }
    >
      {folder.lessons.length === 0 ? (
        <LibraryNotice
          title="עוד אין כאן שיעורים"
          action={<BackLink href="/videos">לכל סוגי השיעורים</BackLink>}
        >
          {library.partial ? 'ייתכן שהשיעורים לא נטענו. נסי לרענן בעוד רגע.' : 'שיעורים חדשים עולים כל הזמן. שווה לחזור בקרוב.'}
        </LibraryNotice>
      ) : (
        <FolderLessons
          key={folder.name}
          lessons={folder.lessons.map(({ id, href, title, description, duration, thumbnail, folderName: f, category }) => ({
            id,
            href,
            title,
            description,
            duration,
            thumbnail,
            folderName: f,
            category,
          }))}
          subfolders={folder.subfolders.map((s) => s.name)}
          progress={toProgressMap(rows)}
          locked={!viewer.hasAccess}
          initialFilter={initialFilter}
        />
      )}
    </PageShell>
  )
}
