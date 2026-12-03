'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Button, CheckIcon, Chevron, CloseIcon, PlayIcon, formatLessonDuration } from '@/components/site'
import { BackLink } from './BackLink'
import { formatClock } from './format'

const SAVE_EVERY_MS = 15_000
/** Watching this share of a lesson marks it completed. */
const COMPLETE_AT = 0.9
/** Don't bother resuming from the first seconds. */
const MIN_RESUME_SECONDS = 5
/** Seconds before the next lesson starts by itself. */
const NEXT_COUNTDOWN = 10
const SEEK_STEP = 10
/** If Vimeo has not reported "play" by then, reveal its own controls so the viewer can tap them. */
const START_FALLBACK_MS = 2500
/** How long a requested start waits for a player that has not become ready. */
const READY_FALLBACK_MS = 6000
/** The picture quality the viewer last chose by hand (Vimeo's own memory is off: the player runs with dnt). */
const QUALITY_KEY = 'ng-player-quality'
const readQuality = (): string | null => {
  try {
    const value = window.localStorage.getItem(QUALITY_KEY)
    return value && /^[0-9a-zA-Z]{2,8}$/.test(value) ? value : null
  } catch {
    return null
  }
}
const storeQuality = (quality: string) => {
  try {
    if (!quality || quality === 'auto') window.localStorage.removeItem(QUALITY_KEY)
    else window.localStorage.setItem(QUALITY_KEY, quality)
  } catch {
    // private window / blocked storage: the choice simply lasts for this lesson only
  }
}

/** Vimeo player accent — the brand gold (graphics only). */
const PLAYER_COLOR = 'c9a871'

type SaveOptions = { completed?: boolean; keepalive?: boolean }
type VimeoPlayer = import('@vimeo/player').default

export type PlayerNeighbour = {
  href: string
  title: string
  thumbnail?: string | null
  /** Seconds */
  duration?: number
}

/**
 * The stage of a lesson page (rendered only for viewers with access).
 *
 * · Poster first: the lesson's still, title and length with one large play
 *   control (or "continue from 12:40 / from the start" when there is a saved
 *   position). The Vimeo player loads behind it, so there is never a black box
 *   and the frame keeps the video's own shape (16:9, vertical, …).
 * · Saves the position every ~15s while playing, on pause, and when the tab is
 *   hidden / the page is left. Marks the lesson completed at ≥ 90% or when it
 *   ends; the button toggles it by hand.
 * · When the lesson ends: a cancellable countdown to the next lesson.
 * · Keyboard (when focus is on the page, not inside the Vimeo frame or a
 *   field): Space/K play·pause, ←/→ or J/L ∓10s, F fullscreen, M mute,
 *   Shift+N next lesson. Inside the frame Vimeo's own shortcuts apply.
 * · A small dock appears at the bottom while the lesson plays out of view.
 */
export function LessonPlayer({
  vimeoId,
  title,
  label,
  poster,
  width,
  height,
  backHref,
  backLabel,
  durationSeconds,
  initialPosition = 0,
  initialCompleted = false,
  autoStart = false,
  prev = null,
  next = null,
}: {
  vimeoId: string
  title: string
  /** Folder / subfolder line above the title on the poster */
  label?: string
  /** Large still of the lesson (i.vimeocdn.com) */
  poster?: string | null
  /** Pixel size of the video — decides the shape of the frame */
  width?: number
  height?: number
  backHref: string
  backLabel: string
  /** Lesson length from the library (used until the player reports its own) */
  durationSeconds: number
  initialPosition?: number
  initialCompleted?: boolean
  /** Start playing as soon as the player is ready (arriving from "next lesson") */
  autoStart?: boolean
  prev?: PlayerNeighbour | null
  next?: PlayerNeighbour | null
}) {
  const router = useRouter()
  const mount = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const dock = useRef<HTMLDivElement>(null)
  const playerRef = useRef<VimeoPlayer | null>(null)
  const position = useRef(initialPosition)
  const duration = useRef(durationSeconds)
  const lastSaved = useRef(initialPosition)
  const watched = useRef(false)
  const playingRef = useRef(false)
  const completedRef = useRef(initialCompleted)
  /** Set once the viewer un-marks the lesson by hand: stop auto-completing in this visit. */
  const autoCompleteOff = useRef(false)
  /** A start requested before the player was ready: the second to start from. */
  const pendingStart = useRef<number | null>(null)
  const startTimer = useRef<number | null>(null)
  /** Where playback should be once it actually starts (a seek sent before the first play can be dropped). */
  const seekOnPlay = useRef<number | null>(null)

  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  /** poster → (starting) → live. `live` means the Vimeo frame is showing. */
  const [phase, setPhase] = useState<'poster' | 'starting' | 'live'>('poster')
  const [playing, setPlaying] = useState(false)
  const [completed, setCompleted] = useState(initialCompleted)
  const [saveFailed, setSaveFailed] = useState(false)
  const [countdown, setCountdown] = useState<number | null>(null)
  const [outOfView, setOutOfView] = useState(false)
  /** Our own "fill the screen" mode, for browsers without real fullscreen (iPhone). */
  const [filled, setFilled] = useState(false)

  const resumeFrom =
    !initialCompleted &&
    initialPosition >= MIN_RESUME_SECONDS &&
    (durationSeconds <= 0 || initialPosition < durationSeconds * COMPLETE_AT)
      ? initialPosition
      : 0

  const ratio = width && height && width > 0 && height > 0 ? Math.min(21 / 9, Math.max(9 / 16, width / height)) : 16 / 9
  const vertical = ratio < 1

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

  const clearStartTimer = () => {
    if (startTimer.current !== null) window.clearTimeout(startTimer.current)
    startTimer.current = null
  }

  /** Begin playback from `from` seconds (called from a click / key press, or on autoStart). */
  const begin = useCallback((from: number, { quiet = false }: { quiet?: boolean } = {}) => {
    const player = playerRef.current
    if (!player) {
      // Not ready yet: start as soon as it is. If it never reports ready (a
      // video whose Vimeo privacy settings refuse this site, a blocked
      // network), show the frame as it is — Vimeo's own message is more
      // useful than an endless "loading".
      pendingStart.current = from
      setPhase('starting')
      clearStartTimer()
      startTimer.current = window.setTimeout(() => setPhase('live'), READY_FALLBACK_MS)
      return
    }
    pendingStart.current = null
    setCountdown(null)
    setPhase((prev) => (prev === 'live' ? prev : 'starting'))
    // Lessons start with sound. Vimeo remembers "muted" across its players, and the silent previews
    // elsewhere on the site leave it that way.
    player.setMuted(false).catch(() => {})
    player
      .getVolume()
      .then((volume) => (volume === 0 ? player.setVolume(1) : undefined))
      .catch(() => {})
    // Place the playhead, but never wait for it: before the first play Vimeo may not answer a seek
    // at all, and a start that waits for it never starts. The 'play' handler re-applies it.
    seekOnPlay.current = from > 0 ? from : null
    if (from > 0) player.setCurrentTime(from).catch(() => {})
    player
      .play()
      .catch(() => {
        // The browser refused to start playback from here (autoplay policy).
        // Quiet start (arriving from "next lesson"): stay on the poster.
        // Otherwise show the Vimeo frame — its own play button always works.
        clearStartTimer()
        setPhase(quiet ? 'poster' : 'live')
      })
    clearStartTimer()
    if (!quiet) startTimer.current = window.setTimeout(() => setPhase('live'), START_FALLBACK_MS)
  }, [])

  // ── Player lifecycle ──────────────────────────────────────────────
  useEffect(() => {
    const host = mount.current
    if (!host) return
    // A fresh element per run: the SDK keeps one player per element, and in
    // development React mounts effects twice — sharing the element would hand
    // the second run a player that is already being destroyed.
    const el = document.createElement('div')
    el.className = 'lib-player-embed'
    host.appendChild(el)
    let cancelled = false
    let player: VimeoPlayer | null = null

    const onReady = () => {
      if (cancelled || !player || playerRef.current === player) return
      playerRef.current = player
      setReady(true)
      const iframe = el.querySelector('iframe')
      if (iframe) {
        iframe.setAttribute('title', `נגן וידאו: ${title}`)
        // Behind the poster the frame must not take focus or clicks.
        iframe.setAttribute('tabindex', '-1')
      }
      // A quality she picked on an earlier lesson stays her choice. A lesson that has no such
      // rendition (or an account without the feature) refuses it, and the player stays on automatic.
      const quality = readQuality()
      if (quality) player.setQuality(quality as Parameters<VimeoPlayer['setQuality']>[0]).catch(() => {})
      // Only choices made from here on are remembered (not the one just restored).
      player.on('qualitychange', (data: { quality?: string }) => storeQuality(data?.quality ?? ''))
      if (pendingStart.current !== null) begin(pendingStart.current)
      else if (autoStart) begin(0, { quiet: true })
    }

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
          vimeo_logo: false,
          dnt: true,
          color: PLAYER_COLOR,
          playsinline: true,
          pip: true,
          keyboard: true,
          // The frame is sized by our CSS (it already has the video's shape).
          responsive: false,
        })

        player.on('loaded', onReady)
        // Lessons never open with subtitles on (Vimeo turns its automatic captions on by itself for
        // some viewers). The CC button stays, so anyone who wants them can switch them on.
        player.disableTextTrack().catch(() => {})
        player.on('error', () => {
          if (!cancelled && !playerRef.current) setFailed(true)
        })
        player.on('play', () => {
          const target = seekOnPlay.current
          seekOnPlay.current = null
          if (target !== null) {
            player
              ?.getCurrentTime()
              .then((now) => (Math.abs(now - target) > 2 ? player?.setCurrentTime(target) : undefined))
              .catch(() => {})
          }
          watched.current = true
          playingRef.current = true
          setPlaying(true)
          setCountdown(null)
          clearStartTimer()
          setPhase('live')
        })
        player.on('timeupdate', (data) => {
          position.current = data.seconds
          if (data.duration > 0) duration.current = data.duration
          dock.current?.style.setProperty('--p', String(data.percent))
          if (!completedRef.current && !autoCompleteOff.current && watched.current && data.percent >= COMPLETE_AT) {
            markCompleted(true)
          }
        })
        player.on('pause', () => {
          playingRef.current = false
          setPlaying(false)
          saveIfMoved()
        })
        player.on('ended', () => {
          playingRef.current = false
          setPlaying(false)
          if (completedRef.current) saveIfMoved()
          else if (!autoCompleteOff.current) markCompleted(true)
          else saveIfMoved()
          if (next) {
            // Leave fullscreen so the "next lesson" card is visible.
            player
              ?.getFullscreen()
              .then((full) => (full ? player?.exitFullscreen() : undefined))
              .catch(() => {})
            setCountdown(NEXT_COUNTDOWN)
          }
        })
        player
          .ready()
          .then(onReady)
          .catch(() => {
            if (!cancelled) setFailed(true)
          })
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })

    const timer = window.setInterval(() => {
      if (playingRef.current) saveIfMoved()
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
      clearStartTimer()
      document.removeEventListener('visibilitychange', onHidden)
      window.removeEventListener('pagehide', onPageHide)
      saveIfMoved(true)
      playerRef.current = null
      const done = () => el.remove()
      if (player) player.destroy().then(done, done)
      else done()
    }
    // `next` only matters as "is there one" — its identity changes on every server render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vimeoId, title, autoStart, save, markCompleted, begin, Boolean(next)])

  // Once the Vimeo frame is showing, let it take focus again.
  useEffect(() => {
    if (phase !== 'live') return
    mount.current?.querySelector('iframe')?.removeAttribute('tabindex')
  }, [phase])

  // ── Next-lesson countdown ─────────────────────────────────────────
  const nextHref = next?.href
  useEffect(() => {
    if (countdown === null || !nextHref) return
    if (countdown <= 0) {
      router.push(`${nextHref}?play=1`)
      return
    }
    const timer = window.setTimeout(() => {
      // Don't count while the tab is in the background.
      setCountdown((n) => (n === null ? n : document.visibilityState === 'hidden' ? n : n - 1))
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [countdown, nextHref, router])

  // ── Dock: is the frame on screen? ─────────────────────────────────
  useEffect(() => {
    const el = frame.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => setOutOfView(!entry.isIntersecting), { threshold: 0.15 })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const togglePlay = useCallback(() => {
    const player = playerRef.current
    if (phase !== 'live' || !player) {
      begin(resumeFrom)
      return
    }
    if (playingRef.current) player.pause().catch(() => {})
    else player.play().catch(() => {})
  }, [phase, begin, resumeFrom])

  // ── Keyboard shortcuts ────────────────────────────────────────────
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"], .ng-rail-track')) return
      const onControl = Boolean(target?.closest('button, a, summary, [role="button"]'))
      const player = playerRef.current
      // event.code is the physical key, so the shortcuts also work on a Hebrew layout.
      switch (event.code) {
        case 'Space':
          if (onControl) return
          event.preventDefault()
          togglePlay()
          return
        case 'KeyK':
          togglePlay()
          return
        case 'Escape':
          if (countdown !== null) setCountdown(null)
          return
      }
      if (event.code === 'KeyN' && event.shiftKey && nextHref) {
        router.push(nextHref)
        return
      }
      if (!player || phase !== 'live' || event.shiftKey) return
      const seekBy = (delta: number) => {
        const max = duration.current > 0 ? duration.current - 1 : Number.MAX_SAFE_INTEGER
        const target = Math.min(max, Math.max(0, position.current + delta))
        // Move our own playhead at once, so quick repeated presses add up.
        position.current = target
        player.setCurrentTime(target).catch(() => {})
      }
      switch (event.code) {
        case 'ArrowRight':
        case 'KeyL':
          event.preventDefault()
          seekBy(SEEK_STEP)
          break
        case 'ArrowLeft':
        case 'KeyJ':
          event.preventDefault()
          seekBy(-SEEK_STEP)
          break
        case 'KeyF':
          player
            .getFullscreen()
            .then((full) => (full ? player.exitFullscreen() : player.requestFullscreen()))
            .catch(() => {})
          break
        case 'KeyM':
          player
            .getMuted()
            .then((muted) => player.setMuted(!muted))
            .catch(() => {})
          break
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [togglePlay, phase, countdown, nextHref, router])

  /**
   * Full screen from our own button. Where the browser can do it (computers, Android, iPad) the
   * player goes truly full screen. An iPhone only lets the video's own control do that, so there
   * the frame is stretched over the whole page instead, with a button to close it.
   */
  const toggleFullscreen = () => {
    if (filled) {
      setFilled(false)
      return
    }
    if (phase !== 'live') begin(resumeFrom)
    const player = playerRef.current
    if (document.fullscreenEnabled && player) {
      player
        .getFullscreen()
        .then((full) => (full ? player.exitFullscreen() : player.requestFullscreen()))
        .catch(() => setFilled(true))
      return
    }
    setFilled(true)
  }

  // While the frame fills the page: no scrolling behind it, and Escape closes it.
  useEffect(() => {
    if (!filled) return
    const { overflow } = document.documentElement.style
    document.documentElement.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.code === 'Escape') setFilled(false)
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.documentElement.style.overflow = overflow
      document.removeEventListener('keydown', onKey)
    }
  }, [filled])

  const toggleCompleted = () => {
    const nextFlag = !completed
    if (!nextFlag) autoCompleteOff.current = true
    markCompleted(nextFlag)
  }

  const backToPlayer = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    frame.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' })
  }

  const showPoster = phase !== 'live' && !failed
  const lengthLabel = durationSeconds > 0 ? formatLessonDuration(durationSeconds) : null

  return (
    <section className="lib-stage on-dark" aria-label={`נגן השיעור: ${title}`}>
      <div className="lib-stage-inner">
        <div
          ref={frame}
          className="lib-player"
          data-phase={phase}
          data-vertical={vertical || undefined}
          data-fill={filled || undefined}
          style={{ '--ar': ratio } as CSSProperties}
        >
          <div ref={mount} className="lib-player-frame" aria-hidden={showPoster || undefined} />

          {showPoster && (
            <div className="lib-poster">
              {poster && (
                <Image
                  src={poster}
                  alt=""
                  fill
                  priority
                  sizes="(max-width: 1100px) 100vw, 1100px"
                  className="lib-poster-img"
                />
              )}
              <span className="lib-poster-scrim" aria-hidden="true" />
              <div className="lib-poster-text" aria-hidden="true">
                {label && <span className="lib-poster-label">{label}</span>}
                <span className="lib-poster-title">{title}</span>
                {lengthLabel && <span className="lib-poster-time">{lengthLabel}</span>}
              </div>

              {phase === 'starting' ? (
                <p className="lib-poster-wait" role="status">
                  <span className="lib-poster-pulse" aria-hidden="true" />
                  השיעור נטען…
                </p>
              ) : resumeFrom > 0 ? (
                <div className="lib-poster-actions">
                  <button type="button" className="lib-play" onClick={() => begin(resumeFrom)}>
                    <span className="lib-play-disc" aria-hidden="true">
                      <PlayIcon size={22} />
                    </span>
                    <span className="lib-play-label">
                      להמשיך מ־<span dir="ltr">{formatClock(resumeFrom)}</span>
                    </span>
                  </button>
                  <button type="button" className="lib-restart" onClick={() => begin(0)}>
                    מההתחלה
                  </button>
                </div>
              ) : (
                <div className="lib-poster-actions">
                  <button type="button" className="lib-play" onClick={() => begin(0)} aria-label={`ניגון השיעור: ${title}`}>
                    <span className="lib-play-disc" aria-hidden="true">
                      <PlayIcon size={22} />
                    </span>
                    <span className="lib-play-label">{initialCompleted ? 'לצפות שוב' : 'להתחיל את השיעור'}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {filled && (
            <button type="button" className="lib-fill-close" onClick={() => setFilled(false)}>
              <CloseIcon size={14} /> יציאה ממסך מלא
            </button>
          )}

          {failed && (
            <p className="lib-player-note" role="alert">
              לא הצלחנו לטעון את הנגן. רענני את העמוד, ואם זה חוזר — כתבי לנו.
            </p>
          )}

          {countdown !== null && next && (
            <div className="lib-upnext" role="group" aria-label="השיעור הבא">
              <button type="button" className="lib-upnext-close" onClick={() => setCountdown(null)} aria-label="ביטול המעבר לשיעור הבא">
                <CloseIcon />
              </button>
              <p className="lib-upnext-label">
                השיעור הבא בעוד{' '}
                <span className="type-num" dir="ltr" aria-hidden="true">
                  {countdown}
                </span>
                <span className="sr-only">{NEXT_COUNTDOWN} שניות</span>
              </p>
              <p className="lib-upnext-title">{next.title}</p>
              {next.duration ? <p className="lib-upnext-time">{formatLessonDuration(next.duration)}</p> : null}
              <span className="lib-upnext-bar" aria-hidden="true">
                <span key={countdown} style={{ '--p': 1 - countdown / NEXT_COUNTDOWN } as CSSProperties} />
              </span>
              <div className="lib-upnext-actions">
                <Button tone="dark" size="sm" onClick={() => router.push(`${next.href}?play=1`)}>
                  לצפות עכשיו
                </Button>
                <Button tone="dark" variant="secondary" size="sm" onClick={() => setCountdown(null)}>
                  ביטול
                </Button>
              </div>
            </div>
          )}
        </div>

        <div className="ng-wrap lib-stage-bar">
          <BackLink href={backHref} dark>
            {backLabel}
          </BackLink>

          {(prev || next) && (
            <nav className="lib-stage-nav" aria-label="מעבר בין שיעורים">
              {prev && (
                <Link href={prev.href} className="lib-stage-step" title={prev.title}>
                  <Chevron back size={14} />
                  <span>
                    הקודם<span className="sr-only">: {prev.title}</span>
                  </span>
                </Link>
              )}
              {next && (
                <Link href={next.href} className="lib-stage-step" title={next.title}>
                  <span>
                    הבא<span className="sr-only">: {next.title}</span>
                  </span>
                  <Chevron size={14} />
                </Link>
              )}
            </nav>
          )}

          <div className="lib-stage-tools">
            <p className="lib-stage-status" aria-live="polite">
              {saveFailed ? 'ההתקדמות לא נשמרה כרגע' : null}
            </p>
            <button type="button" className="lib-fullscreen" onClick={toggleFullscreen} disabled={failed}>
              <svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
                <path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10" />
              </svg>
              מסך מלא
            </button>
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

        {/* Always visible, directly under the player. */}
        <div className="ng-wrap lib-stage-note">
          <p className="lib-health">
            השיעור הוא הדרכה כללית ואינו ייעוץ רפואי. תרגלי בקצב שלך ועצרי אם מופיעים כאב או סחרחורת.{' '}
            <Link href="/health">הצהרת הבריאות</Link>
          </p>
        </div>

        <details className="ng-wrap lib-keys">
          <summary>קיצורי מקלדת</summary>
          <dl>
            <div>
              <dt>
                <kbd>רווח</kbd> <kbd dir="ltr">K</kbd>
              </dt>
              <dd>ניגון / השהיה</dd>
            </div>
            <div>
              <dt>
                <kbd dir="ltr">←</kbd> <kbd dir="ltr">→</kbd>
              </dt>
              <dd>10 שניות אחורה / קדימה</dd>
            </div>
            <div>
              <dt>
                <kbd dir="ltr">F</kbd>
              </dt>
              <dd>מסך מלא</dd>
            </div>
            <div>
              <dt>
                <kbd dir="ltr">M</kbd>
              </dt>
              <dd>השתקה</dd>
            </div>
            {next && (
              <div>
                <dt>
                  <kbd dir="ltr">Shift</kbd> <kbd dir="ltr">N</kbd>
                </dt>
                <dd>השיעור הבא</dd>
              </div>
            )}
          </dl>
        </details>
      </div>

      {/* Dock: the lesson keeps playing while the page is scrolled past the frame. */}
      <div
        ref={dock}
        className="lib-dock on-dark"
        data-show={(outOfView && phase === 'live' && ready && !filled) || undefined}
        aria-hidden={!(outOfView && phase === 'live' && ready)}
        inert={!(outOfView && phase === 'live' && ready)}
      >
        <span className="lib-dock-bar" aria-hidden="true">
          <span />
        </span>
        <div className="ng-wrap lib-dock-in">
          <button
            type="button"
            className="lib-dock-play"
            onClick={togglePlay}
            aria-label={playing ? 'השהיית השיעור' : 'המשך ניגון השיעור'}
          >
            {playing ? (
              <span className="lib-pause-icon" aria-hidden="true">
                <i />
                <i />
              </span>
            ) : (
              <PlayIcon size={16} />
            )}
          </button>
          <p className="lib-dock-title">{title}</p>
          <button type="button" className="ng-textlink ng-textlink--dark lib-dock-back" data-size="sm" onClick={backToPlayer}>
            חזרה לנגן
          </button>
        </div>
      </div>
    </section>
  )
}
