'use client'

import Lenis from 'lenis'
import {
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react'
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react'

/* ────────────────────────────────────────────────────────────
   useEnhanced — true only on the client AND when the visitor has
   not asked for reduced motion. Everything scroll-driven is gated
   on it, so server HTML (and a no-JS page) is always fully visible.
   ──────────────────────────────────────────────────────────── */
const RM_QUERY = '(prefers-reduced-motion: reduce)'

function subscribeRM(cb: () => void) {
  const mq = window.matchMedia(RM_QUERY)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}

export function useEnhanced() {
  return useSyncExternalStore(
    subscribeRM,
    () => !window.matchMedia(RM_QUERY).matches,
    () => false,
  )
}

/* ────────────────────────────────────────────────────────────
   MotionRoot — the scoped page root (.ke).
   · flips data-motion="on" (CSS reveals only hide content after this)
   · marks [data-reveal] elements with data-in as they enter
   · smooth scrolling (Lenis) on fine pointers only
   ──────────────────────────────────────────────────────────── */
export function MotionRoot({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = ref.current
    if (!root) return
    if (window.matchMedia(RM_QUERY).matches) return

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            ;(entry.target as HTMLElement).dataset.in = ''
            io.unobserve(entry.target)
          }
        }
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.05 },
    )

    // Anything already on screen is marked before we switch motion on,
    // so nothing flashes out and back in.
    const vh = window.innerHeight
    root.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
      if (el.getBoundingClientRect().top < vh * 0.9) el.dataset.in = ''
      else io.observe(el)
    })
    root.dataset.motion = 'on'

    let lenis: Lenis | undefined
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      lenis = new Lenis({ autoRaf: true, anchors: true, lerp: 0.11 })
    }

    return () => {
      io.disconnect()
      lenis?.destroy()
      delete root.dataset.motion
    }
  }, [])

  return (
    <div ref={ref} className="ke">
      {children}
    </div>
  )
}

/* ────────────────────────────────────────────────────────────
   ScrollShift — moves its child on the Y axis while the wrapper
   crosses the viewport. Used for image parallax and drifting frames.
   ──────────────────────────────────────────────────────────── */
export function ScrollShift({
  children,
  from,
  to,
  className,
  innerClassName,
}: {
  children: ReactNode
  from: string
  to: string
  className?: string
  innerClassName?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const on = useEnhanced()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], [from, to])

  return (
    <div ref={ref} className={className}>
      <motion.div className={innerClassName} style={on ? { y } : undefined}>
        {children}
      </motion.div>
    </div>
  )
}

/* ────────────────────────────────────────────────────────────
   ScrollRule — a hairline ("the stick") that draws itself as the
   section scrolls through. Grows from the inline-start edge.
   ──────────────────────────────────────────────────────────── */
export function ScrollRule({ className }: { className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const on = useEnhanced()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.9', 'start 0.35'] })

  return (
    <span ref={ref} className={`ke-rule ${className ?? ''}`} aria-hidden="true">
      <motion.span className="ke-rule-fill" style={on ? { scaleX: scrollYProgress } : undefined} />
    </span>
  )
}

/* ────────────────────────────────────────────────────────────
   ScrollWords — text that "inks in" word by word with the scroll.
   ──────────────────────────────────────────────────────────── */
function Word({
  progress,
  range,
  on,
  children,
}: {
  progress: MotionValue<number>
  range: [number, number]
  on: boolean
  children: string
}) {
  const opacity = useTransform(progress, range, [0.16, 1])
  return <motion.span style={on ? { opacity } : undefined}>{children}</motion.span>
}

export function ScrollWords({ lines, className }: { lines: string[]; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null)
  const on = useEnhanced()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.85', 'end 0.5'] })

  const split = lines.map((line) => line.split(' '))
  const total = split.reduce((sum, words) => sum + words.length, 0)
  // index of the first word of each line within the whole quote
  const offsets = split.map((_, li) => split.slice(0, li).reduce((sum, words) => sum + words.length, 0))

  return (
    <p ref={ref} className={className}>
      {split.map((words, li) => (
        <span key={li} className="ke-qline">
          {words.map((word, wi) => {
            const n = offsets[li] + wi
            return (
              <span key={wi}>
                <Word
                  progress={scrollYProgress}
                  range={[n / total, Math.min(1, (n + 1.6) / total)]}
                  on={on}
                >
                  {word}
                </Word>{' '}
              </span>
            )
          })}
        </span>
      ))}
    </p>
  )
}

/* ────────────────────────────────────────────────────────────
   Magnetic — the child leans toward the cursor (mouse only).
   ──────────────────────────────────────────────────────────── */
export function Magnetic({
  children,
  strength = 0.28,
  className,
}: {
  children: ReactNode
  strength?: number
  className?: string
}) {
  const on = useEnhanced()
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const sx = useSpring(x, { stiffness: 170, damping: 14, mass: 0.4 })
  const sy = useSpring(y, { stiffness: 170, damping: 14, mass: 0.4 })

  return (
    <motion.span
      className={`ke-magnetic ${className ?? ''}`}
      style={{ x: sx, y: sy }}
      onPointerMove={(e) => {
        if (!on || e.pointerType !== 'mouse') return
        const r = e.currentTarget.getBoundingClientRect()
        x.set((e.clientX - (r.left + r.width / 2)) * strength)
        y.set((e.clientY - (r.top + r.height / 2)) * strength)
      }}
      onPointerLeave={() => {
        x.set(0)
        y.set(0)
      }}
    >
      {children}
    </motion.span>
  )
}
