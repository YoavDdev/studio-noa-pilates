import { PageShell, Section } from '@/components/site'
import { BentoSkeleton, RailSkeleton } from '@/components/library/Skeletons'
import '@/components/library/library.css'

export default function LibraryLoading() {
  return (
    <PageShell width="full" flush className="lib-shell" eyebrow="ספריית השיעורים" title="ברוכה הבאה" lead="מה הגוף מבקש היום?">
      <p className="sr-only" role="status">
        הספרייה נטענת
      </p>
      <Section size="compact">
        <BentoSkeleton />
      </Section>
      <Section tone="paper" width="full" size="compact">
        <RailSkeleton />
      </Section>
    </PageShell>
  )
}
