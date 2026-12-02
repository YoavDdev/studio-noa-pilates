'use client'

import { useEffect } from 'react'
import { Button, ButtonLink, PageShell } from '@/components/site'

/** Error boundary for every page that has no closer one (the library has its own in /videos/error.tsx). */
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // The digest only — never the message (it can carry request details).
    console.error('[site] page error:', error.digest ?? 'no digest')
  }, [error])

  return (
    <PageShell
      width="narrow"
      eyebrow="תקלה"
      title="משהו השתבש"
      lead="העמוד לא נטען כמו שצריך. זה בדרך כלל חולף — נסי שוב בעוד רגע."
    >
      <div role="alert" className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <Button onClick={reset} arrow>
          לנסות שוב
        </Button>
        <ButtonLink href="/" variant="secondary">
          לעמוד הבית
        </ButtonLink>
      </div>
      <p className="type-body mt-10 text-muted">אם זה חוזר, כתבי לנו דרך טופס יצירת הקשר שבעמוד הבית ונבדוק.</p>
    </PageShell>
  )
}
