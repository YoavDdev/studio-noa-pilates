import type { Metadata } from 'next'
import { ButtonLink, PageShell } from '@/components/site'

export const metadata: Metadata = {
  title: 'העמוד לא נמצא',
  robots: { index: false, follow: false },
}

/** 404 — any address that does not exist (also a lesson or folder that is not in the library). */
export default function NotFound() {
  return (
    <PageShell
      width="narrow"
      eyebrow="שגיאה 404"
      title="העמוד לא נמצא"
      lead="ייתכן שהקישור ישן, או שנפלה טעות בכתובת. מכאן אפשר לחזור לדרך."
    >
      {/* Huge thin numeral in wood (docs/design-system.md §1), decorative: the eyebrow already says 404. */}
      <p
        className="type-num font-display text-end text-[clamp(4.5rem,16vw,7.5rem)] leading-none tracking-[var(--tracking-display)] text-wood [font-weight:var(--weight-display)]"
        dir="ltr"
        aria-hidden="true"
      >
        404
      </p>
      <span className="mt-8 block h-px w-24 bg-gold" aria-hidden="true" />
      <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-4">
        <ButtonLink href="/" arrow>
          לעמוד הבית
        </ButtonLink>
        <ButtonLink href="/videos" variant="secondary">
          לספריית השיעורים
        </ButtonLink>
      </div>
    </PageShell>
  )
}
