'use client'

import { useEffect, useRef, useState } from 'react'
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react'

interface Geo {
  w: number
  h: number
  top: number
  bottom: number
  d: string
}

// Gentle irregularity so the wave reads as a breath, not a sine chart.
const SWAY = [1, 0.78, 0.94, 0.66, 0.9, 0.72, 1, 0.82]

function build(w: number, h: number): Geo {
  const narrow = w < 720
  const top = Math.min(window.innerHeight * 0.6, 640)
  const tail = narrow ? 260 : 340
  const cx = w / 2
  const amp = w * (narrow ? 0.4 : 0.445)
  const half = narrow ? 560 : 780

  let x = cx
  let y = top
  let d = `M${x.toFixed(1)} ${y.toFixed(1)}`
  let side = 1
  let i = 0
  const end = Math.max(top + half, h - tail)

  while (y < end - 1) {
    const step = Math.min(half, end - y)
    const last = y + step >= end - 1
    const nx = last ? cx : cx + side * amp * SWAY[i % SWAY.length]
    const ny = y + step
    d += ` C${x.toFixed(1)} ${(y + step * 0.56).toFixed(1)} ${nx.toFixed(1)} ${(ny - step * 0.56).toFixed(1)} ${nx.toFixed(1)} ${ny.toFixed(1)}`
    x = nx
    y = ny
    side *= -1
    i += 1
  }

  return { w, h, top, bottom: y, d }
}

/**
 * The breath line: one continuous curve (the stick's arc / a breath wave) that
 * draws itself down the page as you scroll, led by a small wooden bead.
 * Purely decorative; rendered client-side once the page height is known.
 */
export default function BreathLine() {
  const hostRef = useRef<HTMLDivElement>(null)
  const pathRef = useRef<SVGPathElement>(null)
  const lenRef = useRef(0)
  const [geo, setGeo] = useState<Geo | null>(null)
  const reduce = useReducedMotion()

  const { scrollY } = useScroll()
  const progress = useMotionValue(0)
  const drawn = useSpring(progress, { stiffness: 55, damping: 22, mass: 0.7 })
  const beadX = useMotionValue(0)
  const beadY = useMotionValue(0)
  const beadOpacity = useTransform(drawn, [0, 0.012, 0.985, 1], [0, 1, 1, 0])

  // Measure the host (= full height of <main>) and rebuild the curve when it changes.
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const ro = new ResizeObserver(() => {
      const w = host.clientWidth
      const h = host.clientHeight
      if (w === 0 || h === 0) return
      setGeo((prev) => (prev && prev.w === w && Math.abs(prev.h - h) < 2 ? prev : build(w, h)))
    })
    ro.observe(host)
    return () => ro.disconnect()
  }, [])

  // Map scroll position to how much of the line is drawn.
  useEffect(() => {
    if (!geo) return
    lenRef.current = pathRef.current?.getTotalLength() ?? 0
    const update = () => {
      const head = scrollY.get() + window.innerHeight * 0.72
      const p = (head - geo.top) / Math.max(1, geo.bottom - geo.top)
      progress.set(Math.min(1, Math.max(0, p)))
    }
    update()
    return scrollY.on('change', update)
  }, [geo, scrollY, progress])

  useMotionValueEvent(drawn, 'change', (v) => {
    const path = pathRef.current
    if (!path || lenRef.current === 0) return
    const pt = path.getPointAtLength(v * lenRef.current)
    beadX.set(pt.x)
    beadY.set(pt.y)
  })

  return (
    <div ref={hostRef} className="b-line" aria-hidden="true">
      {geo && (
        <>
          <svg width={geo.w} height={geo.h} viewBox={`0 0 ${geo.w} ${geo.h}`} fill="none">
            <path d={geo.d} className="b-line-ghost" />
            {reduce ? (
              <path d={geo.d} className="b-line-stroke" />
            ) : (
              <motion.path ref={pathRef} d={geo.d} className="b-line-stroke" style={{ pathLength: drawn }} />
            )}
          </svg>
          {!reduce && <motion.span className="b-line-bead" style={{ x: beadX, y: beadY, opacity: beadOpacity }} />}
        </>
      )}
    </div>
  )
}
