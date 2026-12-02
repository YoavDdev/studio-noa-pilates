'use client'

import Link from 'next/link'
import { motion, useMotionValueEvent, useScroll } from 'motion/react'
import { useRef, useState } from 'react'
import { CATEGORIES } from '../data'
import { Arrow } from './bits'
import { useEnhanced } from './motion'
import { Placeholder } from './Placeholder'

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * Lesson library.
 * · Default (mobile, reduced motion, no JS): a snap-scrolling rail of cards.
 * · Desktop with motion on: the section pins, and the category on stage
 *   changes as you scroll (see `.ke[data-motion='on'] .ke-lib` in a.css).
 * Only one of the two variants is ever displayed.
 */
export function Library() {
  const ref = useRef<HTMLElement>(null)
  const [active, setActive] = useState(0)
  const enhanced = useEnhanced()
  const count = CATEGORIES.length
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })

  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    const i = Math.min(count - 1, Math.max(0, Math.floor(v * count)))
    setActive((prev) => (prev === i ? prev : i))
  })

  return (
    <section
      ref={ref}
      id="library"
      className="ke-lib"
      aria-labelledby="ke-lib-title"
      style={{ '--n': count } as React.CSSProperties}
    >
      <div className="ke-lib-pin">
        <div className="ke-wrap ke-lib-head">
          <div className="ke-sechead ke-sechead--dark">
            <span className="ke-secnum" dir="ltr">
              03
            </span>
            <span className="ke-secrule" />
            <span className="ke-label">ספריית השיעורים</span>
          </div>
          <div className="ke-lib-headrow">
            <h2 id="ke-lib-title" className="ke-h2 ke-lib-title">
              בחרי מה הגוף מבקש היום
            </h2>
            <Link href="/videos" className="ke-textlink ke-textlink--dark">
              <span>לכל השיעורים</span>
              <Arrow />
            </Link>
          </div>
        </div>

        {/* ── Pinned stage (desktop + motion) ── */}
        <div className="ke-wrap ke-lib-body">
          <ol className="ke-lib-list">
            {CATEGORIES.map((c, i) => (
              <li key={c.name} data-active={i === active || undefined}>
                <Link href="/videos" onFocus={() => setActive(i)}>
                  <span className="ke-lib-num" dir="ltr">
                    {pad(i + 1)}
                  </span>
                  <span className="ke-lib-name">{c.name}</span>
                </Link>
              </li>
            ))}
          </ol>

          <div className="ke-lib-stage" aria-hidden="true">
            <div className="ke-lib-frames">
              {CATEGORIES.map((c, i) => (
                <div key={c.name} className="ke-lib-frame" data-active={i === active || undefined}>
                  <Placeholder label={c.placeholder} ratio="4/5" tone={c.tone} seed={i} />
                </div>
              ))}
            </div>
            <div className="ke-lib-side">
              <p className="ke-lib-counter" dir="ltr">
                <span>{pad(active + 1)}</span>
                <i />
                <span>{pad(count)}</span>
              </p>
              <div className="ke-lib-caps">
                {CATEGORIES.map((c, i) => (
                  <div key={c.name} className="ke-lib-cap" data-active={i === active || undefined}>
                    <p>{c.description}</p>
                    <ul className="ke-tags ke-tags--dark">
                      {c.tags.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <span className="ke-lib-progress">
                <motion.span style={enhanced ? { scaleX: scrollYProgress } : undefined} />
              </span>
            </div>
          </div>
        </div>

        {/* ── Rail of cards (mobile / reduced motion / no JS) ── */}
        <ul className="ke-lib-rail">
          {CATEGORIES.map((c, i) => (
            <li key={c.name} className="ke-card">
              <Link href="/videos">
                <Placeholder label={c.placeholder} ratio="4/5" tone={c.tone} seed={i} />
                <span className="ke-card-meta">
                  <span className="ke-lib-num" dir="ltr">
                    {pad(i + 1)}
                  </span>
                  <span className="ke-card-name">{c.name}</span>
                </span>
                <span className="ke-card-text">{c.description}</span>
              </Link>
              <ul className="ke-tags ke-tags--dark">
                {c.tags.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
