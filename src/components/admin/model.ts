// Shared admin model: the profile columns the admin reads and how a customer is described.
// Who has access is decided by src/lib/access.ts — nothing here re-implements it; this file
// only names the states the back-office shows and words them in Hebrew.
// Pure functions only — safe on the server and the client.

import { PRICES } from '@/config/site'
import { TRIAL_DAYS, accessUntilOf, resolveAccess, trialRemainingText, type AccessState } from '@/lib/access'

/**
 * `subscription_id` value that marks access granted by hand in the admin (no PayPal).
 * Together with `user_type = 'subscription'` it resolves to an active subscription in src/lib/access.ts.
 */
export const MANUAL_SUBSCRIPTION_ID = 'Manual'

const DAY_MS = 86_400_000

/** Columns that exist since the lite baseline. */
export const ADMIN_USER_COLUMNS =
  'id, email, full_name, user_type, subscription_id, is_admin, trial_start_date, subscription_start_date, cancellation_date, paypal_status, paypal_subscription_id, paypal_cancellation_date, paypal_last_sync_at, created_at'

/** …plus the ones added by 20261203000000_customers_billing.sql (the loaders fall back when they are missing). */
export const ADMIN_USER_COLUMNS_FULL = `${ADMIN_USER_COLUMNS}, current_period_end, paypal_plan_id, plan, payment_failed_at, marketing_opt_in, marketing_opt_in_at, terms_version, terms_accepted_at`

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
  paypal_last_sync_at?: string | null
  created_at: string
  // 20261203000000_customers_billing.sql — undefined until the migration is applied
  current_period_end?: string | null
  paypal_plan_id?: string | null
  plan?: string | null
  payment_failed_at?: string | null
  marketing_opt_in?: boolean | null
  marketing_opt_in_at?: string | null
  terms_version?: string | null
  terms_accepted_at?: string | null
}

export type PlanKey = 'monthly' | 'yearly'

/**
 * The customer states of the back-office. One profile is in exactly one of them.
 *
 *   state           access   meaning
 *   admin           yes      site manager
 *   paying          yes      PayPal subscription ACTIVE / APPROVED, renewing
 *   payment_failed  yes      a charge failed, PayPal is still retrying (status still ACTIVE)
 *   manual          yes      complimentary access granted here, PayPal cannot touch it
 *   cancelled       yes      cancelled, the period already paid for has not ended
 *   trial           yes      inside the trial
 *   trial_expired   no       the trial ended and she did not subscribe
 *   suspended       no       PayPal suspended the subscription after failed charges
 *   ended           no       had a subscription; it was cancelled / expired and the paid period is over
 *   free            no       never had a trial or a subscription
 */
export const USER_STATUSES = [
  'paying',
  'trial',
  'trial_expired',
  'cancelled',
  'payment_failed',
  'suspended',
  'manual',
  'ended',
  'free',
  'admin',
] as const
export type UserStatus = (typeof USER_STATUSES)[number]

export const STATUS_LABEL: Record<UserStatus, string> = {
  admin: 'מנהלת',
  paying: 'משלמת',
  payment_failed: 'תשלום נכשל',
  manual: 'גישה ידנית',
  cancelled: 'ביטלה',
  trial: 'בניסיון',
  trial_expired: 'ניסיון הסתיים',
  suspended: 'מושעה',
  ended: 'המנוי הסתיים',
  free: 'ללא מנוי',
}

export const PLAN_LABEL: Record<PlanKey, string> = { monthly: 'חודשי', yearly: 'שנתי' }

export function accessOf(u: AdminUser, now: number): AccessState {
  return resolveAccess(u, new Date(now))
}

export function isManualAccess(u: Pick<AdminUser, 'user_type' | 'subscription_id'>) {
  return u.user_type === 'subscription' && u.subscription_id === MANUAL_SUBSCRIPTION_ID
}

export function userStatus(u: AdminUser, now: number): UserStatus {
  const access = accessOf(u, now)
  if (access.kind === 'active') {
    if (access.manual) return 'manual'
    return access.paymentFailed ? 'payment_failed' : 'paying'
  }
  return access.kind
}

export function planOf(u: Pick<AdminUser, 'plan'>): PlanKey | null {
  return u.plan === 'monthly' || u.plan === 'yearly' ? u.plan : null
}

/** A subscription that PayPal manages and that still gives access — the admin must not override it by hand. */
export function isPayPalManaged(status: UserStatus) {
  return status === 'paying' || status === 'payment_failed' || status === 'cancelled'
}

/** When PayPal will charge next (only while the subscription is renewing). */
export function nextChargeAt(u: AdminUser, now: number): number | null {
  const access = accessOf(u, now)
  if (access.kind !== 'active' || access.manual || !access.renewsAt) return null
  const t = Date.parse(access.renewsAt)
  return Number.isNaN(t) ? null : t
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

const dateTimeFormat = new Intl.DateTimeFormat('he-IL', {
  day: 'numeric',
  month: 'numeric',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Jerusalem',
})

export function formatDate(value: string | number | null | undefined) {
  if (value === null || value === undefined) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '—' : dateFormat.format(d)
}

export function formatDateTime(value: string | number | null | undefined) {
  if (value === null || value === undefined) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '—' : dateTimeFormat.format(d)
}

export function formatMoney(amount: number | null | undefined, currency: string | null | undefined = 'ILS') {
  if (amount === null || amount === undefined || !Number.isFinite(Number(amount))) return '—'
  const n = Number(amount)
  const text = Number.isInteger(n) ? n.toLocaleString('en-US') : n.toFixed(2)
  return !currency || currency === 'ILS' ? `₪${text}` : `${text} ${currency}`
}

/** The short line next to the chip: what matters about this state right now. */
export function statusDetail(u: AdminUser, now: number): string {
  const access = accessOf(u, now)
  const plan = planOf(u)
  switch (access.kind) {
    case 'active': {
      if (access.manual) return u.subscription_start_date ? `מאז ${formatDate(u.subscription_start_date)}` : 'בלי תשלום'
      const parts = [plan ? `מנוי ${PLAN_LABEL[plan]}` : 'מנוי']
      if (access.paymentFailed) parts.push('PayPal מנסה לחייב שוב')
      else if (access.renewsAt) parts.push(`חיוב הבא ${formatDate(access.renewsAt)}`)
      else if (access.endsAt) parts.push(`עד ${formatDate(access.endsAt)}, בלי חידוש`)
      return parts.join(' · ')
    }
    case 'cancelled':
      return `גישה עד ${formatDate(access.until)}`
    case 'trial':
      return `${trialRemainingText(access.daysLeft)} · עד ${formatDate(access.endsAt)}`
    case 'trial_expired':
      return u.trial_start_date ? `הסתיים ${formatDate(Date.parse(u.trial_start_date) + TRIAL_DAYS * DAY_MS)}` : '—'
    case 'suspended':
      return plan ? `מנוי ${PLAN_LABEL[plan]} · ממתין לתשלום` : 'ממתין לתשלום'
    case 'ended': {
      const until = accessUntilOf(u)
      return until ? `הסתיים ${formatDate(until)}` : '—'
    }
    default:
      return '—'
  }
}

/** "Why does she / doesn't she have access" — one plain paragraph for the customer page. */
export function statusExplanation(u: AdminUser, now: number): { hasAccess: boolean; text: string } {
  const access = accessOf(u, now)
  const plan = planOf(u)
  const planText = plan ? `מנוי ${PLAN_LABEL[plan]} (₪${PRICES[plan]} ${plan === 'yearly' ? 'לשנה' : 'לחודש'})` : 'מנוי'
  switch (access.kind) {
    case 'admin':
      return { hasAccess: true, text: 'יש לה גישה מלאה כי היא מנהלת באתר. הגישה לא תלויה בתשלום.' }
    case 'active':
      if (access.manual) {
        return {
          hasAccess: true,
          text: 'יש לה גישה מלאה כי הענקת לה גישה ידנית, בלי תשלום. הגישה נשארת עד שתבטלי אותה כאן — PayPal לא יכול לשנות אותה.',
        }
      }
      if (access.paymentFailed) {
        return {
          hasAccess: true,
          text: `יש לה גישה, אבל החיוב האחרון על ה${planText} נכשל${u.payment_failed_at ? ` (${formatDate(u.payment_failed_at)})` : ''}. PayPal ינסה לחייב שוב בימים הקרובים; אם לא יצליח — ישהה את המנוי והגישה תיסגר. נשלח אליה מייל עם הסבר מה לעשות.`,
        }
      }
      return {
        hasAccess: true,
        text: access.endsAt
          ? `יש לה גישה מלאה כי שילמה ב־PayPal על ${planText} לשנה אחת. הוא בתוקף עד ${formatDate(access.endsAt)} ואינו מתחדש אוטומטית.`
          : `יש לה גישה מלאה כי יש לה ${planText} פעיל ב־PayPal שמתחדש אוטומטית${access.renewsAt ? `. החיוב הבא: ${formatDate(access.renewsAt)}` : ''}.`,
      }
    case 'cancelled':
      return {
        hasAccess: true,
        text: `היא ביטלה את המנוי${u.cancellation_date ? ` ב־${formatDate(u.cancellation_date)}` : ''}, אבל יש לה גישה עד ${formatDate(access.until)} — סוף התקופה שכבר שילמה עליה. לא יהיו חיובים נוספים, והגישה תיסגר אוטומטית בתאריך הזה.`,
      }
    case 'trial':
      return {
        hasAccess: true,
        text: `יש לה גישה מלאה כי היא בתקופת הניסיון (${TRIAL_DAYS} ימים, בלי פרטי תשלום). ${trialRemainingText(access.daysLeft)} — הניסיון מסתיים ב־${formatDate(access.endsAt)}.`,
      }
    case 'trial_expired':
      return {
        hasAccess: false,
        text: 'אין לה גישה: תקופת הניסיון הסתיימה והיא לא רכשה מנוי. אפשר להעניק לה גישה ידנית או להתחיל ניסיון חדש.',
      }
    case 'suspended':
      return {
        hasAccess: false,
        text: 'אין לה גישה: PayPal השהה את המנוי אחרי שהחיוב נכשל כמה פעמים. ברגע שתעדכן אמצעי תשלום ב־PayPal והחיוב יעבור — הגישה תחזור אוטומטית.',
      }
    case 'ended':
      return {
        hasAccess: false,
        text: 'אין לה גישה: היה לה מנוי, הוא בוטל או פג, והתקופה ששולמה הסתיימה. היא יכולה לפתוח מנוי חדש בכל רגע.',
      }
    default:
      return { hasAccess: false, text: 'אין לה גישה: היא רשומה באתר, אבל אין לה ניסיון פעיל או מנוי.' }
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

/** Filters of the customers list (also accepted as /admin/users?filter=…): everything, or one state. */
export const USER_FILTERS = ['all', ...USER_STATUSES] as const
export type UserFilter = (typeof USER_FILTERS)[number]

export function matchesFilter(status: UserStatus, filter: UserFilter) {
  return filter === 'all' || status === filter
}

export const USER_SORTS = ['joined', 'next_charge'] as const
export type UserSort = (typeof USER_SORTS)[number]

export function matchesQuery(u: Pick<AdminUser, 'email' | 'full_name'>, query: string) {
  const q = query.trim().toLowerCase()
  return q === '' || !!u.email?.toLowerCase().includes(q) || !!u.full_name?.toLowerCase().includes(q)
}

/** Newest first, or soonest next charge first (customers without a next charge go last). */
export function sortUsers<T extends { user: AdminUser }>(rows: T[], sort: UserSort, now: number): T[] {
  if (sort === 'joined') return rows
  return [...rows].sort((a, b) => {
    const ta = nextChargeAt(a.user, now) ?? Number.POSITIVE_INFINITY
    const tb = nextChargeAt(b.user, now) ?? Number.POSITIVE_INFINITY
    return ta - tb
  })
}

// ───────────────────────── ledger / e-mail log rows ─────────────────────────

export type BillingEventRow = {
  id: string
  user_id: string | null
  paypal_subscription_id: string | null
  event_type: string
  status_after: string | null
  amount: number | string | null
  currency: string | null
  plan: string | null
  occurred_at: string
  processed_at: string | null
}

export const BILLING_EVENT_COLUMNS =
  'id, user_id, paypal_subscription_id, event_type, status_after, amount, currency, plan, occurred_at, processed_at'

const EVENT_LABEL: Record<string, string> = {
  'BILLING.SUBSCRIPTION.CREATED': 'מנוי נוצר ב־PayPal',
  'BILLING.SUBSCRIPTION.ACTIVATED': 'המנוי הופעל',
  'BILLING.SUBSCRIPTION.RE-ACTIVATED': 'המנוי חזר לפעול',
  'BILLING.SUBSCRIPTION.UPDATED': 'המנוי עודכן',
  'BILLING.SUBSCRIPTION.CANCELLED': 'המנוי בוטל',
  'BILLING.SUBSCRIPTION.SUSPENDED': 'המנוי הושעה',
  'BILLING.SUBSCRIPTION.EXPIRED': 'המנוי פג',
  'BILLING.SUBSCRIPTION.PAYMENT.FAILED': 'חיוב נכשל',
  'PAYMENT.SALE.COMPLETED': 'תשלום התקבל',
  'PAYMENT.SALE.REFUNDED': 'החזר כספי',
  'PAYMENT.SALE.REVERSED': 'חיוב בוטל על ידי PayPal',
  'SITE.SUBSCRIPTION.ACTIVATED': 'הצטרפה למנוי באתר',
  'SITE.SUBSCRIPTION.CANCELLED': 'ביטלה את המנוי באתר',
  'SITE.ACCESS.ENDED': 'התקופה ששולמה הסתיימה — הגישה נסגרה',
  'SITE.RECONCILED': 'תיקון אוטומטי מול PayPal',
  'ADMIN.GRANT_ACCESS': 'מנהלת העניקה גישה ידנית',
  'ADMIN.REVOKE_ACCESS': 'מנהלת ביטלה גישה ידנית',
  'ADMIN.RESTART_TRIAL': 'מנהלת התחילה ניסיון חדש',
  'ADMIN.MAKE_ADMIN': 'קיבלה הרשאת ניהול',
  'ADMIN.REMOVE_ADMIN': 'הרשאת הניהול הוסרה',
  'ADMIN.SYNC': 'מנהלת סנכרנה מול PayPal',
}

export function eventLabel(eventType: string) {
  return EVENT_LABEL[eventType] ?? eventType
}

export const REFUND_EVENTS = ['PAYMENT.SALE.REFUNDED', 'PAYMENT.SALE.REVERSED']
export const FAILURE_EVENTS = ['BILLING.SUBSCRIPTION.PAYMENT.FAILED']

export type EmailLogRow = {
  id: string
  user_id: string | null
  to_email: string
  template: string
  subject: string
  status: 'pending' | 'sent' | 'failed' | 'skipped'
  error: string | null
  batch_id?: string | null
  created_at: string
}

export const EMAIL_LOG_COLUMNS = 'id, user_id, to_email, template, subject, status, error, batch_id, created_at'

export const EMAIL_STATUS_LABEL: Record<EmailLogRow['status'], string> = {
  pending: 'בשליחה',
  sent: 'נשלח',
  failed: 'נכשל',
  skipped: 'לא נשלח',
}

const EMAIL_ERROR_LABEL: Record<string, string> = {
  not_opted_in: 'לא אישרה קבלת ניוזלטר',
  no_address: 'אין כתובת מייל',
  invalid_address: 'כתובת מייל לא תקינה',
  resend_not_configured: 'שירות המיילים עדיין לא מחובר',
}

export function emailErrorLabel(error: string | null) {
  if (!error) return null
  return EMAIL_ERROR_LABEL[error] ?? 'תקלה בשירות המיילים'
}

export type JobRunRow = {
  id: string
  job: string
  started_at: string
  finished_at: string | null
  ok: boolean
  summary: Record<string, unknown> | null
}
