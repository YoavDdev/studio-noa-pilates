import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { ButtonLink, PageShell } from '@/components/site'
import { Notice } from '@/components/account/Notice'
import { ProfileView } from '@/components/account/ProfileView'
import { getCurrentUserProfile, resolveAccess } from '@/lib/auth-helpers'
import { isPayPalApiConfigured } from '@/lib/paypal'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'הפרופיל שלי', robots: { index: false } }
export const dynamic = 'force-dynamic'

export default async function ProfilePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login?next=%2Fprofile')

  const profile = await getCurrentUserProfile()

  if (!profile) {
    // Signed in, but the profile row is missing (it is created by a DB trigger at sign-up).
    return (
      <PageShell width="narrow" eyebrow="האזור האישי" title="הפרופיל שלי">
        <Notice tone="error" title="הפרופיל שלך עדיין לא מוכן">
          נסי לרענן את העמוד בעוד רגע. אם זה חוזר — כתבי לנו ונסדר את זה.
        </Notice>
        <div className="mt-8">
          <ButtonLink href="/profile" variant="secondary">
            רענון
          </ButtonLink>
        </div>
      </PageShell>
    )
  }

  return (
    <PageShell
      width="content"
      eyebrow="האזור האישי"
      titleLines={['הפרופיל', 'שלי']}
      lead="הפרטים שלך והמנוי — במקום אחד."
      actions={
        <ButtonLink href="/videos" variant="secondary" size="sm" arrow>
          לספריית השיעורים
        </ButtonLink>
      }
    >
      <ProfileView
        email={profile.email ?? user.email ?? ''}
        fullName={profile.full_name ?? ''}
        memberSince={profile.created_at}
        initialAccess={resolveAccess(profile)}
        hasPayPalSubscription={!!profile.paypal_subscription_id}
        cancelAvailable={isPayPalApiConfigured()}
      />
    </PageShell>
  )
}
