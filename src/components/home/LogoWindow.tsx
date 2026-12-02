'use client'

import { useEffect, useRef, type CSSProperties } from 'react'

/**
 * Noa's logo as a window: the photo is seen THROUGH the arch ("n") and the half ring.
 *
 * It "breathes" exactly twice, never on a loop:
 *  · on entry — the full photo is shown, then it closes down into the logo;
 *  · on scroll — as the page moves, the logo opens back up into the full photo.
 *
 * One number drives it all: --open (1 = full photo, 0 = logo). The mask strokes, the scale
 * and the lettering read it in site.css. Without JS the photo simply stays whole;
 * with reduced motion it is the logo from the start and does not move.
 */
export function LogoWindow({ src, alt, words, className }: { src: string; alt: string; words: readonly string[]; className?: string }) {
  const ref = useRef<SVGSVGElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const set = (v: number) => el.style.setProperty('--open', String(v))
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      set(0)
      return
    }
    let scrolling = false
    let frame = 0
    // how far the page has moved through the opening stretch (0 → 1)
    const progress = () => Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * 0.55)))
    const onScroll = () => {
      if (!scrolling || frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        set(progress())
      })
    }
    // entry: hold the full photo for a beat, close into the logo, then hand over to the scroll
    const close = window.setTimeout(() => {
      el.dataset.phase = 'intro'
      set(progress())
    }, 700)
    const handOver = window.setTimeout(() => {
      el.dataset.phase = 'scroll'
      scrolling = true
      set(progress())
    }, 700 + 2600)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.clearTimeout(close)
      window.clearTimeout(handOver)
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  return (
    <svg
      ref={ref}
      className={`ng-logowin ${className ?? ''}`}
      viewBox="0 0 400 420"
      fill="none"
      role="img"
      aria-label={alt}
      style={{ '--open': 1 } as CSSProperties}
    >
      <defs>
        <mask id="ng-logowin-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="420">
          <path className="ng-logowin-n" d="M126 322V196a74 74 0 0 1 148 0V322" stroke="#fff" />
          <path className="ng-logowin-arc" d="M200 22a186 186 0 0 1 0 372" stroke="#fff" strokeLinecap="round" />
        </mask>
        <clipPath id="ng-logowin-clip">
          <rect x="0" y="0" width="400" height="420" rx="26" />
        </clipPath>
        <path id="ng-logowin-text" d="M14 208a186 186 0 0 0 186 186" />
      </defs>
      <g clipPath="url(#ng-logowin-clip)">
        <g mask="url(#ng-logowin-mask)">
          <image href={src} x="-40" y="-70" width="440" height="660" preserveAspectRatio="xMidYMid slice" />
        </g>
      </g>
      <text className="ng-logowin-words" fill="currentColor" aria-hidden="true">
        <textPath href="#ng-logowin-text" startOffset="96%" textAnchor="end">
          <tspan className="ng-logoring-strong">{words[0]}</tspan>
          {words.length > 1 ? ` ${words.slice(1).join(' ')}` : ''}
        </textPath>
      </text>
    </svg>
  )
}
