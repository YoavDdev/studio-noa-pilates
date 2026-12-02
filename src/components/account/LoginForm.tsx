'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { GoogleConsentNote } from '@/components/legal/ConsentLinks'
import { Button, ButtonLink, Field } from '@/components/site'
import { useAuth } from '@/contexts/AuthContext'
import { TRIAL_DAYS } from '@/lib/access'
import { withNext } from '@/lib/safe-next'
import { authErrorMessage } from './auth-errors'
import { GoogleButton } from './GoogleButton'
import { Notice } from './Notice'
import { PasswordField } from './PasswordField'
import './account.css'

const CALLBACK_ERRORS: Record<string, string> = {
  callback: 'הקישור לא הושלם בדפדפן הזה. אם כבר אישרת את ההרשמה — אפשר פשוט להיכנס עם האימייל והסיסמה.',
  oauth: 'הכניסה עם Google בוטלה או נכשלה. נסי שוב.',
}

export function LoginForm({ next, errorCode }: { next: string | null; errorCode: string | null }) {
  const { user, loading: authLoading, signIn, signInWithGoogle } = useAuth()
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState<'password' | 'google' | 'done' | null>(null)
  const [error, setError] = useState<string | null>(errorCode ? (CALLBACK_ERRORS[errorCode] ?? CALLBACK_ERRORS.callback) : null)

  const destination = next ?? '/videos'

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy('password')
    setError(null)
    try {
      await signIn(email.trim(), password)
      setBusy('done')
      router.push(destination)
      router.refresh()
    } catch (err) {
      setError(authErrorMessage(err, 'login'))
      setBusy(null)
    }
  }

  const onGoogle = async () => {
    if (busy) return
    setBusy('google')
    setError(null)
    try {
      await signInWithGoogle(next)
    } catch (err) {
      setError(authErrorMessage(err, 'google'))
      setBusy(null)
    }
  }

  if (!authLoading && user && busy !== 'done' && busy !== 'password') {
    return (
      <div className="acct-done">
        <p className="type-h3">את כבר מחוברת</p>
        <p className="type-body">אפשר להמשיך ישר לשיעורים, או לעבור לאזור האישי.</p>
        <div className="acct-actions">
          <ButtonLink href={destination} arrow>
            המשיכי
          </ButtonLink>
          <ButtonLink href="/profile" variant="quiet">
            לאזור האישי
          </ButtonLink>
        </div>
      </div>
    )
  }

  return (
    <>
      <form className="acct-form" onSubmit={onSubmit}>
        {error && <Notice tone="error">{error}</Notice>}
        <Field
          label="אימייל"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <PasswordField
          label="סיסמה"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <div className="acct-form-row">
          <Link href="/forgot-password" className="acct-link acct-small">
            שכחת סיסמה?
          </Link>
        </div>
        <Button type="submit" block arrow disabled={busy !== null} aria-busy={busy === 'password' || undefined}>
          {busy === 'password' || busy === 'done' ? 'מחברת אותך…' : 'כניסה'}
        </Button>
      </form>

      <p className="acct-or" aria-hidden="true">
        או
      </p>

      <GoogleConsentNote mode="login" />
      <GoogleButton label="כניסה עם Google" loading={busy === 'google'} disabled={busy !== null} onClick={onGoogle} />

      <p className="acct-foot acct-small">
        עוד אין לך חשבון?{' '}
        <Link href={withNext('/register', next)} className="acct-link">
          הירשמי — {TRIAL_DAYS} ימי ניסיון
        </Link>
      </p>
    </>
  )
}
