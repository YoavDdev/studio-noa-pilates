import type { ReactNode } from 'react'

/**
 * Designed empty / error state for the library: a framed block with the gold
 * stick, a serif line and an optional action. `role="status"` by default,
 * `alert` for failures.
 */
export function LibraryNotice({
  title,
  children,
  action,
  kind = 'empty',
  titleAs: Title = 'h2',
}: {
  title: string
  children?: ReactNode
  action?: ReactNode
  kind?: 'empty' | 'error'
  titleAs?: 'h2' | 'h3' | 'p'
}) {
  return (
    <div className="lib-notice" role={kind === 'error' ? 'alert' : 'status'}>
      <span className="lib-notice-stick" aria-hidden="true" />
      <Title className="type-h3">{title}</Title>
      {children && <p className="lib-notice-text">{children}</p>}
      {action && <div className="lib-notice-action">{action}</div>}
    </div>
  )
}
