'use client'

import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ButtonLink } from './Button'
import { Chevron } from './icons'

export type RailProps = {
  /** Row heading (rendered as h2 unless `titleAs` says otherwise) */
  title?: ReactNode
  titleAs?: 'h2' | 'h3'
  /** Small label above the title */
  eyebrow?: string
  /** e.g. "12 שיעורים" — shown next to the title */
  count?: string
  /** "See all" link at the end of the head row */
  href?: string
  hrefLabel?: string
  /** Accessible name of the scrolling list (defaults to `title` when it is a string) */
  label?: string
  /** Card width: sm ≈ 15rem · md ≈ 21rem (default) · lg ≈ 28rem */
  size?: 'sm' | 'md' | 'lg'
  /**
   * false (default): the rail is placed directly in a full-width parent
   * (<Section width="full"> / <PageShell width="full">) and bleeds to the viewport edges.
   * true: the rail sits inside a Container and bleeds through its gutter.
   */
  contained?: boolean
  className?: string
  /** The cards. Each direct child becomes one <li>. */
  children: ReactNode
}

/**
 * Horizontal scroll-snap row. Native scrolling does the work (so it flows
 * right-to-left on its own in RTL, and works with touch, trackpad and keyboard);
 * the arrows are a pointer convenience and hide on touch devices.
 */
export function Rail({
  title,
  titleAs: Title = 'h2',
  eyebrow,
  count,
  href,
  hrefLabel = 'לכל השיעורים',
  label,
  size = 'md',
  contained,
  className,
  children,
}: RailProps) {
  const track = useRef<HTMLUListElement>(null)
  const [edge, setEdge] = useState({ start: true, end: false })

  const measure = useCallback(() => {
    const el = track.current
    if (!el) return
    const pos = Math.abs(el.scrollLeft)
    const max = el.scrollWidth - el.clientWidth
    const next = { start: pos < 8, end: pos > max - 8 }
    setEdge((prev) => (prev.start === next.start && prev.end === next.end ? prev : next))
  }, [])

  useEffect(() => {
    const el = track.current
    if (!el) return
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(measure)
    }
    const ro = new ResizeObserver(onScroll)
    ro.observe(el)
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      ro.disconnect()
      el.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [measure])

  const go = (forward: boolean) => {
    const el = track.current
    if (!el) return
    const rtl = getComputedStyle(el).direction === 'rtl'
    const step = Math.max(280, el.clientWidth * 0.8)
    const sign = (forward ? 1 : -1) * (rtl ? -1 : 1)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({ left: sign * step, behavior: reduce ? 'auto' : 'smooth' })
  }

  const hasHead = title || eyebrow || href

  return (
    <div className={`ng-rail ${className ?? ''}`} data-size={size} data-contained={contained || undefined}>
      <div className="ng-rail-head">
        <div className="ng-rail-heading">
          {eyebrow && <span className="type-label">{eyebrow}</span>}
          {title && (
            <Title className="ng-rail-title type-h3">
              <span>{title}</span>
              {count && <span className="ng-rail-count">{count}</span>}
            </Title>
          )}
        </div>
        <div className="ng-rail-tools">
          {href && hasHead && (
            <ButtonLink href={href} variant="quiet" size="sm" arrow>
              {hrefLabel}
            </ButtonLink>
          )}
          <div className="ng-rail-arrows">
            <button type="button" className="ng-iconbtn" aria-label="הקודם" disabled={edge.start} onClick={() => go(false)}>
              <Chevron back />
            </button>
            <button type="button" className="ng-iconbtn" aria-label="הבא" disabled={edge.end} onClick={() => go(true)}>
              <Chevron />
            </button>
          </div>
        </div>
      </div>
      <ul
        ref={track}
        className="ng-rail-track"
        aria-label={label ?? (typeof title === 'string' ? title : undefined)}
        data-lenis-prevent-touch
      >
        {Children.map(children, (child) => (child == null || child === false ? null : <li className="ng-rail-item">{child}</li>))}
      </ul>
    </div>
  )
}
