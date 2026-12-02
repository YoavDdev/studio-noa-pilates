import { PageShell } from '@/components/site'
import '@/components/library/library.css'

export default function LibraryLoading() {
  return (
    <PageShell width="site" eyebrow="ספריית השיעורים" title="רגע, פותחת את הספרייה…">
      <p className="sr-only" role="status">
        הספרייה נטענת
      </p>
    </PageShell>
  )
}
