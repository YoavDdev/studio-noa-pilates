import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeDb, OTHER_USER_ID, USER_ID, profile } from './helpers/fakeSupabase'

const state = vi.hoisted(() => ({ db: null as unknown }))
const email = vi.hoisted(() => ({
  sendEmail: vi.fn<(input: Record<string, unknown>) => Promise<{ status: 'sent' }>>(async () => ({ status: 'sent' })),
  notifyAdmin: vi.fn<(...args: unknown[]) => Promise<{ status: 'sent' }>>(async () => ({ status: 'sent' })),
}))

vi.mock('@/lib/supabase/admin', () => ({
  isAdminClientConfigured: () => true,
  createAdminClient: () => state.db,
}))
vi.mock('@/lib/email', () => email)

import { resolveAccess } from '@/lib/access'
import { syncProfileWithSubscription, type PayPalSubscription } from '@/lib/paypal'

const SUB = 'I-ABC123DEF456'
const OLD_SUB = 'I-OLD000OLD000'
const MONTHLY = 'P-MONTHLY0001'
const YEARLY = 'P-YEARLY00001'
const DAY = 24 * 60 * 60 * 1000
/** A payment PayPal has recorded — without one a subscription never opens the library. */
const paid = (value = '99.00', agoDays = 1) => ({ time: new Date(Date.now() - agoDays * 86_400_000).toISOString(), amount: { value, currency_code: 'ILS' } })
const inDays = (n: number) => new Date(Date.now() + n * DAY).toISOString()
const daysAgo = (n: number) => new Date(Date.now() - n * DAY).toISOString()

function sub(overrides: Partial<PayPalSubscription> = {}): PayPalSubscription {
  return {
    id: SUB,
    status: 'ACTIVE',
    plan_id: MONTHLY,
    custom_id: USER_ID,
    start_time: daysAgo(1),
    subscriber: { payer_id: 'PAYER123' },
    billing_info: { next_billing_time: inDays(29), last_payment: { time: daysAgo(1), amount: { value: '99.00', currency_code: 'ILS' } }, failed_payments_count: 0 },
    ...overrides,
  }
}

let db: FakeDb
const row = () => db.rows('profiles').find((r) => r.id === USER_ID)!
const templates = () => email.sendEmail.mock.calls.map(([input]) => input.template as string)
const notices = () => email.notifyAdmin.mock.calls.map((call) => call[0])

beforeEach(() => {
  db = new FakeDb()
  state.db = db
  email.sendEmail.mockClear()
  email.notifyAdmin.mockClear()
  process.env.NEXT_PUBLIC_PAYPAL_PLAN_ID_MONTHLY = MONTHLY
  process.env.NEXT_PUBLIC_PAYPAL_PLAN_ID_YEARLY = YEARLY
})

describe('syncProfileWithSubscription — one case per PayPal status', () => {
  it('ACTIVE: a trial user becomes a paying monthly subscriber', async () => {
    db.seed('profiles', [profile()])
    const result = await syncProfileWithSubscription(sub())
    expect(result).toMatchObject({ ok: true, userId: USER_ID, transition: 'activated', status: 'ACTIVE', plan: 'monthly' })
    expect(row()).toMatchObject({
      user_type: 'subscription',
      subscription_id: SUB,
      paypal_subscription_id: SUB,
      paypal_status: 'ACTIVE',
      paypal_plan_id: MONTHLY,
      plan: 'monthly',
      paypal_id: 'PAYER123',
      payment_failed_at: null,
      cancellation_date: null,
    })
    expect(Date.parse(row().current_period_end as string)).toBeGreaterThan(Date.now() + 28 * DAY)
    expect(row().subscription_start_date).toBeTruthy()
    expect(resolveAccess(row())).toMatchObject({ kind: 'active', hasAccess: true, plan: 'monthly' })
    expect(templates()).toEqual(['subscription_confirmed'])
    expect(email.sendEmail.mock.calls[0][0]).toMatchObject({ dedupeKey: `subscription_confirmed:${SUB}`, userId: USER_ID, data: { plan: 'monthly', amount: 99 } })
    expect(notices()).toEqual(['new_subscriber'])
  })

  it('ACTIVE yearly: the plan comes from PayPal\'s plan id', async () => {
    db.seed('profiles', [profile()])
    const result = await syncProfileWithSubscription(sub({ plan_id: YEARLY, billing_info: { next_billing_time: inDays(365), last_payment: paid('690.00') } }))
    expect(result).toMatchObject({ ok: true, plan: 'yearly' })
    expect(row().plan).toBe('yearly')
  })

  it('APPROVED is live too', async () => {
    db.seed('profiles', [profile()])
    await syncProfileWithSubscription(sub({ status: 'APPROVED' }))
    expect(row()).toMatchObject({ user_type: 'subscription', subscription_id: SUB, paypal_status: 'APPROVED' })
    expect(resolveAccess(row()).hasAccess).toBe(true)
  })

  it('APPROVAL_PENDING changes nothing', async () => {
    db.seed('profiles', [profile()])
    expect(await syncProfileWithSubscription(sub({ status: 'APPROVAL_PENDING' }))).toEqual({ ok: false, reason: 'pending' })
    expect(row().user_type).toBe('trial')
    expect(db.writes).toHaveLength(0)
  })

  it('ACTIVE again (renewal): idempotent — period moves forward, nobody is e-mailed twice', async () => {
    db.seed('profiles', [profile()])
    await syncProfileWithSubscription(sub())
    email.sendEmail.mockClear()
    email.notifyAdmin.mockClear()
    const start = row().subscription_start_date
    const next = inDays(59)
    const result = await syncProfileWithSubscription(sub({ billing_info: { next_billing_time: next, failed_payments_count: 0, last_payment: paid() } }))
    expect(result).toMatchObject({ ok: true, transition: 'none' })
    expect(row().current_period_end).toBe(next)
    expect(row().subscription_start_date).toBe(start)
    expect(email.sendEmail).not.toHaveBeenCalled()
    expect(email.notifyAdmin).not.toHaveBeenCalled()
  })

  it('two concurrent activations (route + webhook) announce it once', async () => {
    db.seed('profiles', [profile()])
    const [a, b] = await Promise.all([syncProfileWithSubscription(sub()), syncProfileWithSubscription(sub())])
    const transitions = [a, b].map((r) => (r.ok ? r.transition : 'x')).sort()
    expect(transitions).toEqual(['activated', 'none'])
    expect(templates()).toEqual(['subscription_confirmed'])
  })

  it('CANCELLED: access stays until the end of the paid period, then the marker is released', async () => {
    const paidUntil = inDays(12)
    db.seed('profiles', [profile({ user_type: 'subscription', subscription_id: SUB, paypal_subscription_id: SUB, paypal_status: 'ACTIVE', plan: 'monthly', paypal_plan_id: MONTHLY, current_period_end: paidUntil, subscription_start_date: daysAgo(18) })])
    const result = await syncProfileWithSubscription(sub({ status: 'CANCELLED', status_update_time: new Date().toISOString(), billing_info: { last_payment: { time: daysAgo(18) } } }))
    expect(result).toMatchObject({ ok: true, transition: 'cancelled', accessUntil: paidUntil })
    expect(row()).toMatchObject({ paypal_status: 'CANCELLED', user_type: 'subscription', subscription_id: SUB, current_period_end: paidUntil, payment_failed_at: null })
    expect(row().cancellation_date).toBeTruthy()
    // the legacy column now holds the moment of cancellation, not access-until
    expect(Date.parse(row().paypal_cancellation_date as string)).toBeLessThanOrEqual(Date.now())
    expect(resolveAccess(row())).toEqual({ kind: 'cancelled', hasAccess: true, until: paidUntil })
    expect(templates()).toEqual(['subscription_cancelled'])
    expect(email.sendEmail.mock.calls[0][0]).toMatchObject({ dedupeKey: `subscription_cancelled:${SUB}`, data: { accessUntil: paidUntil } })
    expect(notices()).toEqual(['cancellation'])
  })

  it('CANCELLED: the paid-through date captured before cancelling wins over a guess', async () => {
    const captured = inDays(20)
    db.seed('profiles', [profile({ user_type: 'subscription', subscription_id: SUB, paypal_subscription_id: SUB, paypal_status: 'ACTIVE' })])
    const result = await syncProfileWithSubscription(sub({ status: 'CANCELLED', billing_info: {} }), { userId: USER_ID, accessUntil: captured })
    expect(result).toMatchObject({ ok: true, accessUntil: captured })
    expect(row().current_period_end).toBe(captured)
  })

  it('CANCELLED with nothing paid ahead: access ends now', async () => {
    db.seed('profiles', [profile({ user_type: 'subscription', subscription_id: SUB, paypal_subscription_id: SUB, paypal_status: 'ACTIVE' })])
    await syncProfileWithSubscription(sub({ status: 'CANCELLED', plan_id: 'P-UNKNOWNPLAN1', billing_info: {} }))
    expect(row()).toMatchObject({ paypal_status: 'CANCELLED', user_type: 'free', subscription_id: null })
    expect(resolveAccess(row())).toEqual({ kind: 'ended', hasAccess: false })
    expect(email.sendEmail.mock.calls[0][0]).toMatchObject({ template: 'subscription_cancelled', data: { accessUntil: null } })
  })

  it('CANCELLED twice: the access-until date and the e-mail are not repeated or moved', async () => {
    const paidUntil = inDays(12)
    db.seed('profiles', [profile({ user_type: 'subscription', subscription_id: SUB, paypal_subscription_id: SUB, paypal_status: 'ACTIVE', current_period_end: paidUntil })])
    const cancelled = sub({ status: 'CANCELLED', billing_info: {} })
    await syncProfileWithSubscription(cancelled)
    const cancelledAt = row().cancellation_date
    email.sendEmail.mockClear()
    const again = await syncProfileWithSubscription(cancelled)
    expect(again).toMatchObject({ ok: true, transition: 'none', accessUntil: paidUntil })
    expect(row().current_period_end).toBe(paidUntil)
    expect(row().cancellation_date).toBe(cancelledAt)
    expect(email.sendEmail).not.toHaveBeenCalled()
  })

  it('SUSPENDED: access closes, the customer and the owner are told once', async () => {
    db.seed('profiles', [profile({ user_type: 'subscription', subscription_id: SUB, paypal_subscription_id: SUB, paypal_status: 'ACTIVE', plan: 'monthly' })])
    const result = await syncProfileWithSubscription(sub({ status: 'SUSPENDED', billing_info: { failed_payments_count: 3 } }))
    expect(result).toMatchObject({ ok: true, transition: 'ended', status: 'SUSPENDED', paymentFailed: true })
    expect(row()).toMatchObject({ paypal_status: 'SUSPENDED', user_type: 'free', subscription_id: null })
    expect(row().payment_failed_at).toBeTruthy()
    expect(resolveAccess(row())).toEqual({ kind: 'suspended', hasAccess: false })
    expect(templates()).toEqual(['payment_failed'])
    expect(email.sendEmail.mock.calls[0][0]).toMatchObject({ dedupe: 'strict' })
    expect(notices()).toEqual(['payment_failed'])

    email.sendEmail.mockClear()
    email.notifyAdmin.mockClear()
    await syncProfileWithSubscription(sub({ status: 'SUSPENDED', billing_info: { failed_payments_count: 3 } }))
    expect(email.sendEmail).not.toHaveBeenCalled()
    expect(email.notifyAdmin).not.toHaveBeenCalled()
  })

  it('payment failed while still ACTIVE: access continues, flagged, one e-mail per streak; cleared when a charge succeeds', async () => {
    db.seed('profiles', [profile({ user_type: 'subscription', subscription_id: SUB, paypal_subscription_id: SUB, paypal_status: 'ACTIVE', plan: 'monthly' })])
    const failing = sub({ billing_info: { next_billing_time: inDays(2), failed_payments_count: 1, last_payment: paid('99.00', 31) } })

    const first = await syncProfileWithSubscription(failing)
    expect(first).toMatchObject({ ok: true, transition: 'none', paymentFailed: true })
    expect(resolveAccess(row())).toMatchObject({ kind: 'active', hasAccess: true, paymentFailed: true })
    expect(templates()).toEqual(['payment_failed'])
    const since = row().payment_failed_at

    email.sendEmail.mockClear()
    const second = await syncProfileWithSubscription(sub({ billing_info: { next_billing_time: inDays(2), failed_payments_count: 2, last_payment: paid('99.00', 31) } }))
    expect(second).toMatchObject({ ok: true, paymentFailed: false })
    expect(row().payment_failed_at).toBe(since)
    expect(email.sendEmail).not.toHaveBeenCalled()

    await syncProfileWithSubscription(sub())
    expect(row().payment_failed_at).toBeNull()
    expect(resolveAccess(row())).toMatchObject({ kind: 'active', paymentFailed: false })
  })

  it('SUSPENDED → ACTIVE again: access comes back', async () => {
    db.seed('profiles', [profile({ user_type: 'free', subscription_id: null, paypal_subscription_id: SUB, paypal_status: 'SUSPENDED', payment_failed_at: daysAgo(5) })])
    const result = await syncProfileWithSubscription(sub())
    expect(result).toMatchObject({ ok: true, transition: 'activated' })
    expect(row()).toMatchObject({ user_type: 'subscription', subscription_id: SUB, paypal_status: 'ACTIVE', payment_failed_at: null })
    expect(resolveAccess(row()).hasAccess).toBe(true)
  })

  it('EXPIRED: access closes and the "subscription ended" mail goes out once', async () => {
    db.seed('profiles', [profile({ user_type: 'subscription', subscription_id: SUB, paypal_subscription_id: SUB, paypal_status: 'ACTIVE' })])
    const result = await syncProfileWithSubscription(sub({ status: 'EXPIRED' }))
    expect(result).toMatchObject({ ok: true, transition: 'ended', status: 'EXPIRED' })
    expect(row()).toMatchObject({ paypal_status: 'EXPIRED', user_type: 'free', subscription_id: null })
    expect(resolveAccess(row())).toEqual({ kind: 'ended', hasAccess: false })
    expect(email.sendEmail.mock.calls[0][0]).toMatchObject({ template: 'subscription_ended', dedupeKey: `subscription_ended:${SUB}` })

    email.sendEmail.mockClear()
    await syncProfileWithSubscription(sub({ status: 'EXPIRED' }))
    expect(email.sendEmail).not.toHaveBeenCalled()
  })
})

describe('syncProfileWithSubscription — the yearly plan is one year with no renewal', () => {
  // One billing cycle at PayPal: no next billing time. PayPal may keep it ACTIVE or call it EXPIRED right away.
  const yearlySub = (status: string, paidDaysAgo: number) =>
    sub({ status, plan_id: YEARLY, start_time: daysAgo(paidDaysAgo), billing_info: { last_payment: { time: daysAgo(paidDaysAgo), amount: { value: '690.00', currency_code: 'ILS' } } } })

  for (const status of ['ACTIVE', 'EXPIRED']) {
    it(`just paid, PayPal says ${status}: a year of access, ending a year after the payment`, async () => {
      db.seed('profiles', [profile()])
      const paid = yearlySub(status, 1)
      const result = await syncProfileWithSubscription(paid)
      expect(result).toMatchObject({ ok: true, transition: 'activated', status: 'ACTIVE', plan: 'yearly' })
      expect(row()).toMatchObject({ user_type: 'subscription', subscription_id: SUB, paypal_status: 'ACTIVE', plan: 'yearly' })
      const end = Date.parse(row().current_period_end as string)
      expect(end).toBeGreaterThan(Date.now() + 362 * DAY)
      expect(end).toBeLessThan(Date.now() + 366 * DAY)
      expect(resolveAccess(row())).toMatchObject({ kind: 'active', hasAccess: true, plan: 'yearly', renewsAt: null, endsAt: row().current_period_end })
      expect(templates()).toEqual(['subscription_confirmed'])

      // the daily check sees the same thing again: nothing changes, nobody is e-mailed
      email.sendEmail.mockClear()
      await syncProfileWithSubscription(paid)
      expect(email.sendEmail).not.toHaveBeenCalled()
      expect(Date.parse(row().current_period_end as string)).toBe(end)
    })

    it(`the year is over, PayPal says ${status}: access closes and the "ended" mail goes out`, async () => {
      db.seed('profiles', [profile({ user_type: 'subscription', subscription_id: SUB, paypal_subscription_id: SUB, paypal_status: 'ACTIVE', plan: 'yearly', current_period_end: daysAgo(1) })])
      const result = await syncProfileWithSubscription(yearlySub(status, 367))
      expect(result).toMatchObject({ ok: true, transition: 'ended', status: 'EXPIRED' })
      expect(row()).toMatchObject({ paypal_status: 'EXPIRED', user_type: 'free', subscription_id: null })
      expect(resolveAccess(row())).toEqual({ kind: 'ended', hasAccess: false })
      expect(templates()).toEqual(['subscription_ended'])
    })
  }
})

describe('syncProfileWithSubscription — approval is not payment', () => {
  // The subscription is created in the buyer's browser: its status alone must never open the library.
  const trialRow = () => expect(row()).toMatchObject({ user_type: 'trial', paypal_subscription_id: null })

  it('approved or active but never charged (future start date, approval never captured) → nothing changes', async () => {
    for (const status of ['APPROVED', 'ACTIVE']) {
      db.seed('profiles', [profile()])
      expect(await syncProfileWithSubscription(sub({ status, start_time: inDays(3000), billing_info: { next_billing_time: inDays(3000) } }))).toEqual({ ok: false, reason: 'pending' })
      trialRow()
    }
    expect(db.writes).toHaveLength(0)
    expect(email.sendEmail).not.toHaveBeenCalled()
  })

  it('a first payment below the price of the plan, in another currency, or with overridden plan terms → refused', async () => {
    const cases: Partial<PayPalSubscription>[] = [
      { billing_info: { next_billing_time: inDays(29), last_payment: paid('1.00') } },
      { billing_info: { next_billing_time: inDays(29), last_payment: { time: daysAgo(0), amount: { value: '99.00', currency_code: 'USD' } } } },
      { plan_overridden: true },
      { plan_id: YEARLY, billing_info: { last_payment: paid('99.00') } },
    ]
    for (const override of cases) {
      db.seed('profiles', [profile()])
      expect(await syncProfileWithSubscription(sub(override))).toEqual({ ok: false, reason: 'not_our_terms' })
      trialRow()
    }
    expect(db.writes).toHaveLength(0)
  })

  it('an existing subscriber is never cut off by a later price change (renewals are not re-priced)', async () => {
    db.seed('profiles', [profile({ user_type: 'subscription', subscription_id: SUB, paypal_subscription_id: SUB, paypal_status: 'ACTIVE', plan: 'monthly' })])
    const result = await syncProfileWithSubscription(sub({ billing_info: { next_billing_time: inDays(20), last_payment: paid('1.00', 10) } }))
    expect(result).toMatchObject({ ok: true })
    expect(resolveAccess(row()).hasAccess).toBe(true)
  })
})

describe('syncProfileWithSubscription — rows PayPal may never downgrade', () => {
  for (const status of ['CANCELLED', 'SUSPENDED', 'EXPIRED']) {
    it(`Manual access survives ${status}`, async () => {
      db.seed('profiles', [profile({ user_type: 'subscription', subscription_id: 'Manual', paypal_subscription_id: SUB, paypal_status: 'ACTIVE' })])
      const result = await syncProfileWithSubscription(sub({ status, billing_info: {} }))
      expect(result.ok).toBe(true)
      // PayPal's own columns are recorded truthfully…
      expect(row().paypal_status).toBe(status)
      // …but the access columns are untouched
      expect(row()).toMatchObject({ user_type: 'subscription', subscription_id: 'Manual' })
      expect(resolveAccess(row())).toEqual({ kind: 'active', hasAccess: true, manual: true })
    })

    it(`an admin survives ${status}`, async () => {
      db.seed('profiles', [profile({ is_admin: true, user_type: 'admin', subscription_id: 'Admin', paypal_subscription_id: SUB, paypal_status: 'ACTIVE' })])
      await syncProfileWithSubscription(sub({ status, billing_info: {} }))
      expect(row()).toMatchObject({ is_admin: true, user_type: 'admin', subscription_id: 'Admin', paypal_status: status })
      expect(resolveAccess(row())).toEqual({ kind: 'admin', hasAccess: true })
    })
  }

  it('a Manual row that also pays keeps the Manual marker when the subscription goes live', async () => {
    db.seed('profiles', [profile({ user_type: 'subscription', subscription_id: 'Manual' })])
    await syncProfileWithSubscription(sub())
    expect(row()).toMatchObject({ user_type: 'subscription', subscription_id: 'Manual', paypal_status: 'ACTIVE', paypal_subscription_id: SUB })
  })

  it('an admin flagged only by is_admin is not turned into a subscriber or a free user', async () => {
    db.seed('profiles', [profile({ is_admin: true, user_type: 'free', subscription_id: null })])
    await syncProfileWithSubscription(sub())
    expect(row()).toMatchObject({ is_admin: true, user_type: 'free', subscription_id: null, paypal_status: 'ACTIVE' })
  })
})

describe('syncProfileWithSubscription — stale subscriptions and ownership', () => {
  const current = () => profile({ user_type: 'subscription', subscription_id: SUB, paypal_subscription_id: SUB, paypal_status: 'ACTIVE', plan: 'yearly', current_period_end: inDays(200) })

  for (const status of ['CANCELLED', 'SUSPENDED', 'EXPIRED']) {
    it(`an OLD subscription turning ${status} does not touch a profile bound to a newer one`, async () => {
      db.seed('profiles', [current()])
      const before = { ...row() }
      const result = await syncProfileWithSubscription(sub({ id: OLD_SUB, status, billing_info: {} }))
      expect(result).toEqual({ ok: false, reason: 'stale_subscription' })
      expect(row()).toEqual(before)
      expect(db.writes).toHaveLength(0)
      expect(email.sendEmail).not.toHaveBeenCalled()
    })
  }

  it('a NEW live subscription takes over from an old cancelled one', async () => {
    db.seed('profiles', [profile({ user_type: 'subscription', subscription_id: OLD_SUB, paypal_subscription_id: OLD_SUB, paypal_status: 'CANCELLED', current_period_end: inDays(3), cancellation_date: daysAgo(2), subscription_start_date: daysAgo(90) })])
    const result = await syncProfileWithSubscription(sub({ plan_id: YEARLY, billing_info: { next_billing_time: inDays(365), last_payment: paid('690.00') } }))
    expect(result).toMatchObject({ ok: true, transition: 'activated', plan: 'yearly' })
    expect(row()).toMatchObject({ paypal_subscription_id: SUB, subscription_id: SUB, paypal_status: 'ACTIVE', plan: 'yearly', cancellation_date: null })
    expect(Date.parse(row().subscription_start_date as string)).toBeGreaterThan(Date.now() - 2 * DAY)
  })

  it('the user is resolved from custom_id, then from the stored subscription id — never from anywhere else', async () => {
    db.seed('profiles', [profile(), profile({ id: OTHER_USER_ID, email: 'other@example.com', paypal_subscription_id: SUB, paypal_status: 'ACTIVE', user_type: 'subscription', subscription_id: SUB })])
    // custom_id is not a uuid → falls back to the profile bound to this subscription
    const result = await syncProfileWithSubscription(sub({ custom_id: 'not-a-uuid', status: 'SUSPENDED' }))
    expect(result).toMatchObject({ ok: true, userId: OTHER_USER_ID })
    expect(row().paypal_status).toBeNull()
  })

  it('unknown subscription / unknown user → no_user, nothing written', async () => {
    db.seed('profiles', [profile()])
    expect(await syncProfileWithSubscription(sub({ custom_id: undefined }))).toEqual({ ok: false, reason: 'no_user' })
    expect(await syncProfileWithSubscription(sub({ id: 'not-a-paypal-id' }))).toEqual({ ok: false, reason: 'no_user' })
    expect(db.writes).toHaveLength(0)
  })
})

describe('syncProfileWithSubscription — before the migration is applied', () => {
  const NEW_COLUMNS = ['current_period_end', 'paypal_plan_id', 'plan', 'payment_failed_at']
  const legacy = (overrides = {}) => {
    const p = profile(overrides)
    for (const column of [...NEW_COLUMNS, 'marketing_opt_in']) delete p[column]
    return p
  }

  it('falls back to the legacy columns instead of failing the activation', async () => {
    db.missingColumns.profiles = NEW_COLUMNS
    db.seed('profiles', [legacy()])
    const result = await syncProfileWithSubscription(sub())
    expect(result).toMatchObject({ ok: true, transition: 'activated' })
    expect(row()).toMatchObject({ user_type: 'subscription', subscription_id: SUB, paypal_status: 'ACTIVE' })
    expect(row()).not.toHaveProperty('plan')
    expect(resolveAccess(row()).hasAccess).toBe(true)
  })

  it('a cancellation still stores access-until in the legacy column', async () => {
    db.missingColumns.profiles = NEW_COLUMNS
    db.seed('profiles', [legacy({ user_type: 'subscription', subscription_id: SUB, paypal_subscription_id: SUB, paypal_status: 'ACTIVE' })])
    const until = inDays(10)
    await syncProfileWithSubscription(sub({ status: 'CANCELLED', billing_info: {} }), { userId: USER_ID, accessUntil: until })
    expect(row().paypal_cancellation_date).toBe(until)
    expect(resolveAccess(row())).toEqual({ kind: 'cancelled', hasAccess: true, until })
  })
})
