import { useId, type ComponentPropsWithRef, type ReactNode } from 'react'

type Common = {
  label: ReactNode
  /** Validation message. Sets aria-invalid and is announced to screen readers. */
  error?: ReactNode
  /** Helper text under the control */
  hint?: ReactNode
  /** Adds a quiet “לא חובה” note next to the label */
  optional?: boolean
  /** Visually hide the label (it stays available to screen readers) */
  hideLabel?: boolean
  /** Class for the wrapper; the control itself always fills it */
  className?: string
}

type InputProps = Common & { as?: 'input' } & Omit<ComponentPropsWithRef<'input'>, 'className'>
type TextareaProps = Common & { as: 'textarea' } & Omit<ComponentPropsWithRef<'textarea'>, 'className'>
type SelectProps = Common & { as: 'select' } & Omit<ComponentPropsWithRef<'select'>, 'className'>

export type FieldProps = InputProps | TextareaProps | SelectProps

const LTR_TYPES = new Set(['email', 'tel', 'url', 'password', 'number'])

/**
 * Label + control + hint/error, wired up for accessibility.
 * All native props (value, onChange, name, required, autoComplete, ref …) go
 * to the control, so it works with controlled state and react-hook-form:
 *   <Field label="אימייל" type="email" error={errors.email?.message} {...register('email')} />
 * E-mail / phone / password / number inputs are typed LTR but stay right-aligned.
 */
export function Field(props: FieldProps) {
  const { label, error, hint, optional, hideLabel, className, as = 'input', id: idProp, ...control } = props
  const auto = useId()
  const id = idProp ?? auto
  const describedBy =
    [error ? `${id}-error` : null, hint && !error ? `${id}-hint` : null].filter(Boolean).join(' ') || undefined

  const shared = {
    id,
    className: 'ng-input',
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
  }

  let el: ReactNode
  if (as === 'textarea') {
    el = <textarea {...(control as ComponentPropsWithRef<'textarea'>)} {...shared} />
  } else if (as === 'select') {
    el = <select {...(control as ComponentPropsWithRef<'select'>)} {...shared} />
  } else {
    const input = control as ComponentPropsWithRef<'input'>
    const dir = input.dir ?? (input.type && LTR_TYPES.has(input.type) ? 'ltr' : undefined)
    el = <input {...input} dir={dir} {...shared} />
  }

  return (
    <div className={`ng-field ${className ?? ''}`}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'ng-field-label'}>
        <span>{label}</span>
        {optional && !hideLabel && <span className="ng-field-opt">לא חובה</span>}
      </label>
      {el}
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
