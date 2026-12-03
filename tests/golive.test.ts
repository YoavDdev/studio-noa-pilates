import { TRIAL_DAYS } from '@/lib/access'
import { describe, expect, it } from 'vitest'
import { checkPlan } from '@/lib/billing/golive'
import { attentionList, computeMetrics } from '@/components/admin/metrics'
import type { AdminUser } from '@/components/admin/model'
import { PRICES } from '@/config/site'
import type { PayPalPlan } from '@/lib/paypal'

// `cycles`: 0 = renews until cancelled (monthly), 1 = a single cycle (yearly: one year, no renewal).
const plan = (value: string, currency: string, unit: string, count = 1, extra: Partial<PayPalPlan> = {}, cycles = 0): PayPalPlan => ({
  id: 'P-TESTPLAN0001',
  status: 'ACTIVE',
  billing_cycles: [
    { tenure_type: 'REGULAR', total_cycles: cycles, frequency: { interval_unit: unit, interval_count: count }, pricing_scheme: { fixed_price: { value, currency_code: currency } } },
  ],
  ...extra,
})

describe('go-live: does the PayPal plan match the site?', () => {
  it('accepts the exact price, ILS and interval', () => {
    expect(checkPlan(plan('99.00', 'ILS', 'MONTH'), 'monthly', 99).state).toBe('ok')
    expect(checkPlan(plan('990', 'ILS', 'YEAR', 1, {}, 1), 'yearly', 990).state).toBe('ok')
    expect(checkPlan(plan('990.00', 'ILS', 'MONTH', 12, {}, 1), 'yearly', 990).state).toBe('ok')
  })

  it('rejects a wrong price, currency or interval — and says which', () => {
    expect(checkPlan(plan('89.00', 'ILS', 'MONTH'), 'monthly', 99)).toMatchObject({ state: 'fail', detail: expect.stringContaining('89') })
    expect(checkPlan(plan('99.00', 'USD', 'MONTH'), 'monthly', 99)).toMatchObject({ state: 'fail', detail: expect.stringContaining('USD') })
    expect(checkPlan(plan('99.00', 'ILS', 'YEAR'), 'monthly', 99).state).toBe('fail')
    expect(checkPlan(plan('990.00', 'ILS', 'MONTH'), 'yearly', 990).state).toBe('fail')
  })

  it('the yearly plan must NOT renew, the monthly plan must', () => {
    expect(checkPlan(plan('990', 'ILS', 'YEAR'), 'yearly', 990)).toMatchObject({ state: 'fail', detail: expect.stringContaining('total_cycles = 1') })
    expect(checkPlan(plan('990', 'ILS', 'YEAR', 1, {}, 2), 'yearly', 990).state).toBe('fail')
    expect(checkPlan(plan('99.00', 'ILS', 'MONTH', 1, {}, 12), 'monthly', 99)).toMatchObject({ state: 'fail', detail: expect.stringContaining('total_cycles = 0') })
  })

  it('rejects a missing, inactive or trial-carrying plan', () => {
    expect(checkPlan(null, 'monthly', 99).state).toBe('fail')
    expect(checkPlan(plan('99.00', 'ILS', 'MONTH', 1, { status: 'INACTIVE' }), 'monthly', 99).state).toBe('fail')
    const withTrial = plan('99.00', 'ILS', 'MONTH')
    withTrial.billing_cycles!.unshift({ tenure_type: 'TRIAL', frequency: { interval_unit: 'MONTH', interval_count: 1 } })
    expect(checkPlan(withTrial, 'monthly', 99).state).toBe('fail')
  })
})

describe('overview numbers', () => {
  const NOW = Date.parse('2026-12-02T10:00:00.000Z')
  const DAY = 86_400_000
  const iso = (offsetDays: number) => new Date(NOW + offsetDays * DAY).toISOString()
  let n = 0
  const user = (o: Partial<AdminUser>): AdminUser => ({
    id: `u${++n}`,
    email: `u${n}@example.com`,
    full_name: null,
    user_type: 'free',
    subscription_id: null,
    is_admin: false,
    trial_start_date: null,
    subscription_start_date: null,
    cancellation_date: null,
    paypal_status: null,
    paypal_subscription_id: null,
    paypal_cancellation_date: null,
    created_at: iso(-100),
    ...o,
  })
  const paying = (plan: 'monthly' | 'yearly', o: Partial<AdminUser> = {}) =>
    user({ user_type: 'subscription', subscription_id: 'I-AAAAAA111111', paypal_subscription_id: 'I-AAAAAA111111', paypal_status: 'ACTIVE', plan, current_period_end: iso(10), subscription_start_date: iso(-20), ...o })

  const users = [
    paying('monthly'),
    paying('monthly', { payment_failed_at: iso(-1) }),
    paying('yearly'),
    user({ user_type: 'subscription', subscription_id: 'Manual' }), // complimentary: not revenue
    user({ is_admin: true }),
    user({ user_type: 'trial', trial_start_date: iso(-(TRIAL_DAYS - 1)), created_at: iso(-(TRIAL_DAYS - 1)) }), // ends in 1 day
    user({ user_type: 'trial', trial_start_date: iso(0), created_at: iso(0) }), // just started: ends in TRIAL_DAYS days
    user({ user_type: 'trial', trial_start_date: iso(-(TRIAL_DAYS + 10)), created_at: iso(-40) }), // expired 10 days ago, did not convert
    paying('monthly', { trial_start_date: iso(-(TRIAL_DAYS + 15)), created_at: iso(-45) }), // trial ended 15 days ago, converted
    user({ paypal_status: 'SUSPENDED', paypal_subscription_id: 'I-BBBBBB222222', payment_failed_at: iso(-8) }),
    user({ user_type: 'subscription', subscription_id: 'I-CCCCCC333333', paypal_subscription_id: 'I-CCCCCC333333', paypal_status: 'CANCELLED', current_period_end: iso(6), cancellation_date: iso(-4) }),
  ]

  it('paying split, MRR from the configured prices, signups, conversion, churn', () => {
    const m = computeMetrics(users, NOW)
    expect(m.payingNow).toBe(4)
    expect(m.payingMonthly).toBe(3)
    expect(m.payingYearly).toBe(1)
    expect(m.mrr).toBe(Math.round(3 * PRICES.monthly + PRICES.yearly / 12))
    expect(m.byStatus).toMatchObject({ paying: 3, payment_failed: 1, manual: 1, admin: 1, trial: 2, trial_expired: 1, suspended: 1, cancelled: 1 })
    expect(m.signups7).toBe(2)
    expect(m.signups30).toBe(2)
    expect(m.trialsEnded30).toBe(2)
    expect(m.trialsConverted30).toBe(1)
    expect(m.conversionRate).toBe(0.5)
    expect(m.churned30).toBe(1)
    expect(m.trialsEndingWeek).toBe(2) // the trial is shorter than a week, so every running trial ends within it
  })

  it('needs-attention: failed payments first, then suspended, then trials about to end', () => {
    expect(attentionList(users, NOW).map((i) => i.reason)).toEqual(['payment_failed', 'suspended', 'trial_ending'])
  })
})
