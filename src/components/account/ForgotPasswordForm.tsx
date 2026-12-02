'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { Button, CheckIcon, Field } from '@/components/site'
import { useAuth } from '@/contexts/AuthContext'
import { authErrorMessage } from './auth-errors'
import { Notice } from './Notice'
import './account.css'

export function ForgotPasswordForm() {
  const { resetPassword } = useAuth()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const address = email.trim()
      await resetPassword(address)
      setSentTo(address)
    } catch (err) {
      setError(authErrorMessage(err, 'forgot'))
    } finally {
      setBusy(false)
    }
  }

  if (sentTo) {
    return (
      <div className="acct-done" role="status">
        <span className="acct-done-mark">
          <CheckIcon size={20} />
        </span>
        <p className="type-h3">המייל בדרך אלייך</p>
        <p className="type-body">
          אם יש חשבון עם הכתובת{' '}
          <bdi dir="ltr" className="text-ink">
            {sentTo}
          </bdi>
          , שלחנו אליה קישור לבחירת סיסמה חדשה. לא הגיע? כדאי לבדוק גם בתיקיית הספאם.
        </p>
        <div className="acct-actions">
          <Link href="/login" className="acct-link">
            חזרה לכניסה
          </Link>
          <button type="button" className="acct-link acct-small" onClick={() => setSentTo(null)}>
            שליחה לכתובת אחרת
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
          label="אימייל"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          hint="הכתובת שאיתה נרשמת"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Button type="submit" block arrow disabled={busy} aria-busy={busy || undefined}>
          {busy ? 'שולחת…' : 'שלחי לי קישור'}
        </Button>
      </form>
      <p className="acct-foot acct-small">
        נזכרת?{' '}
        <Link href="/login" className="acct-link">
          חזרה לכניסה
        </Link>
      </p>
    </>
  )
}
