'use client'

import { useMemo, useState } from 'react'
import { Button, Chip } from '@/components/site'
import { lessonsLabel } from './format'
import { LibraryLessonCard, type CardLesson, type CardProgress } from './LibraryLessonCard'
import { LibraryNotice } from './LibraryNotice'

const PAGE_SIZE = 24
/** Filter value for lessons that sit directly in the folder (not in a subfolder). */
const DIRECT = '__direct__'

/**
 * Lessons of one folder: a filter strip of its subfolders ("הכל" + one chip per
 * subfolder + "כללי" for lessons outside any subfolder) and the lesson grid.
 */
export function FolderLessons({
  lessons,
  subfolders,
  progress,
  locked,
  initialFilter = null,
}: {
  lessons: CardLesson[]
  /** Subfolder names, in display order */
  subfolders: string[]
  progress: Record<string, CardProgress>
  locked: boolean
  initialFilter?: string | null
}) {
  const [filter, setFilter] = useState<string | null>(
    initialFilter && subfolders.includes(initialFilter) ? initialFilter : null,
  )
  const [visible, setVisible] = useState(PAGE_SIZE)

  const counts = useMemo(() => {
    const map: Record<string, number> = {}
    for (const lesson of lessons) {
      const key = lesson.category ?? DIRECT
      map[key] = (map[key] ?? 0) + 1
    }
    return map
  }, [lessons])

  const filters = subfolders.filter((name) => counts[name] > 0)
  const hasFilters = filters.length > 0
  const directCount = counts[DIRECT] ?? 0

  const filtered = useMemo(() => {
    if (filter === null) return lessons
    if (filter === DIRECT) return lessons.filter((l) => l.category === null)
    return lessons.filter((l) => l.category === filter)
  }, [lessons, filter])

  const choose = (value: string | null) => {
    setFilter((prev) => (prev === value ? null : value))
    setVisible(PAGE_SIZE)
  }

  const shown = filtered.slice(0, visible)
  const remaining = filtered.length - shown.length

  return (
    <>
      {hasFilters && (
        <div className="lib-filters" role="group" aria-label="סינון לפי נושא">
          <Chip as="button" selected={filter === null} onClick={() => choose(null)}>
            הכל <span className="lib-chip-n">{lessons.length}</span>
          </Chip>
          {filters.map((name) => (
            <Chip as="button" key={name} selected={filter === name} onClick={() => choose(name)}>
              {name} <span className="lib-chip-n">{counts[name]}</span>
            </Chip>
          ))}
          {directCount > 0 && (
            <Chip as="button" selected={filter === DIRECT} onClick={() => choose(DIRECT)}>
              כללי <span className="lib-chip-n">{directCount}</span>
            </Chip>
          )}
        </div>
      )}

      <p className="lib-count" aria-live="polite">
        {filter && filter !== DIRECT ? `${filter} · ` : ''}
        {lessonsLabel(filtered.length)}
      </p>

      {filtered.length > 0 ? (
        <ul className="lib-grid">
          {shown.map((lesson, i) => (
            <li key={lesson.id}>
              <LibraryLessonCard
                lesson={lesson}
                progress={progress[lesson.id]}
                locked={locked}
                label={filter === null ? lesson.category : null}
                seed={i}
                sizes="(max-width: 639px) 92vw, (max-width: 1023px) 46vw, (max-width: 1279px) 31vw, 24rem"
              />
            </li>
          ))}
        </ul>
      ) : (
        <LibraryNotice title="אין עדיין שיעורים בנושא הזה" titleAs="p" />
      )}

      {remaining > 0 && (
        <div className="lib-more">
          <Button variant="secondary" onClick={() => setVisible((n) => n + PAGE_SIZE)}>
            הראי עוד ({remaining})
          </Button>
        </div>
      )}
    </>
  )
}
