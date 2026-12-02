'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { NAV_LINKS } from '../data'
import { Arrow, LogoMark } from './Shapes'

const MENU_ID = 'b-mobile-menu'

export default function Header() {
  const [open, setOpen] = useState(false)
  const burgerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const close = useCallback(() => setOpen(false), [])

  // Lock page scroll, close on Escape / desktop breakpoint, keep Tab inside the menu.
  useEffect(() => {
    if (!open) return

    const root = document.documentElement
    const prevOverflow = root.style.overflow
    root.style.overflow = 'hidden'

    const focusables = () => {
      const inMenu = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('a[href], button') ?? [])
      return burgerRef.current ? [burgerRef.current, ...inMenu] : inMenu
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        burgerRef.current?.focus()
        return
      }
      if (e.key !== 'Tab') return
      const items = focusables()
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (!items.includes(active as HTMLElement)) {
        e.preventDefault()
        first.focus()
      } else if (e.shiftKey && active === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && active === last) {
        e.preventDefault()
        first.focus()
      }
    }

    const mq = window.matchMedia('(min-width: 900px)')
    const onMq = () => {
      if (mq.matches) setOpen(false)
    }

    document.addEventListener('keydown', onKey)
    mq.addEventListener('change', onMq)
    return () => {
      root.style.overflow = prevOverflow
      document.removeEventListener('keydown', onKey)
      mq.removeEventListener('change', onMq)
    }
  }, [open])

  return (
    <header className={`b-header${open ? ' is-open' : ''}`}>
      <div id={MENU_ID} ref={menuRef} className="b-mobile" inert={!open}>
        <span className="b-mobile-glow" aria-hidden="true" />
        <nav aria-label="תפריט נייד" className="b-mobile-nav">
          {NAV_LINKS.map((l, i) => (
            <Link key={l.href} href={l.href} onClick={close} style={{ '--i': i } as React.CSSProperties}>
              <span className="b-mobile-num" aria-hidden="true">
                0{i + 1}
              </span>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="b-mobile-foot">
          <Link href="/register" className="b-btn b-btn--block" onClick={close}>
            התחילי מסע
            <Arrow />
          </Link>
          <p>₪99 לחודש · ביטול בכל עת</p>
        </div>
      </div>

      <div className="b-nav-pill">
        <Link href="#top" className="b-logo" aria-label="נועה גורלניק — לראש העמוד" onClick={close}>
          <LogoMark />
          <span>נועה גורלניק</span>
        </Link>

        <nav aria-label="ניווט ראשי" className="b-nav-links">
          {NAV_LINKS.map((l) => (
            <Link key={l.href} href={l.href}>
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="b-nav-end">
          <Link href="/register" className="b-btn b-btn--sm b-nav-cta">
            התחילי מסע
          </Link>
          <button
            ref={burgerRef}
            type="button"
            className="b-burger"
            aria-expanded={open}
            aria-controls={MENU_ID}
            aria-label={open ? 'סגירת תפריט' : 'פתיחת תפריט'}
            onClick={() => setOpen((v) => !v)}
          >
            <span aria-hidden="true" />
            <span aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  )
}
