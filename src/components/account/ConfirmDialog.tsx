'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Button } from '@/components/site'
import './account.css'

/**
 * Modal confirmation on the native <dialog>: focus is trapped and restored by
 * the browser, Esc and a click on the backdrop dismiss it (unless busy).
 * The safe choice comes first and receives focus.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  keepLabel,
  confirmLabel,
  busyLabel,
  busy = false,
  error,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  children: ReactNode
  /** The safe, dismissing action */
  keepLabel: string
  /** The destructive action */
  confirmLabel: string
  busyLabel: string
  busy?: boolean
  error?: ReactNode
  onConfirm: () => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const bodyId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className="acct-dialog"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onClose={onClose}
      onCancel={(e) => {
        if (busy) e.preventDefault()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose()
      }}
    >
      <div className="acct-dialog-body">
        <h2 id={titleId} className="type-h3">
          {title}
        </h2>
        <div id={bodyId} className="type-body">
          {children}
        </div>
        {error && (
          <p className="ng-field-error" role="alert">
            {error}
          </p>
        )}
        <div className="acct-dialog-actions">
          <Button onClick={onClose} disabled={busy} autoFocus>
            {keepLabel}
          </Button>
          <Button variant="secondary" className="acct-danger" onClick={onConfirm} disabled={busy} aria-busy={busy || undefined}>
            {busy ? busyLabel : confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  )
}
