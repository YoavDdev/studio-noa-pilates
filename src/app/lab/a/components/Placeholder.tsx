import Image from 'next/image'
import { ScrollShift } from './motion'

export type PlaceholderTone = 'linen' | 'sand' | 'wood' | 'ink'

type PlaceholderProps = {
  /** Hebrew note of what will be photographed here, e.g. "תמונת נועה — דיוקן" */
  label: string
  /** CSS aspect-ratio, e.g. "4/5". Shown on the frame as 4:5. */
  ratio?: string
  /** Pass a real image path to replace the designed frame. */
  src?: string
  alt?: string
  tone?: PlaceholderTone
  /** 0–5: varies the composition of the drawn frame */
  seed?: number
  /** Inner layer drifts slower than the page while scrolling */
  parallax?: boolean
  sizes?: string
  priority?: boolean
  objectPosition?: string
  className?: string
}

// Circle (breath / light) + diagonal (the wooden stick), per seed. viewBox 100×100.
const COMPOSITIONS = [
  { cx: 68, cy: 40, r: 30, stick: [12, 96, 60, 4], horizon: 78 },
  { cx: 30, cy: 56, r: 36, stick: [88, 98, 52, 6], horizon: 84 },
  { cx: 50, cy: 34, r: 24, stick: [6, 70, 96, 30], horizon: 72 },
  { cx: 74, cy: 62, r: 40, stick: [20, 4, 44, 98], horizon: 88 },
  { cx: 36, cy: 30, r: 20, stick: [70, 98, 92, 8], horizon: 68 },
  { cx: 56, cy: 52, r: 44, stick: [4, 88, 98, 58], horizon: 80 },
]

/**
 * Designed image frame. Without `src` it renders an intentional placeholder
 * (light spill, grain, circle + stick drawing, caption with subject and ratio).
 * With `src` it renders the photo in exactly the same box.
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
  className,
}: PlaceholderProps) {
  const c = COMPOSITIONS[seed % COMPOSITIONS.length]

  const media = src ? (
    <Image
      src={src}
      alt={alt ?? label}
      fill
      sizes={sizes}
      priority={priority}
      className="ke-ph-img"
      style={{ objectPosition }}
    />
  ) : (
    <div className="ke-ph-art">
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
        <circle className="ke-ph-disc" cx={c.cx} cy={c.cy} r={c.r} />
        <circle className="ke-ph-ring" cx={c.cx} cy={c.cy} r={c.r + 7} vectorEffect="non-scaling-stroke" />
        <line className="ke-ph-horizon" x1="-20" x2="120" y1={c.horizon} y2={c.horizon} vectorEffect="non-scaling-stroke" />
        <line
          className="ke-ph-stick"
          x1={c.stick[0]}
          y1={c.stick[1]}
          x2={c.stick[2]}
          y2={c.stick[3]}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span className="ke-ph-grain" />
    </div>
  )

  return (
    <figure
      className={`ke-ph ke-ph--${tone} ${src ? 'ke-ph--photo' : ''} ${className ?? ''}`}
      style={{ aspectRatio: ratio }}
      {...(src ? {} : { role: 'img', 'aria-label': `מקום שמור לתמונה: ${label}` })}
    >
      {parallax ? (
        <ScrollShift from="-7%" to="7%" className="ke-ph-clip" innerClassName="ke-ph-layer ke-ph-layer--parallax">
          {media}
        </ScrollShift>
      ) : (
        <div className="ke-ph-clip">
          <div className="ke-ph-layer">{media}</div>
        </div>
      )}
      {!src && (
        <figcaption className="ke-ph-cap" aria-hidden="true">
          <span className="ke-ph-label">{label}</span>
          <span className="ke-ph-ratio" dir="ltr">
            {ratio.replace('/', ':')}
          </span>
        </figcaption>
      )}
    </figure>
  )
}
