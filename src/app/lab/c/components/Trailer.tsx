'use client'

import Link from 'next/link'
import { useRef, type ReactNode } from 'react'
import { Close, Play } from './Icons'

type Props = {
  /** Class for the trigger button. */
  className?: string
  /** Trigger contents. */
  children: ReactNode
  /** The video frame (a <Placeholder/> today, a real player tomorrow). */
  frame: ReactNode
  ariaLabel?: string
}

/** "Play trailer" affordance: opens a native modal dialog with the player frame. */
export default function Trailer({ className, children, frame, ariaLabel }: Props) {
  const dlg = useRef<HTMLDialogElement>(null)

  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog" aria-label={ariaLabel} onClick={() => dlg.current?.showModal()}>
        {children}
      </button>

      <dialog
        ref={dlg}
        className="c-trailer"
        aria-label="טריילר"
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close()
        }}
      >
        <div className="c-trailer__inner">
          <div className="c-trailer__bar">
            <p className="c-trailer__title">
              <span className="c-eyebrow">טריילר</span>
              תנועה היא שפה
            </p>
            <button type="button" className="c-iconbtn" aria-label="סגירה" onClick={() => dlg.current?.close()}>
              <Close />
            </button>
          </div>

          <div className="c-trailer__frame">
            {frame}
            <span className="c-trailer__play" aria-hidden><Play width={28} height={28} /></span>
            <div className="c-player" aria-hidden>
              <span className="c-player__time" dir="ltr">0:00</span>
              <span className="c-player__scrub"><span /></span>
              <span className="c-player__time" dir="ltr">1:24</span>
            </div>
          </div>

          <div className="c-trailer__foot">
            <p>הטריילר המצולם יעלה לכאן בקרוב. בינתיים — הספרייה כבר פתוחה.</p>
            <Link href="/register" className="c-btn c-btn--gold c-btn--sm">התחילי מסע</Link>
          </div>
        </div>
      </dialog>
    </>
  )
}
