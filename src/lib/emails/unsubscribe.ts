/**
 * Signed newsletter-unsubscribe tokens — SERVER ONLY (node:crypto).
 *
 *   token = base64url(userId) + "." + base64url(HMAC-SHA256(secret, "unsubscribe:v1:" + userId))
 *
 * The token names exactly one profile and one action, never expires (an old newsletter's
 * link must keep working) and cannot be forged or altered without the secret.
 * Secret: UNSUBSCRIBE_SECRET, else the Supabase service-role key (already server-only).
 */
import { createHmac, timingSafeEqual } from 'node:crypto'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function secret(): string | null {
  const explicit = process.env.UNSUBSCRIBE_SECRET?.trim()
  if (explicit && explicit.length >= 16) return explicit
  const fallback = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  return fallback && fallback.length >= 16 ? fallback : null
}

function sign(userId: string, key: string): Buffer {
  return createHmac('sha256', key).update(`unsubscribe:v1:${userId.toLowerCase()}`).digest()
}

export function isUnsubscribeConfigured(): boolean {
  return secret() !== null
}

/** null when no secret is configured or the id is not a uuid. */
export function createUnsubscribeToken(userId: string): string | null {
  const key = secret()
  if (!key || !UUID_RE.test(userId)) return null
  return `${Buffer.from(userId.toLowerCase()).toString('base64url')}.${sign(userId, key).toString('base64url')}`
}

/** The user id the token was issued for, or null for anything invalid / tampered with. */
export function verifyUnsubscribeToken(token: unknown): string | null {
  const key = secret()
  if (!key || typeof token !== 'string' || token.length > 200) return null
  const parts = token.split('.')
  if (parts.length !== 2) return null
  let userId: string
  let given: Buffer
  try {
    userId = Buffer.from(parts[0], 'base64url').toString('utf8')
    given = Buffer.from(parts[1], 'base64url')
  } catch {
    return null
  }
  if (!UUID_RE.test(userId)) return null
  const expected = sign(userId, key)
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null
  return userId.toLowerCase()
}

export function unsubscribeUrl(siteUrl: string, userId: string): string | null {
  const token = createUnsubscribeToken(userId)
  return token ? `${siteUrl.replace(/\/+$/, '')}/unsubscribe?token=${token}` : null
}
