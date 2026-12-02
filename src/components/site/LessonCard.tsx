import Link from 'next/link'
import type { CSSProperties, ReactNode } from 'react'
import { Chip } from './Chip'
import { LockIcon, PlayIcon } from './icons'
import { Placeholder, type PlaceholderTone } from './Placeholder'

export type LessonCardProps = {
  href: string
  title: string
  /** Thumbnail URL (Vimeo / Supabase / local). Falls back to the designed Placeholder. */
  thumbnail?: string | null
  /** Small label above the title, e.g. the folder name */
  category?: string
  /** One or two lines under the title (clamped to 2) */
  description?: string
  /** Seconds (number) → "24 דק׳", or a ready-made string */
  duration?: number | string | null
  /** e.g. "מתחילות", "כל הרמות" */
  level?: string | null
  /** Watch progress 0–1. Shows the gold bar on the thumbnail. */
  progress?: number | null
  /** Subscriber-only lesson the visitor cannot open yet */
  locked?: boolean
  /** Extra chips after duration/level */
  meta?: ReactNode
  ratio?: string
  /** CSS object-position of the thumbnail inside the frame (default centre) */
  objectPosition?: string
  /** Placeholder look when there is no thumbnail */
  tone?: PlaceholderTone
  seed?: number
  sizes?: string
  /** Heading level of the title (default h3) */
  titleAs?: 'h2' | 'h3' | 'h4'
  className?: string
}

export function formatLessonDuration(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60))
  if (minutes < 60) return `${minutes} דק׳`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h}:${String(m).padStart(2, '0')} שע׳` : `${h} שע׳`
}

/**
 * A lesson (video) tile for rails and grids: thumbnail or Placeholder, title,
 * duration + level chips, optional watch-progress bar and locked state.
 * The whole card is one link.
 */
export function LessonCard({
  href,
  title,
  thumbnail,
  category,
  description,
  duration,
  level,
  progress,
  locked = false,
  meta,
  ratio = '16/9',
  objectPosition,
  tone = 'sand',
  seed = 0,
  sizes = '(max-width: 700px) 74vw, 21rem',
  titleAs: Title = 'h3',
  className,
}: LessonCardProps) {
  const time = typeof duration === 'number' ? formatLessonDuration(duration) : duration
  const pct = progress == null ? null : Math.min(1, Math.max(0, progress))

  return (
    <Link href={href} className={`ng-lesson ${className ?? ''}`} data-locked={locked || undefined}>
      <div className="ng-lesson-media">
        <Placeholder
          label={title}
          ratio={ratio}
          src={thumbnail}
          alt=""
          tone={tone}
          seed={seed}
          sizes={sizes}
          objectPosition={objectPosition}
          bare
        />
        {time && (
          <div className="ng-lesson-chips">
            <Chip tone="solid" size="sm">
              {time}
            </Chip>
          </div>
        )}
        {locked ? (
          <span className="ng-lesson-badge ng-lesson-badge--lock" aria-hidden="true">
            <LockIcon />
          </span>
        ) : (
          <span className="ng-lesson-badge ng-lesson-badge--play" aria-hidden="true">
            <PlayIcon />
          </span>
        )}
        {pct !== null && pct > 0 && (
          <span
            className="ng-lesson-progress"
            role="progressbar"
            aria-label="התקדמות צפייה"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(pct * 100)}
          >
            <span style={{ '--p': pct } as CSSProperties} />
          </span>
        )}
      </div>
      <div className="ng-lesson-body">
        {category && <span className="type-label">{category}</span>}
        <Title className="ng-lesson-title">{title}</Title>
        {description && <p className="ng-lesson-text">{description}</p>}
        {(level || locked || meta) && (
          <div className="ng-lesson-meta">
            {level && <Chip size="sm">{level}</Chip>}
            {locked && (
              <Chip size="sm" tone="paper">
                למנויות
              </Chip>
            )}
            {meta}
          </div>
        )}
      </div>
    </Link>
  )
}
