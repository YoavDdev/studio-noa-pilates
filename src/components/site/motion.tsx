'use client'

import Lenis from 'lenis'
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react'
import {
  useEffect,
  useRef,
  useSyncExternalStore,
  type CSSProperties,
  type ElementType,
  type HTMLAttributes,
  type ReactNode,
} from 'react'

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
   MotionFlag — rendered once in the root layout, after the page.
   Sets html[data-motion="on"]; the reveal CSS only hides content
   once that attribute exists. Renders nothing.
   ──────────────────────────────────────────────────────────── */
export function MotionFlag() {
  const on = useEnhanced()
  useEffect(() => {
    const html = document.documentElement
    if (on) html.dataset.motion = 'on'
    else delete html.dataset.motion
    return () => {
      delete html.dataset.motion
    }
  }, [on])
  return null
}

/* ────────────────────────────────────────────────────────────
   SmoothScroll — opt-in Lenis smooth scrolling for long editorial
   pages (the homepage). Mouse / trackpad only; touch stays native.
   Do NOT add it to pages with modals, players or nested scrollers
   unless those are marked with `data-lenis-prevent`.
   ──────────────────────────────────────────────────────────── */
export function SmoothScroll() {
  const on = useEnhanced()
  useEffect(() => {
    if (!on) return
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const lenis = new Lenis({ autoRaf: true, anchors: true, lerp: 0.11 })
    return () => lenis.destroy()
  }, [on])
  return null
}

/* ────────────────────────────────────────────────────────────
   Reveal — marks its element with data-in when it enters the
   viewport. The look of each kind lives in site.css:
     lines  children are <Lines>; each line rises out of a mask
     fade   the block fades up
     frame  a curtain in the section colour lifts off an image
   `delay` is a stagger index (× ~110ms), not milliseconds.
   ──────────────────────────────────────────────────────────── */
let observer: IntersectionObserver | null = null

function watch(el: HTMLElement) {
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        ;(entry.target as HTMLElement).dataset.in = ''
        observer?.unobserve(entry.target)
      }
    },
    { rootMargin: '0px 0px -10% 0px', threshold: 0.05 },
  )
  observer.observe(el)
}

export type RevealKind = 'lines' | 'fade' | 'frame'

type RevealProps = {
  as?: ElementType
  kind?: RevealKind
  delay?: number
  children?: ReactNode
} & Omit<HTMLAttributes<HTMLElement>, 'children'> &
  Record<`data-${string}`, string | boolean | undefined>

export function Reveal({ as: Tag = 'div', kind = 'fade', delay, style, children, ...rest }: RevealProps) {
  const ref = useRef<HTMLElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || el.dataset.in !== undefined) return
    // Already on screen (or scrolled past): show without waiting for the observer.
    if (el.getBoundingClientRect().top < window.innerHeight * 0.9) {
      el.dataset.in = ''
      return
    }
    watch(el)
    return () => observer?.unobserve(el)
  }, [])

  return (
    <Tag
      ref={ref}
      data-reveal={kind}
      style={delay ? ({ '--i': delay, ...style } as CSSProperties) : style}
      {...rest}
    >
      {children}
    </Tag>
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
  /** translateY at the moment the wrapper enters the viewport, e.g. "12%" */
  from: string
  /** translateY when it leaves, e.g. "-12%" */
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
   ScrollRule — a hairline ("the stick") that draws itself in gold
   as it scrolls into view. Grows from the inline-start edge.
   ──────────────────────────────────────────────────────────── */
export function ScrollRule({ className }: { className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const on = useEnhanced()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.9', 'start 0.35'] })

  return (
    <span ref={ref} className={`ng-rule ${className ?? ''}`} aria-hidden="true">
      <motion.span className="ng-rule-fill" style={on ? { scaleX: scrollYProgress } : undefined} />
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

export function ScrollWords({
  lines,
  className,
  lineClassName,
}: {
  lines: string[]
  className?: string
  lineClassName?: string
}) {
  const ref = useRef<HTMLParagraphElement>(null)
  const on = useEnhanced()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.85', 'end 0.5'] })

  const split = lines.map((line) => line.split(' '))
  const total = split.reduce((sum, words) => sum + words.length, 0)
  // index of the first word of each line within the whole text
  const offsets = split.map((_, li) => split.slice(0, li).reduce((sum, words) => sum + words.length, 0))

  return (
    <p ref={ref} className={className}>
      {split.map((words, li) => (
        <span key={li} className={lineClassName}>
          {words.map((word, wi) => {
            const n = offsets[li] + wi
            return (
              <span key={wi}>
                <Word progress={scrollYProgress} range={[n / total, Math.min(1, (n + 1.6) / total)]} on={on}>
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
   Wrap one primary call-to-action per view, not every button.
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
      className={`ng-magnetic ${className ?? ''}`}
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

/* ────────────────────────────────────────────────────────────
   CountUp — a figure that counts to its value once, when it scrolls
   into view. The server (and reduced motion / no JS) renders the final
   value; give the element tabular figures so its width never changes.
   Marketing pages only, for a handful of real numbers.
   ──────────────────────────────────────────────────────────── */
export function CountUp({
  value,
  from = 0,
  duration = 1.8,
  className,
}: {
  value: number
  /** Number the count starts from (e.g. 1990 for a year) */
  from?: number
  /** Seconds */
  duration?: number
  className?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const on = useEnhanced()
  const inView = useInView(ref, { once: true, margin: '0px 0px -12% 0px' })

  useEffect(() => {
    const el = ref.current
    if (!el || !on) return
    if (!inView) {
      // still below the fold: park on the start value so the count can run later
      if (el.getBoundingClientRect().top > window.innerHeight) el.textContent = String(from)
      return
    }
    if (el.textContent === String(value)) return
    const controls = animate(from, value, {
      duration,
      ease: [0.2, 0.7, 0.1, 1],
      onUpdate: (v) => {
        el.textContent = String(Math.round(v))
      },
    })
    return () => {
      controls.stop()
      el.textContent = String(value)
    }
  }, [on, inView, from, value, duration])

  return (
    <span ref={ref} className={`type-num ${className ?? ''}`} suppressHydrationWarning>
      {value}
    </span>
  )
}
