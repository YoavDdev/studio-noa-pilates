'use client'

import { useState } from 'react'
import { Button, ButtonLink } from '@/components/site'

type Phase = 'ask' | 'busy' | 'out' | 'in' | 'error'

/** Confirmation step of the newsletter unsubscribe link. Nothing changes until she presses the button. */
export function UnsubscribeForm({ token }: { token: string }) {
  const [phase, setPhase] = useState<Phase>('ask')
  const [message, setMessage] = useState('')

  const send = async (action: 'unsubscribe' | 'resubscribe') => {
    setPhase('busy')
    try {
      const response = await fetch('/api/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, action }),
      })
      const data = (await response.json().catch(() => null)) as { error?: string } | null
      if (!response.ok) {
        setMessage(data?.error || 'משהו השתבש. נסי שוב')
        setPhase('error')
        return
      }
      setPhase(action === 'unsubscribe' ? 'out' : 'in')
    } catch {
      setMessage('אין חיבור לשרת. בדקי את האינטרנט ונסי שוב')
      setPhase('error')
    }
  }

  if (phase === 'out') {
    return (
      <div className="pt-2" role="status">
        <p className="type-h4">הוסרת מרשימת התפוצה</p>
        <p className="mt-3 leading-relaxed text-ink-soft">
          לא יישלחו אלייך יותר עדכונים וניוזלטרים. מיילים שקשורים לחשבון שלך — אישורי תשלום, מנוי וסיסמה — ימשיכו להגיע.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button variant="secondary" size="sm" onClick={() => send('resubscribe')}>
            התחרטתי, להחזיר אותי
          </Button>
          <ButtonLink href="/" variant="quiet" size="sm" arrow>
            לעמוד הבית
          </ButtonLink>
        </div>
      </div>
    )
  }

  if (phase === 'in') {
    return (
      <div className="pt-2" role="status">
        <p className="type-h4">חזרת לרשימת התפוצה</p>
        <p className="mt-3 leading-relaxed text-ink-soft">שמחה שנשארת. העדכונים ימשיכו להגיע אלייך.</p>
        <ButtonLink href="/" variant="quiet" size="sm" arrow className="mt-8">
          לעמוד הבית
        </ButtonLink>
      </div>
    )
  }

  return (
    <div className="pt-2">
      <p className="leading-relaxed text-ink-soft">
        לחיצה על הכפתור תסיר אותך מהעדכונים והניוזלטרים שנשלחים מהאתר. מיילים שקשורים לחשבון שלך — אישורי תשלום, מנוי וסיסמה —
        ימשיכו להגיע.
      </p>
      {phase === 'error' && (
        <p className="ng-field-error mt-4" role="alert">
          {message}
        </p>
      )}
      <div className="mt-8 flex flex-wrap gap-3">
        <Button onClick={() => send('unsubscribe')} disabled={phase === 'busy'}>
          {phase === 'busy' ? 'רגע…' : 'כן, להסיר אותי'}
        </Button>
        <ButtonLink href="/" variant="secondary">
          השאירי אותי ברשימה
        </ButtonLink>
      </div>
    </div>
  )
}
