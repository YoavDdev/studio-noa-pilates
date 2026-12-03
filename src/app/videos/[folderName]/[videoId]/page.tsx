// /videos/[folderName]/[videoId] — lesson page.
// The player and everything specific to the video are rendered only for viewers
// with access (admin, active subscriber, trial in its window). Everyone else gets
// the paywall panel and no Vimeo data at all.
import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { ButtonLink, CheckIcon, Chip, PageShell, Rail, Section, formatLessonDuration } from '@/components/site'
import { BackLink } from '@/components/library/BackLink'
import { lessonsLabel, safeDecode } from '@/components/library/format'
import { LessonPlayer } from '@/components/library/LessonPlayer'
import { LibraryLessonCard, toCardLesson } from '@/components/library/LibraryLessonCard'
import { LibraryNotice } from '@/components/library/LibraryNotice'
import { Paywall } from '@/components/library/Paywall'
import { getViewer } from '@/components/library/viewer'
import '@/components/library/library.css'
import { findFolder, findLesson, folderHref, getLibrary, type LibraryLesson } from '@/lib/folders'
import { getProgressForUser, toProgressMap } from '@/lib/progress'

interface Props {
  params: Promise<{ folderName: string; videoId: string }>
  searchParams: Promise<{ play?: string | string[] }>
}

const NEXT_SIZE = 10

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { folderName } = await params
  // The folder name only — the lesson title is not exposed before the access check.
  return { title: safeDecode(folderName) ?? 'שיעור' }
}

/** Lessons to watch next: the ones after this lesson in the folder (wrapping), same subfolder first. */
function nextLessons(lessons: LibraryLesson[], current: LibraryLesson): LibraryLesson[] {
  const index = lessons.findIndex((l) => l.id === current.id)
  const rest = index === -1 ? lessons : [...lessons.slice(index + 1), ...lessons.slice(0, index)]
  const same = rest.filter((l) => l.category === current.category)
  const other = rest.filter((l) => l.category !== current.category)
  return [...same, ...other].slice(0, NEXT_SIZE)
}

/** The lesson before this one in the same order "next" follows (so prev/next are symmetric). */
function previousLesson(lessons: LibraryLesson[], current: LibraryLesson): LibraryLesson | null {
  const same = lessons.filter((l) => l.category === current.category)
  const index = same.findIndex((l) => l.id === current.id)
  return index > 0 ? same[index - 1] : null
}

/** The lesson after this one: the following lesson of the same subfolder, else the first of the rest of the folder. */
function followingLesson(lessons: LibraryLesson[], current: LibraryLesson): LibraryLesson | null {
  const same = lessons.filter((l) => l.category === current.category)
  const index = same.findIndex((l) => l.id === current.id)
  if (index !== -1 && index < same.length - 1) return same[index + 1]
  return lessons.find((l) => l.category !== current.category) ?? null
}

function uploadDate(iso: string): string | null {
  const date = new Date(iso)
  if (!iso || Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString('he-IL', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Jerusalem' })
}

export default async function LessonPage({ params, searchParams }: Props) {
  const [{ folderName, videoId }, { play }] = await Promise.all([params, searchParams])
  const name = safeDecode(folderName)
  if (!name || !/^\d{1,20}$/.test(videoId)) notFound()

  const viewer = await getViewer()
  const backHref = folderHref(name)
  const backLabel = `חזרה ל${name}`

  // ── No access: paywall. Nothing about the video is fetched or rendered. ──
  if (!viewer.hasAccess) {
    return (
      <PageShell width="content" eyebrow="ספריית השיעורים" title={name}>
        <Paywall backHref={backHref} backLabel={backLabel} trialExpired={viewer.trialExpired} />
      </PageShell>
    )
  }

  const library = await getLibrary()
  if (!library) {
    return (
      <PageShell width="content" eyebrow="ספריית השיעורים" title={name}>
        <LibraryNotice
          kind="error"
          title="השיעור לא נטען כרגע"
          action={
            <ButtonLink href={`${backHref}/${videoId}`} variant="secondary">
              לנסות שוב
            </ButtonLink>
          }
        >
          משהו השתבש בדרך אל השיעור. זה בדרך כלל חולף תוך דקה — נסי לרענן.
        </LibraryNotice>
      </PageShell>
    )
  }

  // Only lessons that are part of the library can be played — not any id in the Vimeo account.
  const lesson = findLesson(library, videoId)
  if (!lesson) notFound()
  const folder = findFolder(library, lesson.folderName)
  if (!folder) notFound()
  // Canonical URL: the lesson under its own top-level folder.
  if (folder.name !== name) redirect(lesson.href)

  const rows = viewer.userId ? await getProgressForUser(viewer.userId) : []
  const progress = toProgressMap(rows)
  const saved = rows.find((row) => row.vimeoId === lesson.id)
  const upNext = nextLessons(folder.lessons, lesson)
  const prev = previousLesson(folder.lessons, lesson)
  const next = followingLesson(folder.lessons, lesson)
  const uploaded = uploadDate(lesson.createdAt)
  const place = lesson.category ? `${folder.name} · ${lesson.category}` : folder.name
  const done = progress[lesson.id]?.completed === true

  return (
    <PageShell width="full" flush>
      <LessonPlayer
        key={lesson.id}
        vimeoId={lesson.id}
        title={lesson.title}
        label={place}
        poster={lesson.poster ?? lesson.thumbnail}
        width={lesson.width}
        height={lesson.height}
        autoStart={(Array.isArray(play) ? play[0] : play) === '1'}
        prev={prev ? { href: prev.href, title: prev.title } : null}
        next={next ? { href: next.href, title: next.title, thumbnail: next.thumbnail, duration: next.duration } : null}
        backHref={folder.href}
        backLabel={backLabel}
        durationSeconds={lesson.duration}
        initialPosition={saved?.positionSeconds ?? 0}
        initialCompleted={saved?.completed ?? false}
      />

      <Section width="content" size="compact">
        <header className="lib-lesson-head">
          <p className="type-label">{place}</p>
          <h1 className="type-h1">{lesson.title}</h1>
          <div className="lib-lesson-meta">
            {lesson.duration > 0 && <Chip tone="solid">{formatLessonDuration(lesson.duration)}</Chip>}
            {lesson.category && <Chip>{lesson.category}</Chip>}
            {done && (
              <Chip tone="gold" className="lib-done">
                <CheckIcon size={12} />
                הושלם
              </Chip>
            )}
            {uploaded && <span className="lib-lesson-date">עלה ב־{uploaded}</span>}
          </div>
        </header>
        {lesson.description && <p className="type-body lib-lesson-text">{lesson.description}</p>}
      </Section>

      {upNext.length > 0 && (
        <Section tone="paper" width="full" size="compact" label={`עוד שיעורים ב${folder.name}`}>
          <Rail
            title="הלאה מכאן"
            eyebrow={`עוד ב${folder.name}`}
            count={lessonsLabel(folder.lessons.length)}
            href={folder.href}
            hrefLabel="לכל השיעורים"
          >
            {upNext.map((item, i) => (
              <LibraryLessonCard
                key={item.id}
                lesson={toCardLesson(item)}
                progress={progress[item.id]}
                label={item.category}
                seed={i}
                showDescription={false}
              />
            ))}
          </Rail>
        </Section>
      )}

      <Section width="content" size="compact" rule>
        <BackLink href={folder.href}>{backLabel}</BackLink>
      </Section>
    </PageShell>
  )
}
