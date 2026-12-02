'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Arrow } from './Icons'

type Props = {
  /** Heading block rendered beside the arrows. */
  header: ReactNode
  /** Accessible name for the scrolling list. */
  label: string
  /** <li> items. */
  children: ReactNode
  className?: string
}

/**
 * Horizontal scroll-snap row. Native scrolling does the work (so it flows
 * right-to-left on its own in RTL); the arrows are a pointer convenience.
 */
export default function Rail({ header, label, children, className = '' }: Props) {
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

  return (
    <div className={`c-rail ${className}`.trim()}>
      <div className="c-wrap c-rail__head">
        <div className="c-rail__heading">{header}</div>
        <div className="c-rail__arrows">
          <button type="button" className="c-iconbtn" aria-label="הקודם" disabled={edge.start} onClick={() => go(false)}>
            <Arrow className="c-flip" />
          </button>
          <button type="button" className="c-iconbtn" aria-label="הבא" disabled={edge.end} onClick={() => go(true)}>
            <Arrow />
          </button>
        </div>
      </div>
      <ul ref={track} className="c-rail__track" aria-label={label}>
        {children}
      </ul>
    </div>
  )
}
