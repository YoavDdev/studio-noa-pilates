import { PageShell } from '@/components/site'
import { StageSkeleton } from '@/components/library/Skeletons'
import '@/components/library/library.css'

export default function LessonLoading() {
  return (
    <PageShell width="full" flush>
      <p className="sr-only" role="status">
        השיעור נטען
      </p>
      <StageSkeleton />
    </PageShell>
  )
}
