import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeDb, OTHER_USER_ID, USER_ID } from './helpers/fakeSupabase'

const state = vi.hoisted(() => ({ db: null as unknown, configured: true }))
const resend = vi.hoisted(() => ({
  send: vi.fn(async (...args: Record<string, unknown>[]) => ({ data: { id: `msg_${args.length}` }, error: null as null | { name: string } })),
  batch: vi.fn(async (messages: Record<string, unknown>[]) => ({ data: { data: messages.map((_, i) => ({ id: `msg_${i}` })) }, error: null as null | { name: string } })),
}))

vi.mock('@/lib/supabase/admin', () => ({
  isAdminClientConfigured: () => state.configured,
  createAdminClient: () => state.db,
}))
vi.mock('resend', () => ({
  Resend: class {
    emails = { send: resend.send }
    batch = { send: resend.batch }
  },
}))

import { CONTACT } from '@/config/site'
import { isCancelRequest, sendContactEmail, sendEmail, sendNewsletter } from '@/lib/email'
import { CUSTOMER_TEMPLATES, EMAIL_COPY, adSubject } from '@/lib/emails/copy'
import { renderEmail } from '@/lib/emails/layout'
import { verifyUnsubscribeToken } from '@/lib/emails/unsubscribe'

let db: FakeDb
const log = () => db.rows('email_log')

beforeEach(() => {
  db = new FakeDb()
  state.db = db
  state.configured = true
  resend.send.mockClear()
  resend.batch.mockClear()
  resend.send.mockImplementation(async () => ({ data: { id: 'msg_1' }, error: null }))
  process.env.RESEND_API_KEY = 're_test_key'
  process.env.RESEND_FROM_EMAIL = 'noreply@example.com'
  process.env.NOA_EMAIL = 'studio@example.com'
  process.env.UNSUBSCRIBE_SECRET = 'a-long-test-secret-0123456789'
})

describe('sendEmail — the one sender', () => {
  it('sends through Resend, with the studio reply-to (site contact address, else NOA_EMAIL), and logs the attempt', async () => {
    const result = await sendEmail({ template: 'welcome', to: 'dana@example.com', userId: USER_ID, data: { name: 'דנה לוי' } })
    expect(result).toEqual({ status: 'sent' })
    expect(resend.send).toHaveBeenCalledTimes(1)
    const message = resend.send.mock.calls[0][0]
    expect(message).toMatchObject({ to: 'dana@example.com', from: expect.stringContaining('<noreply@example.com>'), replyTo: CONTACT.email ?? 'studio@example.com' })
    expect(message.html).toContain('dir="rtl"')
    expect(message.html).toContain('שלום דנה,')
    expect(log()).toHaveLength(1)
    expect(log()[0]).toMatchObject({ user_id: USER_ID, to_email: 'dana@example.com', template: 'welcome', status: 'sent', provider_id: 'msg_1' })
  })

  it('a dedupe key is sent once — the second call is a duplicate and sends nothing', async () => {
    const input = { template: 'trial_ended' as const, to: 'dana@example.com', userId: USER_ID, dedupeKey: `trial_ended:${USER_ID}:2026-11-01` }
    expect((await sendEmail(input)).status).toBe('sent')
    expect((await sendEmail(input)).status).toBe('duplicate')
    expect(resend.send).toHaveBeenCalledTimes(1)
    expect(log()).toHaveLength(1)
    expect(log()[0]).toMatchObject({ status: 'sent', dedupe_key: input.dedupeKey })
  })

  it('concurrent callers with the same key send one mail', async () => {
    const input = { template: 'subscription_confirmed' as const, to: 'dana@example.com', dedupeKey: 'subscription_confirmed:I-ABC123DEF456' }
    const results = await Promise.all([sendEmail(input), sendEmail(input), sendEmail(input)])
    expect(results.map((r) => r.status).sort()).toEqual(['duplicate', 'duplicate', 'sent'])
    expect(resend.send).toHaveBeenCalledTimes(1)
  })

  it('a failed send is logged as failed and releases the key, so a retry can go out', async () => {
    resend.send.mockImplementationOnce(async () => ({ data: null as never, error: { name: 'rate_limit_exceeded' } }))
    const input = { template: 'trial_ending_1d' as const, to: 'dana@example.com', dedupeKey: 'k1' }
    expect(await sendEmail(input)).toEqual({ status: 'failed', reason: 'rate_limit_exceeded' })
    expect(log()[0]).toMatchObject({ status: 'failed', error: 'rate_limit_exceeded', dedupe_key: null })
    expect((await sendEmail(input)).status).toBe('sent')
    expect(log().map((r) => r.status)).toEqual(['failed', 'sent'])
  })

  it('never throws — a crash inside Resend becomes "failed"', async () => {
    resend.send.mockImplementationOnce(async () => {
      throw new Error('socket hang up')
    })
    expect((await sendEmail({ template: 'welcome', to: 'dana@example.com' })).status).toBe('failed')
  })

  it('Resend not configured → skipped, logged, key released', async () => {
    delete process.env.RESEND_API_KEY
    const result = await sendEmail({ template: 'welcome', to: 'dana@example.com', dedupeKey: 'welcome:x' })
    expect(result).toEqual({ status: 'skipped', reason: 'resend_not_configured' })
    expect(resend.send).not.toHaveBeenCalled()
    expect(log()[0]).toMatchObject({ status: 'skipped', error: 'resend_not_configured', dedupe_key: null })
  })

  it('log table missing: best-effort mail still goes out, strict mail is held back', async () => {
    db.missingTables.add('email_log')
    expect((await sendEmail({ template: 'welcome', to: 'dana@example.com', dedupeKey: 'welcome:x' })).status).toBe('sent')
    expect(await sendEmail({ template: 'trial_ended', to: 'dana@example.com', dedupeKey: 'k', dedupe: 'strict' })).toEqual({ status: 'skipped', reason: 'log_unavailable' })
    expect(resend.send).toHaveBeenCalledTimes(1)
  })

  it('an invalid address is never sent to', async () => {
    expect((await sendEmail({ template: 'welcome', to: 'not-an-address' })).status).toBe('skipped')
    expect(resend.send).not.toHaveBeenCalled()
  })

  it('free text from the admin is escaped, never injected as HTML', async () => {
    await sendEmail({ template: 'custom', to: 'dana@example.com', data: { name: '<b>x</b>', subject: 'שלום', body: '<script>alert(1)</script>\nשורה שנייה' } })
    const html = resend.send.mock.calls[0][0].html as string
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;<br>שורה שנייה')
    expect(html).not.toContain('<b>x</b>')
  })
})

describe('templates', () => {
  it('every lifecycle template renders with no data at all (admin "send now" on a sparse profile)', () => {
    for (const template of CUSTOMER_TEMPLATES) {
      const content = EMAIL_COPY[template]({})
      const html = renderEmail(content)
      expect(content.subject.length).toBeGreaterThan(3)
      expect(html).toContain('<html dir="rtl" lang="he">')
      expect(html).not.toContain('undefined')
      expect(html).not.toContain('null')
    }
  })

  it('the confirmation shows plan, the charged amount and the next billing date', () => {
    const html = renderEmail(EMAIL_COPY.subscription_confirmed({ name: 'דנה', plan: 'yearly', amount: 990, nextBillingDate: '2027-12-02T10:00:00.000Z' }))
    expect(html).toContain('מנוי שנתי')
    expect(html).toContain('₪990')
    expect(html).toContain('2 בדצמבר 2027')
  })

  it('the cancellation states the access-until date only while it is in the future', () => {
    const future = new Date(Date.now() + 5 * 86_400_000).toISOString()
    expect(renderEmail(EMAIL_COPY.subscription_cancelled({ accessUntil: future }))).toContain('נשארת פתוחה עד')
    expect(renderEmail(EMAIL_COPY.subscription_cancelled({ accessUntil: '2020-01-01T00:00:00.000Z' }))).not.toContain('נשארת פתוחה עד')
    expect(renderEmail(EMAIL_COPY.subscription_cancelled({}))).not.toContain('נשארת פתוחה עד')
  })
})

describe('legal requirements in the copy', () => {
  it('the purchase confirmation carries the deal details, how to cancel and the 14-day right', () => {
    const html = renderEmail(EMAIL_COPY.subscription_confirmed({ plan: 'monthly', nextBillingDate: '2027-01-02T10:00:00.000Z' }))
    expect(html).toContain('/cancel')
    expect(html).toContain('/profile')
    expect(html).toContain('14')
    expect(html).toContain('מתחדש אוטומטית')
    expect(html).toContain('2 בינואר 2027')
    expect(html).toContain('PayPal')
    expect(html).not.toContain('null')
  })

  it('the newsletter is marked "פרסומת", names the sender and offers a way out; service mail is not marked', () => {
    expect(adSubject('שיעור חדש')).toBe('פרסומת: שיעור חדש')
    expect(adSubject('פרסומת: שיעור חדש')).toBe('פרסומת: שיעור חדש')
    const content = EMAIL_COPY.broadcast({ subject: 'שיעור חדש', body: 'x', unsubscribeUrl: 'https://example.com/unsubscribe?token=t' })
    expect(content.subject.startsWith('פרסומת')).toBe(true)
    const html = renderEmail(content)
    expect(html).toContain('נשלח על ידי')
    expect(html).toContain('https://example.com/unsubscribe?token=t')
    for (const template of CUSTOMER_TEMPLATES) expect(EMAIL_COPY[template]({}).subject).not.toContain('פרסומת')
  })

  it('the yearly end notice states the end date and that nothing renews or is charged', () => {
    const html = renderEmail(EMAIL_COPY.yearly_renewal_reminder({ nextBillingDate: '2027-12-02T10:00:00.000Z' }))
    expect(html).toContain('2 בדצמבר 2027')
    expect(html).toContain('אינו מתחדש אוטומטית')
    expect(html).toContain('לא יבוצע שום חיוב')
    expect(html).not.toContain('₪')
  })

  it('the yearly confirmation says one year, no automatic renewal; the monthly one says it renews', () => {
    const yearly = renderEmail(EMAIL_COPY.subscription_confirmed({ plan: 'yearly', nextBillingDate: '2027-12-02T10:00:00.000Z' }))
    expect(yearly).toContain('אינו מתחדש אוטומטית')
    expect(yearly).toContain('המנוי בתוקף עד')
    expect(yearly).not.toContain('מתחדש אוטומטית עד לביטול')
    const monthly = renderEmail(EMAIL_COPY.subscription_confirmed({ plan: 'monthly', nextBillingDate: '2027-01-02T10:00:00.000Z' }))
    expect(monthly).toContain('מתחדש אוטומטית עד לביטול')
    expect(monthly).toContain('החידוש הבא')
  })
})

describe('contact form', () => {
  it('a cancellation request is logged as its own template, linked to the customer', async () => {
    db.seed('profiles', [{ id: USER_ID, email: 'dana@example.com' }])
    const message = '*** בקשת ביטול מנוי ***\nכתובת האימייל של החשבון: dana@example.com'
    expect(isCancelRequest(message)).toBe(true)
    expect(isCancelRequest('שלום, רציתי לשאול על בקשת ביטול מנוי')).toBe(true)
    expect(isCancelRequest('שלום, יש לי שאלה על השיעורים. ' + 'x'.repeat(60) + ' בקשת ביטול מנוי')).toBe(false)
    expect(await sendContactEmail('dana@example.com', 'דנה', message)).toBe(true)
    expect(log()[0]).toMatchObject({ template: 'cancel_request', user_id: USER_ID, status: 'sent' })
    expect(resend.send.mock.calls[0][0]).toMatchObject({ replyTo: 'dana@example.com' })
  })

  it('an ordinary message stays an ordinary contact mail', async () => {
    await sendContactEmail('dana@example.com', 'דנה', 'שלום, שאלה על השיעורים')
    expect(log()[0]).toMatchObject({ template: 'contact', user_id: null })
  })

  it('studio mail is copied to STUDIO_CC_EMAIL, never to the inbox itself, and customer mail is not', async () => {
    process.env.STUDIO_CC_EMAIL = 'dev@example.com, studio@example.com, not-an-address'
    try {
      await sendContactEmail('dana@example.com', 'דנה', 'שלום, שאלה על השיעורים')
      expect(resend.send.mock.calls[0][0]).toMatchObject({ to: 'studio@example.com', cc: ['dev@example.com'] })
      await sendEmail({ template: 'welcome', to: 'dana@example.com', userId: USER_ID, data: { name: 'דנה' } })
      expect(resend.send.mock.calls[1][0].cc).toBeUndefined()
    } finally {
      delete process.env.STUDIO_CC_EMAIL
    }
  })
})

describe('sendNewsletter', () => {
  const recipients = [
    { id: USER_ID, email: 'dana@example.com', full_name: 'דנה', marketing_opt_in: true },
    { id: OTHER_USER_ID, email: 'quiet@example.com', full_name: 'מיכל', marketing_opt_in: false },
    { id: '33333333-3333-4333-8333-333333333333', email: null, full_name: 'בלי מייל', marketing_opt_in: true },
  ]

  it('mails only recipients who opted in, skips missing addresses, and logs every recipient under one batch', async () => {
    const { batchId, results } = await sendNewsletter(recipients, { subject: 'שיעור חדש', body: 'עלה שיעור חדש לספרייה' })
    expect(Object.fromEntries(results)).toEqual({
      [USER_ID]: 'sent',
      [OTHER_USER_ID]: 'not_opted_in',
      '33333333-3333-4333-8333-333333333333': 'skipped',
    })
    expect(resend.batch).toHaveBeenCalledTimes(1)
    const sent = resend.batch.mock.calls[0][0]
    expect(sent.map((m) => m.to)).toEqual(['dana@example.com'])
    expect(log()).toHaveLength(3)
    expect(log().every((r) => r.batch_id === batchId && r.template === 'broadcast')).toBe(true)
    expect(log().find((r) => r.user_id === OTHER_USER_ID)).toMatchObject({ status: 'skipped', error: 'not_opted_in' })
  })

  it('each mail carries its own signed unsubscribe link and one-click headers', async () => {
    await sendNewsletter(recipients, { subject: 'שיעור חדש', body: 'טקסט' })
    const message = resend.batch.mock.calls[0][0][0] as { html: string; headers: Record<string, string> }
    const token = /unsubscribe\?token=([A-Za-z0-9_.-]+)/.exec(message.html)?.[1]
    expect(verifyUnsubscribeToken(token)).toBe(USER_ID)
    expect(message.headers['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click')
    const headerToken = /token=([A-Za-z0-9_.-]+)>/.exec(message.headers['List-Unsubscribe'])?.[1]
    expect(verifyUnsubscribeToken(headerToken)).toBe(USER_ID)
  })

  it('a failed batch is reported and logged as failed for its recipients', async () => {
    resend.batch.mockImplementationOnce(async () => ({ data: null as never, error: { name: 'validation_error' } }))
    const { results } = await sendNewsletter(recipients.slice(0, 1), { subject: 'x', body: 'y' })
    expect(results.get(USER_ID)).toBe('failed')
    expect(log()[0]).toMatchObject({ status: 'failed', error: 'validation_error' })
  })
})
