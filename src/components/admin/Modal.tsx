'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { Button } from '@/components/site'

/**
 * Thin wrapper over the native <dialog>. The browser gives us the focus trap,
 * Escape to close, an inert page behind and focus restore on close.
 */
export function Modal({
  open,
  onClose,
  labelledBy,
  variant = 'dialog',
  children,
}: {
  open: boolean
  onClose: () => void
  labelledBy: string
  variant?: 'dialog' | 'drawer'
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    else if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className={`adm-dialog ${variant === 'drawer' ? 'adm-dialog--drawer' : ''}`}
      aria-labelledby={labelledBy}
      onClose={onClose}
      onClick={(e) => {
        // A click on the dialog element itself is a click on the backdrop.
        if (e.target === ref.current) onClose()
      }}
    >
      {open && children}
    </dialog>
  )
}

/** "Are you sure?" step. Every destructive or irreversible admin action goes through it. */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  busyLabel = 'רגע…',
  danger,
  busy,
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  children: ReactNode
  confirmLabel: string
  busyLabel?: string
  danger?: boolean
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <Modal open={open} onClose={busy ? () => {} : onCancel} labelledBy="adm-confirm-title">
      <div className="p-6 sm:p-8">
        <h2 id="adm-confirm-title" className="type-h4">
          {title}
        </h2>
        <div className="mt-3 text-[0.9375rem] leading-relaxed text-ink-soft">{children}</div>
        <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            ביטול
          </Button>
          <Button className={danger ? 'adm-danger-solid' : undefined} onClick={onConfirm} disabled={busy}>
            {busy ? busyLabel : confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

/** POST/PATCH JSON to an admin route. Throws an Error carrying the route's Hebrew message. */
export async function adminRequest<T>(url: string, method: 'POST' | 'PATCH', body: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    throw new Error('אין חיבור לשרת. בדקי את האינטרנט ונסי שוב')
  }
  const data = (await response.json().catch(() => null)) as (T & { error?: string }) | null
  if (!response.ok || !data) throw new Error(data?.error || 'משהו השתבש. נסי שוב')
  return data
}
