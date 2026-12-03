/**
 * Access rules — pure, isomorphic (safe to import from client components,
 * the proxy and server code). This is the ONE place that decides who may
 * watch premium lessons. `src/lib/auth-helpers.ts` re-exports everything
 * here and adds the server-side loaders.
 *
 * Profile fields and what they mean (see supabase/migrations/…lite_baseline.sql):
 *   is_admin / user_type='admin' / subscription_id='Admin'  → admin
 *   user_type                 'trial' (set at sign-up) | 'subscription' | 'free' | 'admin'
 *   trial_start_date          start of the trial (TRIAL_DAYS)
 *   paypal_subscription_id    the PayPal subscription this profile is bound to
 *   subscription_id           same id while the subscription grants access, otherwise null;
 *                             'Manual' = complimentary access granted by an admin (never touched by PayPal sync)
 *   paypal_status             last known PayPal status: ACTIVE | APPROVED | CANCELLED | SUSPENDED | EXPIRED
 *   cancellation_date         when the cancellation was requested
 *   current_period_end        end of the period already paid for: the next charge date while
 *                             active, ACCESS-UNTIL once cancelled
 *   paypal_cancellation_date  legacy access-until (rows written before current_period_end
 *                             existed) — read only as a fallback
 *   plan / paypal_plan_id     'monthly' | 'yearly' and the PayPal plan behind it
 *   payment_failed_at         a charge failed and PayPal is still retrying (status stays ACTIVE);
 *                             access continues until PayPal suspends the subscription
 *
 * All of these are written only by the server (service role) — see src/lib/paypal.ts.
 */

/**
 * Free trial, no payment details. 3 days, set by the owner 2026-12-03 (it was 7 at launch).
 * With 3 days the "ends in a few days" reminder never applies; "ends tomorrow" and "ended" still go out.
 */
export const TRIAL_DAYS = 3

const DAY_MS = 24 * 60 * 60 * 1000

export type UserType = 'admin' | 'premium' | 'trial' | 'free' | 'none'

/** The subset of a profile row the access rules read. Every field is optional so partial selects work. */
export interface AccessProfile {
  is_admin?: boolean | null
  user_type?: string | null
  subscription_id?: string | null
  trial_start_date?: string | null
  paypal_status?: string | null
  paypal_subscription_id?: string | null
  cancellation_date?: string | null
  paypal_cancellation_date?: string | null
  current_period_end?: string | null
  plan?: string | null
  payment_failed_at?: string | null
}

/**
 * Columns to select when all you need is an access decision.
 * Deliberately the pre-2026-12-03 set: selecting a column that does not exist yet would fail
 * the whole query (and lock everyone out), so the newer optional columns (current_period_end,
 * plan, payment_failed_at) are only read by callers that select `*`.
 */
export const ACCESS_COLUMNS =
  'is_admin, user_type, subscription_id, trial_start_date, paypal_status, paypal_subscription_id, cancellation_date, paypal_cancellation_date'

export type AccessState =
  | { kind: 'admin'; hasAccess: true }
  /**
   * Paying subscriber, renewing — or complimentary access (`manual`).
   * `paymentFailed`: the last charge failed and PayPal is retrying; access continues meanwhile.
   */
  | {
      kind: 'active'
      hasAccess: true
      manual?: boolean
      paymentFailed?: boolean
      plan?: 'monthly' | 'yearly' | null
      /** Next automatic charge (monthly plan). null for the yearly plan, which does not renew. */
      renewsAt?: string | null
      /** End of the yearly plan's fixed term — nothing is charged after it. */
      endsAt?: string | null
    }
  /** Cancelled, but the period already paid for has not ended yet. */
  | { kind: 'cancelled'; hasAccess: true; until: string }
  | { kind: 'trial'; hasAccess: true; daysLeft: number; endsAt: string }
  | { kind: 'trial_expired'; hasAccess: false }
  /** PayPal suspended the subscription (failed payments). */
  | { kind: 'suspended'; hasAccess: false }
  /** Had a subscription that has ended. */
  | { kind: 'ended'; hasAccess: false }
  | { kind: 'free'; hasAccess: false }

const ACTIVE_STATUSES = new Set(['ACTIVE', 'APPROVED'])
const INACTIVE_STATUSES = new Set(['CANCELLED', 'SUSPENDED', 'EXPIRED'])

/** Complimentary access granted by an admin in /admin/users: user_type='subscription' + this marker. */
export const MANUAL_SUBSCRIPTION_ID = 'Manual'

/** Admin-granted access. Independent of PayPal: no PayPal status or event may revoke it. */
export function isManualGrant(profile: AccessProfile | null | undefined): boolean {
  return (
    !!profile &&
    profile.subscription_id === MANUAL_SUBSCRIPTION_ID &&
    (profile.user_type === 'subscription' || profile.user_type === 'premium')
  )
}

export function isAdminProfile(profile: AccessProfile | null | undefined): boolean {
  return !!profile && (profile.is_admin === true || profile.user_type === 'admin' || profile.subscription_id === 'Admin')
}

function isPayPalSubscriptionId(id: string | null | undefined): boolean {
  return !!id && id.startsWith('I-')
}

/** Whole days left in the trial (0 when over or never started). */
export function getTrialDaysRemaining(trialStartDate: string | null | undefined, now: Date = new Date()): number {
  if (!trialStartDate) return 0
  const start = new Date(trialStartDate).getTime()
  if (Number.isNaN(start)) return 0
  const left = Math.ceil((start + TRIAL_DAYS * DAY_MS - now.getTime()) / DAY_MS)
  return Math.max(0, Math.min(TRIAL_DAYS, left))
}

export function isTrialExpired(trialStartDate: string | null | undefined, now: Date = new Date()): boolean {
  if (!trialStartDate) return false
  return getTrialDaysRemaining(trialStartDate, now) <= 0
}

function trialEndsAt(trialStartDate: string): string {
  return new Date(new Date(trialStartDate).getTime() + TRIAL_DAYS * DAY_MS).toISOString()
}

function validIso(value: string | null | undefined): string | null {
  if (!value) return null
  const t = Date.parse(value)
  return Number.isNaN(t) ? null : new Date(t).toISOString()
}

/**
 * End of the period already paid for. `current_period_end` is the source of truth;
 * `paypal_cancellation_date` is the legacy column that used to carry it.
 */
export function accessUntilOf(profile: AccessProfile | null | undefined): string | null {
  if (!profile) return null
  return validIso(profile.current_period_end) ?? validIso(profile.paypal_cancellation_date)
}

/** The single access decision. Everything else in the app derives from this. */
export function resolveAccess(profile: AccessProfile | null | undefined, now: Date = new Date()): AccessState {
  if (!profile) return { kind: 'free', hasAccess: false }
  if (isAdminProfile(profile)) return { kind: 'admin', hasAccess: true }
  // Complimentary access wins over whatever PayPal says about an old subscription.
  if (isManualGrant(profile)) return { kind: 'active', hasAccess: true, manual: true }

  const status = profile.paypal_status ?? null
  const subscriberType = profile.user_type === 'subscription' || profile.user_type === 'premium'

  // Paying subscriber: PayPal says active, or an admin granted a subscription by hand (no PayPal status).
  if (
    (status && ACTIVE_STATUSES.has(status) && (subscriberType || isPayPalSubscriptionId(profile.subscription_id))) ||
    (subscriberType && (!status || !INACTIVE_STATUSES.has(status)))
  ) {
    const live = !!status && ACTIVE_STATUSES.has(status)
    const plan = live && (profile.plan === 'monthly' || profile.plan === 'yearly') ? profile.plan : null
    const periodEnd = live ? validIso(profile.current_period_end) : null
    // The yearly plan is a fixed term that never renews: once the year is over there is no access,
    // even if the daily job has not caught up yet (a day of grace for clock differences).
    if (plan === 'yearly' && periodEnd && Date.parse(periodEnd) + DAY_MS < now.getTime()) {
      return { kind: 'ended', hasAccess: false }
    }
    return {
      kind: 'active',
      hasAccess: true,
      // No live PayPal subscription behind it → access given by hand (legacy rows without the marker).
      manual: !live,
      paymentFailed: live && !!profile.payment_failed_at,
      plan,
      renewsAt: plan === 'yearly' ? null : periodEnd,
      endsAt: plan === 'yearly' ? periodEnd : null,
    }
  }

  // Cancelled but paid through.
  if (status === 'CANCELLED') {
    const until = accessUntilOf(profile)
    if (until && Date.parse(until) > now.getTime()) {
      return { kind: 'cancelled', hasAccess: true, until }
    }
  }

  // Trial (also covers a former subscriber whom an admin put back on trial).
  const onTrial = profile.user_type === 'trial' || profile.subscription_id === 'Trial'
  if (onTrial && profile.trial_start_date) {
    const daysLeft = getTrialDaysRemaining(profile.trial_start_date, now)
    if (daysLeft > 0) {
      return { kind: 'trial', hasAccess: true, daysLeft, endsAt: trialEndsAt(profile.trial_start_date) }
    }
    return { kind: 'trial_expired', hasAccess: false }
  }

  if (status === 'SUSPENDED') return { kind: 'suspended', hasAccess: false }
  if (status === 'CANCELLED' || status === 'EXPIRED') return { kind: 'ended', hasAccess: false }
  return { kind: 'free', hasAccess: false }
}

export function hasPremiumAccess(profile: AccessProfile | null | undefined, now: Date = new Date()): boolean {
  return resolveAccess(profile, now).hasAccess
}

/**
 * Coarse user type.
 *   getUserType(profile)                    — exact (uses the full access rules)
 *   getUserType(subscriptionId, userType?)  — legacy two-argument form, kept for existing callers.
 *     It cannot see PayPal status or dates, so prefer the profile form (or resolveAccess).
 */
export function getUserType(profile: AccessProfile | null | undefined): UserType
export function getUserType(subscriptionId: string | null, userType?: string | null): UserType
export function getUserType(a: AccessProfile | string | null | undefined, userType?: string | null): UserType {
  if (a && typeof a === 'object') {
    const access = resolveAccess(a)
    switch (access.kind) {
      case 'admin':
        return 'admin'
      case 'active':
      case 'cancelled':
        return 'premium'
      case 'trial':
      case 'trial_expired':
        return 'trial'
      default:
        return 'free'
    }
  }
  const subscriptionId = (a as string | null | undefined) ?? null
  if (subscriptionId === 'Admin' || userType === 'admin') return 'admin'
  if (userType === 'subscription' || userType === 'premium' || isPayPalSubscriptionId(subscriptionId)) return 'premium'
  if (subscriptionId === 'Trial' || userType === 'trial') return 'trial'
  if (subscriptionId === 'Free' || userType === 'free') return 'free'
  return 'none'
}

const heDate = new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jerusalem' })

/** "2 בדצמבר 2026" */
export function formatHebrewDate(iso: string | null | undefined): string | null {
  if (!iso) return null
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? null : heDate.format(d)
}

function daysPhrase(n: number): string {
  if (n === 1) return 'יום אחד'
  if (n === 2) return 'יומיים'
  return `${n} ימים`
}

/** "נותרו 12 ימים" / "נותר יום אחד" */
export function trialRemainingText(daysLeft: number): string {
  return daysLeft === 1 ? 'נותר יום אחד' : `נותרו ${daysPhrase(daysLeft)}`
}

/** Short Hebrew status label for a chip / line of text. */
export function accessLabel(access: AccessState): string {
  switch (access.kind) {
    case 'admin':
      return 'מנהלת'
    case 'active':
      return 'מנוי פעיל'
    case 'cancelled':
      return 'מנוי מבוטל'
    case 'trial':
      return 'תקופת ניסיון'
    case 'trial_expired':
      return 'תקופת הניסיון הסתיימה'
    case 'suspended':
      return 'מנוי מושהה'
    case 'ended':
      return 'המנוי הסתיים'
    default:
      return 'ללא מנוי'
  }
}

/** Kept for existing callers: a one-line status in Hebrew. */
export function getSubscriptionStatusText(userType: UserType, trialStartDate?: string | null): string {
  switch (userType) {
    case 'admin':
      return 'מנהלת'
    case 'premium':
      return 'מנוי פעיל'
    case 'trial': {
      if (!trialStartDate) return 'תקופת ניסיון'
      const left = getTrialDaysRemaining(trialStartDate)
      return left > 0 ? `תקופת ניסיון — ${trialRemainingText(left)}` : 'תקופת הניסיון הסתיימה'
    }
    case 'free':
      return 'ללא מנוי'
    default:
      return 'לא רשומה'
  }
}
