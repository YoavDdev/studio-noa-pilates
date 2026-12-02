'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { Button, ButtonLink, CheckIcon, Field } from '@/components/site'
import { useAuth } from '@/contexts/AuthContext'
import { TRIAL_DAYS } from '@/lib/access'
import { withNext } from '@/lib/safe-next'
import { authErrorMessage } from './auth-errors'
import { GoogleButton } from './GoogleButton'
import { Notice } from './Notice'
import { PasswordField } from './PasswordField'
import './account.css'

const MIN_PASSWORD = 6

export function RegisterForm({ next }: { next: string | null }) {
  const { signUp, signInWithGoogle } = useAuth()
  const router = useRouter()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState<'password' | 'google' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setError(null)
    if (password.length < MIN_PASSWORD) {
      setPasswordError(`הסיסמה צריכה להכיל לפחות ${MIN_PASSWORD} תווים.`)
      return
    }
    setPasswordError(null)
    setBusy('password')
    try {
      const address = email.trim()
      const needsConfirmation = await signUp(address, password, fullName.trim())
      if (needsConfirmation) {
        setSentTo(address)
        setPassword('')
      } else {
        router.push(next ?? '/videos')
        router.refresh()
        return
      }
    } catch (err) {
      setError(authErrorMessage(err, 'register'))
    }
    setBusy(null)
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

  if (sentTo) {
    return (
      <div className="acct-done" role="status">
        <span className="acct-done-mark">
          <CheckIcon size={20} />
        </span>
        <p className="type-h3">שלחנו לך מייל אישור</p>
        <p className="type-body">
          שלחנו קישור לכתובת{' '}
          <bdi dir="ltr" className="text-ink">
            {sentTo}
          </bdi>
          . לחצי עליו כדי להפעיל את החשבון ולהתחיל את {TRIAL_DAYS} ימי הניסיון. לא מצאת? כדאי לבדוק גם בתיקיית הספאם.
        </p>
        <div className="acct-actions">
          <ButtonLink href={withNext('/login', next)} arrow>
            לכניסה
          </ButtonLink>
          <button type="button" className="acct-link acct-small" onClick={() => setSentTo(null)}>
            הקלדתי כתובת שגויה
          </button>
        </div>
      </div>
    )
  }

  return (
    <>
      <form className="acct-form" onSubmit={onSubmit}>
        {error && <Notice tone="error">{error}</Notice>}
        <Field
          label="שם מלא"
          name="fullName"
          autoComplete="name"
          required
          maxLength={120}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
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
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD}
          hint={`לפחות ${MIN_PASSWORD} תווים`}
          error={passwordError}
          value={password}
          onChange={(e) => {
            setPassword(e.target.value)
            if (passwordError) setPasswordError(null)
          }}
        />
        <Button type="submit" block arrow disabled={busy !== null} aria-busy={busy === 'password' || undefined}>
          {busy === 'password' ? 'פותחת לך חשבון…' : 'הרשמה'}
        </Button>
        <p className="acct-small">
          בהרשמה את מאשרת את{' '}
          <Link href="/terms" className="acct-link">
            תנאי השימוש
          </Link>{' '}
          ואת{' '}
          <Link href="/privacy" className="acct-link">
            מדיניות הפרטיות
          </Link>
          .
        </p>
      </form>

      <p className="acct-or" aria-hidden="true">
        או
      </p>

      <GoogleButton label="הרשמה עם Google" loading={busy === 'google'} disabled={busy !== null} onClick={onGoogle} />

      <p className="acct-foot acct-small">
        כבר יש לך חשבון?{' '}
        <Link href={withNext('/login', next)} className="acct-link">
          כניסה
        </Link>
      </p>
    </>
  )
}
