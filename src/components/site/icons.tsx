import type { SVGProps } from 'react'

type IconProps = { className?: string; size?: number } & Omit<SVGProps<SVGSVGElement>, 'width' | 'height'>

const base = { 'aria-hidden': true, focusable: false, fill: 'none', stroke: 'currentColor' } as const

/** Logo mark: the breath (circle) crossed by the wooden stick (gold diagonal). */
/**
 * Noa's logo mark: the arch ("n") inside an open ring. Redrawn from her logo file as vectors,
 * so it stays sharp at any size and takes the colour of the text around it.
 */
export function Mark({ className, size = 34, ...rest }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 100 100" width={size} height={size} {...base} {...rest}>
      <path d="M42.5 61V46.5a7.5 7.5 0 0 1 15 0V61" strokeWidth="6.5" strokeLinecap="butt" />
      <path d="M50 7a43 43 0 0 1 0 86" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  )
}

/**
 * The full logo as a ring around something (the arched hero photo): the open ring draws itself,
 * the name runs along the other side, and the whole ring sways slowly. Decorative.
 * `words[0]` is set bold, the rest light — like the original lockup.
 */
export function LogoRing({ words, className }: { words: readonly string[]; className?: string }) {
  return (
    <svg className={`ng-logoring ${className ?? ''}`} viewBox="0 0 200 200" fill="none" aria-hidden="true">
      <defs>
        <path id="ng-logoring-text" d="M100 197a97 97 0 0 1 0 -194" />
      </defs>
      <g className="ng-logoring-spin">
        <path className="ng-logoring-arc" d="M100 6a94 94 0 0 1 0 188" pathLength={1} stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" />
        <text className="ng-logoring-words" fill="currentColor">
          <textPath href="#ng-logoring-text" startOffset="96%" textAnchor="end">
            <tspan className="ng-logoring-strong">{words[0]}</tspan>
            {words.length > 1 ? ` ${words.slice(1).join(' ')}` : ''}
          </textPath>
        </text>
      </g>
    </svg>
  )
}

/**
 * Long thin arrow. Points "forward" — toward inline-end (left in RTL) and
 * flips by itself in LTR. Nudges forward when its parent link/button is hovered.
 */
export function Arrow({ className }: { className?: string }) {
  return (
    <svg className={`ng-arrow ${className ?? ''}`} viewBox="0 0 34 10" width="34" height="10" {...base}>
      <path d="M34 5H1M5.5 0.5 1 5l4.5 4.5" strokeWidth="1" />
    </svg>
  )
}

/** Chevron pointing forward (inline-end). `back` points to inline-start. */
export function Chevron({ className, size = 16, back = false }: IconProps & { back?: boolean }) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      width={size}
      height={size}
      style={{ transform: `scaleX(calc(var(--dir) * ${back ? -1 : 1}))` }}
      {...base}
    >
      <path d="M6 2.5 11.5 8 6 13.5" strokeWidth="1.25" />
    </svg>
  )
}

export function PlayIcon({ className, size = 16 }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 16 16" width={size} height={size} aria-hidden focusable={false}>
      <path d="M4.5 2.5v11l9-5.5z" fill="currentColor" />
    </svg>
  )
}

export function LockIcon({ className, size = 16 }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 16 16" width={size} height={size} {...base}>
      <rect x="3" y="7" width="10" height="7" strokeWidth="1.25" />
      <path d="M5.25 7V5a2.75 2.75 0 0 1 5.5 0v2" strokeWidth="1.25" />
    </svg>
  )
}

export function SearchIcon({ className, size = 16 }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 16 16" width={size} height={size} {...base}>
      <circle cx="7" cy="7" r="4.5" strokeWidth="1.25" />
      <path d="m10.5 10.5 3.5 3.5" strokeWidth="1.25" strokeLinecap="round" />
    </svg>
  )
}

export function CheckIcon({ className, size = 16 }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 16 16" width={size} height={size} {...base}>
      <path d="m2.5 8.5 3.5 3.5 7.5-8" strokeWidth="1.25" />
    </svg>
  )
}

export function CloseIcon({ className, size = 16 }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 16 16" width={size} height={size} {...base}>
      <path d="m3 3 10 10M13 3 3 13" strokeWidth="1.25" />
    </svg>
  )
}

/**
 * The brand in the header / footer. One place for the logo:
 * set BRAND.logo in src/config/site.ts and the image replaces the drawn mark + name everywhere.
 */
export function Brand({ name, logo, logoOnDark, dark = false }: { name: string; logo: string | null; logoOnDark?: string | null; dark?: boolean }) {
  const src = dark ? (logoOnDark ?? logo) : logo
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- a small static logo, no optimisation needed
    return <img className="ng-logo" src={src} alt={name} />
  }
  return (
    <>
      <Mark />
      <span>{name}</span>
    </>
  )
}
