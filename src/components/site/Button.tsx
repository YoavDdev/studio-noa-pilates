import Link from 'next/link'
import type { ComponentPropsWithRef, ReactNode } from 'react'
import { Arrow } from './icons'

export type ButtonVariant = 'primary' | 'secondary' | 'quiet'
export type ButtonSize = 'sm' | 'md' | 'lg'

type Common = {
  /** primary = filled · secondary = outlined · quiet = underlined text link */
  variant?: ButtonVariant
  size?: ButtonSize
  /** Use "dark" when the button sits on an ink surface (primary becomes gold). */
  tone?: 'light' | 'dark'
  /** Full width of its container */
  block?: boolean
  /** Trailing long arrow (points forward: left in RTL) */
  arrow?: boolean
  className?: string
  children: ReactNode
}

function classes({ variant = 'primary', size = 'md', tone = 'light', block, className }: Omit<Common, 'children' | 'arrow'>) {
  if (variant === 'quiet') {
    return ['ng-textlink', tone === 'dark' && 'ng-textlink--dark', block && 'w-full justify-between', className]
      .filter(Boolean)
      .join(' ')
  }
  return [
    'ng-btn',
    variant === 'secondary' && 'ng-btn--ghost',
    variant === 'primary' && tone === 'dark' && 'ng-btn--gold',
    size !== 'md' && `ng-btn--${size}`,
    block && 'ng-btn--block',
    className,
  ]
    .filter(Boolean)
    .join(' ')
}

export type ButtonProps = Common & Omit<ComponentPropsWithRef<'button'>, 'className' | 'children'>

/** A real <button>. Defaults to type="button" — pass type="submit" in forms. */
export function Button({ variant, size, tone, block, arrow, className, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={classes({ variant, size, tone, block, className })}
      data-tone={tone}
      data-size={size}
      {...rest}
    >
      <span>{children}</span>
      {arrow && <Arrow />}
    </button>
  )
}

export type ButtonLinkProps = Common & { href: string } & Omit<
    ComponentPropsWithRef<'a'>,
    'className' | 'children' | 'href'
  >

/**
 * The same looks on a link. Internal paths go through next/link; in-page
 * anchors ("#pricing"), mailto:, tel: and absolute URLs render a plain <a>
 * (absolute URLs open in a new tab).
 */
export function ButtonLink({ variant, size, tone, block, arrow, className, children, href, ...rest }: ButtonLinkProps) {
  const cls = classes({ variant, size, tone, block, className })
  const inner = (
    <>
      <span>{children}</span>
      {arrow && <Arrow />}
    </>
  )
  if (href.startsWith('/')) {
    return (
      <Link href={href} className={cls} data-tone={tone} data-size={size} {...rest}>
        {inner}
      </Link>
    )
  }
  const external = /^https?:/.test(href)
  return (
    <a
      href={href}
      className={cls}
      data-tone={tone}
      data-size={size}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      {...rest}
    >
      {inner}
      {external && <span className="sr-only"> (נפתח בלשונית חדשה)</span>}
    </a>
  )
}
