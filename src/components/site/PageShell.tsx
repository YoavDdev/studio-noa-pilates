import type { ReactNode } from 'react'
import { Lines } from './Lines'

export type ContainerWidth = 'site' | 'content' | 'narrow'

/** Centred column with the page gutter. site = 104rem · content = 72rem · narrow = 40rem. */
export function Container({
  width = 'site',
  className,
  children,
}: {
  width?: ContainerWidth
  className?: string
  children: ReactNode
}) {
  return (
    <div className={`ng-wrap ${className ?? ''}`} data-width={width}>
      {children}
    </div>
  )
}

export type SectionProps = {
  /** cream (default) · paper · chalk · ink (dark; children recolour themselves) */
  tone?: 'cream' | 'paper' | 'chalk' | 'ink'
  /** Container width, or "full" for no container (rails, full-bleed media) */
  width?: ContainerWidth | 'full'
  /** compact = half the vertical rhythm */
  size?: 'default' | 'compact'
  /** Hairline on top, to separate two sections of the same tone */
  rule?: boolean
  id?: string
  labelledBy?: string
  label?: string
  className?: string
  children: ReactNode
}

/** A band of the page with the standard vertical rhythm. */
export function Section({
  tone = 'cream',
  width = 'site',
  size = 'default',
  rule,
  id,
  labelledBy,
  label,
  className,
  children,
}: SectionProps) {
  return (
    <section
      id={id}
      className={`ng-section ${className ?? ''}`}
      data-tone={tone}
      data-size={size}
      data-rule={rule || undefined}
      aria-labelledby={labelledBy}
      aria-label={label}
    >
      {width === 'full' ? children : <Container width={width}>{children}</Container>}
    </section>
  )
}

export type PageShellProps = {
  /** Page title → the page's single <h1>. Omit if the page renders its own h1. */
  title?: ReactNode
  /** Title as hand-set lines instead (e.g. ['האזור', 'האישי']) */
  titleLines?: ReactNode[]
  /** Small label above the title */
  eyebrow?: string
  /** Number shown before the eyebrow, e.g. "01" */
  num?: string
  /** Short serif sentence under the title */
  lead?: ReactNode
  /** Right-hand slot of the title row: a primary action, filters, a counter */
  actions?: ReactNode
  /** site (default, 104rem) · content (72rem, most app pages) · narrow (40rem, forms) · full (no container) */
  width?: ContainerWidth | 'full'
  tone?: 'cream' | 'paper'
  /** Let the page start under the fixed header (full-bleed hero / player). You then own the top padding. */
  overlayHeader?: boolean
  /** No vertical padding (when the page is built entirely from <Section>s) */
  flush?: boolean
  className?: string
  children: ReactNode
}

/**
 * The <main> of every page: skip-link target, space under the fixed header,
 * container, and an optional title block with the page's h1.
 */
export function PageShell({
  title,
  titleLines,
  eyebrow,
  num,
  lead,
  actions,
  width = 'site',
  tone = 'cream',
  overlayHeader,
  flush,
  className,
  children,
}: PageShellProps) {
  const hasTitle = title !== undefined || titleLines !== undefined
  const head = (hasTitle || eyebrow) && (
    <header className="ng-pagehead">
      {eyebrow && (
        <div className="ng-sechead">
          {num && (
            <span className="ng-secnum" dir="ltr">
              {num}
            </span>
          )}
          <span className="ng-secrule" />
          <span className="type-label">{eyebrow}</span>
        </div>
      )}
      <div className="ng-pagehead-row">
        {hasTitle && <h1 className="type-h1">{titleLines ? <Lines lines={titleLines} /> : title}</h1>}
        {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
      </div>
      {lead && <p className="type-lead">{lead}</p>}
    </header>
  )

  return (
    <main
      id="main"
      className={`ng-shell ${className ?? ''}`}
      data-tone={tone}
      data-flush={flush || undefined}
      data-header-overlay={overlayHeader || undefined}
    >
      {width === 'full' ? (
        <>
          {head && <Container>{head}</Container>}
          {children}
        </>
      ) : (
        <Container width={width}>
          {head}
          {children}
        </Container>
      )}
    </main>
  )
}
