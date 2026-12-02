'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { preconnect } from 'react-dom'
import { PREVIEW_SECONDS } from '@/lib/folder-preview'

type VimeoPlayer = import('@vimeo/player').default

export type PreviewClip = {
  /** Vimeo video id */
  videoId: string
  /** Second to start from */
  start: number
  /** width / height of the video */
  aspect: number
}

const FADE_MS = 500

function allowed() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  return connection?.saveData !== true
}

/**
 * A short silent clip that plays once inside a folder's picture, then gives the picture back.
 * Sits on top of the picture (absolute, fills its positioned parent) and is invisible until
 * the video is really playing — so a slow or blocked player simply leaves the picture as it is.
 *
 * Two stages, so the clip starts the moment the picture is on stage:
 *   1. warm-up — well before it is needed (the section is still a screen or two away, or the
 *      folder is next in line) the player is loaded, buffered and parked on the chosen second.
 *   2. play — while `active` and on screen: play, fade in, and after PREVIEW_SECONDS fade out
 *      and park again.
 * The stage and the rail both render it; `display: none` on an ancestor keeps the hidden one idle.
 * Never loads for visitors who asked for reduced motion or data saving.
 */
export function FolderPreview({
  clip,
  active = true,
  warm = true,
  frameAspect = 4 / 5,
}: {
  clip: PreviewClip | null
  /** This picture is the one on stage */
  active?: boolean
  /** Load the player ahead of time (the active picture and the next one) */
  warm?: boolean
  /** width / height of the picture it covers */
  frameAspect?: number
}) {
  const box = useRef<HTMLSpanElement>(null)
  const mount = useRef<HTMLSpanElement>(null)
  const playerRef = useRef<VimeoPlayer | null>(null)
  const [near, setNear] = useState(false)
  const [onScreen, setOnScreen] = useState(false)
  const [ready, setReady] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [done, setDone] = useState(false)
  const [gaveUp, setGaveUp] = useState(false)

  useEffect(() => {
    const el = box.current
    if (!el || !clip) return
    const close = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { rootMargin: '150% 60%' })
    const seen = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting && entry.intersectionRatio >= 0.75), {
      threshold: [0, 0.75, 1],
    })
    close.observe(el)
    seen.observe(el)
    return () => {
      close.disconnect()
      seen.disconnect()
    }
  }, [clip])

  const videoId = clip?.videoId
  const start = clip?.start ?? 0
  const prime = !!clip && near && (active || warm)
  const run = !!clip && active && onScreen

  if (prime) {
    preconnect('https://player.vimeo.com')
    preconnect('https://vod-adaptive-ak.vimeocdn.com')
  }

  // 1 · warm-up: load the player, park it on the chosen second, paused.
  useEffect(() => {
    const host = mount.current
    if (!prime || !videoId || !host || !allowed()) return
    let cancelled = false

    import('@vimeo/player')
      .then(({ default: Player }) => {
        if (cancelled) return
        const player = new Player(host, {
          id: Number(videoId),
          controls: false,
          vimeo_logo: false,
          muted: true,
          autoplay: false,
          loop: false,
          playsinline: true,
          dnt: true,
          autopause: false, // several previews live on one page
          keyboard: false,
        })
        playerRef.current = player
        return player
          .ready()
          .then(() => {
            const frame = host.querySelector('iframe')
            frame?.setAttribute('tabindex', '-1')
            // A silent preview must not show Vimeo's automatic captions over the picture.
            player.disableTextTrack().catch(() => {})
            frame?.setAttribute('aria-hidden', 'true')
            frame?.setAttribute('title', '')
            return start > 0 ? player.setCurrentTime(start) : undefined
          })
          .then(
            () =>
              // Roll it for a moment while it is still invisible, so the first seconds are
              // already buffered; then park it back on the chosen second.
              new Promise<void>((resolve) => {
                const giveUp = setTimeout(resolve, 8000)
                const onTime = (data: { seconds: number }) => {
                  if (data.seconds < start + 0.4) return
                  clearTimeout(giveUp)
                  player.off('timeupdate', onTime)
                  resolve()
                }
                player.on('timeupdate', onTime)
                void player.play().catch(() => {
                  clearTimeout(giveUp)
                  resolve()
                })
              }),
          )
          .then(() => player.pause())
          .then(() => player.setCurrentTime(start))
          .catch(() => {})
          .then(() => {
            if (!cancelled) setReady(true)
          })
      })
      .catch(() => {})

    return () => {
      cancelled = true
      setReady(false)
      const player = playerRef.current
      playerRef.current = null
      if (player) void player.destroy().catch(() => {})
      host.replaceChildren()
    }
  }, [prime, videoId, start])

  // 2 · play once per time on stage.
  useEffect(() => {
    const player = playerRef.current
    if (!run || !ready || !player) return
    let stop: ReturnType<typeof setTimeout> | undefined
    let shown = false

    const onTime = (data: { seconds: number }) => {
      // Show it only once the picture is really moving.
      if (shown || data.seconds < start + 0.1) return
      shown = true
      setPlaying(true)
      stop = setTimeout(() => {
        setPlaying(false)
        setDone(true)
        stop = setTimeout(park, FADE_MS)
      }, PREVIEW_SECONDS * 1000)
    }
    const park = () => {
      void player.pause().catch(() => {})
      void player.setCurrentTime(start).catch(() => {})
    }

    player.on('timeupdate', onTime)
    void player.play().catch(() => {})

    return () => {
      clearTimeout(stop)
      player.off('timeupdate', onTime)
      setPlaying(false)
      setDone(false)
      park()
    }
  }, [run, ready, start])

  // A player that does not start (blocked network, Vimeo refusing the embed): stop promising a clip.
  useEffect(() => {
    if (!run || playing || done) return
    const timer = setTimeout(() => setGaveUp(true), 7000)
    return () => {
      clearTimeout(timer)
      setGaveUp(false)
    }
  }, [run, playing, done])

  if (!clip) return null
  // Cover-fit a (usually 16:9) player inside the picture's shape.
  const ratio = clip.aspect / frameAspect
  const size = ratio >= 1 ? { width: `${ratio * 100}%`, height: '100%' } : { width: '100%', height: `${(1 / ratio) * 100}%` }

  return (
    <>
      <span ref={box} className="home-preview" data-playing={playing || undefined} aria-hidden="true">
        <span ref={mount} className="home-preview-video" style={size as CSSProperties} />
      </span>
      {/* "this picture plays" — while the clip is on its way, and again after it has played */}
      <span className="home-preview-mark" data-on={(run && !playing && !gaveUp) || undefined} data-wait={(run && !playing && !done) || undefined} aria-hidden="true" />
    </>
  )
}
