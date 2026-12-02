import type { PillarIcon } from '../data'

/** Wordmark companion: a breath circle crossed by the stick. */
export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <svg className="b-logo-mark" width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <circle cx="14" cy="14" r="9.25" stroke="currentColor" strokeWidth="1.3" />
      <path d="M4.5 23.5L23.5 4.5" stroke="var(--b-gold)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

/** Forward arrow. Points to the inline-end side visually in RTL (left). */
export function Arrow({ size = 16 }: { size?: number }) {
  return (
    <svg className="b-arrow" width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M13 8H3.2M7 3.8L2.8 8 7 12.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Check() {
  return (
    <svg className="b-check" width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <circle cx="9" cy="9" r="8.25" stroke="currentColor" strokeWidth="1" opacity=".45" />
      <path d="M5.4 9.3l2.4 2.3 4.8-5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function PlayDot() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
      <circle cx="11" cy="11" r="11" fill="var(--b-clay-deep)" />
      <path d="M9 7.2v7.6l6-3.8z" fill="var(--b-cream)" />
    </svg>
  )
}

/**
 * Curved section seam. Sits at the top of a section and is filled with the
 * colour of the section above, so the two melt into each other.
 */
export function Curve({ fill, variant = 1 }: { fill: string; variant?: 1 | 2 | 3 }) {
  const d =
    variant === 1
      ? 'M0 -8H1440V34C1180 128 860 12 560 62C330 100 140 96 0 44Z'
      : variant === 2
        ? 'M0 -8H1440V70C1240 20 1020 110 760 84C480 56 250 6 0 58Z'
        : 'M0 -8H1440V52C1100 132 420 132 0 52Z'
  return (
    <svg className="b-curve" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true">
      <path d={d} fill={fill} />
    </svg>
  )
}

const ICONS: Record<PillarIcon, React.ReactNode> = {
  // Ripples widening from a still point.
  breath: (
    <>
      <circle cx="24" cy="24" r="3" fill="currentColor" stroke="none" />
      <circle cx="24" cy="24" r="9.5" />
      <path d="M8.5 31.5a17 17 0 0 1 0-15M39.5 16.5a17 17 0 0 1 0 15" />
    </>
  ),
  // A spiral drawn from the centre out.
  core: <path d="M24 24a2 2 0 0 1 4 0a5 5 0 0 1-10 0a8 8 0 0 1 16 0a11 11 0 0 1-22 0a14 14 0 0 1 14-14" />,
  // The wooden stick crossing an arc of the body.
  stick: (
    <>
      <path d="M9 40L39 8" strokeWidth="2.2" />
      <path d="M8 22c9-7 23-5 31 6" />
      <circle cx="36.5" cy="36.5" r="2.2" fill="currentColor" stroke="none" />
    </>
  ),
  // A free line that keeps moving.
  flow: (
    <>
      <path d="M6 30c6-12 12-12 18-3s12 9 18-3" />
      <path d="M10 39c5-6 9-6 14-1.5s9 4.5 14-1.5" opacity=".55" />
      <circle cx="35" cy="12" r="2.6" fill="currentColor" stroke="none" />
    </>
  ),
}

export function PillarGlyph({ name }: { name: PillarIcon }) {
  return (
    <svg
      className="b-glyph"
      width="48"
      height="48"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  )
}

/** Soft gradient blob used as living background light. */
export function Blob({ className = '' }: { className?: string }) {
  return (
    <span className={`b-blob ${className}`} aria-hidden="true">
      <span className="b-blob-fill" />
    </span>
  )
}

/** Concentric rings that inflate and fade on the page's breath cycle. */
export function Rings({ className = '' }: { className?: string }) {
  return (
    <span className={`b-rings ${className}`} aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  )
}
