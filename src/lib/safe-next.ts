/**
 * "Return to" handling for the auth flows (isomorphic).
 * Only same-site relative paths are ever followed — never a full URL.
 */

/** Short-lived cookie that carries the return path across the Google round-trip. */
export const NEXT_COOKIE = 'ng_next'

const AUTH_PAGES = ['/login', '/register', '/forgot-password', '/reset-password', '/auth/']

export function safeNextPath(value: string | null | undefined): string | null {
  if (!value) return null
  let path = value
  try {
    path = decodeURIComponent(value)
  } catch {
    return null
  }
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\') || /[\u0000-\u001f]/.test(path)) return null
  if (path.length > 512) return null
  if (AUTH_PAGES.some((p) => path === p || path.startsWith(p.endsWith('/') ? p : `${p}?`) || path.startsWith(`${p}/`))) return null
  return path
}

/** `/login?next=/packages` */
export function withNext(href: string, next: string | null | undefined): string {
  const safe = safeNextPath(next)
  return safe ? `${href}?next=${encodeURIComponent(safe)}` : href
}

/** Remember the return path before leaving for Google (browser only). */
export function rememberNext(next: string | null | undefined): void {
  if (typeof document === 'undefined') return
  const safe = safeNextPath(next)
  document.cookie = safe
    ? `${NEXT_COOKIE}=${encodeURIComponent(safe)}; path=/; max-age=600; samesite=lax`
    : `${NEXT_COOKIE}=; path=/; max-age=0; samesite=lax`
}
