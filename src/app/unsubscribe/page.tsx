import type { Metadata } from 'next'
import { ButtonLink, PageShell } from '@/components/site'
import { verifyUnsubscribeToken } from '@/lib/emails/unsubscribe'
import { UnsubscribeForm } from './UnsubscribeForm'

export const metadata: Metadata = {
  title: 'הסרה מרשימת התפוצה',
  robots: { index: false, follow: false },
}
export const dynamic = 'force-dynamic'

// Landing page of the "unsubscribe" link in a newsletter. Opening it changes nothing;
// the button on it does (POST /api/unsubscribe).
export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams
  const value = typeof token === 'string' ? token : ''
  const valid = verifyUnsubscribeToken(value) !== null

  return (
    <PageShell width="narrow" eyebrow="ניוזלטר" title="הסרה מרשימת התפוצה">
      {valid ? (
        <UnsubscribeForm token={value} />
      ) : (
        <div className="pt-2" role="alert">
          <p className="type-h4">הקישור אינו תקין</p>
          <p className="mt-3 leading-relaxed text-ink-soft">
            ייתכן שהקישור נקטע בדרך. נסי ללחוץ שוב על ״להסרה מרשימת התפוצה״ בתחתית המייל, או פשוט השיבי למייל ונסיר אותך.
          </p>
          <ButtonLink href="/" variant="secondary" size="sm" className="mt-8">
            לעמוד הבית
          </ButtonLink>
        </div>
      )}
    </PageShell>
  )
}
