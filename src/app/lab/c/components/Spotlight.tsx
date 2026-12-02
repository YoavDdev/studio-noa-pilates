'use client'

import { useEffect, useRef } from 'react'

/**
 * Golden-hour spotlight that trails the cursor (transform only, rAF-lerped),
 * and feeds --gx/--gy to the hovered [data-glow] surface for its edge light.
 * Does nothing on touch devices or with reduced motion.
 */
export default function Spotlight() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let tx = window.innerWidth / 2
    let ty = window.innerHeight / 3
    let x = tx
    let y = ty
    let raf = 0
    let running = false

    const tick = () => {
      x += (tx - x) * 0.11
      y += (ty - y) * 0.11
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
      if (Math.abs(tx - x) + Math.abs(ty - y) > 0.4) {
        raf = requestAnimationFrame(tick)
      } else {
        running = false
      }
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      tx = e.clientX
      ty = e.clientY
      el.style.opacity = '1'

      const target = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-glow]') : null
      if (target) {
        const r = target.getBoundingClientRect()
        target.style.setProperty('--gx', `${Math.round(e.clientX - r.left)}px`)
        target.style.setProperty('--gy', `${Math.round(e.clientY - r.top)}px`)
      }

      if (!running) {
        running = true
        raf = requestAnimationFrame(tick)
      }
    }

    const onLeave = () => {
      el.style.opacity = '0'
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      cancelAnimationFrame(raf)
    }
  }, [])

  return <div ref={ref} className="c-spot" aria-hidden />
}
