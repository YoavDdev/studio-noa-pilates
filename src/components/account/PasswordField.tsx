'use client'

import { useId, useState, type ComponentPropsWithRef, type ReactNode } from 'react'
import './account.css'

type Props = {
  label: ReactNode
  error?: ReactNode
  hint?: ReactNode
} & Omit<ComponentPropsWithRef<'input'>, 'type' | 'className' | 'dir'>

/**
 * Password input with a show/hide toggle. Same markup, classes and aria wiring
 * as the shared <Field> — it exists only because Field has no slot for a
 * control inside the input (see the report: gap in shared components).
 */
export function PasswordField({ label, error, hint, id: idProp, ...input }: Props) {
  const auto = useId()
  const id = idProp ?? auto
  const [visible, setVisible] = useState(false)
  const describedBy = [error ? `${id}-error` : null, hint && !error ? `${id}-hint` : null].filter(Boolean).join(' ') || undefined

  return (
    <div className="ng-field">
      <label htmlFor={id} className="ng-field-label">
        <span>{label}</span>
      </label>
      <div className="acct-pw">
        <input
          {...input}
          id={id}
          type={visible ? 'text' : 'password'}
          dir="ltr"
          className="ng-input"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
        <button
          type="button"
          className="acct-pw-toggle"
          aria-pressed={visible}
          aria-controls={id}
          aria-label={visible ? 'הסתרת הסיסמה' : 'הצגת הסיסמה'}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? 'הסתרה' : 'הצגה'}
        </button>
      </div>
      {hint && !error && (
        <p id={`${id}-hint`} className="ng-field-hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="ng-field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
