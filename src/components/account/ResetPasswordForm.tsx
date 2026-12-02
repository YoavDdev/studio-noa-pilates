'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { Button, ButtonLink, CheckIcon } from '@/components/site'
import { createClientSupabase } from '@/lib/supabase'
import { authErrorMessage } from './auth-errors'
import { Notice } from './Notice'
import { PasswordField } from './PasswordField'
import './account.css'

const MIN_PASSWORD = 6

type Stage = 'checking' | 'ready' | 'invalid' | 'done'

/**
 * Arrives from the reset e-mail in one of three ways, all of which end with a
 * recovery session in the browser:
 *   /reset-password?code=…            PKCE — the Supabase client exchanges it on load
 *   /reset-password?token_hash=…&type=recovery   custom template — verified here
 *   /reset-password                   after /auth/callback already set the session
 */
export function ResetPasswordForm({ tokenHash }: { tokenHash: string | null }) {
  const supabase = createClientSupabase()
  const [stage, setStage] = useState<Stage>('checking')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldError, setFieldError] = useState<{ password?: string; confirm?: string }>({})

  useEffect(() => {
    let cancelled = false
    const check = async () => {
      if (!supabase) {
        if (!cancelled) setStage('invalid')
        return
      }
      try {
        if (tokenHash) {
          const { error: otpError } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' })
          if (otpError) throw otpError
        }
        // getSession() waits for the client to finish reading ?code= from the URL.
        const { data } = await supabase.auth.getSession()
        if (!cancelled) setStage(data.session ? 'ready' : 'invalid')
      } catch {
        if (!cancelled) setStage('invalid')
      }
    }
    void check()
    return () => {
      cancelled = true
    }
  }, [supabase, tokenHash])

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || !supabase) return
    setError(null)
    const next: { password?: string; confirm?: string } = {}
    if (password.length < MIN_PASSWORD) next.password = `הסיסמה צריכה להכיל לפחות ${MIN_PASSWORD} תווים.`
    else if (password !== confirm) next.confirm = 'הסיסמאות אינן זהות.'
    setFieldError(next)
    if (next.password || next.confirm) return

    setBusy(true)
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password })
      if (updateError) throw updateError
      setStage('done')
    } catch (err) {
      setError(authErrorMessage(err, 'reset'))
    } finally {
      setBusy(false)
    }
  }

  if (stage === 'checking') {
    return (
      <p className="type-body" role="status">
        בודקת את הקישור…
      </p>
    )
  }

  if (stage === 'invalid') {
    return (
      <div className="acct-done">
        <Notice tone="error" title="הקישור אינו תקף">
          ייתכן שפג תוקפו או שכבר נעשה בו שימוש. אפשר לבקש קישור חדש — זה לוקח רגע.
        </Notice>
        <div className="acct-actions">
          <ButtonLink href="/forgot-password" arrow>
            קישור חדש
          </ButtonLink>
          <ButtonLink href="/login" variant="quiet">
            חזרה לכניסה
          </ButtonLink>
        </div>
      </div>
    )
  }

  if (stage === 'done') {
    return (
      <div className="acct-done" role="status">
        <span className="acct-done-mark">
          <CheckIcon size={20} />
        </span>
        <p className="type-h3">הסיסמה עודכנה</p>
        <p className="type-body">את מחוברת, ומהפעם הבאה נכנסים עם הסיסמה החדשה.</p>
        <div className="acct-actions">
          <ButtonLink href="/videos" arrow>
            לספריית השיעורים
          </ButtonLink>
          <ButtonLink href="/profile" variant="quiet">
            לאזור האישי
          </ButtonLink>
        </div>
      </div>
    )
  }

  return (
    <form className="acct-form" onSubmit={onSubmit}>
      {error && <Notice tone="error">{error}</Notice>}
      <PasswordField
        label="סיסמה חדשה"
        name="password"
        autoComplete="new-password"
        required
        minLength={MIN_PASSWORD}
        hint={`לפחות ${MIN_PASSWORD} תווים`}
        error={fieldError.password}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <PasswordField
        label="הסיסמה פעם נוספת"
        name="confirmPassword"
        autoComplete="new-password"
        required
        minLength={MIN_PASSWORD}
        error={fieldError.confirm}
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
      />
      <Button type="submit" block arrow disabled={busy} aria-busy={busy || undefined}>
        {busy ? 'שומרת…' : 'שמירת הסיסמה'}
      </Button>
    </form>
  )
}
