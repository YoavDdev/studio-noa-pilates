import { describe, expect, it } from 'vitest'
import { TRIAL_DAYS, accessUntilOf, getTrialDaysRemaining, getUserType, hasPremiumAccess, resolveAccess, type AccessProfile } from '@/lib/access'
import { statusExplanation, userStatus, type AdminUser } from '@/components/admin/model'

const NOW = new Date('2026-12-02T10:00:00.000Z')
const DAY = 24 * 60 * 60 * 1000
const daysAgo = (n: number) => new Date(NOW.getTime() - n * DAY).toISOString()
const inDays = (n: number) => new Date(NOW.getTime() + n * DAY).toISOString()
const SUB = 'I-ABC123DEF456'

const base: AccessProfile = { is_admin: false, user_type: 'free', subscription_id: null, trial_start_date: null, paypal_status: null }
const at = (p: AccessProfile) => resolveAccess({ ...base, ...p }, NOW)
/** The back-office state of the same profile (src/components/admin/model.ts). */
const state = (p: AccessProfile) => userStatus({ ...base, ...p, id: 'x', email: null, full_name: null, created_at: daysAgo(40) } as AdminUser, NOW.getTime())

describe('resolveAccess — every customer state', () => {
  it('no profile → free, no access', () => {
    expect(resolveAccess(null, NOW)).toEqual({ kind: 'free', hasAccess: false })
    expect(resolveAccess(undefined, NOW).hasAccess).toBe(false)
  })

  it('admin (any of the three markers) always has access, whatever PayPal says', () => {
    expect(at({ is_admin: true })).toEqual({ kind: 'admin', hasAccess: true })
    expect(at({ user_type: 'admin' }).kind).toBe('admin')
    expect(at({ subscription_id: 'Admin' }).kind).toBe('admin')
    expect(at({ is_admin: true, paypal_status: 'SUSPENDED', paypal_subscription_id: SUB }).kind).toBe('admin')
    expect(state({ is_admin: true })).toBe('admin')
  })

  it('manual grant → active + manual, and no PayPal status can revoke it', () => {
    for (const paypal_status of [null, 'CANCELLED', 'SUSPENDED', 'EXPIRED', 'ACTIVE']) {
      const access = at({ user_type: 'subscription', subscription_id: 'Manual', paypal_status, paypal_subscription_id: SUB })
      expect(access).toEqual({ kind: 'active', hasAccess: true, manual: true })
    }
    expect(state({ user_type: 'subscription', subscription_id: 'Manual', paypal_status: 'CANCELLED' })).toBe('manual')
  })

  it('active monthly → access, plan and next charge exposed', () => {
    const access = at({ user_type: 'subscription', subscription_id: SUB, paypal_subscription_id: SUB, paypal_status: 'ACTIVE', plan: 'monthly', current_period_end: inDays(12) })
    expect(access).toEqual({ kind: 'active', hasAccess: true, manual: false, paymentFailed: false, plan: 'monthly', renewsAt: inDays(12), endsAt: null })
    expect(state({ user_type: 'subscription', subscription_id: SUB, paypal_subscription_id: SUB, paypal_status: 'ACTIVE', plan: 'monthly' })).toBe('paying')
  })

  it('active yearly → access, plan yearly', () => {
    const access = at({ user_type: 'subscription', subscription_id: SUB, paypal_subscription_id: SUB, paypal_status: 'ACTIVE', plan: 'yearly', current_period_end: inDays(300) })
    expect(access.kind).toBe('active')
    expect(access.kind === 'active' && access.plan).toBe('yearly')
    // A fixed term: it ends on a date and nothing renews.
    expect(access).toMatchObject({ renewsAt: null, endsAt: inDays(300) })
    expect(access.hasAccess).toBe(true)
  })

  it('yearly whose year is over → ended, even if the stored status still says ACTIVE', () => {
    const yearly = (end: string) => at({ user_type: 'subscription', subscription_id: SUB, paypal_subscription_id: SUB, paypal_status: 'ACTIVE', plan: 'yearly', current_period_end: end })
    expect(yearly(inDays(-2))).toEqual({ kind: 'ended', hasAccess: false })
    // a day of grace for clock differences
    expect(yearly(new Date(NOW.getTime() - 3_600_000).toISOString()).hasAccess).toBe(true)
  })

  it('APPROVED (first charge pending) counts as active', () => {
    expect(at({ user_type: 'subscription', subscription_id: SUB, paypal_status: 'APPROVED' }).hasAccess).toBe(true)
  })

  it('active before the migration (no plan / period columns) still resolves', () => {
    const access = at({ user_type: 'subscription', subscription_id: SUB, paypal_status: 'ACTIVE' })
    expect(access).toMatchObject({ kind: 'active', hasAccess: true, plan: null, renewsAt: null, paymentFailed: false })
  })

  it('payment failed while PayPal still retries (ACTIVE) → access continues, flagged', () => {
    const p = { user_type: 'subscription', subscription_id: SUB, paypal_subscription_id: SUB, paypal_status: 'ACTIVE', plan: 'monthly', payment_failed_at: daysAgo(1) }
    const access = at(p)
    expect(access).toMatchObject({ kind: 'active', hasAccess: true, paymentFailed: true })
    expect(state(p)).toBe('payment_failed')
  })

  it('suspended → no access', () => {
    const p = { user_type: 'free', subscription_id: null, paypal_subscription_id: SUB, paypal_status: 'SUSPENDED', payment_failed_at: daysAgo(9) }
    expect(at(p)).toEqual({ kind: 'suspended', hasAccess: false })
    // even if the marker columns were left behind
    expect(at({ ...p, user_type: 'subscription', subscription_id: SUB }).hasAccess).toBe(false)
    expect(state(p)).toBe('suspended')
  })

  it('cancelled, paid through (current_period_end in the future) → access until that date', () => {
    const p = { user_type: 'subscription', subscription_id: SUB, paypal_subscription_id: SUB, paypal_status: 'CANCELLED', current_period_end: inDays(9), cancellation_date: daysAgo(2) }
    expect(at(p)).toEqual({ kind: 'cancelled', hasAccess: true, until: inDays(9) })
    expect(state(p)).toBe('cancelled')
  })

  it('cancelled, paid through — legacy rows keep working through paypal_cancellation_date', () => {
    expect(at({ user_type: 'subscription', subscription_id: SUB, paypal_status: 'CANCELLED', paypal_cancellation_date: inDays(3) })).toEqual({
      kind: 'cancelled',
      hasAccess: true,
      until: inDays(3),
    })
  })

  it('current_period_end wins over the legacy column (which now holds the cancellation moment)', () => {
    const p = { paypal_status: 'CANCELLED', current_period_end: inDays(5), paypal_cancellation_date: daysAgo(3) }
    expect(accessUntilOf(p)).toBe(inDays(5))
    expect(at(p).hasAccess).toBe(true)
  })

  it('cancelled, expired (period over) → ended, no access — even one second after', () => {
    const justOver = new Date(NOW.getTime() - 1000).toISOString()
    expect(at({ user_type: 'subscription', subscription_id: SUB, paypal_status: 'CANCELLED', current_period_end: justOver })).toEqual({ kind: 'ended', hasAccess: false })
    expect(at({ user_type: 'free', paypal_status: 'CANCELLED', current_period_end: daysAgo(20) }).kind).toBe('ended')
    expect(at({ user_type: 'free', paypal_status: 'CANCELLED' }).kind).toBe('ended')
    expect(state({ user_type: 'free', paypal_status: 'CANCELLED', current_period_end: daysAgo(20) })).toBe('ended')
  })

  it('EXPIRED → ended, no access', () => {
    expect(at({ user_type: 'subscription', subscription_id: SUB, paypal_status: 'EXPIRED' })).toEqual({ kind: 'ended', hasAccess: false })
  })

  it('trial day 0 → the full trial', () => {
    const access = at({ user_type: 'trial', trial_start_date: NOW.toISOString() })
    expect(access).toMatchObject({ kind: 'trial', hasAccess: true, daysLeft: TRIAL_DAYS, endsAt: inDays(TRIAL_DAYS) })
  })

  it('last trial day → one day left', () => {
    expect(at({ user_type: 'trial', trial_start_date: daysAgo(TRIAL_DAYS - 1) })).toMatchObject({ kind: 'trial', hasAccess: true, daysLeft: 1 })
    // one hour before the end: still the last day
    expect(at({ user_type: 'trial', trial_start_date: new Date(NOW.getTime() - TRIAL_DAYS * DAY + 3600_000).toISOString() })).toMatchObject({ hasAccess: true, daysLeft: 1 })
  })

  it('last trial day → expired exactly at the mark', () => {
    expect(at({ user_type: 'trial', trial_start_date: daysAgo(TRIAL_DAYS) })).toEqual({ kind: 'trial_expired', hasAccess: false })
    expect(getTrialDaysRemaining(daysAgo(TRIAL_DAYS), NOW)).toBe(0)
  })

  it('trial day 31 → expired', () => {
    expect(at({ user_type: 'trial', trial_start_date: daysAgo(31) })).toEqual({ kind: 'trial_expired', hasAccess: false })
    expect(state({ user_type: 'trial', trial_start_date: daysAgo(31) })).toBe('trial_expired')
  })

  it('a former subscriber put back on trial by an admin gets the trial, not "ended"', () => {
    expect(at({ user_type: 'trial', trial_start_date: daysAgo(2), paypal_status: 'CANCELLED', current_period_end: daysAgo(40) }).kind).toBe('trial')
  })

  it('free → no access', () => {
    expect(at({ user_type: 'free' })).toEqual({ kind: 'free', hasAccess: false })
    expect(at({ user_type: 'trial', trial_start_date: null }).hasAccess).toBe(false)
    expect(hasPremiumAccess({ user_type: 'free' }, NOW)).toBe(false)
    expect(state({ user_type: 'free' })).toBe('free')
  })

  it('subscriber type without any PayPal status (legacy hand-set row) → access, shown as manual', () => {
    expect(at({ user_type: 'subscription' })).toMatchObject({ kind: 'active', hasAccess: true, manual: true })
    expect(state({ user_type: 'subscription' })).toBe('manual')
  })

  it('garbage dates never grant access', () => {
    expect(at({ paypal_status: 'CANCELLED', current_period_end: 'not-a-date' }).hasAccess).toBe(false)
    expect(at({ user_type: 'trial', trial_start_date: 'nope' }).hasAccess).toBe(false)
  })

  it('getUserType keeps its coarse mapping', () => {
    expect(getUserType({ is_admin: true })).toBe('admin')
    expect(getUserType({ user_type: 'subscription', subscription_id: SUB, paypal_status: 'ACTIVE' })).toBe('premium')
    expect(getUserType({ user_type: 'trial', trial_start_date: new Date().toISOString() })).toBe('trial')
    expect(getUserType({ user_type: 'free' })).toBe('free')
  })

  it('the plain-Hebrew explanation agrees with the access decision in every state', () => {
    const cases: AccessProfile[] = [
      { is_admin: true },
      { user_type: 'subscription', subscription_id: 'Manual' },
      { user_type: 'subscription', subscription_id: SUB, paypal_status: 'ACTIVE', plan: 'yearly', current_period_end: inDays(100) },
      { user_type: 'subscription', subscription_id: SUB, paypal_status: 'ACTIVE', payment_failed_at: daysAgo(1) },
      { user_type: 'subscription', subscription_id: SUB, paypal_status: 'CANCELLED', current_period_end: inDays(4) },
      { user_type: 'free', paypal_status: 'CANCELLED', current_period_end: daysAgo(4) },
      { user_type: 'free', paypal_status: 'SUSPENDED' },
      { user_type: 'trial', trial_start_date: daysAgo(3) },
      { user_type: 'trial', trial_start_date: daysAgo(45) },
      { user_type: 'free' },
    ]
    for (const p of cases) {
      const user = { ...base, ...p, id: 'x', email: null, full_name: null, created_at: daysAgo(50) } as AdminUser
      const explanation = statusExplanation(user, NOW.getTime())
      expect(explanation.hasAccess).toBe(resolveAccess(user, NOW).hasAccess)
      expect(explanation.text.startsWith(explanation.hasAccess ? 'יש לה' : 'אין לה') || explanation.text.startsWith('היא ביטלה')).toBe(true)
    }
  })
})
