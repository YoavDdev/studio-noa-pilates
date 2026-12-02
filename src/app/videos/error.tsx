'use client'

import { useEffect } from 'react'
import { Button, ButtonLink, PageShell } from '@/components/site'
import { LibraryNotice } from '@/components/library/LibraryNotice'
import '@/components/library/library.css'

export default function LibraryError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[library] page error:', error.digest ?? error.message)
  }, [error])

  return (
    <PageShell width="content" eyebrow="ספריית השיעורים" title="משהו השתבש">
      <LibraryNotice
        kind="error"
        title="העמוד לא נטען"
        action={
          <div className="flex flex-wrap items-center gap-4">
            <Button onClick={reset}>לנסות שוב</Button>
            <ButtonLink href="/videos" variant="quiet">
              לספריית השיעורים
            </ButtonLink>
          </div>
        }
      >
        נסי שוב בעוד רגע. אם זה חוזר — כתבי לנו ונבדוק.
      </LibraryNotice>
    </PageShell>
  )
}
