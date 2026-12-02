import { PageShell } from '@/components/site'
import { GridSkeleton } from '@/components/library/Skeletons'
import '@/components/library/library.css'

export default function FolderLoading() {
  return (
    <PageShell width="site" eyebrow="ספריית השיעורים" title={<span className="lib-sk lib-sk-title" aria-hidden="true" />}>
      <p className="sr-only" role="status">
        השיעורים נטענים
      </p>
      <GridSkeleton />
    </PageShell>
  )
}
