/** "שיעור אחד" / "12 שיעורים" */
export function lessonsLabel(count: number): string {
  return count === 1 ? 'שיעור אחד' : `${count} שיעורים`
}

/** Seconds → "12:05" / "1:02:05" (wrap in dir="ltr" when rendering). */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}

/** next/navigation params arrive percent-encoded; a malformed sequence must not crash the page. */
export function safeDecode(value: string): string | null {
  try {
    return decodeURIComponent(value)
  } catch {
    return null
  }
}
