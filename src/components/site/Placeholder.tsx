import Image from 'next/image'
import type { CSSProperties } from 'react'
import { ScrollShift } from './motion'

export type PlaceholderTone = 'linen' | 'sand' | 'wood' | 'ink'

export type PlaceholderProps = {
  /** Hebrew note of what will be photographed here, e.g. "תמונת נועה — דיוקן" */
  label: string
  /** CSS aspect-ratio, e.g. "4/5". Shown on the frame as 4:5. */
  ratio?: string
  /** Pass a real image (local path or URL) to replace the designed frame. */
  src?: string | null
  /** Alt text for the real image. Use "" when the image is decorative. */
  alt?: string
  tone?: PlaceholderTone
  /** 0–5: varies the composition of the drawn frame */
  seed?: number
  /** Inner layer drifts slower than the page while scrolling */
  parallax?: boolean
  sizes?: string
  priority?: boolean
  objectPosition?: string
  /** Hide the caption (subject + ratio) on very small frames */
  bare?: boolean
  className?: string
}

// Circle (breath / light) + diagonal (the wooden stick) + window-light angle, per seed. viewBox 100×100.
const COMPOSITIONS = [
  { cx: 68, cy: 40, r: 30, stick: [12, 96, 60, 4], horizon: 78, angle: 112, shift: 30 },
  { cx: 30, cy: 56, r: 36, stick: [88, 98, 52, 6], horizon: 84, angle: 68, shift: 36 },
  { cx: 50, cy: 34, r: 24, stick: [6, 70, 96, 30], horizon: 72, angle: 104, shift: 22 },
  { cx: 74, cy: 62, r: 40, stick: [20, 4, 44, 98], horizon: 88, angle: 76, shift: 40 },
  { cx: 36, cy: 30, r: 20, stick: [70, 98, 92, 8], horizon: 68, angle: 118, shift: 44 },
  { cx: 56, cy: 52, r: 44, stick: [4, 88, 98, 58], horizon: 80, angle: 62, shift: 26 },
]

// Hosts allowed in next.config.ts → images.remotePatterns. Anything else is
// rendered with a plain <img> so an unexpected URL can never crash the page.
const OPTIMISED_HOSTS = [/^i\.vimeocdn\.com$/, /\.supabase\.co$/]

function canOptimise(src: string) {
  if (src.startsWith('/')) return true
  try {
    const { hostname } = new URL(src)
    return OPTIMISED_HOSTS.some((re) => re.test(hostname))
  } catch {
    return false
  }
}

/**
 * Designed image frame. Without `src` it renders an intentional placeholder
 * (window light on a wall, grain, circle + stick drawing, caption with subject and ratio).
 * With `src` it renders the photo in exactly the same box — so swapping a
 * placeholder for a real photo never moves the layout.
 */
export function Placeholder({
  label,
  ratio = '4/5',
  src,
  alt,
  tone = 'sand',
  seed = 0,
  parallax = false,
  sizes = '(max-width: 768px) 90vw, 40vw',
  priority = false,
  objectPosition = 'center',
  bare = false,
  className,
}: PlaceholderProps) {
  const c = COMPOSITIONS[Math.abs(seed) % COMPOSITIONS.length]

  let media
  if (src && canOptimise(src)) {
    media = (
      <Image
        src={src}
        alt={alt ?? label}
        fill
        sizes={sizes}
        priority={priority}
        className="ng-ph-img"
        style={{ objectPosition }}
      />
    )
  } else if (src) {
    media = (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt ?? label}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        className="ng-ph-img ng-ph-img--plain"
        style={{ objectPosition }}
      />
    )
  } else {
    media = (
      <div className="ng-ph-art" style={{ '--ph-angle': `${c.angle}deg`, '--ph-shift': `${c.shift}%` } as CSSProperties}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
          <rect className="ng-ph-floor" x="-20" y={c.horizon} width="140" height="60" />
          <line
            className="ng-ph-shadow"
            x1={c.stick[0] + 3}
            y1={c.stick[1] + 2}
            x2={c.stick[2] + 7}
            y2={c.stick[3] + 3}
            vectorEffect="non-scaling-stroke"
          />
          <circle className="ng-ph-disc" cx={c.cx} cy={c.cy} r={c.r} />
          <circle className="ng-ph-ring" cx={c.cx} cy={c.cy} r={c.r + 7} vectorEffect="non-scaling-stroke" />
          <line className="ng-ph-horizon" x1="-20" x2="120" y1={c.horizon} y2={c.horizon} vectorEffect="non-scaling-stroke" />
          <line
            className="ng-ph-stick"
            x1={c.stick[0]}
            y1={c.stick[1]}
            x2={c.stick[2]}
            y2={c.stick[3]}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <span className="ng-ph-grain" />
      </div>
    )
  }

  return (
    <figure
      className={`ng-ph ng-ph--${tone} ${src ? 'ng-ph--photo' : ''} ${className ?? ''}`}
      style={{ aspectRatio: ratio }}
      {...(src ? {} : { role: 'img', 'aria-label': `מקום שמור לתמונה: ${label}` })}
    >
      {parallax ? (
        <ScrollShift from="-7%" to="7%" className="ng-ph-clip" innerClassName="ng-ph-layer ng-ph-layer--parallax">
          {media}
        </ScrollShift>
      ) : (
        <div className="ng-ph-clip">
          <div className="ng-ph-layer">{media}</div>
        </div>
      )}
      {!src && !bare && (
        <figcaption className="ng-ph-cap" aria-hidden="true">
          <span className="ng-ph-label">{label}</span>
          <span className="ng-ph-ratio" dir="ltr">
            {ratio.replace('/', ':')}
          </span>
        </figcaption>
      )}
    </figure>
  )
}
