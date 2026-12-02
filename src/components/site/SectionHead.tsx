import type { ReactNode } from 'react'
import { Lines } from './Lines'
import { Reveal } from './motion'

export type SectionHeadProps = {
  /** "01" … — omit for an un-numbered eyebrow */
  num?: string
  /** Eyebrow label */
  label: string
  /** Heading as hand-set lines (each line rises out of a mask) … */
  lines?: ReactNode[]
  /** … or as plain content */
  title?: ReactNode
  /** Heading level. Exactly one h1 per page — PageShell renders it for you. */
  as?: 'h1' | 'h2' | 'h3'
  /** Heading scale: display (huge) · h1 (page title) · h2 (default) */
  size?: 'display' | 'h1' | 'h2'
  /** id of the heading, for aria-labelledby on the section */
  id?: string
  /** Scroll-reveal the marker and heading (default true) */
  reveal?: boolean
  className?: string
}

/**
 * Numbered section marker (01 ───── label) with an optional big heading under it.
 * On ink surfaces it recolours itself (number turns gold).
 */
export function SectionHead({
  num,
  label,
  lines,
  title,
  as: Tag = 'h2',
  size = 'h2',
  id,
  reveal = true,
  className,
}: SectionHeadProps) {
  const marker = (
    <>
      {num && (
        <span className="ng-secnum" dir="ltr">
          {num}
        </span>
      )}
      <span className="ng-secrule" />
      <span className="type-label">{label}</span>
    </>
  )
  const heading = lines ? <Lines lines={lines} /> : title
  const hasHeading = heading !== undefined && heading !== null

  return (
    <>
      {reveal ? (
        <Reveal kind="fade" className={`ng-sechead ${className ?? ''}`}>
          {marker}
        </Reveal>
      ) : (
        <div className={`ng-sechead ${className ?? ''}`}>{marker}</div>
      )}
      {hasHeading &&
        (reveal ? (
          <Reveal as={Tag} kind={lines ? 'lines' : 'fade'} id={id} className={`type-${size}`}>
            {heading}
          </Reveal>
        ) : (
          <Tag id={id} className={`type-${size}`}>
            {heading}
          </Tag>
        ))}
    </>
  )
}
