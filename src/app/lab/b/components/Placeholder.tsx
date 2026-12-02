import Image from 'next/image'
import type { Tone } from '../data'

export type PlaceholderShape = 'arch' | 'pill' | 'soft' | 'circle' | 'flat'

interface PlaceholderProps {
  /** What will be photographed here, in Hebrew. Shown on the frame until `src` is set. */
  label: string
  /** Intended aspect ratio of the final photo, e.g. "4/5". */
  ratio?: `${number}/${number}`
  shape?: PlaceholderShape
  tone?: Tone
  /** Drop a real image in here and the designed frame becomes a photo frame. */
  src?: string
  alt?: string
  /** Stretch to the parent box instead of sizing by `ratio` (bento cards). */
  cover?: boolean
  sizes?: string
  priority?: boolean
  objectPosition?: string
  className?: string
}

/**
 * A deliberately designed image slot. Without `src` it renders a toned, grainy
 * frame with a soft "sun + stick arc" motif and a caption naming the intended
 * photo and ratio. With `src` it renders the photo in the same shape.
 */
export default function Placeholder({
  label,
  ratio = '4/5',
  shape = 'soft',
  tone = 'sand',
  src,
  alt,
  cover = false,
  sizes = '(max-width: 900px) 90vw, 40vw',
  priority = false,
  objectPosition = '50% 50%',
  className = '',
}: PlaceholderProps) {
  const cls = `b-ph b-ph--${shape} b-ph--${tone}${cover ? ' b-ph--cover' : ''} ${className}`.trim()
  const style = cover ? undefined : { aspectRatio: ratio }

  if (src) {
    return (
      <div className={cls} style={style}>
        <Image
          src={src}
          alt={alt ?? label}
          fill
          sizes={sizes}
          priority={priority}
          className="b-ph-img"
          style={{ objectPosition }}
        />
      </div>
    )
  }

  return (
    <div className={cls} style={style} role="img" aria-label={`מקום שמור לתמונה: ${label}`}>
      <svg className="b-ph-art" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <circle className="b-ph-sun" cx="60" cy="40" r="21" />
        <path className="b-ph-hill" d="M0 78 C 22 64, 44 88, 66 74 S 92 66, 100 72 V100 H0 Z" />
        <path className="b-ph-arc" d="M12 86 C 30 30, 62 16, 90 22" />
      </svg>
      <span className="b-ph-grain" aria-hidden="true" />
      <span className="b-ph-label" aria-hidden="true">
        <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
          <rect x="1.5" y="2.5" width="13" height="11" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <circle cx="5.4" cy="6.2" r="1.2" fill="currentColor" />
          <path d="M2.5 11.5l3.4-3 2.4 2 2.2-2.6 3 3.6" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
        <span className="b-ph-text">{label}</span>
        <span className="b-ph-ratio">{ratio.replace('/', ':')}</span>
      </span>
    </div>
  )
}
