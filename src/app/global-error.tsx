'use client'

import { useEffect } from 'react'

/**
 * Last-resort boundary: the root layout itself failed, so there is no header, footer,
 * font or stylesheet to rely on. Everything here is inline and uses the brand colours directly.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[site] root error:', error.digest ?? 'no digest')
  }, [error])

  const button = {
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: '3rem',
    padding: '0 1.75rem',
    border: '1px solid #1a1410',
    font: 'inherit',
    fontSize: '0.9375rem',
    fontWeight: 500,
    textDecoration: 'none',
    cursor: 'pointer',
  } as const

  return (
    <html lang="he" dir="rtl">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          padding: '2rem 1.25rem',
          background: '#faf7f1',
          color: '#1a1410',
          fontFamily: 'Assistant, "Segoe UI", Arial, sans-serif',
        }}
      >
        <title>משהו השתבש | נועה גורלניק</title>
        <main style={{ maxWidth: '34rem', width: '100%' }}>
          <p style={{ margin: 0, fontSize: '0.8125rem', letterSpacing: '0.14em', color: '#6f6355' }}>נועה גורלניק</p>
          <h1 style={{ margin: '1rem 0 0', fontSize: 'clamp(2.75rem, 9vw, 4.5rem)', fontWeight: 200, lineHeight: 1.05, letterSpacing: '-0.035em' }}>
            משהו השתבש
          </h1>
          <span aria-hidden="true" style={{ display: 'block', width: '6rem', height: 1, margin: '1.75rem 0', background: '#c9a871' }} />
          <p role="alert" style={{ margin: 0, fontSize: '1.0625rem', lineHeight: 1.7, color: '#4a3f33' }}>
            האתר לא נטען כמו שצריך. זה בדרך כלל חולף — נסי שוב בעוד רגע.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '2.25rem' }}>
            <button type="button" onClick={reset} style={{ ...button, background: '#1a1410', color: '#fdfcfa' }}>
              לנסות שוב
            </button>
            {/* A full reload on purpose: client navigation may be what is broken. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={{ ...button, background: 'transparent', color: '#1a1410' }}>
              לעמוד הבית
            </a>
          </div>
        </main>
      </body>
    </html>
  )
}
