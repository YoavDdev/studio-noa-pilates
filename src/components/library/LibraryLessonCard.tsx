import { CheckIcon, Chip, LessonCard, type PlaceholderTone } from '@/components/site'

/** The lesson fields a card needs (serialisable — safe to pass to client components). */
export type CardLesson = {
  id: string
  href: string
  title: string
  description: string
  duration: number
  thumbnail: string | null
  folderName: string
  category: string | null
}

export type CardProgress = { ratio: number; completed: boolean }

const TONES: PlaceholderTone[] = ['sand', 'linen', 'wood']

/**
 * LessonCard wired to library data: watch progress bar, "הושלם" mark and the
 * locked state for visitors without an active subscription.
 */
export function LibraryLessonCard({
  lesson,
  progress,
  locked = false,
  label,
  seed = 0,
  sizes,
  titleAs = 'h3',
  showDescription = true,
}: {
  lesson: CardLesson
  progress?: CardProgress | null
  locked?: boolean
  /** Small label above the title (subfolder or folder name) */
  label?: string | null
  seed?: number
  sizes?: string
  titleAs?: 'h2' | 'h3' | 'h4'
  showDescription?: boolean
}) {
  const completed = progress?.completed === true
  const ratio = completed ? 1 : (progress?.ratio ?? 0)
  return (
    <LessonCard
      href={lesson.href}
      title={lesson.title}
      thumbnail={lesson.thumbnail}
      category={label ?? undefined}
      description={showDescription && lesson.description ? lesson.description : undefined}
      duration={lesson.duration > 0 ? lesson.duration : null}
      progress={ratio > 0.01 ? ratio : null}
      locked={locked}
      meta={
        completed ? (
          <Chip size="sm" tone="gold" className="lib-done">
            <CheckIcon size={12} />
            הושלם
          </Chip>
        ) : undefined
      }
      tone={TONES[seed % TONES.length]}
      seed={seed}
      sizes={sizes}
      titleAs={titleAs}
    />
  )
}
