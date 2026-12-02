// Shared admin model: the profile columns the admin reads and how they are shown.
// Who has access is decided by src/lib/access.ts — nothing here re-implements it.
// Pure functions only — safe on the server and the client.

import { resolveAccess, type AccessState } from '@/lib/access'

/**
 * `subscription_id` value that marks access granted by hand in the admin (no PayPal).
 * Together with `user_type = 'subscription'` it resolves to an active subscription in src/lib/access.ts.
 */
export const MANUAL_SUBSCRIPTION_ID = 'Manual'

const DAY_MS = 86_400_000

export const ADMIN_USER_COLUMNS =
  'id, email, full_name, user_type, subscription_id, is_admin, trial_start_date, subscription_start_date, cancellation_date, paypal_status, paypal_subscription_id, paypal_cancellation_date, created_at'

export type AdminUser = {
  id: string
  email: string | null
  full_name: string | null
  user_type: string | null
  subscription_id: string | null
  is_admin: boolean | null
  trial_start_date: string | null
  subscription_start_date: string | null
  cancellation_date: string | null
  paypal_status: string | null
  paypal_subscription_id: string | null
  paypal_cancellation_date: string | null
  created_at: string
}

/** The access kinds of src/lib/access.ts, with "active" split into paid and granted by hand. */
export type UserStatus =
  | 'admin'
  | 'subscriber'
  | 'manual'
  | 'cancelled'
  | 'trial'
  | 'trial_expired'
  | 'suspended'
  | 'ended'
  | 'free'

export const STATUS_LABEL: Record<UserStatus, string> = {
  admin: 'מנהלת',
  subscriber: 'מנויה',
  manual: 'מנויה · הוענק ידנית',
  cancelled: 'ביטלה · עדיין בתוקף',
  trial: 'בניסיון',
  trial_expired: 'הניסיון הסתיים',
  suspended: 'מנוי מושהה',
  ended: 'המנוי הסתיים',
  free: 'ללא מנוי',
}

export function accessOf(u: AdminUser, now: number): AccessState {
  return resolveAccess(u, new Date(now))
}

export function isManualAccess(u: Pick<AdminUser, 'user_type' | 'subscription_id'>) {
  return u.user_type === 'subscription' && u.subscription_id === MANUAL_SUBSCRIPTION_ID
}

export function userStatus(u: AdminUser, now: number): UserStatus {
  const access = accessOf(u, now)
  if (access.kind === 'active') return isManualAccess(u) ? 'manual' : 'subscriber'
  return access.kind
}

/** A subscription that PayPal manages and that still gives access — the admin must not override it by hand. */
export function isPayPalManaged(status: UserStatus) {
  return status === 'subscriber' || status === 'cancelled'
}

export function trialEndsAt(u: AdminUser, now: number): number | null {
  const access = accessOf(u, now)
  if (access.kind === 'trial') return new Date(access.endsAt).getTime()
  return null
}

export function isWithinDays(timestamp: number, now: number, days: number) {
  return timestamp > now && timestamp - now <= days * DAY_MS
}

export function joinedWithinDays(u: Pick<AdminUser, 'created_at'>, now: number, days: number) {
  const t = new Date(u.created_at).getTime()
  return !Number.isNaN(t) && now - t <= days * DAY_MS
}

const dateFormat = new Intl.DateTimeFormat('he-IL', {
  day: 'numeric',
  month: 'numeric',
  year: 'numeric',
  timeZone: 'Asia/Jerusalem',
})

export function formatDate(value: string | number | null | undefined) {
  if (value === null || value === undefined) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '—' : dateFormat.format(d)
}

/** One line for the "trial / subscription" column. */
export function statusDetail(u: AdminUser, now: number): string {
  const access = accessOf(u, now)
  switch (access.kind) {
    case 'active':
      return u.subscription_start_date ? `מנויה מאז ${formatDate(u.subscription_start_date)}` : 'מנויה'
    case 'cancelled':
      return `גישה עד ${formatDate(access.until)}`
    case 'trial':
      return `הניסיון עד ${formatDate(access.endsAt)}`
    default:
      return '—'
  }
}

export function displayName(u: Pick<AdminUser, 'full_name' | 'email'>) {
  return u.full_name?.trim() || u.email || 'ללא שם'
}

/** Audience segments for messages. Server and client must agree, so both use this. */
export type Audience = 'all' | 'subscription' | 'trial' | 'free'

export const AUDIENCE_LABEL: Record<Audience, string> = {
  all: 'כל הרשומות',
  subscription: 'מנויות',
  trial: 'נרשמו לניסיון',
  free: 'ללא מנוי',
}

export const AUDIENCE_USER_TYPES: Record<Exclude<Audience, 'all'>, string[]> = {
  subscription: ['subscription', 'premium'],
  trial: ['trial'],
  free: ['free'],
}

export function inAudience(u: Pick<AdminUser, 'user_type'>, audience: Audience) {
  return audience === 'all' || AUDIENCE_USER_TYPES[audience].includes(u.user_type ?? 'free')
}

/** Filters of the users list (also accepted as /admin/users?filter=…). */
export const USER_FILTERS = ['all', 'subscribers', 'trial', 'trial_expired', 'free', 'admin'] as const
export type UserFilter = (typeof USER_FILTERS)[number]

export function matchesFilter(status: UserStatus, filter: UserFilter) {
  switch (filter) {
    case 'all':
      return true
    case 'subscribers':
      return status === 'subscriber' || status === 'manual' || status === 'cancelled'
    case 'free':
      return status === 'free' || status === 'ended' || status === 'suspended'
    default:
      return status === filter
  }
}
