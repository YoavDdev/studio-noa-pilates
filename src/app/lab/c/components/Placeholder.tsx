import Image from 'next/image'
import type { CSSProperties, ReactNode } from 'react'
import type { Motif, Tone } from '../data'

type Props = {
  /** What will live here, in Hebrew — e.g. "תמונת נועה — דיוקן". */
  label: string
  /** CSS aspect-ratio, e.g. "4/5", "16/9". Ignored when `fill` is set. */
  ratio?: string
  /** Real image. When provided the designed frame is replaced by the photo. */
  src?: string
  alt?: string
  tone?: Tone
  motif?: Motif
  /** Stretch to the parent box instead of using an aspect ratio. */
  fill?: boolean
  /** Hide the caption chip (tiny thumbnails). The label stays as accessible name. */
  quiet?: boolean
  sizes?: string
  priority?: boolean
  objectPosition?: string
  className?: string
  children?: ReactNode
}

/**
 * A deliberately designed image frame: golden-hour gradient, grain, a drawn
 * motif and crop marks. Pass `src` later and it becomes the real photo.
 */
export default function Placeholder({
  label,
  ratio = '16/9',
  src,
  alt,
  tone = 'dusk',
  motif = 'sun',
  fill = false,
  quiet = false,
  sizes = '(max-width: 768px) 100vw, 50vw',
  priority,
  objectPosition,
  className = '',
  children,
}: Props) {
  const style: CSSProperties | undefined = fill ? undefined : { aspectRatio: ratio }
  const cls = `c-ph c-ph--${tone}${fill ? ' c-ph--fill' : ''} ${className}`.trim()

  if (src) {
    return (
      <div className={cls} style={style}>
        <Image src={src} alt={alt ?? label} fill sizes={sizes} priority={priority} className="c-ph__img" style={{ objectPosition }} />
        {children}
      </div>
    )
  }

  return (
    <div className={cls} style={style} role="img" aria-label={`מציין מקום לתמונה: ${label}`}>
      <MotifArt motif={motif} />
      <span className="c-ph__grain" aria-hidden />
      <span className="c-ph__marks" aria-hidden />
      {!quiet && (
        <span className="c-ph__label" aria-hidden>
          <span className="c-ph__dot" />
          <span className="c-ph__text">{label}</span>
          <span className="c-ph__ratio" dir="ltr">{ratio.replace('/', ':')}</span>
        </span>
      )}
      {children}
    </div>
  )
}

function MotifArt({ motif }: { motif: Motif }) {
  const common = {
    className: 'c-ph__art',
    viewBox: '0 0 400 400',
    preserveAspectRatio: 'xMidYMid slice',
    fill: 'none',
    stroke: 'currentColor',
    'aria-hidden': true,
    focusable: false,
  } as const

  switch (motif) {
    case 'stick':
      return (
        <svg {...common}>
          <circle cx="250" cy="170" r="92" fill="currentColor" fillOpacity=".1" stroke="none" />
          <circle cx="250" cy="170" r="92" strokeOpacity=".35" />
          <path d="M40 392 372 20" strokeWidth="5" strokeLinecap="round" strokeOpacity=".8" />
          <path d="M0 330h400" strokeOpacity=".18" />
        </svg>
      )
    case 'arc':
      return (
        <svg {...common}>
          {[40, 84, 128, 172, 216, 260].map((r, i) => (
            <circle key={r} cx="200" cy="230" r={r} strokeOpacity={0.5 - i * 0.07} />
          ))}
          <circle cx="200" cy="230" r="18" fill="currentColor" fillOpacity=".5" stroke="none" />
        </svg>
      )
    case 'wave':
      return (
        <svg {...common}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <path
              key={i}
              d={`M-20 ${150 + i * 34}c70-${60 - i * 6} 130 ${50 - i * 4} 210 0s150-${44 - i * 4} 230 ${10 + i * 2}`}
              strokeOpacity={0.5 - i * 0.07}
            />
          ))}
          <circle cx="296" cy="96" r="34" fill="currentColor" fillOpacity=".16" stroke="none" />
        </svg>
      )
    case 'window':
      return (
        <svg {...common}>
          <g fill="currentColor" stroke="none">
            <path d="M210 0h70L150 400H60Z" fillOpacity=".12" />
            <path d="M300 0h46L236 400h-58Z" fillOpacity=".09" />
            <path d="M366 0h34v60L290 400h-30Z" fillOpacity=".06" />
          </g>
          <path d="M0 300h400" strokeOpacity=".22" />
          <path d="M92 300V120" strokeWidth="4" strokeLinecap="round" strokeOpacity=".6" />
        </svg>
      )
    default:
      return (
        <svg {...common}>
          <circle cx="200" cy="262" r="120" fill="currentColor" fillOpacity=".14" stroke="none" />
          <circle cx="200" cy="262" r="120" strokeOpacity=".45" />
          <circle cx="200" cy="262" r="168" strokeOpacity=".14" />
          <path d="M0 262h400" strokeOpacity=".3" />
          <path d="M0 286h400M0 318h400M0 360h400" strokeOpacity=".1" />
        </svg>
      )
  }
}
