'use client'

import { useAuth } from '@/contexts/AuthContext'
import { ButtonLink, Magnetic } from '@/components/site'
import { FINAL, HERO } from '@/content/home'

type Profile = { full_name?: string | null; subscription_id?: string | null; user_type?: string | null } | null

/** Hero call-to-action. Guests: join + browse. Members: greeting + back to the library. */
export function HeroCta() {
  const { user, profile } = useAuth()

  if (!user) {
    return (
      <div className="home-hero-cta">
        <Magnetic>
          <ButtonLink href="/register" arrow>
            {HERO.guest.primary}
          </ButtonLink>
        </Magnetic>
        <ButtonLink href="#library" variant="secondary">
          {HERO.guest.secondary}
        </ButtonLink>
      </div>
    )
  }

  const p = profile as Profile
  const firstName = p?.full_name?.trim().split(/\s+/)[0]
  const active = p?.subscription_id?.startsWith('I-') || p?.user_type === 'premium'

  return (
    <div className="home-hero-cta" data-member>
      <p className="home-hero-hello">
        {HERO.member.greeting}
        {firstName ? ` ${firstName}` : ''} — {active ? HERO.member.statusActive : HERO.member.statusDefault}
      </p>
      <Magnetic>
        <ButtonLink href="/videos" arrow>
          {HERO.member.primary}
        </ButtonLink>
      </Magnetic>
    </div>
  )
}

/** Closing call-to-action on the dark band. */
export function FinalCta() {
  const { user } = useAuth()
  return (
    <>
      <Magnetic>
        <ButtonLink href={user ? '/videos' : '/register'} tone="dark" size="lg" arrow>
          {user ? FINAL.memberCta : FINAL.guestCta}
        </ButtonLink>
      </Magnetic>
      {!user && (
        <p>
          {FINAL.trialNote}
          <br />
          אחר כך <span dir="ltr">{FINAL.note.month}</span> לחודש או <span dir="ltr">{FINAL.note.year}</span> לשנה · ביטול
          בכל עת
        </p>
      )}
    </>
  )
}
