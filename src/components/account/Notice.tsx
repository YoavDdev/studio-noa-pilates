import type { ReactNode } from 'react'
import './account.css'

/** Inline message: form errors (announced immediately), confirmations, quiet info. */
export function Notice({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: 'error' | 'success' | 'info'
  title?: ReactNode
  children?: ReactNode
  className?: string
}) {
  return (
    <div className={`acct-notice ${className ?? ''}`} data-tone={tone} role={tone === 'error' ? 'alert' : 'status'}>
      {title && <strong>{title}</strong>}
      {children && <div>{children}</div>}
    </div>
  )
}
