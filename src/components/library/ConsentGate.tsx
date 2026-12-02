'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { LEGAL_DOCS } from '@/components/legal/ConsentLinks'
import { Button } from '@/components/site'
import { LEGAL_VERSION } from '@/config/site'
import { useAuth } from '@/contexts/AuthContext'
import { createClient } from '@/lib/supabase/client'

/**
 * First-visit consent for members who never ticked the registration checkbox
 * (Google sign-ups, legacy accounts) or who accepted an older version of the
 * documents. Mounted from src/app/videos/layout.tsx.
 *
 * Shows a blocking native <dialog> (focus is trapped by the browser, Esc does
 * not dismiss it) until the member confirms; the answer is stored on the auth
 * user (`user_metadata.terms_version` …), exactly like the registration form.
 * Renders nothing while the session is loading, when nobody is signed in, and
 * for members whose stored version matches LEGAL_VERSION — so it never flashes.
 */
export function ConsentGate() {
  const { user, loading } = useAuth()
  const dialog = useRef<HTMLDialogElement>(null)
  const consentRef = useRef<HTMLInputElement>(null)
  const [accepted, setAccepted] = useState(false)
  const [marketing, setMarketing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [consentError, setConsentError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

  const needed = !loading && !done && Boolean(user) && user?.user_metadata?.terms_version !== LEGAL_VERSION

  useEffect(() => {
    const el = dialog.current
    if (!el || !needed) return
    if (!el.open) el.showModal()
    // The consent is required: keep the dialog open whatever tries to close it.
    const keepOpen = (event: Event) => event.preventDefault()
    const reopen = () => {
      if (!el.open) el.showModal()
    }
    el.addEventListener('cancel', keepOpen)
    el.addEventListener('close', reopen)
    return () => {
      el.removeEventListener('cancel', keepOpen)
      el.removeEventListener('close', reopen)
      if (el.open) el.close()
    }
  }, [needed])

  if (!needed) return null

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!accepted) {
      setConsentError('כדי להמשיך יש לאשר את התקנון, מדיניות הפרטיות והצהרת הבריאות.')
      consentRef.current?.focus()
      return
    }
    setBusy(true)
    setSaveError(null)
    try {
      const { error } = await createClient().auth.updateUser({
        data: {
          terms_version: LEGAL_VERSION,
          terms_accepted_at: new Date().toISOString(),
          health_declared: true,
          marketing_opt_in: marketing,
        },
      })
      if (error) throw error
      setDone(true)
    } catch {
      setSaveError('לא הצלחנו לשמור את האישור. בדקי את החיבור ונסי שוב.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} className="lib-consent" aria-labelledby="lib-consent-title" aria-describedby="lib-consent-text">
      <form onSubmit={submit} noValidate>
        <p className="type-label">לפני שמתחילות</p>
        <h2 id="lib-consent-title" className="type-h3">
          אישור קצר, ואפשר לתרגל
        </h2>
        <p id="lib-consent-text" className="lib-consent-text">
          כדי להמשיך לספרייה נבקש את אישורך למסמכי האתר. זה חד־פעמי.
        </p>

        <fieldset className="legal-checks">
          <legend className="sr-only">אישורים</legend>
          <div className="legal-check">
            <input
              ref={consentRef}
              id="consent-gate-accept"
              name="consent"
              type="checkbox"
              checked={accepted}
              aria-required="true"
              aria-invalid={consentError ? true : undefined}
              aria-describedby={consentError ? 'consent-gate-error' : undefined}
              onChange={(e) => {
                setAccepted(e.target.checked)
                if (e.target.checked) setConsentError(null)
              }}
            />
            <label htmlFor="consent-gate-accept">קראתי ואני מאשרת את {LEGAL_DOCS}.</label>
            {consentError && (
              <p id="consent-gate-error" className="ng-field-error" role="alert">
                {consentError}
              </p>
            )}
          </div>
          <div className="legal-check">
            <input
              id="consent-gate-marketing"
              name="marketing"
              type="checkbox"
              checked={marketing}
              onChange={(e) => setMarketing(e.target.checked)}
            />
            <label htmlFor="consent-gate-marketing">
              אשמח לקבל במייל עדכונים על שיעורים חדשים, טיפים ומבצעים. לא חובה, ואפשר להסיר את עצמך בכל עת.
            </label>
          </div>
        </fieldset>

        {saveError && (
          <p className="ng-field-error" role="alert">
            {saveError}
          </p>
        )}

        <Button type="submit" block arrow disabled={busy} aria-busy={busy || undefined}>
          {busy ? 'שומרת…' : 'המשך'}
        </Button>
      </form>
    </dialog>
  )
}
