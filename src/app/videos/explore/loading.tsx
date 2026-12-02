import { PageShell } from '@/components/site'
import { GridSkeleton } from '@/components/library/Skeletons'
import '@/components/library/library.css'

export default function ExploreLoading() {
  return (
    <PageShell width="site" eyebrow="ספריית השיעורים" title="כל השיעורים">
      <p className="sr-only" role="status">
        השיעורים נטענים
      </p>
      <GridSkeleton />
    </PageShell>
  )
}
