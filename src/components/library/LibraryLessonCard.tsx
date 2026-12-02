import { CheckIcon, Chip, LessonCard, formatLessonDuration, type PlaceholderTone } from '@/components/site'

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
  /** ISO upload date (used for sorting) */
  createdAt?: string
  /** The video is taller than it is wide — the thumbnail is cropped from its upper part */
  vertical?: boolean
}

export type CardProgress = { ratio: number; completed: boolean; remainingSeconds?: number }

/** Trim a library lesson to what a card needs (keeps payloads to client components small). */
export function toCardLesson(lesson: CardLesson & { width?: number; height?: number }): CardLesson {
  const { id, href, title, description, duration, thumbnail, folderName, category, createdAt } = lesson
  const vertical = (lesson.height ?? 0) > (lesson.width ?? 0) || lesson.vertical === true
  return { id, href, title, description, duration, thumbnail, folderName, category, createdAt, vertical }
}

/**
 * Cards for a list of lessons. A viewer without access gets cards that do not carry the lesson's
 * Vimeo id at all (neither as id nor inside the link): the id is all it takes to play a video,
 * so it must not reach her browser in the HTML or in the data passed to client components.
 */
export function toCards(lessons: (CardLesson & { width?: number; height?: number })[], locked: boolean): CardLesson[] {
  return lessons.map((lesson, i) => {
    const card = toCardLesson(lesson)
    return locked ? { ...card, id: `locked-${i}`, href: '/packages' } : card
  })
}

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
  showRemaining = false,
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
  /** Show "נשארו 12 דק׳" for a lesson that was started (continue-watching rail) */
  showRemaining?: boolean
}) {
  const completed = progress?.completed === true
  const ratio = completed ? 1 : (progress?.ratio ?? 0)
  const left = !completed && showRemaining ? (progress?.remainingSeconds ?? 0) : 0
  return (
    <LessonCard
      href={lesson.href}
      title={lesson.title}
      thumbnail={lesson.thumbnail}
      objectPosition={lesson.vertical ? '50% 28%' : undefined}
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
        ) : left >= 30 ? (
          <span className="lib-left">נשארו {formatLessonDuration(left)}</span>
        ) : undefined
      }
      tone={TONES[seed % TONES.length]}
      seed={seed}
      sizes={sizes}
      titleAs={titleAs}
    />
  )
}
