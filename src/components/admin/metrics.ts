// The numbers of the overview page — pure, computed from the profiles list (and nothing else),
// so they always agree with the customers list. Prices come from src/config/site.ts.
import { PRICES } from '@/config/site'
import { TRIAL_DAYS } from '@/lib/access'
import { isWithinDays, joinedWithinDays, nextChargeAt, planOf, trialEndsAt, userStatus, type AdminUser, type UserStatus } from './model'

const DAY_MS = 86_400_000

export interface Metrics {
  total: number
  byStatus: Record<UserStatus, number>
  /** Renewing PayPal subscriptions (paying + payment_failed), split by plan. */
  payingNow: number
  payingMonthly: number
  payingYearly: number
  payingUnknownPlan: number
  /** Monthly recurring revenue estimate in ₪: monthly × price + yearly × price / 12. */
  mrr: number
  signups7: number
  signups30: number
  /** Trials that ended in the last 30 days, and how many of those customers are subscribers now. */
  trialsEnded30: number
  trialsConverted30: number
  conversionRate: number | null
  /** PayPal subscriptions cancelled in the last 30 days. */
  churned30: number
  trialsEndingWeek: number
}

function within(value: string | null | undefined, now: number, days: number): boolean {
  if (!value) return false
  const t = Date.parse(value)
  return !Number.isNaN(t) && t <= now && now - t <= days * DAY_MS
}

export function computeMetrics(users: AdminUser[], now: number): Metrics {
  const byStatus = {
    admin: 0,
    paying: 0,
    payment_failed: 0,
    manual: 0,
    cancelled: 0,
    trial: 0,
    trial_expired: 0,
    suspended: 0,
    ended: 0,
    free: 0,
  } as Record<UserStatus, number>

  const m: Metrics = {
    total: users.length,
    byStatus,
    payingNow: 0,
    payingMonthly: 0,
    payingYearly: 0,
    payingUnknownPlan: 0,
    mrr: 0,
    signups7: 0,
    signups30: 0,
    trialsEnded30: 0,
    trialsConverted30: 0,
    conversionRate: null,
    churned30: 0,
    trialsEndingWeek: 0,
  }

  for (const u of users) {
    const status = userStatus(u, now)
    byStatus[status]++

    if (status === 'paying' || status === 'payment_failed') {
      m.payingNow++
      const plan = planOf(u)
      if (plan === 'monthly') m.payingMonthly++
      else if (plan === 'yearly') m.payingYearly++
      else m.payingUnknownPlan++
    }

    if (joinedWithinDays(u, now, 7)) m.signups7++
    if (joinedWithinDays(u, now, 30)) m.signups30++

    // Conversion: of the customers whose trial ended in the last 30 days, who has (or had) a PayPal subscription since.
    if (u.trial_start_date && status !== 'admin') {
      const end = Date.parse(u.trial_start_date) + TRIAL_DAYS * DAY_MS
      if (!Number.isNaN(end) && end <= now && now - end <= 30 * DAY_MS) {
        m.trialsEnded30++
        if (u.paypal_subscription_id && u.subscription_start_date) m.trialsConverted30++
      }
    }

    if (u.paypal_subscription_id && within(u.cancellation_date, now, 30)) m.churned30++

    const trialEnd = trialEndsAt(u, now)
    if (trialEnd !== null && isWithinDays(trialEnd, now, 7)) m.trialsEndingWeek++
  }

  m.mrr = Math.round(m.payingMonthly * PRICES.monthly + (m.payingYearly * PRICES.yearly) / 12)
  m.conversionRate = m.trialsEnded30 > 0 ? m.trialsConverted30 / m.trialsEnded30 : null
  return m
}

export type AttentionReason = 'payment_failed' | 'suspended' | 'trial_ending'

export interface AttentionItem {
  user: AdminUser
  reason: AttentionReason
  /** Sort key: the most urgent first. */
  at: number
}

/** Customers the owner should look at today: failed charges, suspended subscriptions, trials ending within 3 days. */
export function attentionList(users: AdminUser[], now: number): AttentionItem[] {
  const items: AttentionItem[] = []
  for (const user of users) {
    const status = userStatus(user, now)
    if (status === 'payment_failed') {
      items.push({ user, reason: 'payment_failed', at: Date.parse(user.payment_failed_at ?? '') || now })
    } else if (status === 'suspended') {
      items.push({ user, reason: 'suspended', at: Date.parse(user.payment_failed_at ?? '') || now })
    } else if (status === 'trial') {
      const end = trialEndsAt(user, now)
      // The "about to end" window must be shorter than the trial itself, or every running trial is listed.
      if (end !== null && isWithinDays(end, now, Math.min(3, TRIAL_DAYS - 1))) items.push({ user, reason: 'trial_ending', at: end })
    }
  }
  const order: Record<AttentionReason, number> = { payment_failed: 0, suspended: 1, trial_ending: 2 }
  return items.sort((a, b) => order[a.reason] - order[b.reason] || a.at - b.at)
}

export { nextChargeAt }
