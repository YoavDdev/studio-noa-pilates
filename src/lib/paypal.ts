/**
 * PayPal (Subscriptions API v1) — SERVER ONLY.
 *
 * Everything that talks to PayPal or writes subscription state lives here:
 *   getSubscription / cancelSubscription / verifyWebhookSignature   — PayPal REST calls
 *   syncProfileWithSubscription                                      — the ONE writer of
 *     subscription columns on `profiles` (used by /api/subscriptions/* and the webhook)
 *
 * State is always derived from the subscription object fetched from PayPal,
 * never from what a browser or a webhook body claims, so every write is
 * idempotent and independent of event order.
 */
import { MANUAL_SUBSCRIPTION_ID } from '@/lib/access'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendSubscriptionCancelEmail, sendSubscriptionConfirmEmail } from '@/lib/email'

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
  subscriber?: { payer_id?: string }
  billing_info?: {
    next_billing_time?: string
    last_payment?: { time?: string }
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

/**
 * End of the period that has already been paid for.
 * Active subscriptions: PayPal's next billing time. Cancelled ones no longer
 * carry it, so fall back to last payment + one billing interval of our plan.
 */
export function paidThrough(sub: PayPalSubscription): string | null {
  const next = sub.billing_info?.next_billing_time
  if (next && !Number.isNaN(Date.parse(next))) return new Date(next).toISOString()

  const last = sub.billing_info?.last_payment?.time
  const plan = planKeyFromPlanId(sub.plan_id)
  if (last && plan && !Number.isNaN(Date.parse(last))) {
    const d = new Date(last)
    if (plan === 'yearly') d.setUTCFullYear(d.getUTCFullYear() + 1)
    else d.setUTCMonth(d.getUTCMonth() + 1)
    return d.toISOString()
  }
  return null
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
}

const SYNC_COLUMNS =
  'id, email, full_name, is_admin, user_type, subscription_id, subscription_start_date, cancellation_date, paypal_subscription_id, paypal_status, paypal_cancellation_date'

export type SyncResult =
  | { ok: true; userId: string; transition: 'activated' | 'cancelled' | 'ended' | 'none'; accessUntil: string | null }
  | { ok: false; reason: 'no_user' | 'stale_subscription' | 'pending' }

/**
 * Bring one profile in line with a subscription fetched from PayPal.
 *
 * @param sub        the subscription AS RETURNED BY PAYPAL (never a client payload)
 * @param opts.userId       the authenticated caller, when there is one (activate / cancel routes).
 *                          Without it the user is resolved from `custom_id`, then `paypal_subscription_id`.
 * @param opts.accessUntil  paid-through date captured before cancelling (PayPal drops it afterwards)
 */
export async function syncProfileWithSubscription(
  sub: PayPalSubscription,
  opts: { userId?: string; accessUntil?: string | null } = {},
): Promise<SyncResult> {
  if (!isValidSubscriptionId(sub.id)) return { ok: false, reason: 'no_user' }
  if (sub.status === 'APPROVAL_PENDING') return { ok: false, reason: 'pending' }

  const admin = createAdminClient()

  // 1 · whose subscription is this?
  let profile: SyncProfile | null = null
  const candidateId = opts.userId ?? (sub.custom_id && UUID_RE.test(sub.custom_id) ? sub.custom_id : null)
  if (candidateId) {
    const { data, error } = await admin.from('profiles').select(SYNC_COLUMNS).eq('id', candidateId).maybeSingle()
    if (error) throw new Error('profile lookup failed')
    profile = data as SyncProfile | null
  }
  if (!profile) {
    const { data, error } = await admin
      .from('profiles')
      .select(SYNC_COLUMNS)
      .eq('paypal_subscription_id', sub.id)
      .limit(1)
      .maybeSingle()
    if (error) throw new Error('profile lookup failed')
    profile = data as SyncProfile | null
  }
  if (!profile) return { ok: false, reason: 'no_user' }

  const isLive = sub.status === 'ACTIVE' || sub.status === 'APPROVED'
  const boundToOther = !!profile.paypal_subscription_id && profile.paypal_subscription_id !== sub.id

  // An old subscription ending must not touch a profile that has since moved to a new one.
  if (boundToOther && !isLive) return { ok: false, reason: 'stale_subscription' }

  const now = new Date()
  const nowIso = now.toISOString()
  const isAdminUser = profile.is_admin === true || profile.user_type === 'admin' || profile.subscription_id === 'Admin'
  const sameSub = profile.paypal_subscription_id === sub.id

  // 2 · the columns this status implies
  const patch: Record<string, string | null> = {
    paypal_subscription_id: sub.id,
    paypal_status: sub.status,
    paypal_last_sync_at: nowIso,
  }
  if (sub.subscriber?.payer_id) patch.paypal_id = sub.subscriber.payer_id

  let transition: 'activated' | 'cancelled' | 'ended' | 'none' = 'none'
  let accessUntil: string | null = null
  let grantsAccess = false

  if (isLive) {
    grantsAccess = true
    patch.cancellation_date = null
    patch.paypal_cancellation_date = null
    if (!sameSub || !profile.subscription_start_date) {
      patch.subscription_start_date = sub.start_time && !Number.isNaN(Date.parse(sub.start_time)) ? new Date(sub.start_time).toISOString() : nowIso
    }
    const wasLive = sameSub && (profile.paypal_status === 'ACTIVE' || profile.paypal_status === 'APPROVED')
    if (!wasLive) transition = 'activated'
  } else if (sub.status === 'CANCELLED') {
    const known = sameSub && profile.paypal_status === 'CANCELLED' ? profile.paypal_cancellation_date : null
    accessUntil = known ?? opts.accessUntil ?? paidThrough(sub) ?? nowIso
    grantsAccess = Date.parse(accessUntil) > now.getTime()
    patch.paypal_cancellation_date = accessUntil
    patch.cancellation_date = (sameSub ? profile.cancellation_date : null) ?? nowIso
    if (profile.paypal_status !== 'CANCELLED') transition = 'cancelled'
  } else {
    // SUSPENDED / EXPIRED / anything unknown: no access.
    if (sub.status === 'EXPIRED') {
      patch.paypal_cancellation_date = (sameSub ? profile.paypal_cancellation_date : null) ?? nowIso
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

  // 3 · write. Transitions that send an e-mail are claimed with a guarded
  // update so two concurrent deliveries (route + webhook) announce it once.
  let announce = false
  if (transition === 'activated' || transition === 'cancelled') {
    const guard =
      transition === 'activated'
        ? `paypal_status.is.null,paypal_status.not.in.(ACTIVE,APPROVED),paypal_subscription_id.is.null,paypal_subscription_id.neq.${sub.id}`
        : 'paypal_status.is.null,paypal_status.neq.CANCELLED'
    const { data, error } = await admin.from('profiles').update(patch).eq('id', profile.id).or(guard).select('id')
    if (error) throw new Error('profile update failed')
    announce = !!data && data.length > 0
    if (!announce) transition = 'none'
  }
  if (!announce) {
    const { error } = await admin.from('profiles').update(patch).eq('id', profile.id)
    if (error) throw new Error('profile update failed')
  }

  // 4 · e-mail (fail-soft, never blocks or fails the sync)
  if (announce && profile.email) {
    const name = profile.full_name?.trim() || ''
    if (transition === 'activated') {
      await sendSubscriptionConfirmEmail(profile.email, name, planKeyFromPlanId(sub.plan_id) ?? 'monthly')
    } else if (transition === 'cancelled') {
      await sendSubscriptionCancelEmail(profile.email, name, grantsAccess ? accessUntil : null)
    }
  }

  return { ok: true, userId: profile.id, transition, accessUntil }
}
