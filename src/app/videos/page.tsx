// /videos — library home: greeting, continue-watching, folders bento, one rail per folder.
import { formatHebrewDate, trialRemainingText } from '@/lib/access'
import type { Metadata } from 'next'
import { ButtonLink, LockIcon, PageShell, Rail, Section, SectionHead } from '@/components/site'
import { FolderBento } from '@/components/library/FolderBento'
import { lessonsLabel } from '@/components/library/format'
import { LibraryLessonCard, toCardLesson, toCards, type CardLesson } from '@/components/library/LibraryLessonCard'
import { LibraryNotice } from '@/components/library/LibraryNotice'
import { SearchForm } from '@/components/library/SearchForm'
import { getViewer } from '@/components/library/viewer'
import '@/components/library/library.css'
import { allLessons, getLibrary, lessonHref } from '@/lib/folders'
import {
  getProgressForUser,
  progressRatio,
  remainingSeconds,
  summarisePractice,
  toProgressMap,
  type LessonProgress,
} from '@/lib/progress'

export const metadata: Metadata = { title: 'ספריית השיעורים' }

const RAIL_SIZE = 10
const CONTINUE_SIZE = 12
/** A lesson counts as "started" once this much of it was watched. */
const MIN_STARTED_SECONDS = 5

type ContinueItem = { lesson: CardLesson; ratio: number; remainingSeconds: number }

/** In-progress lessons, most recent first — fresh data from the library when it loaded, the stored copy otherwise. */
function continueItems(rows: LessonProgress[], lessons: Map<string, CardLesson> | null): ContinueItem[] {
  const items: ContinueItem[] = []
  for (const row of rows) {
    if (row.completed || row.positionSeconds < MIN_STARTED_SECONDS) continue
    let lesson = lessons?.get(row.vimeoId)
    if (!lesson && !lessons && row.title && row.folderName) {
      lesson = {
        id: row.vimeoId,
        href: lessonHref(row.folderName, row.vimeoId),
        title: row.title,
        description: '',
        duration: row.durationSeconds,
        thumbnail: row.thumbnailUrl,
        folderName: row.folderName,
        category: null,
      }
    }
    if (!lesson) continue // the lesson was removed from the library
    items.push({ lesson, ratio: progressRatio(row), remainingSeconds: remainingSeconds(row) })
    if (items.length === CONTINUE_SIZE) break
  }
  return items
}

export default async function VideosPage() {
  const [viewer, library] = await Promise.all([getViewer(), getLibrary()])
  const rows = viewer.userId ? await getProgressForUser(viewer.userId) : []
  const progress = toProgressMap(rows)
  const locked = !viewer.hasAccess

  const folders = library?.folders ?? []
  const lessonsById = library ? new Map<string, CardLesson>(allLessons(library).map((l) => [l.id, toCardLesson(l)])) : null
  const practice = summarisePractice(rows)
  // "Continue watching" links straight to lessons, so it is only built for a viewer with access.
  const resume = locked ? [] : continueItems(rows, lessonsById)
  const railFolders = folders.filter((f) => f.lessons.length > 0)

  return (
    <PageShell
      width="full"
      flush
      className="lib-shell"
      eyebrow="ספריית השיעורים"
      title={viewer.firstName ? `שלום, ${viewer.firstName}` : 'ברוכה הבאה'}
      lead="מה הגוף מבקש היום?"
      actions={<SearchForm />}
    >
      {locked && (
        <Section size="compact" label="מנוי">
          <div className="lib-access">
            {/* TODO(noa): confirm */}
            <p>
              <LockIcon />
              <span>
                {viewer.trialExpired
                  ? 'תקופת הניסיון שלך הסתיימה, ולא חויבת בדבר. אפשר לעיין בכל הספרייה, והצפייה בשיעורים נפתחת מחדש עם מנוי.'
                  : 'אפשר לעיין בכל הספרייה. הצפייה בשיעורים פתוחה למנויות.'}
              </span>
            </p>
            <ButtonLink href="/packages" size="sm" arrow>
              למסלולי המנוי
            </ButtonLink>
          </div>
        </Section>
      )}

      {viewer.trial && (
        <Section size="compact" label="תקופת ניסיון">
          <div className="lib-access">
            <p>
              <span>
                <strong>את בתקופת הניסיון — {trialRemainingText(viewer.trial.daysLeft)}.</strong> כל השיעורים פתוחים
                בפנייך עד {formatHebrewDate(viewer.trial.endsAt)}. בסיום הניסיון לא יתבצע שום חיוב; כדי להמשיך
                לתרגל בוחרים מנוי.
              </span>
            </p>
            <ButtonLink href="/packages" size="sm" variant="secondary" arrow>
              למסלולי המנוי
            </ButtonLink>
          </div>
        </Section>
      )}

      {(practice.thisWeek > 0 || practice.completed > 0) && (
        <div className="ng-wrap">
          <dl className="lib-journey" aria-label="התרגול שלך">
            {practice.thisWeek > 0 && (
              <div>
                <dt>
                  <span className="type-num" dir="ltr">
                    {practice.thisWeek}
                  </span>
                </dt>
                <dd>{practice.thisWeek === 1 ? 'שיעור תרגלת השבוע' : 'שיעורים תרגלת השבוע'}</dd>
              </div>
            )}
            {practice.completed > 0 && (
              <div>
                <dt>
                  <span className="type-num" dir="ltr">
                    {practice.completed}
                  </span>
                </dt>
                <dd>{practice.completed === 1 ? 'שיעור השלמת עד היום' : 'שיעורים השלמת עד היום'}</dd>
              </div>
            )}
          </dl>
        </div>
      )}

      {resume.length > 0 && (
        <Section tone="ink" width="full" size="compact" label="ממשיכה מאיפה שעצרת">
          <Rail title="ממשיכה מאיפה שעצרת" count={lessonsLabel(resume.length)} size="lg">
            {resume.map(({ lesson, ratio, remainingSeconds: left }, i) => (
              <LibraryLessonCard
                key={lesson.id}
                lesson={lesson}
                progress={{ ratio, completed: false, remainingSeconds: left }}
                showRemaining
                locked={locked}
                label={lesson.folderName}
                seed={i}
                sizes="(max-width: 700px) 82vw, 28rem"
                showDescription={false}
              />
            ))}
          </Rail>
        </Section>
      )}

      {!library ? (
        <Section size="compact">
          <LibraryNotice
            kind="error"
            title="הספרייה לא נטענה כרגע"
            action={
              <ButtonLink href="/videos" variant="secondary">
                לנסות שוב
              </ButtonLink>
            }
          >
            משהו השתבש בדרך אל השיעורים. זה בדרך כלל חולף תוך דקה — נסי לרענן.
          </LibraryNotice>
        </Section>
      ) : folders.length === 0 ? (
        <Section size="compact">
          <LibraryNotice title="השיעורים בדרך">עוד אין שיעורים בספרייה. שווה לחזור בקרוב.</LibraryNotice>
        </Section>
      ) : (
        <>
          <Section size="compact" labelledBy="lib-folders">
            <SectionHead num="01" label="לפי סוג שיעור" title="סוגי השיעורים" id="lib-folders" reveal={false} />
            <FolderBento
              folders={folders.map((f) => ({
                name: f.name,
                href: f.href,
                subtitle: f.subtitle,
                imageUrl: f.cover?.src ?? null,
                imagePosition: f.cover?.position,
                lessonCount: f.lessons.length || f.totalVideoCount,
                topics: f.subfolders.map((s) => s.name),
              }))}
            />
          </Section>

          {railFolders.length > 0 && (
            <Section tone="paper" width="full" size="compact" label="חדש בכל סוג שיעור">
              <div className="ng-wrap lib-rails-head">
                <SectionHead num="02" label="חדש בכל סוג שיעור" reveal={false} />
              </div>
              {railFolders.map((folder) => (
                <Rail
                  key={folder.href}
                  title={folder.name}
                  count={lessonsLabel(folder.lessons.length)}
                  href={folder.href}
                  hrefLabel="לכל השיעורים"
                >
                  {toCards(folder.lessons.slice(0, RAIL_SIZE), locked).map((lesson, i) => (
                    <LibraryLessonCard
                      key={lesson.id}
                      lesson={lesson}
                      progress={progress[lesson.id]}
                      locked={locked}
                      label={lesson.category}
                      seed={i}
                      showDescription={false}
                    />
                  ))}
                </Rail>
              ))}
            </Section>
          )}

          {library.partial && (
            <Section size="compact">
              <LibraryNotice kind="error" title="חלק מהשיעורים לא נטענו" titleAs="p">
                ייתכן שחסרים כאן שיעורים. נסי לרענן בעוד רגע.
              </LibraryNotice>
            </Section>
          )}
        </>
      )}
    </PageShell>
  )
}
