import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createUnsubscribeToken, isUnsubscribeConfigured, unsubscribeUrl, verifyUnsubscribeToken } from '@/lib/emails/unsubscribe'

const USER = '11111111-1111-4111-8111-111111111111'
const OTHER = '22222222-2222-4222-8222-222222222222'

describe('unsubscribe token', () => {
  const saved = { ...process.env }
  beforeEach(() => {
    process.env.UNSUBSCRIBE_SECRET = 'a-long-test-secret-0123456789'
    delete process.env.SUPABASE_SERVICE_ROLE_KEY
  })
  afterEach(() => {
    process.env = { ...saved }
  })

  it('round-trips the user id', () => {
    const token = createUnsubscribeToken(USER)
    expect(token).toBeTruthy()
    expect(verifyUnsubscribeToken(token)).toBe(USER)
  })

  it('is stable (an old newsletter link keeps working) and differs per user', () => {
    expect(createUnsubscribeToken(USER)).toBe(createUnsubscribeToken(USER.toUpperCase()))
    expect(createUnsubscribeToken(USER)).not.toBe(createUnsubscribeToken(OTHER))
  })

  it('does not expose the secret and is URL-safe', () => {
    const token = createUnsubscribeToken(USER) as string
    expect(token).not.toContain('a-long-test-secret')
    expect(token).toMatch(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/)
  })

  it('rejects a token whose user id was swapped (signature of another user)', () => {
    const [, signature] = (createUnsubscribeToken(USER) as string).split('.')
    const forged = `${Buffer.from(OTHER).toString('base64url')}.${signature}`
    expect(verifyUnsubscribeToken(forged)).toBeNull()
  })

  it('rejects a tampered signature, junk, and wrong types', () => {
    const token = createUnsubscribeToken(USER) as string
    const flipped = token.slice(0, -2) + (token.endsWith('AA') ? 'BB' : 'AA')
    expect(verifyUnsubscribeToken(flipped)).toBeNull()
    expect(verifyUnsubscribeToken(token.split('.')[0])).toBeNull()
    expect(verifyUnsubscribeToken(`${token}.extra`)).toBeNull()
    expect(verifyUnsubscribeToken('')).toBeNull()
    expect(verifyUnsubscribeToken(null)).toBeNull()
    expect(verifyUnsubscribeToken(42)).toBeNull()
    expect(verifyUnsubscribeToken('x'.repeat(500))).toBeNull()
    expect(verifyUnsubscribeToken(`${Buffer.from('not-a-uuid').toString('base64url')}.abcd`)).toBeNull()
  })

  it('a token signed with another secret is rejected', () => {
    const token = createUnsubscribeToken(USER)
    process.env.UNSUBSCRIBE_SECRET = 'a-different-secret-9876543210'
    expect(verifyUnsubscribeToken(token)).toBeNull()
  })

  it('refuses to issue a token for something that is not a user id', () => {
    expect(createUnsubscribeToken('1 or 1=1')).toBeNull()
    expect(createUnsubscribeToken('')).toBeNull()
  })

  it('without any secret: no token, nothing verifies, no link', () => {
    delete process.env.UNSUBSCRIBE_SECRET
    expect(isUnsubscribeConfigured()).toBe(false)
    expect(createUnsubscribeToken(USER)).toBeNull()
    expect(verifyUnsubscribeToken('abc.def')).toBeNull()
    expect(unsubscribeUrl('https://example.com', USER)).toBeNull()
  })

  it('falls back to the service-role key as the signing secret', () => {
    delete process.env.UNSUBSCRIBE_SECRET
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key-for-tests-000000'
    const token = createUnsubscribeToken(USER)
    expect(verifyUnsubscribeToken(token)).toBe(USER)
  })

  it('builds the confirmation-page link', () => {
    const url = unsubscribeUrl('https://example.com/', USER) as string
    expect(url.startsWith('https://example.com/unsubscribe?token=')).toBe(true)
    expect(verifyUnsubscribeToken(new URL(url).searchParams.get('token'))).toBe(USER)
  })
})
