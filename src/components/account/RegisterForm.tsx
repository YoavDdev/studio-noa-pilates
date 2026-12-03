'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState, type FormEvent } from 'react'
import { DocLink, GoogleConsentNote, LEGAL_DOCS } from '@/components/legal/ConsentLinks'
import { Button, ButtonLink, CheckIcon, Field } from '@/components/site'
import { LEGAL_VERSION } from '@/config/site'
import { useAuth } from '@/contexts/AuthContext'
import { TRIAL_DAYS } from '@/lib/access'
import { withNext } from '@/lib/safe-next'
import { getSupabaseClient } from '@/lib/supabase'
import { authErrorMessage } from './auth-errors'
import { GoogleButton } from './GoogleButton'
import { Notice } from './Notice'
import { PasswordField } from './PasswordField'
import './account.css'
import '@/components/legal/legal.css'

const MIN_PASSWORD = 6

/**
 * Gmail ignores dots (and "+tags"), so `dana.levi@gmail.com` typed here and the address Google
 * reports on "sign in with Google" can differ in spelling while being one inbox — and the site
 * would hold two separate accounts for one person. A Gmail address therefore registers through
 * Google only: one account, spelled the way Google spells it.
 */
const isGmailAddress = (value: string) => /@(gmail|googlemail)\.com$/i.test(value.trim())
const GMAIL_NOTE = 'לכתובת Gmail נרשמים דרך Google — בלי סיסמה ובלי מייל אישור. כך נשאר לך חשבון אחד.'

export function RegisterForm({ next }: { next: string | null }) {
  const { signInWithGoogle } = useAuth()
  const router = useRouter()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState<'password' | 'google' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [accepted, setAccepted] = useState(false)
  const [marketing, setMarketing] = useState(false)
  const [consentError, setConsentError] = useState<string | null>(null)
  const consentRef = useRef<HTMLInputElement>(null)
  const gmail = isGmailAddress(email)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setError(null)
    if (isGmailAddress(email)) {
      setError(GMAIL_NOTE)
      return
    }
    if (password.length < MIN_PASSWORD) {
      setPasswordError(`הסיסמה צריכה להכיל לפחות ${MIN_PASSWORD} תווים.`)
      return
    }
    setPasswordError(null)
    if (!accepted) {
      setConsentError('כדי להירשם צריך לאשר את התקנון, את מדיניות הפרטיות ואת הצהרת הבריאות.')
      consentRef.current?.focus()
      return
    }
    setConsentError(null)
    setBusy('password')
    try {
      const address = email.trim()
      // Same call as AuthContext.signUp, plus the consent record in the user metadata
      // (auth.users.raw_user_meta_data) — the context's signUp only forwards the name.
      const supabase = getSupabaseClient()
      if (!supabase) throw new Error('Supabase not configured')
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: address,
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            terms_version: LEGAL_VERSION,
            terms_accepted_at: new Date().toISOString(),
            health_declared: true,
            marketing_opt_in: marketing,
          },
        },
      })
      if (signUpError) throw signUpError
      // With "confirm e-mail" on, Supabase answers an existing address with a user that has no identities.
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        throw new Error('User already registered')
      }
      const needsConfirmation = !data.session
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
        {gmail && (
          <Notice tone="info" title="נרשמת עם Gmail?">
            {GMAIL_NOTE}
            <span className="mt-3 block">
              <GoogleButton label="המשך עם Google" loading={busy === 'google'} disabled={busy !== null} onClick={onGoogle} />
            </span>
          </Notice>
        )}
        {!gmail && (
          <>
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
        <fieldset className="legal-checks">
          <legend className="sr-only">אישורים</legend>
          <div className="legal-check">
            <input
              ref={consentRef}
              id="register-consent"
              name="consent"
              type="checkbox"
              checked={accepted}
              aria-required="true"
              aria-invalid={consentError ? true : undefined}
              aria-describedby={consentError ? 'register-consent-error' : undefined}
              onChange={(e) => {
                setAccepted(e.target.checked)
                if (e.target.checked) setConsentError(null)
              }}
            />
            <label htmlFor="register-consent">קראתי ואני מאשרת את {LEGAL_DOCS}.</label>
            {consentError && (
              <p id="register-consent-error" className="ng-field-error" role="alert">
                {consentError}
              </p>
            )}
          </div>
          <div className="legal-check">
            <input
              id="register-marketing"
              name="marketing"
              type="checkbox"
              checked={marketing}
              onChange={(e) => setMarketing(e.target.checked)}
            />
            <label htmlFor="register-marketing">
              אשמח לקבל במייל עדכונים על שיעורים חדשים, טיפים ומבצעים. לא חובה, ואפשר להסיר את עצמך בכל עת.
            </label>
          </div>
        </fieldset>
        {/* Notice at collection (Privacy Protection Law s.11): voluntary, purpose, who receives it, her rights. */}
        <p className="acct-small">
          אין חובה חוקית למסור את הפרטים, אבל בלי שם וכתובת אימייל אי אפשר לפתוח חשבון. הם ישמשו לניהול החשבון והמנוי
          ולשליחת הודעות שירות, ויישמרו אצל ספקי השירות של האתר, גם מחוץ לישראל. זכותך לעיין במידע ולבקש לתקן אותו —
          הפירוט ב<DocLink href="/privacy">מדיניות הפרטיות</DocLink>.
        </p>
        <Button type="submit" block arrow disabled={busy !== null} aria-busy={busy === 'password' || undefined}>
          {busy === 'password' ? 'פותחת לך חשבון…' : 'הרשמה'}
        </Button>
          </>
        )}
      </form>

      {!gmail && (
        <p className="acct-or" aria-hidden="true">
          או
        </p>
      )}

      <GoogleConsentNote mode="register" />
      {!gmail && <GoogleButton label="הרשמה עם Google" loading={busy === 'google'} disabled={busy !== null} onClick={onGoogle} />}

      <p className="acct-foot acct-small">
        כבר יש לך חשבון?{' '}
        <Link href={withNext('/login', next)} className="acct-link">
          כניסה
        </Link>
      </p>
    </>
  )
}
