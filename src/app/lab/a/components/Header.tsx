'use client'

import Link from 'next/link'
import { motion, useMotionValueEvent, useScroll } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { NAV_LINKS } from '../data'
import { useEnhanced } from './motion'

export function Mark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" focusable="false">
      <circle cx="16" cy="16" r="9.5" fill="none" stroke="currentColor" strokeWidth="1" />
      <line x1="4" y1="29" x2="28" y2="3" stroke="var(--ke-gold)" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

export function Header() {
  const [scrolled, setScrolled] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [open, setOpen] = useState(false)
  const burgerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const enhanced = useEnhanced()
  const { scrollY, scrollYProgress } = useScroll()

  useMotionValueEvent(scrollY, 'change', (y) => {
    const prev = scrollY.getPrevious() ?? 0
    setScrolled(y > 24)
    // Step aside while reading down, return on the way up.
    if (y > 480 && y > prev + 2) setHidden(true)
    else if (y < prev - 2 || y <= 480) setHidden(false)
  })

  const close = useCallback((restoreFocus = true) => {
    setOpen(false)
    if (restoreFocus) burgerRef.current?.focus()
  }, [])

  // While the menu is open: lock scroll, trap focus, close on Escape / desktop width.
  useEffect(() => {
    if (!open) return
    const html = document.documentElement
    html.style.overflow = 'hidden'

    const first = menuRef.current?.querySelector<HTMLElement>('a')
    first?.focus()

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close()
        return
      }
      if (e.key !== 'Tab') return
      const items = [
        burgerRef.current,
        ...Array.from(menuRef.current?.querySelectorAll<HTMLElement>('a, button') ?? []),
      ].filter((el): el is HTMLElement => !!el)
      if (items.length === 0) return
      const current = items.indexOf(document.activeElement as HTMLElement)
      const next = e.shiftKey
        ? (current - 1 + items.length) % items.length
        : (current + 1) % items.length
      e.preventDefault()
      items[next].focus()
    }

    const wide = window.matchMedia('(min-width: 1024px)')
    const onWide = () => wide.matches && close(false)

    document.addEventListener('keydown', onKey)
    wide.addEventListener('change', onWide)
    return () => {
      html.style.overflow = ''
      document.removeEventListener('keydown', onKey)
      wide.removeEventListener('change', onWide)
    }
  }, [open, close])

  return (
    <>
      <a className="ke-skip" href="#main">
        דלגי לתוכן
      </a>

      <header
        className="ke-header"
        data-scrolled={scrolled || undefined}
        data-hidden={(hidden && !open) || undefined}
        data-open={open || undefined}
      >
        <div className="ke-header-in">
          <Link href="/lab/a" className="ke-wordmark" aria-label="נועה גורלניק — לדף הבית">
            <Mark />
            <span>נועה גורלניק</span>
          </Link>

          <nav className="ke-nav" aria-label="ניווט ראשי">
            {NAV_LINKS.map((l) => (
              <a key={l.href} href={l.href} className="ke-navlink">
                {l.label}
              </a>
            ))}
          </nav>

          <div className="ke-header-actions">
            <Link href="/login" className="ke-navlink ke-navlink--login">
              כניסה
            </Link>
            <Link href="/register" className="ke-btn ke-btn--sm ke-header-cta">
              <span>התחילי מסע</span>
            </Link>
            <button
              ref={burgerRef}
              type="button"
              className="ke-burger"
              aria-expanded={open}
              aria-controls="ke-menu"
              aria-label={open ? 'סגירת תפריט' : 'פתיחת תפריט'}
              onClick={() => setOpen((v) => !v)}
            >
              <span />
              <span />
            </button>
          </div>
        </div>

        <motion.span
          className="ke-progress"
          aria-hidden="true"
          style={enhanced ? { scaleX: scrollYProgress } : { scaleX: 0 }}
        />
      </header>

      <div
        id="ke-menu"
        ref={menuRef}
        className="ke-menu"
        data-open={open || undefined}
        inert={!open}
        data-lenis-prevent
      >
        <nav aria-label="תפריט נייד">
          <ul className="ke-menu-list">
            {NAV_LINKS.map((l, i) => (
              <li key={l.href} style={{ '--i': i } as React.CSSProperties}>
                <a href={l.href} onClick={() => close(false)}>
                  <span className="ke-menu-num" dir="ltr">
                    0{i + 1}
                  </span>
                  <span className="ke-menu-word">{l.label}</span>
                </a>
              </li>
            ))}
            <li style={{ '--i': NAV_LINKS.length } as React.CSSProperties}>
              <Link href="/login" onClick={() => close(false)}>
                <span className="ke-menu-num" dir="ltr">
                  0{NAV_LINKS.length + 1}
                </span>
                <span className="ke-menu-word">כניסה</span>
              </Link>
            </li>
          </ul>
        </nav>
        <div className="ke-menu-foot">
          <Link href="/register" className="ke-btn ke-btn--block" onClick={() => close(false)}>
            <span>התחילי מסע</span>
          </Link>
          <p>
            <span dir="ltr">₪99</span> לחודש · ביטול בכל עת
          </p>
        </div>
        <span className="ke-stick ke-menu-stick" aria-hidden="true" />
      </div>
    </>
  )
}
