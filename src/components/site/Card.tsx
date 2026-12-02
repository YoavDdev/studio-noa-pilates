import Link from 'next/link'
import type { ReactNode } from 'react'

export type CardProps = {
  /** cream (default) · chalk · paper · ink (dark; children recolour themselves) */
  tone?: 'cream' | 'chalk' | 'paper' | 'ink'
  /** ink = strong 1px frame (default) · line = quiet hairline · none */
  border?: 'ink' | 'line' | 'none'
  pad?: 'none' | 'md' | 'lg'
  /** Makes the whole card a link (lifts slightly on hover) */
  href?: string
  as?: 'div' | 'article' | 'li' | 'section'
  labelledBy?: string
  className?: string
  children: ReactNode
}

/** Sharp-cornered framed surface: plan cards, profile panels, admin panels. No shadows, no radius. */
export function Card({
  tone = 'cream',
  border = 'ink',
  pad = 'md',
  href,
  as: Tag = 'div',
  labelledBy,
  className,
  children,
}: CardProps) {
  const cls = `ng-card ${tone === 'ink' ? 'on-dark' : ''} ${className ?? ''}`
  const data = { 'data-tone': tone, 'data-border': border, 'data-pad': pad }
  if (href) {
    return (
      <Link href={href} className={cls} {...data}>
        {children}
      </Link>
    )
  }
  return (
    <Tag className={cls} aria-labelledby={labelledBy} {...data}>
      {children}
    </Tag>
  )
}
