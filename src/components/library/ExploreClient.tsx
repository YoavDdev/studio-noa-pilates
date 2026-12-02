'use client'

import { useEffect, useMemo, useState } from 'react'
import { Button, CloseIcon, SearchIcon } from '@/components/site'
import { lessonsLabel } from './format'
import { LibraryLessonCard, type CardLesson, type CardProgress } from './LibraryLessonCard'
import { LibraryNotice } from './LibraryNotice'

const PAGE_SIZE = 24
const DEBOUNCE_MS = 250

/** Search across every lesson (title, description, folder), filtered in the browser. */
export function ExploreClient({
  lessons,
  progress,
  locked,
  initialQuery = '',
}: {
  lessons: CardLesson[]
  progress: Record<string, CardProgress>
  locked: boolean
  initialQuery?: string
}) {
  const [input, setInput] = useState(initialQuery)
  const [query, setQuery] = useState(initialQuery.trim())
  const [visible, setVisible] = useState(PAGE_SIZE)

  // Debounce: filter (and update the address bar) once typing pauses.
  useEffect(() => {
    const next = input.trim()
    if (next === query) return
    const timer = window.setTimeout(() => {
      setQuery(next)
      setVisible(PAGE_SIZE)
      const url = new URL(window.location.href)
      if (next) url.searchParams.set('q', next)
      else url.searchParams.delete('q')
      window.history.replaceState(null, '', url)
    }, DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [input, query])

  const index = useMemo(
    () =>
      lessons.map((lesson) =>
        [lesson.title, lesson.description, lesson.folderName, lesson.category ?? ''].join(' ').toLocaleLowerCase('he'),
      ),
    [lessons],
  )

  const results = useMemo(() => {
    if (!query) return lessons
    const words = query.toLocaleLowerCase('he').split(/\s+/).filter(Boolean)
    return lessons.filter((_, i) => words.every((word) => index[i].includes(word)))
  }, [lessons, index, query])

  const shown = results.slice(0, visible)
  const remaining = results.length - shown.length

  const clear = () => {
    setInput('')
    document.getElementById('explore-q')?.focus()
  }

  return (
    <>
      <form role="search" className="lib-search lib-search--wide" onSubmit={(e) => e.preventDefault()}>
        <label htmlFor="explore-q" className="sr-only">
          חיפוש שיעור לפי שם או תיאור
        </label>
        <span className="lib-search-field">
          <SearchIcon className="lib-search-icon" />
          <input
            id="explore-q"
            name="q"
            type="search"
            className="ng-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="חפשי שיעור לפי שם או תיאור"
            autoComplete="off"
            enterKeyHint="search"
          />
          {input && (
            <button type="button" className="lib-search-clear" onClick={clear} aria-label="ניקוי החיפוש">
              <CloseIcon />
            </button>
          )}
        </span>
      </form>

      <p className="lib-count" role="status">
        {query ? `${lessonsLabel(results.length)} עבור ״${query}״` : lessonsLabel(results.length)}
      </p>

      {results.length > 0 ? (
        <ul className="lib-grid">
          {shown.map((lesson, i) => (
            <li key={lesson.id}>
              <LibraryLessonCard
                lesson={lesson}
                progress={progress[lesson.id]}
                locked={locked}
                label={lesson.category ? `${lesson.folderName} · ${lesson.category}` : lesson.folderName}
                seed={i}
                sizes="(max-width: 639px) 92vw, (max-width: 1023px) 46vw, (max-width: 1279px) 31vw, 24rem"
              />
            </li>
          ))}
        </ul>
      ) : (
        <LibraryNotice
          title="לא נמצאו שיעורים"
          titleAs="p"
          action={
            <Button variant="secondary" onClick={clear}>
              ניקוי החיפוש
            </Button>
          }
        >
          נסי מילה אחרת, או שם של סוג שיעור.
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
