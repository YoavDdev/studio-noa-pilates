'use client'

import { useId, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { Button, Card, CheckIcon, Chip, Field, Placeholder, type PlaceholderTone } from '@/components/site'
import { PREVIEW_SECONDS, defaultPreviewStart, formatTimecode, parseTimecode } from '@/lib/folder-preview'
import { createClient } from '@/lib/supabase/client'
import { ConfirmDialog, adminRequest } from './Modal'

export type FolderRow = {
  name: string
  lessons: number
  subfolders: string[]
  /** Saved subtitle ('' = none saved) */
  subtitle: string
  /** What the site shows while no subtitle is saved */
  fallbackSubtitle: string
  imageUrl: string | null
  visible: boolean
  /** The folder's lessons, newest first (empty for a hidden folder or when Vimeo is unreachable) */
  lessonOptions: { id: string; title: string; duration: number }[]
  /** Lesson picked for the homepage preview; null = the newest lesson */
  previewVideoId: string | null
  /** Second the preview starts at; null = automatic */
  previewStart: number | null
  previewEnabled: boolean
}

type Setting = {
  folder_name: string
  subtitle: string | null
  image_url: string | null
  is_visible: boolean | null
  preview_video_id: string | null
  preview_start: number | null
  preview_enabled: boolean | null
}
type Notice = { kind: 'ok' | 'error' | 'busy'; text: string }

const BUCKET = 'folder-images'
const MAX_IMAGE_BYTES = 8 * 1024 * 1024
const IMAGE_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
const TONES: PlaceholderTone[] = ['sand', 'linen', 'wood']

/** Stable, URL-safe storage key for a (Hebrew) folder name. Same scheme as before the redesign. */
function folderKey(name: string) {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = (hash << 5) - hash + name.charCodeAt(i)
    hash |= 0
  }
  return Math.abs(hash).toString(36)
}

/** Storage path inside the bucket for one of our public image URLs. */
function storagePath(url: string | null) {
  if (!url) return null
  const marker = `/object/public/${BUCKET}/`
  const at = url.indexOf(marker)
  if (at === -1) return null
  return decodeURIComponent(url.slice(at + marker.length).split('?')[0])
}

function message(error: unknown) {
  return error instanceof Error ? error.message : 'משהו השתבש. נסי שוב'
}

function NoticeLine({ notice }: { notice: Notice | null }) {
  return (
    <p
      role={notice?.kind === 'error' ? 'alert' : 'status'}
      className={`flex min-h-6 items-center gap-2 text-sm ${
        notice?.kind === 'error' ? 'text-danger' : notice?.kind === 'ok' ? 'text-success' : 'text-muted'
      }`}
    >
      {notice?.kind === 'ok' && <CheckIcon />}
      {notice?.text}
    </p>
  )
}

/** Subtitle of a folder or of a category inside it: input + save, with its own feedback. */
function SubtitleForm({
  folderName,
  label,
  saved,
  fallback,
  onSaved,
}: {
  folderName: string
  label: string
  saved: string
  fallback?: string
  onSaved: (subtitle: string) => void
}) {
  const [draft, setDraft] = useState(saved)
  const [notice, setNotice] = useState<Notice | null>(null)
  const busy = notice?.kind === 'busy'
  const changed = draft.trim() !== saved.trim()

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setNotice({ kind: 'busy', text: 'שומרת…' })
    try {
      const data = await adminRequest<{ setting: Setting }>('/api/admin/folder-settings', 'POST', {
        folder_name: folderName,
        subtitle: draft.trim(),
      })
      const subtitle = data.setting.subtitle ?? ''
      setDraft(subtitle)
      onSaved(subtitle)
      setNotice({ kind: 'ok', text: 'התיאור נשמר' })
    } catch (error) {
      setNotice({ kind: 'error', text: message(error) })
    }
  }

  return (
    <form onSubmit={save} className="grid gap-2">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <Field
          className="flex-1"
          label={label}
          value={draft}
          maxLength={300}
          placeholder={fallback || undefined}
          onChange={(e) => {
            setDraft(e.target.value)
            if (notice) setNotice(null)
          }}
        />
        <Button type="submit" variant={changed ? 'primary' : 'secondary'} disabled={!changed || busy}>
          {busy ? 'שומרת…' : 'שמירה'}
        </Button>
      </div>
      {notice ? (
        <NoticeLine notice={notice} />
      ) : (
        <p className="min-h-6 text-sm text-muted">{fallback && !draft.trim() ? 'כשהשדה ריק, באתר מוצג התיאור שבאפור.' : ''}</p>
      )}
    </form>
  )
}

/** Homepage preview: on/off, which lesson plays, and from which second. */
function PreviewForm({ folder, onChange }: { folder: FolderRow; onChange: (patch: Partial<FolderRow>) => void }) {
  const savedStart = folder.previewStart === null ? '' : formatTimecode(folder.previewStart)
  const [videoId, setVideoId] = useState(folder.previewVideoId ?? '')
  const [start, setStart] = useState(savedStart)
  const [enabled, setEnabled] = useState(folder.previewEnabled)
  const [notice, setNotice] = useState<Notice | null>(null)
  const busy = notice?.kind === 'busy'

  const options = folder.lessonOptions
  // A lesson that was picked and has since left the folder: the site already plays the newest one instead.
  const missing = !!folder.previewVideoId && !options.some((o) => o.id === folder.previewVideoId)
  const lesson = options.find((o) => o.id === videoId) ?? options[0]
  const seconds = parseTimecode(start)
  const invalid = Number.isNaN(seconds)
  const tooLate = !invalid && seconds !== null && !!lesson && lesson.duration > 0 && seconds > lesson.duration - PREVIEW_SECONDS
  const changed =
    videoId !== (missing ? '' : (folder.previewVideoId ?? '')) || start.trim() !== savedStart || enabled !== folder.previewEnabled || missing

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (invalid || tooLate) return
    setNotice({ kind: 'busy', text: 'שומרת…' })
    try {
      const data = await adminRequest<{ setting: Setting }>('/api/admin/folder-settings', 'POST', {
        folder_name: folder.name,
        preview_video_id: videoId || null,
        preview_start: seconds,
        preview_enabled: enabled,
      })
      const s = data.setting
      onChange({ previewVideoId: s.preview_video_id, previewStart: s.preview_start, previewEnabled: s.preview_enabled !== false })
      setVideoId(s.preview_video_id ?? '')
      setStart(s.preview_start === null ? '' : formatTimecode(s.preview_start))
      setNotice({ kind: 'ok', text: 'התצוגה נשמרה. בדף הבית היא מתעדכנת מיד' })
    } catch (error) {
      setNotice({ kind: 'error', text: message(error) })
    }
  }

  const touch = () => notice && setNotice(null)

  return (
    <form onSubmit={save} className="grid gap-4 border-t border-line pt-5">
      <label className="flex min-h-11 cursor-pointer items-center gap-4">
        <input
          type="checkbox"
          role="switch"
          className="adm-switch"
          checked={enabled}
          disabled={busy}
          onChange={(e) => {
            setEnabled(e.target.checked)
            touch()
          }}
        />
        <span>
          <span className="block font-medium">תצוגה מתנגנת בדף הבית</span>
          <span className="block text-sm text-ink-soft">
            כשהתיקייה מוצגת בדף הבית, התמונה מתנגנת בשקט {PREVIEW_SECONDS} שניות ואז חוזרת לתמונה.
          </span>
        </span>
      </label>

      {options.length === 0 ? (
        <p className="text-sm text-ink-soft">
          {folder.visible ? 'אין עדיין שיעורים בתיקייה. כשתעלי שיעור, התצוגה תתחיל ממנו לבד.' : 'התיקייה מוסתרת, ולכן אין לה תצוגה בדף הבית.'}
        </p>
      ) : (
        enabled && (
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_9rem]">
            <Field
              as="select"
              label="מאיזה שיעור"
              value={videoId}
              onChange={(e) => {
                setVideoId(e.target.value)
                setStart('')
                touch()
              }}
              hint={missing ? 'השיעור שנבחר כבר לא בתיקייה, ולכן מתנגן החדש ביותר.' : 'בלי תמונה שהעלית, תמונת השער היא של השיעור שבחרת.'}
            >
              <option value="">החדש ביותר (אוטומטי)</option>
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.title}
                </option>
              ))}
            </Field>
            <Field
              label="מתחילה בדקה"
              dir="ltr"
              inputMode="numeric"
              value={start}
              placeholder={lesson ? formatTimecode(defaultPreviewStart(lesson.duration)) : '0:30'}
              error={invalid ? 'כתבי זמן, למשל 1:30' : tooLate ? `השיעור נגמר ב־${formatTimecode(lesson.duration)}` : undefined}
              hint="ריק = אוטומטי"
              onChange={(e) => {
                setStart(e.target.value)
                touch()
              }}
            />
          </div>
        )
      )}

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" variant={changed ? 'primary' : 'secondary'} disabled={!changed || busy || invalid || tooLate}>
          {busy ? 'שומרת…' : 'שמירת התצוגה'}
        </Button>
        <NoticeLine notice={notice} />
      </div>
    </form>
  )
}

function FolderCard({
  folder,
  index,
  total,
  subSubtitles,
  ordering,
  onMove,
  onChange,
  onSubSaved,
}: {
  folder: FolderRow
  index: number
  total: number
  subSubtitles: Record<string, string>
  ordering: boolean
  onMove: (direction: -1 | 1) => void
  onChange: (patch: Partial<FolderRow>) => void
  onSubSaved: (name: string, subtitle: string) => void
}) {
  const headingId = useId()
  const fileRef = useRef<HTMLInputElement>(null)
  const [imageNotice, setImageNotice] = useState<Notice | null>(null)
  const [visibleNotice, setVisibleNotice] = useState<Notice | null>(null)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const imageBusy = imageNotice?.kind === 'busy'
  const visibleBusy = visibleNotice?.kind === 'busy'

  const saveImage = async (image_url: string | null) => {
    const data = await adminRequest<{ setting: Setting }>('/api/admin/folder-settings', 'POST', {
      folder_name: folder.name,
      image_url,
    })
    onChange({ imageUrl: data.setting.image_url })
  }

  const upload = async (file: File) => {
    const ext = IMAGE_TYPES[file.type]
    if (!ext) {
      setImageNotice({ kind: 'error', text: 'אפשר להעלות תמונה מסוג JPG, PNG או WebP' })
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setImageNotice({ kind: 'error', text: 'התמונה גדולה מדי (עד 8MB). נסי תמונה קטנה יותר' })
      return
    }
    setImageNotice({ kind: 'busy', text: 'מעלה את התמונה…' })
    const hadImage = !!folder.imageUrl
    try {
      const storage = createClient().storage.from(BUCKET)
      const path = `folders/${folderKey(folder.name)}.${ext}`
      const { error } = await storage.upload(path, file, { upsert: true, contentType: file.type })
      if (error) throw new Error('ההעלאה נכשלה. נסי שוב')
      // The path is reused on replace, so a version stamp keeps browsers from showing the old photo.
      const url = `${storage.getPublicUrl(path).data.publicUrl}?v=${Date.now()}`
      const previousPath = storagePath(folder.imageUrl)
      await saveImage(url)
      if (previousPath && previousPath !== path) void storage.remove([previousPath])
      setImageNotice({ kind: 'ok', text: hadImage ? 'התמונה הוחלפה' : 'התמונה נשמרה' })
    } catch (error) {
      setImageNotice({ kind: 'error', text: message(error) })
    }
  }

  const removeImage = async () => {
    setImageNotice({ kind: 'busy', text: 'מסירה את התמונה…' })
    const previousPath = storagePath(folder.imageUrl)
    try {
      await saveImage(null)
      if (previousPath) void createClient().storage.from(BUCKET).remove([previousPath])
      setImageNotice({ kind: 'ok', text: 'התמונה הוסרה' })
    } catch (error) {
      setImageNotice({ kind: 'error', text: message(error) })
    } finally {
      setConfirmRemove(false)
    }
  }

  const toggleVisible = async (next: boolean) => {
    onChange({ visible: next }) // optimistic — rolled back below if the save fails
    setVisibleNotice({ kind: 'busy', text: 'שומרת…' })
    try {
      await adminRequest('/api/admin/folder-settings', 'POST', { folder_name: folder.name, is_visible: next })
      setVisibleNotice({ kind: 'ok', text: next ? 'התיקייה מוצגת באתר' : 'התיקייה מוסתרת מהאתר' })
    } catch (error) {
      onChange({ visible: !next })
      setVisibleNotice({ kind: 'error', text: message(error) })
    }
  }

  return (
    <Card as="li" tone="chalk" pad="md" labelledBy={headingId}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 border-b border-line pb-5">
        <div className="min-w-0">
          <h2 id={headingId} className="type-h3 break-words">
            {folder.name}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {folder.lessons === 1 ? 'שיעור אחד' : `${folder.lessons} שיעורים`}
            {folder.subfolders.length > 0 && ` · ${folder.subfolders.length} קטגוריות`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!folder.visible && (
            <Chip size="sm" tone="paper">
              מוסתרת
            </Chip>
          )}
          <span className="text-sm text-muted" aria-hidden="true">
            <span dir="ltr">
              {index + 1}/{total}
            </span>
          </span>
          <button
            type="button"
            className="adm-iconbtn"
            disabled={index === 0 || ordering}
            onClick={() => onMove(-1)}
            aria-label={`הזזת ״${folder.name}״ למעלה`}
          >
            <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" aria-hidden="true">
              <path d="M2.5 10 8 4.5 13.5 10" strokeWidth="1.25" />
            </svg>
          </button>
          <button
            type="button"
            className="adm-iconbtn"
            disabled={index === total - 1 || ordering}
            onClick={() => onMove(1)}
            aria-label={`הזזת ״${folder.name}״ למטה`}
          >
            <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" aria-hidden="true">
              <path d="M2.5 6 8 11.5 13.5 6" strokeWidth="1.25" />
            </svg>
          </button>
        </div>
      </div>

      <div className="grid gap-x-8 gap-y-6 pt-6 md:grid-cols-[12rem_minmax(0,1fr)]">
        <div className="grid content-start gap-3">
          <div className="w-40 md:w-full">
            <Placeholder
              label={`תמונת שער — ${folder.name}`}
              ratio="4/5"
              src={folder.imageUrl}
              alt={`תמונת השער של ${folder.name}`}
              tone={TONES[index % TONES.length]}
              seed={index}
              sizes="12rem"
            />
          </div>
          {!folder.imageUrl && (
            <p className="text-sm leading-relaxed text-ink-soft">עדיין אין תמונה. הכי יפה: תמונה לאורך, ביחס <span dir="ltr">4:5</span>.</p>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void upload(file)
            }}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant={folder.imageUrl ? 'secondary' : 'primary'}
              size="sm"
              disabled={imageBusy}
              onClick={() => fileRef.current?.click()}
            >
              {imageBusy ? 'רגע…' : folder.imageUrl ? 'החלפת תמונה' : 'העלאת תמונה'}
              <span className="sr-only"> — {folder.name}</span>
            </Button>
            {folder.imageUrl && (
              <Button variant="secondary" size="sm" className="adm-danger" disabled={imageBusy} onClick={() => setConfirmRemove(true)}>
                הסרה<span className="sr-only"> של תמונת {folder.name}</span>
              </Button>
            )}
          </div>
          <NoticeLine notice={imageNotice} />
        </div>

        <div className="grid content-start gap-6">
          <SubtitleForm
            folderName={folder.name}
            label="תיאור קצר"
            saved={folder.subtitle}
            fallback={folder.fallbackSubtitle}
            onSaved={(subtitle) => onChange({ subtitle })}
          />

          <div className="grid gap-2 border-t border-line pt-5">
            <label className="flex min-h-11 cursor-pointer items-center gap-4">
              <input
                type="checkbox"
                role="switch"
                className="adm-switch"
                checked={folder.visible}
                disabled={visibleBusy}
                onChange={(e) => void toggleVisible(e.target.checked)}
              />
              <span>
                <span className="block font-medium">מוצגת באתר</span>
                <span className="block text-sm text-ink-soft">כשכבוי, התיקייה מוסתרת מהמשתמשות. שום דבר לא נמחק.</span>
              </span>
            </label>
            <NoticeLine notice={visibleNotice} />
          </div>

          <PreviewForm folder={folder} onChange={onChange} />

          {folder.subfolders.length > 0 && (
            <details className="border-t border-line pt-3">
              <summary className="flex min-h-11 cursor-pointer items-center font-medium">
                קטגוריות בתוך התיקייה ({folder.subfolders.length})
              </summary>
              <ul className="grid gap-5 pb-2 pt-4">
                {folder.subfolders.map((sub) => (
                  <li key={sub}>
                    <SubtitleForm
                      folderName={sub}
                      label={`תיאור — ${sub}`}
                      saved={subSubtitles[sub] ?? ''}
                      onSaved={(subtitle) => onSubSaved(sub, subtitle)}
                    />
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmRemove}
        title="להסיר את התמונה?"
        confirmLabel="כן, להסיר"
        busyLabel="מסירה…"
        danger
        busy={imageBusy}
        onConfirm={removeImage}
        onCancel={() => setConfirmRemove(false)}
      >
        התמונה של ״{folder.name}״ תימחק, ובאתר יוצג במקומה המסגרת המעוצבת עד שתעלי תמונה חדשה.
      </ConfirmDialog>
    </Card>
  )
}

export function FoldersManager({
  initialFolders,
  initialSubSubtitles,
}: {
  initialFolders: FolderRow[]
  initialSubSubtitles: Record<string, string>
}) {
  const [folders, setFolders] = useState(initialFolders)
  const [subSubtitles, setSubSubtitles] = useState(initialSubSubtitles)
  const [ordering, setOrdering] = useState(false)

  const patch = (name: string, change: Partial<FolderRow>) =>
    setFolders((prev) => prev.map((f) => (f.name === name ? { ...f, ...change } : f)))

  const move = async (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= folders.length || ordering) return
    const before = folders.map((f) => f.name)
    const after = [...before]
    ;[after[index], after[target]] = [after[target], after[index]]
    const reorder = (names: string[]) =>
      setFolders((prev) => names.map((name) => prev.find((f) => f.name === name)).filter((f): f is FolderRow => !!f))

    reorder(after) // optimistic — rolled back below if the save fails
    setOrdering(true)
    try {
      await adminRequest('/api/admin/folder-settings/order', 'POST', { names: after })
      toast.success('הסדר נשמר', { id: 'folder-order' })
    } catch (error) {
      reorder(before)
      toast.error(`הסדר לא נשמר. ${message(error)}`, { id: 'folder-order' })
    } finally {
      setOrdering(false)
    }
  }

  if (folders.length === 0) {
    return (
      <div className="border-t border-ink py-12">
        <p className="type-h4">עדיין אין תיקיות</p>
        <p className="mt-2 text-ink-soft">תיקיות שתיצרי ב־Vimeo יופיעו כאן אוטומטית.</p>
      </div>
    )
  }

  return (
    <>
      <p className="mb-6 text-sm text-ink-soft">הסדר כאן הוא הסדר באתר. החצים מזיזים תיקייה למעלה או למטה.</p>
      <ul className="grid gap-6">
        {folders.map((folder, index) => (
          <FolderCard
            key={folder.name}
            folder={folder}
            index={index}
            total={folders.length}
            subSubtitles={subSubtitles}
            ordering={ordering}
            onMove={(direction) => void move(index, direction)}
            onChange={(change) => patch(folder.name, change)}
            onSubSaved={(name, subtitle) => setSubSubtitles((prev) => ({ ...prev, [name]: subtitle }))}
          />
        ))}
      </ul>
    </>
  )
}
