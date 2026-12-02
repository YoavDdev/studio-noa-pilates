'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { preconnect } from 'react-dom'
import { PREVIEW_SECONDS } from '@/lib/folder-preview'

export type PreviewClip = {
  /** Vimeo video id */
  videoId: string
  /** Second to start from */
  start: number
  /** width / height of the video */
  aspect: number
}

/** Time the picture rests on stage before the clip is fetched (skips folders that are only scrolled past). */
const DWELL_MS = 700
const FADE_MS = 700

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
 * Plays only while `active`, on screen, and in the variant that is displayed (the stage and the
 * rail both render it; `display: none` on an ancestor keeps the hidden one idle).
 * Never plays for visitors who asked for reduced motion or data saving.
 */
export function FolderPreview({
  clip,
  active = true,
  frameAspect = 4 / 5,
}: {
  clip: PreviewClip | null
  active?: boolean
  /** width / height of the picture it covers */
  frameAspect?: number
}) {
  const box = useRef<HTMLSpanElement>(null)
  const mount = useRef<HTMLSpanElement>(null)
  const [onScreen, setOnScreen] = useState(false)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const el = box.current
    if (!el || !clip) return
    const io = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting && entry.intersectionRatio >= 0.75), {
      threshold: [0, 0.75, 1],
    })
    io.observe(el)
    return () => io.disconnect()
  }, [clip])

  // Warm the connections while the picture is still on its way in: the clip starts sooner.
  if (clip) {
    preconnect('https://player.vimeo.com')
    preconnect('https://vod-adaptive-ak.vimeocdn.com')
  }

  const run = !!clip && active && onScreen
  const videoId = clip?.videoId
  const start = clip?.start ?? 0

  useEffect(() => {
    const host = mount.current
    if (!run || !videoId || !host || !allowed()) return
    let cancelled = false
    let player: import('@vimeo/player').default | null = null
    let stop: ReturnType<typeof setTimeout> | undefined
    let shown = false

    const teardown = () => {
      const p = player
      player = null
      if (p) void p.destroy().catch(() => {})
      host.replaceChildren()
    }

    const dwell = setTimeout(() => {
      import('@vimeo/player')
        .then(({ default: Player }) => {
          if (cancelled) return
          // background: muted, no controls, autoplay. It also loops, so we stop it ourselves.
          player = new Player(host, { id: Number(videoId), background: true, muted: true, dnt: true, playsinline: true })
          const p = player
          p.ready()
            .then(() => {
              if (cancelled) return
              const frame = host.querySelector('iframe')
              frame?.setAttribute('tabindex', '-1')
              frame?.setAttribute('aria-hidden', 'true')
              frame?.setAttribute('title', '')
              return start > 0 ? p.setCurrentTime(start) : undefined
            })
            .catch(() => {})
          p.on('timeupdate', (data: { seconds: number }) => {
            // Show it only once the picture is really moving from the chosen second.
            if (cancelled || shown || data.seconds < start + 0.15) return
            shown = true
            setPlaying(true)
            stop = setTimeout(() => {
              setPlaying(false)
              stop = setTimeout(teardown, FADE_MS)
            }, PREVIEW_SECONDS * 1000)
          })
        })
        .catch(() => {})
    }, DWELL_MS)

    return () => {
      cancelled = true
      clearTimeout(dwell)
      clearTimeout(stop)
      setPlaying(false)
      teardown()
    }
  }, [run, videoId, start])

  if (!clip) return null
  // Cover-fit a (usually 16:9) player inside the picture's shape.
  const ratio = clip.aspect / frameAspect
  const size = ratio >= 1 ? { width: `${ratio * 100}%`, height: '100%' } : { width: '100%', height: `${(1 / ratio) * 100}%` }

  return (
    <span ref={box} className="home-preview" data-playing={playing || undefined} aria-hidden="true">
      <span ref={mount} className="home-preview-video" style={size as CSSProperties} />
    </span>
  )
}
