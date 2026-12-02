import type { ComponentPropsWithRef, ReactNode } from 'react'

export type ChipTone = 'outline' | 'solid' | 'gold' | 'paper'

type Common = {
  /** outline (default) · solid = ink · gold = highlight badge · paper = soft fill */
  tone?: ChipTone
  size?: 'sm' | 'md'
  className?: string
  children: ReactNode
}

type StaticChip = Common & { as?: 'span' | 'li' } & { selected?: undefined; onClick?: undefined }
type ToggleChip = Common & { as: 'button'; selected?: boolean } & Omit<
    ComponentPropsWithRef<'button'>,
    'className' | 'children'
  >

/**
 * Small sharp-cornered tag: duration, level, topic, badge.
 * `as="button"` turns it into a filter toggle (aria-pressed from `selected`).
 * Wrap several in <ul className="ng-tags"> or a `flex flex-wrap gap-2` row.
 */
export function Chip(props: StaticChip | ToggleChip) {
  const { tone = 'outline', size = 'md', className, children } = props
  const cls = `ng-chip ${className ?? ''}`
  if (props.as === 'button') {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { as, tone: _t, size: _s, className: _c, children: _ch, selected, type = 'button', ...rest } = props
    return (
      <button type={type} className={cls} data-tone={tone} data-size={size} aria-pressed={selected ?? false} {...rest}>
        {children}
      </button>
    )
  }
  const Tag = props.as ?? 'span'
  return (
    <Tag className={cls} data-tone={tone} data-size={size}>
      {children}
    </Tag>
  )
}
