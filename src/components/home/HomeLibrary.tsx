'use client'

import Link from 'next/link'
import { motion, useMotionValueEvent, useScroll } from 'motion/react'
import { useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { ButtonLink, Chip, Placeholder, SectionHead, useEnhanced, type PlaceholderTone } from '@/components/site'
import { LIBRARY } from '@/content/home'
import { FolderPreview, type PreviewClip } from './FolderPreview'

export type HomeFolder = {
  name: string
  href: string
  subtitle: string
  imageUrl: string | null
  /** CSS object-position of the image (keeps the subject in the 4:5 crop) */
  imagePosition?: string
  /** Short silent clip that plays inside the picture, or null */
  preview: PreviewClip | null
  /** Names of the folder's subfolders */
  topics: string[]
  lessonCount: number
}

const TONES: PlaceholderTone[] = ['linen', 'sand', 'wood', 'ink']
const MAX_TOPICS = 4
const pad = (n: number) => String(n).padStart(2, '0')

function Topics({ topics }: { topics: string[] }) {
  if (topics.length === 0) return null
  const rest = topics.length - MAX_TOPICS
  return (
    <ul className="ng-tags">
      {topics.slice(0, MAX_TOPICS).map((t) => (
        <Chip as="li" key={t}>
          {t}
        </Chip>
      ))}
      {rest > 0 && (
        <Chip as="li">
          <span dir="ltr">+{rest}</span>
        </Chip>
      )}
    </ul>
  )
}

/**
 * Homepage lesson library — the real top-level folders.
 * · Default (mobile, reduced motion, no JS): a snap-scrolling rail of cards.
 * · Desktop with motion on: the section pins and the folder on stage changes
 *   as you scroll (see `.home-lib[data-pin]` in home.css).
 * · No folders (Vimeo unreachable): a designed fallback with a link to the library.
 * Only one of the variants is ever displayed.
 */
export function HomeLibrary({ folders }: { folders: HomeFolder[] | null }) {
  const ref = useRef<HTMLElement>(null)
  const [active, setActive] = useState(0)
  const enhanced = useEnhanced()
  const list = folders ?? []
  const count = list.length
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })

  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    if (count === 0) return
    const i = Math.min(count - 1, Math.max(0, Math.floor(v * count)))
    setActive((prev) => (prev === i ? prev : i))
  })

  /**
   * Pinned stage only: the first click on a folder name brings its picture on stage
   * (scrolls the pinned section to that folder); a click on the folder already on stage enters it.
   * In the rail (mobile / no motion) and with modifier keys the link behaves as a normal link.
   */
  const showFirst = (e: MouseEvent<HTMLAnchorElement>, i: number) => {
    const section = ref.current
    if (!section || i === active || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    const pinned = getComputedStyle(section.querySelector('.home-lib-pin') as Element).position === 'sticky'
    if (!pinned) return
    e.preventDefault()
    const top = section.getBoundingClientRect().top + window.scrollY
    const range = section.offsetHeight - window.innerHeight
    window.scrollTo({ top: top + ((i + 0.5) / count) * range, behavior: 'smooth' })
  }

  const frame = (f: HomeFolder, i: number) => (
    <Placeholder
      label={LIBRARY.photoLabel(f.name)}
      ratio="4/5"
      src={f.imageUrl}
      objectPosition={f.imagePosition}
      alt=""
      tone={TONES[i % TONES.length]}
      seed={i}
      sizes="(max-width: 1023px) 76vw, 34vw"
    />
  )

  return (
    <section
      ref={ref}
      id="library"
      className="home-lib on-dark"
      aria-labelledby="home-lib-title"
      data-pin={count >= 2 || undefined}
      style={{ '--n': Math.max(count, 1) } as CSSProperties}
    >
      <div className="home-lib-pin">
        <div className="ng-wrap home-lib-head">
          <SectionHead num={LIBRARY.num} label={LIBRARY.label} reveal={false} />
          <div className="home-lib-headrow">
            <h2 id="home-lib-title" className="type-h2 home-lib-title">
              {LIBRARY.title}
            </h2>
            <ButtonLink href="/videos" variant="quiet" tone="dark" arrow>
              {LIBRARY.allLink}
            </ButtonLink>
          </div>

          {count === 0 && (
            <div className="home-lib-empty">
              <h3 className="type-h3">{LIBRARY.fallback.title}</h3>
              <p>{LIBRARY.fallback.text}</p>
              <ButtonLink href="/videos" tone="dark" arrow>
                {LIBRARY.fallback.cta}
              </ButtonLink>
            </div>
          )}
        </div>

        {count > 0 && (
          <>
            {/* ── Pinned stage (desktop + motion) ── */}
            <div className="ng-wrap home-lib-body">
              <ol className="home-lib-list">
                {list.map((f, i) => (
                  <li key={f.href} data-active={i === active || undefined}>
                    <Link href={f.href} onClick={(e) => showFirst(e, i)}>
                      <span className="home-lib-num" dir="ltr">
                        {pad(i + 1)}
                      </span>
                      <span className="home-lib-name">{f.name}</span>
                      <span className="home-lib-enter">{LIBRARY.enter}</span>
                    </Link>
                  </li>
                ))}
              </ol>

              <div className="home-lib-stage" aria-hidden="true">
                <div className="home-lib-frames">
                  {list.map((f, i) => (
                    <div key={f.href} className="home-lib-frame" data-active={i === active || undefined}>
                      {frame(f, i)}
                      <FolderPreview clip={f.preview} active={i === active} warm={i === active + 1} />
                    </div>
                  ))}
                </div>
                <div className="home-lib-side">
                  <p className="home-lib-counter" dir="ltr">
                    <span>{pad(active + 1)}</span>
                    <i />
                    <span>{pad(count)}</span>
                  </p>
                  <div className="home-lib-caps">
                    {list.map((f, i) => (
                      <div key={f.href} className="home-lib-cap" data-active={i === active || undefined}>
                        {f.subtitle && <p>{f.subtitle}</p>}
                        <Topics topics={f.topics} />
                        {f.lessonCount > 0 && <span className="home-lib-count">{LIBRARY.lessons(f.lessonCount)}</span>}
                      </div>
                    ))}
                  </div>
                  <span className="home-lib-progress">
                    <motion.span style={enhanced ? { scaleX: scrollYProgress } : undefined} />
                  </span>
                </div>
              </div>
            </div>

            {/* ── Rail of cards (mobile / reduced motion / no JS) ── */}
            <ul className="home-lib-rail">
              {list.map((f, i) => (
                <li key={f.href} className="home-card">
                  <Link href={f.href}>
                    <span className="home-card-pic">
                      {frame(f, i)}
                      <FolderPreview clip={f.preview} />
                    </span>
                    <span className="home-card-meta">
                      <span className="home-lib-num" dir="ltr">
                        {pad(i + 1)}
                      </span>
                      <span className="home-card-name">{f.name}</span>
                    </span>
                    {f.subtitle && <span className="home-card-text">{f.subtitle}</span>}
                    {f.lessonCount > 0 && <span className="home-lib-count">{LIBRARY.lessons(f.lessonCount)}</span>}
                  </Link>
                  <Topics topics={f.topics} />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  )
}
