import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeDb, USER_ID, profile } from './helpers/fakeSupabase'

// The real route, the real webhook handler, the real PayPal module and the real profile sync.
// Mocked: the network (PayPal REST via fetch), the database (in-memory) and outgoing e-mail.

const state = vi.hoisted(() => ({ db: null as unknown, configured: true }))
const email = vi.hoisted(() => ({
  sendEmail: vi.fn<(input: Record<string, unknown>) => Promise<{ status: 'sent' }>>(async () => ({ status: 'sent' })),
  notifyAdmin: vi.fn<(...args: unknown[]) => Promise<{ status: 'sent' }>>(async () => ({ status: 'sent' })),
}))

vi.mock('@/lib/supabase/admin', () => ({
  isAdminClientConfigured: () => state.configured,
  createAdminClient: () => state.db,
}))
vi.mock('@/lib/email', () => email)

import { POST } from '@/app/api/webhooks/paypal/route'
import { resolveAccess } from '@/lib/access'

const SUB = 'I-ABC123DEF456'
const MONTHLY = 'P-MONTHLY0001'
const DAY = 24 * 60 * 60 * 1000

let db: FakeDb
/** What "PayPal" answers. Tests change these. */
let paypal: { signature: 'SUCCESS' | 'FAILURE'; subscription: Record<string, unknown> | null; subscriptionError: boolean }
let subscriptionReads = 0

function installFetch() {
  subscriptionReads = 0
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL) => {
      const url = String(input)
      const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
      if (url.endsWith('/v1/oauth2/token')) return json({ access_token: 'token', expires_in: 3600 })
      if (url.endsWith('/v1/notifications/verify-webhook-signature')) return json({ verification_status: paypal.signature })
      if (url.includes('/v1/billing/subscriptions/')) {
        subscriptionReads++
        if (paypal.subscriptionError) return json({ name: 'INTERNAL_SERVICE_ERROR' }, 500)
        return paypal.subscription ? json(paypal.subscription) : json({ name: 'RESOURCE_NOT_FOUND' }, 404)
      }
      throw new Error(`unexpected PayPal call: ${url}`)
    }),
  )
}

function activeSubscription(overrides: Record<string, unknown> = {}) {
  return {
    id: SUB,
    status: 'ACTIVE',
    plan_id: MONTHLY,
    custom_id: USER_ID,
    start_time: new Date().toISOString(),
    billing_info: { next_billing_time: new Date(Date.now() + 30 * DAY).toISOString(), failed_payments_count: 0, last_payment: { time: new Date().toISOString(), amount: { value: '99.00', currency_code: 'ILS' } } },
    ...overrides,
  }
}

function deliver(event: Record<string, unknown>, raw?: string) {
  return POST(
    new Request('https://example.com/api/webhooks/paypal', {
      method: 'POST',
      headers: {
        'paypal-auth-algo': 'SHA256withRSA',
        'paypal-cert-url': 'https://api.paypal.com/cert',
        'paypal-transmission-id': 't-1',
        'paypal-transmission-sig': 'sig',
        'paypal-transmission-time': new Date().toISOString(),
      },
      body: raw ?? JSON.stringify(event),
    }),
  )
}

const activated = { id: 'WH-ACTIVATED-0001', event_type: 'BILLING.SUBSCRIPTION.ACTIVATED', create_time: '2026-12-02T09:00:00Z', resource: { id: SUB } }
const sale = {
  id: 'WH-SALE-0001',
  event_type: 'PAYMENT.SALE.COMPLETED',
  create_time: '2026-12-02T09:00:05Z',
  resource: { id: 'SALE12345678', billing_agreement_id: SUB, amount: { total: '99.00', currency: 'ILS' }, state: 'completed' },
}

const ledger = () => db.rows('billing_events')
const row = () => db.rows('profiles')[0]

beforeEach(() => {
  db = new FakeDb().seed('profiles', [profile()])
  state.db = db
  state.configured = true
  paypal = { signature: 'SUCCESS', subscription: activeSubscription(), subscriptionError: false }
  email.sendEmail.mockClear()
  email.notifyAdmin.mockClear()
  process.env.PAYPAL_MODE = 'sandbox'
  process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID = 'client-id-for-tests'
  process.env.PAYPAL_CLIENT_SECRET = 'client-secret-for-tests'
  process.env.PAYPAL_WEBHOOK_ID = 'WEBHOOKID123'
  process.env.NEXT_PUBLIC_PAYPAL_PLAN_ID_MONTHLY = MONTHLY
  process.env.NEXT_PUBLIC_PAYPAL_PLAN_ID_YEARLY = 'P-YEARLY00001'
  installFetch()
})

describe('PayPal webhook — verification', () => {
  it('a bad signature is rejected with 401 and leaves no trace', async () => {
    paypal.signature = 'FAILURE'
    const res = await deliver(activated)
    expect(res.status).toBe(401)
    expect(ledger()).toHaveLength(0)
    expect(row().paypal_status).toBeNull()
    expect(subscriptionReads).toBe(0)
  })

  it('missing signature headers → 401 without calling PayPal for the subscription', async () => {
    const res = await POST(new Request('https://example.com/api/webhooks/paypal', { method: 'POST', body: JSON.stringify(activated) }))
    expect(res.status).toBe(401)
    expect(ledger()).toHaveLength(0)
  })

  it('no webhook id configured → fails closed', async () => {
    delete process.env.PAYPAL_WEBHOOK_ID
    expect((await deliver(activated)).status).toBe(401)
    expect(ledger()).toHaveLength(0)
  })
})

describe('PayPal webhook — idempotency on duplicate event ids', () => {
  it('the same event delivered twice is recorded once, applied once, e-mailed once', async () => {
    const first = await deliver(activated)
    expect(first.status).toBe(200)
    expect(await first.json()).toEqual({ received: true, handled: true })

    const second = await deliver(activated)
    expect(second.status).toBe(200)
    expect(await second.json()).toEqual({ received: true, handled: false, duplicate: true })

    expect(ledger()).toHaveLength(1)
    expect(ledger()[0]).toMatchObject({ paypal_event_id: 'WH-ACTIVATED-0001', event_type: 'BILLING.SUBSCRIPTION.ACTIVATED', user_id: USER_ID, paypal_subscription_id: SUB, status_after: 'ACTIVE', plan: 'monthly' })
    expect(ledger()[0].processed_at).toBeTruthy()
    // the duplicate did not even ask PayPal for the subscription again
    expect(subscriptionReads).toBe(1)
    expect(db.writes.filter((w) => w.table === 'profiles')).toHaveLength(1)
    expect(email.sendEmail).toHaveBeenCalledTimes(1)
    expect(row()).toMatchObject({ user_type: 'subscription', subscription_id: SUB, paypal_status: 'ACTIVE', plan: 'monthly' })
  })

  it('five simultaneous deliveries of one event still produce one ledger row and one e-mail', async () => {
    const responses = await Promise.all(Array.from({ length: 5 }, () => deliver(activated)))
    expect(responses.every((r) => r.status === 200)).toBe(true)
    expect(ledger()).toHaveLength(1)
    expect(email.sendEmail).toHaveBeenCalledTimes(1)
  })

  it('different events for the same subscription are separate ledger rows, and the customer is announced once', async () => {
    await deliver(activated)
    await deliver(sale)
    expect(ledger().map((e) => e.event_type)).toEqual(['BILLING.SUBSCRIPTION.ACTIVATED', 'PAYMENT.SALE.COMPLETED'])
    expect(email.sendEmail).toHaveBeenCalledTimes(1)
  })

  it('a delivery that failed half-way is retried on redelivery — same row, completed then', async () => {
    paypal.subscriptionError = true
    const failed = await deliver(activated)
    expect(failed.status).toBe(500)
    expect(ledger()).toHaveLength(1)
    expect(ledger()[0].processed_at).toBeNull()
    expect(row().paypal_status).toBeNull()

    paypal.subscriptionError = false
    const retried = await deliver(activated)
    expect(retried.status).toBe(200)
    expect(await retried.json()).toEqual({ received: true, handled: true })
    expect(ledger()).toHaveLength(1)
    expect(ledger()[0].processed_at).toBeTruthy()
    expect(row().paypal_status).toBe('ACTIVE')

    // and a third delivery is a plain duplicate again
    expect(await (await deliver(activated)).json()).toMatchObject({ duplicate: true })
    expect(email.sendEmail).toHaveBeenCalledTimes(1)
  })

  it('a replayed OLD event cannot roll a profile back: state always comes from PayPal now', async () => {
    await deliver(activated)
    // PayPal has since cancelled the subscription; an old "activated" with a new event id arrives late
    paypal.subscription = activeSubscription({ status: 'CANCELLED', billing_info: {} })
    await deliver({ ...activated, id: 'WH-ACTIVATED-LATE' })
    expect(row().paypal_status).toBe('CANCELLED')
  })
})

describe('PayPal webhook — what gets recorded', () => {
  it('a payment is recorded with amount and currency', async () => {
    const res = await deliver(sale)
    expect(res.status).toBe(200)
    expect(ledger()[0]).toMatchObject({ event_type: 'PAYMENT.SALE.COMPLETED', amount: 99, currency: 'ILS', paypal_subscription_id: SUB, user_id: USER_ID, occurred_at: '2026-12-02T09:00:05.000Z' })
    expect(ledger()[0].raw).toMatchObject({ id: 'WH-SALE-0001' })
  })

  it('a failed payment is recorded and flags the profile without closing access', async () => {
    await deliver(activated)
    paypal.subscription = activeSubscription({ billing_info: { next_billing_time: new Date(Date.now() + 2 * DAY).toISOString(), failed_payments_count: 1, last_payment: { time: new Date(Date.now() - 31 * DAY).toISOString(), amount: { value: '99.00', currency_code: 'ILS' } } } })
    await deliver({ id: 'WH-FAILED-0001', event_type: 'BILLING.SUBSCRIPTION.PAYMENT.FAILED', resource: { id: SUB } })
    expect(ledger().map((e) => e.event_type)).toContain('BILLING.SUBSCRIPTION.PAYMENT.FAILED')
    expect(row().payment_failed_at).toBeTruthy()
    expect(resolveAccess(row())).toMatchObject({ hasAccess: true, paymentFailed: true })
    expect(email.sendEmail.mock.calls.map(([i]) => i.template)).toEqual(['subscription_confirmed', 'payment_failed'])
  })

  it('a refund is recorded against the right customer (found through the sale) and does NOT change access', async () => {
    await deliver(activated)
    await deliver(sale)
    const before = { ...row(), paypal_last_sync_at: null }
    const res = await deliver({
      id: 'WH-REFUND-0001',
      event_type: 'PAYMENT.SALE.REFUNDED',
      resource: { id: 'REFUND999999', sale_id: 'SALE12345678', amount: { total: '-99.00', currency: 'ILS' } },
    })
    expect(res.status).toBe(200)
    const refund = ledger().find((e) => e.event_type === 'PAYMENT.SALE.REFUNDED')!
    expect(refund).toMatchObject({ user_id: USER_ID, paypal_subscription_id: SUB, amount: 99, currency: 'ILS' })
    expect(refund.processed_at).toBeTruthy()
    expect({ ...row(), paypal_last_sync_at: null }).toEqual(before)
    expect(resolveAccess(row()).hasAccess).toBe(true)
  })

  it('a reversal is recorded too', async () => {
    await deliver({ id: 'WH-REVERSED-0001', event_type: 'PAYMENT.SALE.REVERSED', resource: { id: 'SALE12345678', billing_agreement_id: SUB, amount: { total: '99.00', currency: 'ILS' } } })
    expect(ledger()[0]).toMatchObject({ event_type: 'PAYMENT.SALE.REVERSED', amount: 99, user_id: USER_ID })
  })

  it('an event type we do not act on is still recorded (and acknowledged)', async () => {
    const res = await deliver({ id: 'WH-OTHER-0001', event_type: 'CUSTOMER.DISPUTE.CREATED', resource: { dispute_id: 'PP-D-1' } })
    expect(await res.json()).toEqual({ received: true, handled: false })
    expect(ledger()).toHaveLength(1)
    expect(ledger()[0]).toMatchObject({ event_type: 'CUSTOMER.DISPUTE.CREATED', user_id: null })
    expect(ledger()[0].processed_at).toBeTruthy()
    expect(subscriptionReads).toBe(0)
  })

  it('a subscription nobody here owns is recorded and ignored, never 500 (retries would not help)', async () => {
    paypal.subscription = activeSubscription({ custom_id: '99999999-9999-4999-8999-999999999999' })
    const res = await deliver(activated)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ received: true, handled: false })
    expect(ledger()[0].processed_at).toBeTruthy()
    expect(row().paypal_status).toBeNull()
  })

  it('invalid JSON → 400 (after a valid signature cannot happen; guards the parser)', async () => {
    const res = await deliver({}, 'not json')
    expect([400, 401]).toContain(res.status)
    expect(ledger()).toHaveLength(0)
  })
})

describe('PayPal webhook — degraded environments', () => {
  it('service role missing → 500 so PayPal retries later', async () => {
    state.configured = false
    expect((await deliver(activated)).status).toBe(500)
  })

  it('ledger table not there yet (migration pending): billing still works, just unrecorded', async () => {
    db.missingTables.add('billing_events')
    const res = await deliver(activated)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ received: true, handled: true })
    expect(row()).toMatchObject({ paypal_status: 'ACTIVE', user_type: 'subscription' })
    // without the ledger a redelivery is applied again — harmless, the sync is idempotent
    await deliver(activated)
    expect(email.sendEmail).toHaveBeenCalledTimes(1)
  })
})
