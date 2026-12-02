// /videos/explore — search across every lesson in the library.
import type { Metadata } from 'next'
import { ButtonLink, PageShell } from '@/components/site'
import { BackLink } from '@/components/library/BackLink'
import { ExploreClient } from '@/components/library/ExploreClient'
import { LibraryNotice } from '@/components/library/LibraryNotice'
import { getViewer } from '@/components/library/viewer'
import '@/components/library/library.css'
import { allLessons, getLibrary } from '@/lib/folders'
import { getProgressForUser, toProgressMap } from '@/lib/progress'

export const metadata: Metadata = { title: 'חיפוש שיעורים' }

interface Props {
  searchParams: Promise<{ q?: string | string[] }>
}

export default async function ExplorePage({ searchParams }: Props) {
  const [{ q }, viewer, library] = await Promise.all([searchParams, getViewer(), getLibrary()])
  const initialQuery = (Array.isArray(q) ? q[0] : q)?.slice(0, 80) ?? ''
  const rows = viewer.userId ? await getProgressForUser(viewer.userId) : []
  const lessons = library ? allLessons(library) : []

  return (
    <PageShell
      width="site"
      eyebrow="ספריית השיעורים"
      title="כל השיעורים"
      actions={<BackLink href="/videos">לסוגי השיעורים</BackLink>}
    >
      {!library ? (
        <LibraryNotice
          kind="error"
          title="השיעורים לא נטענו כרגע"
          action={
            <ButtonLink href="/videos/explore" variant="secondary">
              לנסות שוב
            </ButtonLink>
          }
        >
          משהו השתבש בדרך אל השיעורים. זה בדרך כלל חולף תוך דקה — נסי לרענן.
        </LibraryNotice>
      ) : lessons.length === 0 ? (
        <LibraryNotice title="השיעורים בדרך">עוד אין שיעורים בספרייה. שווה לחזור בקרוב.</LibraryNotice>
      ) : (
        <ExploreClient
          lessons={lessons.map(({ id, href, title, description, duration, thumbnail, folderName, category }) => ({
            id,
            href,
            title,
            description,
            duration,
            thumbnail,
            folderName,
            category,
          }))}
          progress={toProgressMap(rows)}
          locked={!viewer.hasAccess}
          initialQuery={initialQuery}
        />
      )}
    </PageShell>
  )
}
