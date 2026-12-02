/**
 * PayPal (Subscriptions API v1) — SERVER ONLY.
 *
 * Everything that talks to PayPal or writes subscription state lives here:
 *   getSubscription / cancelSubscription / verifyWebhookSignature   — PayPal REST calls
 *   getPlan / getWebhook / canAuthenticate                           — read-only checks for the go-live checklist
 *   syncProfileWithSubscription                                      — the ONE writer of
 *     subscription columns on `profiles` (used by /api/subscriptions/* and the webhook)
 *
 * State is always derived from the subscription object fetched from PayPal,
 * never from what a browser or a webhook body claims, so every write is
 * idempotent and independent of event order.
 */
import { PRICES } from '@/config/site'
import { MANUAL_SUBSCRIPTION_ID, accessUntilOf } from '@/lib/access'
import { createAdminClient } from '@/lib/supabase/admin'
import { notifyAdmin, sendEmail } from '@/lib/email'

if (typeof window !== 'undefined') {
  throw new Error('src/lib/paypal.ts must never be imported in the browser')
}

export type PlanKey = 'monthly' | 'yearly'

export interface PayPalSubscription {
  id: string
  status: 'APPROVAL_PENDING' | 'APPROVED' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED' | 'EXPIRED' | string
  plan_id?: string
  custom_id?: string
  start_time?: string
  status_update_time?: string
  /** PayPal: the subscription was created with plan attributes (price, cycles…) overridden. */
  plan_overridden?: boolean
  subscriber?: { payer_id?: string }
  billing_info?: {
    next_billing_time?: string
    last_payment?: { time?: string; amount?: { value?: string; currency_code?: string } }
    failed_payments_count?: number
  }
}

export class PayPalError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'PayPalError'
  }
}

const SUBSCRIPTION_ID_RE = /^I-[A-Z0-9]{6,32}$/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function isValidSubscriptionId(value: unknown): value is string {
  return typeof value === 'string' && SUBSCRIPTION_ID_RE.test(value)
}

function realValue(value: string | undefined): string | null {
  if (!value) return null
  const v = value.trim()
  if (!v || v === 'test' || /^your_|_here$|^P-x+$/i.test(v)) return null
  return v
}

function config() {
  return {
    clientId: realValue(process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID),
    secret: realValue(process.env.PAYPAL_CLIENT_SECRET),
    webhookId: realValue(process.env.PAYPAL_WEBHOOK_ID),
    baseUrl: process.env.PAYPAL_MODE === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com',
    plans: {
      monthly: realValue(process.env.NEXT_PUBLIC_PAYPAL_PLAN_ID_MONTHLY),
      yearly: realValue(process.env.NEXT_PUBLIC_PAYPAL_PLAN_ID_YEARLY),
    },
  }
}

/** API credentials present (enough to read / cancel subscriptions). */
export function isPayPalApiConfigured(): boolean {
  const c = config()
  return !!c.clientId && !!c.secret
}

/** Credentials and both plan ids present (enough to sell). */
export function isPayPalCheckoutConfigured(): boolean {
  const c = config()
  return !!c.clientId && !!c.secret && !!c.plans.monthly && !!c.plans.yearly
}

/** Which of OUR plans a PayPal plan id is — null for anything else. */
export function planKeyFromPlanId(planId: string | null | undefined): PlanKey | null {
  if (!planId) return null
  const { plans } = config()
  if (plans.monthly && planId === plans.monthly) return 'monthly'
  if (plans.yearly && planId === plans.yearly) return 'yearly'
  return null
}

// ───────────────────────── REST ─────────────────────────

let cachedToken: { value: string; expiresAt: number; key: string } | null = null

async function getAccessToken(): Promise<string> {
  const { clientId, secret, baseUrl } = config()
  if (!clientId || !secret) throw new PayPalError('PayPal is not configured', 503)

  const key = `${baseUrl}|${clientId}`
  if (cachedToken && cachedToken.key === key && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.value
  }

  const res = await fetch(`${baseUrl}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${Buffer.from(`${clientId}:${secret}`).toString('base64')}`,
    },
    body: 'grant_type=client_credentials',
    cache: 'no-store',
  })
  if (!res.ok) throw new PayPalError('PayPal authentication failed', res.status)
  const data = (await res.json()) as { access_token?: string; expires_in?: number }
  if (!data.access_token) throw new PayPalError('PayPal authentication failed', 502)

  cachedToken = { value: data.access_token, expiresAt: Date.now() + (data.expires_in ?? 300) * 1000, key }
  return data.access_token
}

async function paypalFetch(path: string, init?: { method?: string; body?: unknown }): Promise<Response> {
  const token = await getAccessToken()
  return fetch(`${config().baseUrl}${path}`, {
    method: init?.method ?? 'GET',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    cache: 'no-store',
  })
}

/** Fetch a subscription. Returns null when PayPal does not know the id. */
export async function getSubscription(subscriptionId: string): Promise<PayPalSubscription | null> {
  if (!isValidSubscriptionId(subscriptionId)) return null
  const res = await paypalFetch(`/v1/billing/subscriptions/${subscriptionId}`)
  if (res.status === 404) return null
  if (!res.ok) throw new PayPalError('Could not read the subscription', res.status)
  return (await res.json()) as PayPalSubscription
}

/** Cancel at PayPal. Already-cancelled subscriptions are treated as success. */
export async function cancelSubscription(subscriptionId: string, reason: string): Promise<void> {
  if (!isValidSubscriptionId(subscriptionId)) throw new PayPalError('Invalid subscription id', 400)
  const res = await paypalFetch(`/v1/billing/subscriptions/${subscriptionId}/cancel`, {
    method: 'POST',
    body: { reason: reason.slice(0, 120) },
  })
  if (res.status === 204 || res.ok) return
  if (res.status === 422) {
    // Most likely SUBSCRIPTION_STATUS_INVALID: it is not active any more.
    const current = await getSubscription(subscriptionId)
    if (current && (current.status === 'CANCELLED' || current.status === 'EXPIRED')) return
  }
  throw new PayPalError('Could not cancel the subscription', res.status)
}

/** Can a token be obtained with the configured credentials? Never throws. */
export async function canAuthenticate(): Promise<boolean> {
  try {
    await getAccessToken()
    return true
  } catch {
    return false
  }
}

export interface PayPalPlan {
  id: string
  status?: string
  name?: string
  billing_cycles?: {
    tenure_type?: string
    /** 0 = repeats until cancelled; 1 = a single cycle (the yearly plan: one year, no renewal). */
    total_cycles?: number
    frequency?: { interval_unit?: string; interval_count?: number }
    pricing_scheme?: { fixed_price?: { value?: string; currency_code?: string } }
  }[]
}

/** Read a billing plan (go-live checklist). Returns null when PayPal does not know the id. */
export async function getPlan(planId: string): Promise<PayPalPlan | null> {
  if (!/^P-[A-Z0-9]{6,40}$/.test(planId)) return null
  const res = await paypalFetch(`/v1/billing/plans/${planId}`)
  if (res.status === 404) return null
  if (!res.ok) throw new PayPalError('Could not read the plan', res.status)
  return (await res.json()) as PayPalPlan
}

export interface PayPalWebhook {
  id: string
  url?: string
  event_types?: { name?: string }[]
}

/** Read the configured webhook (go-live checklist). Returns null when it does not exist. */
export async function getWebhook(): Promise<PayPalWebhook | null> {
  const { webhookId } = config()
  if (!webhookId || !/^[A-Za-z0-9]{6,40}$/.test(webhookId)) return null
  const res = await paypalFetch(`/v1/notifications/webhooks/${webhookId}`)
  if (res.status === 404) return null
  if (!res.ok) throw new PayPalError('Could not read the webhook', res.status)
  return (await res.json()) as PayPalWebhook
}

/** Names (never values) of the PayPal settings and whether each holds a real value. */
export function payPalEnvPresence(): Record<string, boolean> {
  const c = config()
  return {
    NEXT_PUBLIC_PAYPAL_CLIENT_ID: !!c.clientId,
    PAYPAL_CLIENT_SECRET: !!c.secret,
    NEXT_PUBLIC_PAYPAL_PLAN_ID_MONTHLY: !!c.plans.monthly,
    NEXT_PUBLIC_PAYPAL_PLAN_ID_YEARLY: !!c.plans.yearly,
    PAYPAL_WEBHOOK_ID: !!c.webhookId,
  }
}

export function payPalMode(): 'live' | 'sandbox' {
  return process.env.PAYPAL_MODE === 'live' ? 'live' : 'sandbox'
}

/** The configured plan id for one of our plans (server-side use only). */
export function planIdFor(plan: PlanKey): string | null {
  return config().plans[plan]
}

/**
 * Verify a webhook delivery with PayPal. Fails CLOSED: no webhook id, missing
 * headers, or any error → false.
 */
export async function verifyWebhookSignature(headers: Headers, rawBody: string): Promise<boolean> {
  const { webhookId } = config()
  if (!webhookId || !isPayPalApiConfigured()) return false

  const authAlgo = headers.get('paypal-auth-algo')
  const certUrl = headers.get('paypal-cert-url')
  const transmissionId = headers.get('paypal-transmission-id')
  const transmissionSig = headers.get('paypal-transmission-sig')
  const transmissionTime = headers.get('paypal-transmission-time')
  if (!authAlgo || !certUrl || !transmissionId || !transmissionSig || !transmissionTime) return false

  let event: unknown
  try {
    event = JSON.parse(rawBody)
  } catch {
    return false
  }

  try {
    const res = await paypalFetch('/v1/notifications/verify-webhook-signature', {
      method: 'POST',
      body: {
        auth_algo: authAlgo,
        cert_url: certUrl,
        transmission_id: transmissionId,
        transmission_sig: transmissionSig,
        transmission_time: transmissionTime,
        webhook_id: webhookId,
        webhook_event: event,
      },
    })
    if (!res.ok) return false
    const data = (await res.json()) as { verification_status?: string }
    return data.verification_status === 'SUCCESS'
  } catch {
    return false
  }
}

// ───────────────────── profile sync ─────────────────────

function validIso(value: string | null | undefined): string | null {
  if (!value) return null
  const t = Date.parse(value)
  return Number.isNaN(t) ? null : new Date(t).toISOString()
}

/** Last payment + one billing interval of our plan (what a cancelled subscription is paid through). */
function lastPaymentPlusInterval(sub: PayPalSubscription): string | null {
  const last = validIso(sub.billing_info?.last_payment?.time)
  const plan = planKeyFromPlanId(sub.plan_id)
  if (!last || !plan) return null
  const d = new Date(last)
  if (plan === 'yearly') d.setUTCFullYear(d.getUTCFullYear() + 1)
  else d.setUTCMonth(d.getUTCMonth() + 1)
  return d.toISOString()
}

/**
 * The yearly plan is a FIXED TERM: one payment buys one year and nothing renews by itself
 * (Consumer Protection Law s.13A — a clause that continues a fixed-term deal has no effect).
 * Its PayPal plan has a single billing cycle, so PayPal reports no next billing time.
 * End of that term: the payment (or, before it is recorded, the start) + one year. null for other plans.
 */
export function fixedTermEnd(sub: PayPalSubscription): string | null {
  if (planKeyFromPlanId(sub.plan_id) !== 'yearly') return null
  const from = validIso(sub.billing_info?.last_payment?.time) ?? validIso(sub.start_time)
  if (!from) return null
  const d = new Date(from)
  d.setUTCFullYear(d.getUTCFullYear() + 1)
  return d.toISOString()
}

/**
 * A fixed-term subscription as the site sees it. PayPal may keep a one-cycle subscription ACTIVE
 * for the whole year or mark it EXPIRED as soon as its only payment is taken; either way she has
 * paid for the year. So: live until the term ends, EXPIRED after it — whatever PayPal calls it.
 * Renewing subscriptions (and a yearly one PayPal still plans to bill) are returned untouched.
 */
export function effectiveSubscription(sub: PayPalSubscription, now: Date = new Date()): PayPalSubscription {
  const end = fixedTermEnd(sub)
  if (!end || validIso(sub.billing_info?.next_billing_time)) return sub
  if (sub.status !== 'ACTIVE' && sub.status !== 'APPROVED' && sub.status !== 'EXPIRED') return sub
  const open = Date.parse(end) > now.getTime()
  const status = open ? (sub.status === 'APPROVED' ? 'APPROVED' : 'ACTIVE') : 'EXPIRED'
  return status === sub.status ? sub : { ...sub, status }
}

/** End of the current paid period of a live subscription: the next charge, or the end of a fixed term. */
export function periodEnd(sub: PayPalSubscription): string | null {
  return validIso(sub.billing_info?.next_billing_time) ?? fixedTermEnd(sub)
}

/**
 * Why a live-looking subscription must NOT open the library yet — or null when it may.
 * The subscription is created in the buyer's browser, so its status alone proves nothing: it can be
 * approved without ever being charged (a start date in the future, an approval that is never
 * captured) or carry its own price. Access needs a payment PayPal has actually recorded, on the
 * plan's own terms; a FIRST activation on a known plan must also be at the price the site shows
 * (renewals are not re-priced here, so a later price change never cuts off existing subscribers).
 */
export function paymentProblem(sub: PayPalSubscription, firstActivation: boolean): 'pending' | 'not_our_terms' | null {
  if (sub.plan_overridden === true) return 'not_our_terms'
  const payment = sub.billing_info?.last_payment
  const amount = Number(payment?.amount?.value)
  if (!validIso(payment?.time) || !Number.isFinite(amount) || amount <= 0) return 'pending'
  const plan = planKeyFromPlanId(sub.plan_id)
  if (firstActivation && plan) {
    if (payment?.amount?.currency_code !== 'ILS' || amount < PRICES[plan] - 0.005) return 'not_our_terms'
  }
  return null
}

/**
 * End of the period that has already been paid for.
 * Active subscriptions: PayPal's next billing time. Cancelled ones no longer
 * carry it, so fall back to last payment + one billing interval of our plan.
 */
export function paidThrough(sub: PayPalSubscription): string | null {
  return validIso(sub.billing_info?.next_billing_time) ?? lastPaymentPlusInterval(sub)
}

/** Amount of the last payment as PayPal reports it (ILS), or null. */
export function lastPaymentAmount(sub: PayPalSubscription): number | null {
  const value = Number(sub.billing_info?.last_payment?.amount?.value)
  return Number.isFinite(value) && value > 0 ? value : null
}

type SyncProfile = {
  id: string
  email: string | null
  full_name: string | null
  is_admin: boolean | null
  user_type: string | null
  subscription_id: string | null
  subscription_start_date: string | null
  cancellation_date: string | null
  paypal_subscription_id: string | null
  paypal_status: string | null
  paypal_cancellation_date: string | null
  // added by 20261203000000_customers_billing.sql — undefined until it is applied
  current_period_end?: string | null
  payment_failed_at?: string | null
}

/** Columns added by the customers/billing migration. Until it is applied, writes retry without them. */
const PERIOD_COLUMNS = ['current_period_end', 'paypal_plan_id', 'plan', 'payment_failed_at'] as const

type Transition = 'activated' | 'cancelled' | 'ended' | 'none'

export type SyncResult =
  | {
      ok: true
      userId: string
      transition: Transition
      accessUntil: string | null
      status: string
      plan: PlanKey | null
      /** This sync is the first to see an open payment failure. */
      paymentFailed: boolean
    }
  | { ok: false; reason: 'no_user' | 'stale_subscription' | 'pending' | 'not_our_terms' }

type Patch = Record<string, string | null>
type AdminClient = ReturnType<typeof createAdminClient>

function isMissingColumn(error: { code?: string } | null): boolean {
  return error?.code === 'PGRST204' || error?.code === '42703'
}

/**
 * Update one profile. `guard` (a PostgREST `or` filter) turns it into a claim: the number of
 * rows returned says whether THIS call made the change. Falls back to `legacy` when the
 * period/plan columns do not exist yet.
 */
async function writeProfile(admin: AdminClient, id: string, patch: Patch, legacy: Patch, guard?: string): Promise<number> {
  const run = async (values: Patch) => {
    let query = admin.from('profiles').update(values).eq('id', id)
    if (guard) query = query.or(guard)
    return query.select('id')
  }
  let { data, error } = await run(patch)
  if (error && isMissingColumn(error)) {
    console.warn('[paypal] profiles is missing the period/plan columns — apply 20261203000000_customers_billing.sql')
    ;({ data, error } = await run(legacy))
  }
  if (error) throw new Error('profile update failed')
  return data?.length ?? 0
}

/**
 * Bring one profile in line with a subscription fetched from PayPal.
 *
 * @param sub        the subscription AS RETURNED BY PAYPAL (never a client payload)
 * @param opts.userId       the authenticated caller, when there is one (activate / cancel routes).
 *                          Without it the user is resolved from `custom_id`, then `paypal_subscription_id`.
 * @param opts.accessUntil  paid-through date captured before cancelling (PayPal drops it afterwards)
 *
 * Rules that never bend:
 *   · admins and complimentary ('Manual') rows keep user_type / subscription_id — PayPal only
 *     records its own paypal_* / period columns on them, it can neither grant nor revoke
 *   · a subscription that is not the one the profile is bound to can only take over if it is live;
 *     an old one ending is ignored (`stale_subscription`)
 *   · a failed charge does not close access while PayPal still reports ACTIVE (it is retrying);
 *     SUSPENDED does
 */
export async function syncProfileWithSubscription(
  raw: PayPalSubscription,
  opts: { userId?: string; accessUntil?: string | null } = {},
): Promise<SyncResult> {
  if (!isValidSubscriptionId(raw.id)) return { ok: false, reason: 'no_user' }
  if (raw.status === 'APPROVAL_PENDING') return { ok: false, reason: 'pending' }
  // The yearly plan is a fixed term: live until the year ends, whatever PayPal calls it meanwhile.
  const sub = effectiveSubscription(raw)

  const admin = createAdminClient()

  // 1 · whose subscription is this?
  let profile: SyncProfile | null = null
  const candidateId = opts.userId ?? (sub.custom_id && UUID_RE.test(sub.custom_id) ? sub.custom_id : null)
  if (candidateId) {
    const { data, error } = await admin.from('profiles').select('*').eq('id', candidateId).maybeSingle()
    if (error) throw new Error('profile lookup failed')
    profile = data as SyncProfile | null
  }
  if (!profile) {
    const { data, error } = await admin.from('profiles').select('*').eq('paypal_subscription_id', sub.id).limit(1).maybeSingle()
    if (error) throw new Error('profile lookup failed')
    profile = data as SyncProfile | null
  }
  if (!profile) return { ok: false, reason: 'no_user' }

  const isLive = sub.status === 'ACTIVE' || sub.status === 'APPROVED'
  const boundToOther = !!profile.paypal_subscription_id && profile.paypal_subscription_id !== sub.id

  // "Live" at PayPal is not enough — it must be paid for, on our terms (see paymentProblem).
  if (isLive) {
    const wasLiveHere =
      profile.paypal_subscription_id === sub.id && (profile.paypal_status === 'ACTIVE' || profile.paypal_status === 'APPROVED')
    const problem = paymentProblem(sub, !wasLiveHere)
    if (problem) return { ok: false, reason: problem }
  }

  // An old subscription ending must not touch a profile that has since moved to a new one.
  if (boundToOther && !isLive) return { ok: false, reason: 'stale_subscription' }

  const now = new Date()
  const nowIso = now.toISOString()
  const isAdminUser = profile.is_admin === true || profile.user_type === 'admin' || profile.subscription_id === 'Admin'
  const sameSub = profile.paypal_subscription_id === sub.id
  const plan = planKeyFromPlanId(sub.plan_id)
  const statusTime = validIso(sub.status_update_time)

  // 2 · the columns this status implies
  const patch: Patch = {
    paypal_subscription_id: sub.id,
    paypal_status: sub.status,
    paypal_last_sync_at: nowIso,
    paypal_plan_id: sub.plan_id ?? null,
    plan,
  }
  if (sub.subscriber?.payer_id) patch.paypal_id = sub.subscriber.payer_id
  /** Legacy-only overrides (used when the period columns do not exist yet). */
  const legacyExtra: Patch = {}

  let transition: Transition = 'none'
  let accessUntil: string | null = null
  let grantsAccess = false
  const openFailure = sameSub ? (profile.payment_failed_at ?? null) : null
  let paymentFailed = false

  if (isLive) {
    grantsAccess = true
    patch.cancellation_date = null
    patch.paypal_cancellation_date = null
    patch.current_period_end = periodEnd(sub)
    if (!sameSub || !profile.subscription_start_date) {
      patch.subscription_start_date = validIso(sub.start_time) ?? nowIso
    }
    const failing = (sub.billing_info?.failed_payments_count ?? 0) > 0
    patch.payment_failed_at = failing ? (openFailure ?? nowIso) : null
    paymentFailed = failing && !openFailure
    const wasLive = sameSub && (profile.paypal_status === 'ACTIVE' || profile.paypal_status === 'APPROVED')
    if (!wasLive) transition = 'activated'
  } else if (sub.status === 'CANCELLED') {
    const wasCancelled = sameSub && profile.paypal_status === 'CANCELLED'
    const known = wasCancelled ? accessUntilOf(profile) : null
    // What we stored while it was live, unless PayPal's last payment proves a later period.
    const stored = sameSub && !wasCancelled ? validIso(profile.current_period_end) : null
    const computed = lastPaymentPlusInterval(sub)
    const best = stored && computed ? (Date.parse(stored) > Date.parse(computed) ? stored : computed) : (stored ?? computed)
    accessUntil = known ?? validIso(opts.accessUntil) ?? validIso(sub.billing_info?.next_billing_time) ?? best ?? nowIso
    grantsAccess = Date.parse(accessUntil) > now.getTime()
    patch.current_period_end = accessUntil
    patch.payment_failed_at = null
    patch.cancellation_date = (sameSub ? profile.cancellation_date : null) ?? nowIso
    // The real "cancelled at PayPal" moment. Before current_period_end existed this column carried access-until.
    patch.paypal_cancellation_date = (wasCancelled ? profile.paypal_cancellation_date : null) ?? statusTime ?? nowIso
    legacyExtra.paypal_cancellation_date = accessUntil
    if (profile.paypal_status !== 'CANCELLED') transition = 'cancelled'
  } else {
    // SUSPENDED / EXPIRED / anything unknown: no access.
    if (sub.status === 'EXPIRED') {
      patch.paypal_cancellation_date = (sameSub ? profile.paypal_cancellation_date : null) ?? statusTime ?? nowIso
      patch.payment_failed_at = null
    } else if (sub.status === 'SUSPENDED') {
      patch.payment_failed_at = openFailure ?? nowIso
      paymentFailed = !openFailure && profile.paypal_status !== 'SUSPENDED'
    }
    if (profile.paypal_status !== sub.status) transition = 'ended'
  }

  // Who owns user_type / subscription_id?
  //  · admins and complimentary ('Manual') grants: never PayPal — only the paypal_* columns are recorded
  //  · a live subscription claims them
  //  · an ending one may only release them if they currently point at THIS subscription
  const isManual = profile.subscription_id === MANUAL_SUBSCRIPTION_ID
  const ownsMarker = profile.subscription_id === sub.id
  if (!isAdminUser && !isManual && (isLive || ownsMarker)) {
    patch.user_type = grantsAccess ? 'subscription' : 'free'
    patch.subscription_id = grantsAccess ? sub.id : null
  }

  const legacy: Patch = { ...patch, ...legacyExtra }
  for (const column of PERIOD_COLUMNS) delete legacy[column]

  // 3 · write. Transitions that send an e-mail are claimed with a guarded
  // update so two concurrent deliveries (route + webhook) announce it once.
  let announce = false
  if (transition === 'activated' || transition === 'cancelled') {
    const guard =
      transition === 'activated'
        ? `paypal_status.is.null,paypal_status.not.in.(ACTIVE,APPROVED),paypal_subscription_id.is.null,paypal_subscription_id.neq.${sub.id}`
        : 'paypal_status.is.null,paypal_status.neq.CANCELLED'
    announce = (await writeProfile(admin, profile.id, patch, legacy, guard)) > 0
    if (!announce) transition = 'none'
  }
  if (!announce) await writeProfile(admin, profile.id, patch, legacy)

  // 4 · e-mail (fail-soft, never blocks or fails the sync). Each mail has a send-once key.
  const name = profile.full_name?.trim() || ''
  const who = { id: profile.id, email: profile.email, full_name: profile.full_name }
  const lostAccess = ownsMarker && !isAdminUser && !isManual
  if (announce && transition === 'activated') {
    if (profile.email) {
      await sendEmail({
        template: 'subscription_confirmed',
        to: profile.email,
        userId: profile.id,
        dedupeKey: `subscription_confirmed:${sub.id}`,
        data: { name, plan: plan ?? 'monthly', amount: lastPaymentAmount(sub), nextBillingDate: patch.current_period_end },
      })
    }
    await notifyAdmin('new_subscriber', who, { subscriptionId: sub.id, plan })
  } else if (announce && transition === 'cancelled') {
    if (profile.email) {
      await sendEmail({
        template: 'subscription_cancelled',
        to: profile.email,
        userId: profile.id,
        dedupeKey: `subscription_cancelled:${sub.id}`,
        data: { name, accessUntil: grantsAccess ? accessUntil : null },
      })
    }
    await notifyAdmin('cancellation', who, { subscriptionId: sub.id, plan, accessUntil: grantsAccess ? accessUntil : null })
  } else if (transition === 'ended' && sub.status === 'EXPIRED' && lostAccess && profile.email) {
    await sendEmail({
      template: 'subscription_ended',
      to: profile.email,
      userId: profile.id,
      dedupeKey: `subscription_ended:${sub.id}`,
      data: { name },
    })
  }
  if (paymentFailed) {
    // One mail per failure streak per month; 'strict' so a missing log can never turn retries into spam.
    const bucket = nowIso.slice(0, 7)
    if (profile.email) {
      await sendEmail({
        template: 'payment_failed',
        to: profile.email,
        userId: profile.id,
        dedupeKey: `payment_failed:${sub.id}:${bucket}`,
        dedupe: 'strict',
        data: { name },
      })
    }
    await notifyAdmin('payment_failed', who, { subscriptionId: sub.id, plan, bucket })
  }

  return { ok: true, userId: profile.id, transition, accessUntil, status: sub.status, plan, paymentFailed }
}
