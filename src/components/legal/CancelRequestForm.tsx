'use client'

import { useRef, useState, type FormEvent } from 'react'
import { Button, CheckIcon, Field } from '@/components/site'
import './legal.css'

/*
 * Cancellation request for someone who is not (or cannot get) signed in.
 * Posts to the existing contact route — POST /api/contact { name, email, message } —
 * with a message that starts with a fixed "בקשת ביטול מנוי" line so it stands out
 * in the studio inbox. The request is handled by a person (see /terms#cancel).
 */

const SUBJECT = 'בקשת ביטול מנוי'

export function CancelRequestForm() {
  const trapRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [when, setWhen] = useState<'period_end' | 'now'>('period_end')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    const message = [
      `*** ${SUBJECT} ***`,
      `כתובת האימייל של החשבון: ${email.trim()}`,
      when === 'now'
        ? 'מועד: ביטול העסקה בתוך 14 ימים מההצטרפות (לבדוק את תאריך ההצטרפות; החזר לפי התקנון).'
        : 'מועד: לעצור את החידוש; הגישה נשארת עד סוף התקופה ששולמה.',
      note.trim() ? `הערות: ${note.trim()}` : null,
      `נשלח מטופס ביטול המנוי באתר, ${new Date().toISOString()}`,
    ]
      .filter(Boolean)
      .join('\n')
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), message, website: trapRef.current?.value ?? '' }),
      })
      if (!res.ok) throw new Error()
      setSent(true)
    } catch {
      setError('הבקשה לא נשלחה. נסי שוב, או כתבי לנו ישירות באימייל — הכתובת מופיעה בהמשך העמוד.')
    }
    setBusy(false)
  }

  if (sent) {
    return (
      <div className="legal-callout" role="status">
        <strong>
          <CheckIcon size={16} /> בקשת הביטול נשלחה
        </strong>
        <p>
          נטפל בה בתוך 3 ימי עסקים ונשלח אישור לכתובת האימייל שמסרת. אם לא קיבלת אישור — כתבי לנו שוב, כדי שנוודא שהבקשה
          הגיעה.
        </p>
      </div>
    )
  }

  return (
    <form className="legal-form" onSubmit={onSubmit}>
      {/* Bots fill every field; people never see this one. The server drops a message that has it. */}
      <input ref={trapRef} type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="sr-only" />
      <Field label="שם מלא" name="name" autoComplete="name" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
      <Field
        label="כתובת האימייל שאיתה נרשמת"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        maxLength={254}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <Field as="select" label="מה לבטל" name="when" value={when} onChange={(e) => setWhen(e.target.value as 'period_end' | 'now')}>
        <option value="period_end">בסוף התקופה ששולמה — הגישה נשארת עד אז</option>
        <option value="now">הצטרפתי ב-14 הימים האחרונים ואני מבקשת לבטל את העסקה</option>
      </Field>
      <Field
        as="textarea"
        label="משהו שחשוב שנדע"
        name="note"
        optional
        rows={4}
        maxLength={2000}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      {error && (
        <p className="ng-field-error" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" arrow disabled={busy} aria-busy={busy || undefined} className="justify-self-start">
        {busy ? 'שולחת…' : 'שליחת בקשת ביטול'}
      </Button>
    </form>
  )
}
