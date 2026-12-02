'use client'

import Link from 'next/link'
import { useRef } from 'react'
import { Arrow, Close, Mark } from './Icons'

const LINKS = [
  { href: '#library', label: 'שיעורים' },
  { href: '#method', label: 'השיטה' },
  { href: '#pricing', label: 'מנויים' },
] as const

export default function Header() {
  const menu = useRef<HTMLDialogElement>(null)
  const close = () => menu.current?.close()

  return (
    <header className="c-header">
      <a className="c-skip" href="#main">דלגי לתוכן</a>

      <div className="c-header__bar">
        <Link href="/lab/c" className="c-logo" aria-label="נועה גורלניק — לדף הבית">
          <Mark className="c-logo__mark" />
          <span className="c-logo__word">נועה גורלניק</span>
        </Link>

        <nav className="c-nav" aria-label="ניווט ראשי">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="c-nav__link">{l.label}</a>
          ))}
        </nav>

        <div className="c-header__actions">
          <Link href="/login" className="c-nav__link c-nav__login">כניסה</Link>
          <Link href="/register" className="c-btn c-btn--gold c-btn--sm">התחילי מסע</Link>
          <button
            type="button"
            className="c-burger"
            aria-haspopup="dialog"
            aria-label="פתיחת תפריט"
            onClick={() => menu.current?.showModal()}
          >
            <span aria-hidden />
            <span aria-hidden />
          </button>
        </div>
      </div>

      <dialog ref={menu} className="c-menu" aria-label="תפריט ניווט">
        <div className="c-menu__top">
          <span className="c-logo">
            <Mark className="c-logo__mark" />
            <span className="c-logo__word">נועה גורלניק</span>
          </span>
          <button type="button" className="c-iconbtn" aria-label="סגירת תפריט" onClick={close}>
            <Close />
          </button>
        </div>

        <nav className="c-menu__nav" aria-label="ניווט ראשי — נייד">
          {LINKS.map((l, i) => (
            <a key={l.href} href={l.href} className="c-menu__link" onClick={close} style={{ '--i': i } as React.CSSProperties}>
              <span className="c-menu__num" dir="ltr">0{i + 1}</span>
              {l.label}
              <Arrow className="c-menu__arrow" />
            </a>
          ))}
          <Link href="/login" className="c-menu__link" onClick={close} style={{ '--i': 3 } as React.CSSProperties}>
            <span className="c-menu__num" dir="ltr">04</span>
            כניסה
            <Arrow className="c-menu__arrow" />
          </Link>
        </nav>

        <div className="c-menu__foot">
          <Link href="/register" className="c-btn c-btn--gold c-btn--block" onClick={close}>התחילי מסע</Link>
          <p>₪99 לחודש · ביטול בכל עת</p>
        </div>
      </dialog>
    </header>
  )
}
