'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Button, CheckIcon } from '@/components/site'
import { BackLink } from './BackLink'
import { formatClock } from './format'

const SAVE_EVERY_MS = 15_000
/** Watching this share of a lesson marks it completed. */
const COMPLETE_AT = 0.9
/** Don't bother resuming from the first seconds. */
const MIN_RESUME_SECONDS = 5

type SaveOptions = { completed?: boolean; keepalive?: boolean }

/**
 * The player stage of a lesson page (rendered only for viewers with access).
 * · resumes from the saved position
 * · saves the position every ~15s while playing, on pause, and when the tab is hidden / the page is left
 * · marks the lesson completed at ≥ 90% or when it ends; the button toggles it by hand
 */
export function LessonPlayer({
  vimeoId,
  title,
  backHref,
  backLabel,
  durationSeconds,
  initialPosition = 0,
  initialCompleted = false,
}: {
  vimeoId: string
  title: string
  backHref: string
  backLabel: string
  /** Lesson length from the library (used until the player reports its own) */
  durationSeconds: number
  initialPosition?: number
  initialCompleted?: boolean
}) {
  const mount = useRef<HTMLDivElement>(null)
  const position = useRef(initialPosition)
  const duration = useRef(durationSeconds)
  const lastSaved = useRef(initialPosition)
  const watched = useRef(false)
  const playing = useRef(false)
  const completedRef = useRef(initialCompleted)
  /** Set once the viewer un-marks the lesson by hand: stop auto-completing in this visit. */
  const autoCompleteOff = useRef(false)

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [completed, setCompleted] = useState(initialCompleted)
  const [saveFailed, setSaveFailed] = useState(false)

  const resumeFrom =
    !initialCompleted &&
    initialPosition >= MIN_RESUME_SECONDS &&
    (durationSeconds <= 0 || initialPosition < durationSeconds * COMPLETE_AT)
      ? initialPosition
      : 0

  const save = useCallback(
    ({ completed: flag, keepalive = false }: SaveOptions = {}) => {
      lastSaved.current = position.current
      const body = JSON.stringify({
        vimeoId,
        positionSeconds: Math.max(0, Math.floor(position.current)),
        durationSeconds: Math.max(0, Math.floor(duration.current)),
        ...(flag === undefined ? {} : { completed: flag }),
      })
      fetch('/api/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive,
      })
        .then((res) => setSaveFailed(!res.ok))
        .catch(() => setSaveFailed(true))
    },
    [vimeoId],
  )

  const markCompleted = useCallback(
    (flag: boolean) => {
      completedRef.current = flag
      setCompleted(flag)
      save({ completed: flag })
    },
    [save],
  )

  useEffect(() => {
    const el = mount.current
    if (!el) return
    let cancelled = false
    let player: import('@vimeo/player').default | null = null

    const saveIfMoved = (keepalive = false) => {
      if (watched.current && Math.abs(position.current - lastSaved.current) >= 1) save({ keepalive })
    }

    import('@vimeo/player')
      .then(({ default: Player }) => {
        if (cancelled) return
        player = new Player(el, {
          id: Number(vimeoId),
          title: false,
          byline: false,
          portrait: false,
          dnt: true,
        })

        player.on('loaded', () => {
          if (cancelled || !player) return
          setStatus('ready')
          if (resumeFrom > 0) player.setCurrentTime(resumeFrom).catch(() => {})
        })
        player.on('error', () => {
          if (!cancelled) setStatus((prev) => (prev === 'ready' ? prev : 'error'))
        })
        player.on('play', () => {
          watched.current = true
          playing.current = true
        })
        player.on('timeupdate', (data) => {
          position.current = data.seconds
          if (data.duration > 0) duration.current = data.duration
          if (!completedRef.current && !autoCompleteOff.current && watched.current && data.percent >= COMPLETE_AT) {
            markCompleted(true)
          }
        })
        player.on('pause', () => {
          playing.current = false
          saveIfMoved()
        })
        player.on('ended', () => {
          playing.current = false
          if (completedRef.current) saveIfMoved()
          else markCompleted(true)
        })
        player.ready().catch(() => {
          if (!cancelled) setStatus('error')
        })
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })

    const timer = window.setInterval(() => {
      if (playing.current) saveIfMoved()
    }, SAVE_EVERY_MS)
    const onHidden = () => {
      if (document.visibilityState === 'hidden') saveIfMoved(true)
    }
    const onPageHide = () => saveIfMoved(true)
    document.addEventListener('visibilitychange', onHidden)
    window.addEventListener('pagehide', onPageHide)

    return () => {
      cancelled = true
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onHidden)
      window.removeEventListener('pagehide', onPageHide)
      saveIfMoved(true)
      player?.destroy().catch(() => {})
    }
  }, [vimeoId, resumeFrom, save, markCompleted])

  const toggleCompleted = () => {
    const next = !completed
    if (!next) autoCompleteOff.current = true
    markCompleted(next)
  }

  return (
    <section className="lib-stage on-dark" aria-label={`נגן השיעור: ${title}`}>
      <div className="ng-wrap lib-stage-inner">
        <div className="lib-player" data-status={status}>
          <div ref={mount} className="lib-player-frame" />
          {status === 'loading' && (
            <p className="lib-player-note" role="status">
              השיעור נטען…
            </p>
          )}
          {status === 'error' && (
            <p className="lib-player-note" role="alert">
              לא הצלחנו לטעון את הנגן. רענני את העמוד, ואם זה חוזר — כתבי לנו.
            </p>
          )}
        </div>

        <div className="lib-stage-bar">
          <BackLink href={backHref} dark>
            {backLabel}
          </BackLink>
          <div className="lib-stage-tools">
            <p className="lib-stage-status" aria-live="polite">
              {saveFailed ? (
                'ההתקדמות לא נשמרה כרגע'
              ) : resumeFrom > 0 && status !== 'error' ? (
                <>
                  ממשיכה מ־<span dir="ltr">{formatClock(resumeFrom)}</span>
                </>
              ) : null}
            </p>
            <Button
              tone="dark"
              variant={completed ? 'primary' : 'secondary'}
              size="sm"
              aria-pressed={completed}
              onClick={toggleCompleted}
              className="lib-complete"
            >
              {completed ? (
                <>
                  <CheckIcon size={14} /> הושלם
                </>
              ) : (
                'סמני כהושלם'
              )}
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}
