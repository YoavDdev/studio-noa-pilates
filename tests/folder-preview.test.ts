import { describe, expect, it } from 'vitest'
import {
  PREVIEW_SECONDS,
  clampPreviewStart,
  defaultPreviewStart,
  formatTimecode,
  parseTimecode,
  resolveFolderPreview,
} from '@/lib/folder-preview'

const lesson = (id: string, duration = 600, width = 1920, height = 1080) => ({
  id,
  duration,
  width,
  height,
  poster: `poster-${id}`,
  thumbnail: `thumb-${id}`,
})
const lessons = [lesson('3'), lesson('2', 300, 1080, 1920), lesson('1', 20)]

describe('resolveFolderPreview', () => {
  it('uses the newest lesson when nothing was picked (a new folder works by itself)', () => {
    const p = resolveFolderPreview(undefined, lessons)
    expect(p).toMatchObject({ videoId: '3', picked: false, poster: 'poster-3' })
    expect(p?.start).toBe(defaultPreviewStart(600))
  })

  it('uses the picked lesson and its saved second', () => {
    const p = resolveFolderPreview({ videoId: '2', start: 42, enabled: true }, lessons)
    expect(p).toMatchObject({ videoId: '2', start: 42, picked: true })
    expect(p?.aspect).toBeCloseTo(1080 / 1920)
  })

  it('falls back to the newest lesson, with an automatic start, when the picked lesson is gone', () => {
    const p = resolveFolderPreview({ videoId: '999', start: 500, enabled: true }, lessons)
    expect(p).toMatchObject({ videoId: '3', picked: false, start: defaultPreviewStart(600) })
  })

  it('keeps a saved second for the automatic lesson', () => {
    expect(resolveFolderPreview({ videoId: null, start: 30, enabled: true }, lessons)?.start).toBe(30)
  })

  it('returns null when switched off or when the folder is empty', () => {
    expect(resolveFolderPreview({ videoId: '2', start: 1, enabled: false }, lessons)).toBeNull()
    expect(resolveFolderPreview(undefined, [])).toBeNull()
  })

  it('never starts so late that the clip runs out', () => {
    const p = resolveFolderPreview({ videoId: '3', start: 9999, enabled: true }, lessons)
    expect(p?.start).toBe(600 - PREVIEW_SECONDS - 1)
    expect(resolveFolderPreview({ videoId: '1', start: 15, enabled: true }, lessons)?.start).toBe(20 - PREVIEW_SECONDS - 1)
  })
})

describe('start helpers', () => {
  it('default start is a little way in, bounded', () => {
    expect(defaultPreviewStart(0)).toBe(0)
    expect(defaultPreviewStart(10)).toBe(0)
    expect(defaultPreviewStart(100)).toBe(15)
    expect(defaultPreviewStart(3600)).toBe(60)
  })
  it('clamp tolerates an unknown duration', () => {
    expect(clampPreviewStart(75.9, 0)).toBe(75)
    expect(clampPreviewStart(-4, 100)).toBe(0)
  })
})

describe('timecodes', () => {
  it('parses seconds and m:ss / h:mm:ss', () => {
    expect(parseTimecode('')).toBeNull()
    expect(parseTimecode(' 90 ')).toBe(90)
    expect(parseTimecode('1:30')).toBe(90)
    expect(parseTimecode('1:02:03')).toBe(3723)
  })
  it('rejects things that are not a time', () => {
    expect(parseTimecode('abc')).toBeNaN()
    expect(parseTimecode('1:75')).toBeNaN()
    expect(parseTimecode('-5')).toBeNaN()
  })
  it('formats', () => {
    expect(formatTimecode(90)).toBe('1:30')
    expect(formatTimecode(5)).toBe('0:05')
    expect(formatTimecode(3723)).toBe('1:02:03')
  })
})
