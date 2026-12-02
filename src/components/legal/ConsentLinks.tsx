import type { ReactNode } from 'react'
import './legal.css'

/* Links to the legal documents for consent texts. They open in a new tab so a half-filled form is not lost. */

export function DocLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener" className="acct-link">
      {children}
      <span className="sr-only"> (נפתח בלשונית חדשה)</span>
    </a>
  )
}

/** "…את התקנון, מדיניות הפרטיות והצהרת הבריאות" */
export const LEGAL_DOCS = (
  <>
    <DocLink href="/terms">התקנון</DocLink>, <DocLink href="/privacy">מדיניות הפרטיות</DocLink> ו
    <DocLink href="/health">הצהרת הבריאות</DocLink>
  </>
)

/**
 * Notice shown next to a "continue with Google" button: a first Google sign-in
 * opens an account, so it must carry the same consent as the registration form.
 */
export function GoogleConsentNote({ mode }: { mode: 'register' | 'login' }) {
  return (
    <p className="acct-small mb-4">
      {mode === 'register' ? 'בהרשמה עם Google את מאשרת שקראת את ' : 'כניסה ראשונה עם Google פותחת חשבון חדש, ומהווה אישור שקראת את '}
      {LEGAL_DOCS} ושאת מסכימה להם.
    </p>
  )
}
