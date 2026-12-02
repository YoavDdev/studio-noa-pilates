'use client'

import { useMemo, useState } from 'react'
import { Button, Chip } from '@/components/site'
import { lessonsLabel } from './format'
import { LibraryLessonCard, type CardLesson, type CardProgress } from './LibraryLessonCard'
import { LibraryNotice } from './LibraryNotice'

const PAGE_SIZE = 24
/** Filter value for lessons that sit directly in the folder (not in a subfolder). */
const DIRECT = '__direct__'

type LengthKey = 'short' | 'medium' | 'long'
const LENGTHS: { key: LengthKey; label: string; test: (seconds: number) => boolean }[] = [
  { key: 'short', label: 'עד 15 דק׳', test: (s) => s > 0 && s < 15.5 * 60 },
  { key: 'medium', label: '15–30 דק׳', test: (s) => s >= 15.5 * 60 && s < 30.5 * 60 },
  { key: 'long', label: '30 דק׳ ומעלה', test: (s) => s >= 30.5 * 60 },
]

type SortKey = 'newest' | 'oldest' | 'shortest' | 'longest'
const SORTS: { key: SortKey; label: string }[] = [
  { key: 'newest', label: 'מהחדש לישן' },
  { key: 'oldest', label: 'מהישן לחדש' },
  { key: 'shortest', label: 'מהקצר לארוך' },
  { key: 'longest', label: 'מהארוך לקצר' },
]

const byDate = (a: CardLesson, b: CardLesson) => (a.createdAt ?? '').localeCompare(b.createdAt ?? '')

/**
 * Lessons of one folder: filter by subfolder ("הכל" + one chip per subfolder +
 * "כללי" for lessons outside any subfolder), filter by length, sort, and the grid.
 * Rendered on the server first (newest first, everything shown), so it reads
 * without JavaScript; the controls work once hydrated.
 */
export function FolderLessons({
  lessons,
  subfolders,
  progress,
  locked,
  initialFilter = null,
}: {
  /** Newest first */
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
  const [length, setLength] = useState<LengthKey | null>(null)
  const [sort, setSort] = useState<SortKey>('newest')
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

  const inTopic = useMemo(() => {
    if (filter === null) return lessons
    if (filter === DIRECT) return lessons.filter((l) => l.category === null)
    return lessons.filter((l) => l.category === filter)
  }, [lessons, filter])

  // Length chips only for buckets that exist in this folder; none at all when they would not narrow anything.
  const lengths = useMemo(() => {
    const present = LENGTHS.filter((bucket) => lessons.some((l) => bucket.test(l.duration)))
    return present.length > 1 ? present : []
  }, [lessons])

  const filtered = useMemo(() => {
    const bucket = LENGTHS.find((b) => b.key === length)
    const list = bucket ? inTopic.filter((l) => bucket.test(l.duration)) : [...inTopic]
    switch (sort) {
      case 'oldest':
        return list.sort(byDate)
      case 'shortest':
        return list.sort((a, b) => a.duration - b.duration)
      case 'longest':
        return list.sort((a, b) => b.duration - a.duration)
      default:
        return list.sort((a, b) => byDate(b, a))
    }
  }, [inTopic, length, sort])

  const chooseTopic = (value: string | null) => {
    setFilter((prev) => (prev === value ? null : value))
    setVisible(PAGE_SIZE)
  }
  const chooseLength = (value: LengthKey | null) => {
    setLength((prev) => (prev === value ? null : value))
    setVisible(PAGE_SIZE)
  }
  const reset = () => {
    setFilter(null)
    setLength(null)
    setVisible(PAGE_SIZE)
  }

  const shown = filtered.slice(0, visible)
  const remaining = filtered.length - shown.length
  const narrowed = filter !== null || length !== null

  return (
    <>
      <div className="lib-controls">
        {hasFilters && (
          <div className="lib-filters" role="group" aria-label="סינון לפי נושא">
            <Chip as="button" selected={filter === null} onClick={() => chooseTopic(null)}>
              הכל <span className="lib-chip-n">{lessons.length}</span>
            </Chip>
            {filters.map((name) => (
              <Chip as="button" key={name} selected={filter === name} onClick={() => chooseTopic(name)}>
                {name} <span className="lib-chip-n">{counts[name]}</span>
              </Chip>
            ))}
            {directCount > 0 && (
              <Chip as="button" selected={filter === DIRECT} onClick={() => chooseTopic(DIRECT)}>
                כללי <span className="lib-chip-n">{directCount}</span>
              </Chip>
            )}
          </div>
        )}

        {(lengths.length > 0 || lessons.length > 1) && (
          <div className="lib-controls-row">
            {lengths.length > 0 && (
              <div className="lib-filters lib-filters--length" role="group" aria-label="סינון לפי אורך השיעור">
                <span className="lib-filters-label" aria-hidden="true">
                  אורך
                </span>
                {lengths.map((bucket) => (
                  <Chip
                    as="button"
                    size="sm"
                    key={bucket.key}
                    selected={length === bucket.key}
                    onClick={() => chooseLength(bucket.key)}
                  >
                    {bucket.label}
                  </Chip>
                ))}
              </div>
            )}
            {lessons.length > 1 && (
              <label className="lib-sort">
                <span>סדר</span>
                <select
                  className="ng-input"
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value as SortKey)
                    setVisible(PAGE_SIZE)
                  }}
                >
                  {SORTS.map((option) => (
                    <option key={option.key} value={option.key}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}
      </div>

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
        <LibraryNotice
          title="אין שיעורים שמתאימים לסינון הזה"
          titleAs="p"
          action={
            narrowed ? (
              <Button variant="secondary" onClick={reset}>
                להציג את כל השיעורים
              </Button>
            ) : undefined
          }
        >
          נסי אורך אחר או נושא אחר.
        </LibraryNotice>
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
