'use client'

import { useEffect } from 'react'

/**
 * Progressive-enhancement scroll reveal. Markup is fully visible by default;
 * only once this runs does `.b-js` arm the hidden state for elements that are
 * still below the fold. No JS, an error, or reduced motion = everything stays visible.
 */
export default function RevealController() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>('.lab-b')
    if (!root) return
    if (!('IntersectionObserver' in window)) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const els = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'))
    const vh = window.innerHeight
    const pending: HTMLElement[] = []
    for (const el of els) {
      if (el.getBoundingClientRect().top < vh * 0.94) el.classList.add('is-in')
      else pending.push(el)
    }
    root.classList.add('b-js')

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          entry.target.classList.add('is-in')
          io.unobserve(entry.target)
        }
      },
      { threshold: 0.1, rootMargin: '0px 0px -6% 0px' },
    )
    pending.forEach((el) => io.observe(el))

    return () => {
      io.disconnect()
      root.classList.remove('b-js')
    }
  }, [])

  return null
}
