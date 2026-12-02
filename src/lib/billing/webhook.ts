/**
 * What the PayPal webhook does with one VERIFIED event — SERVER ONLY.
 * (Signature verification stays in the route; this module never sees an unverified body.)
 *
 * 1. Ledger: every verified event is recorded in billing_events, once per PayPal event id.
 *    A redelivery of an event that was already applied is acknowledged and nothing else happens.
 *    A redelivery of an event whose first attempt failed half-way is applied again (same row).
 * 2. State: for anything that names a subscription, that subscription is fetched from PayPal
 *    and the profile is brought in line with what PayPal says NOW (syncProfileWithSubscription),
 *    so deliveries may arrive late, twice or out of order and never roll a profile back.
 *
 * Refunds and reversals (PAYMENT.SALE.REFUNDED / REVERSED) are RECORDED but do not change
 * access by themselves: access follows the subscription status only. A refund usually comes
 * with a cancellation made by the owner in PayPal, which arrives as its own event. Refunds
 * show up in the admin "needs attention" list so the owner can decide. (Owner decision — see
 * docs/paypal-go-live.md.)
 */
import { claimPayPalEvent, completeBillingEvent, findSaleOwner } from '@/lib/billing/events'
import { getSubscription, isValidSubscriptionId, syncProfileWithSubscription } from '@/lib/paypal'
import { isAdminClientConfigured } from '@/lib/supabase/admin'

/** The events the PayPal webhook must be subscribed to. */
export const PAYPAL_WEBHOOK_EVENTS = [
  'BILLING.SUBSCRIPTION.ACTIVATED',
  'BILLING.SUBSCRIPTION.RE-ACTIVATED',
  'BILLING.SUBSCRIPTION.UPDATED',
  'BILLING.SUBSCRIPTION.CANCELLED',
  'BILLING.SUBSCRIPTION.SUSPENDED',
  'BILLING.SUBSCRIPTION.EXPIRED',
  'BILLING.SUBSCRIPTION.PAYMENT.FAILED',
  'PAYMENT.SALE.COMPLETED',
  'PAYMENT.SALE.REFUNDED',
  'PAYMENT.SALE.REVERSED',
] as const

export interface PayPalWebhookEvent {
  id?: unknown
  event_type?: unknown
  create_time?: unknown
  resource?: unknown
}

export interface WebhookOutcome {
  status: 200 | 500
  body: { received?: true; handled?: boolean; duplicate?: boolean; error?: string }
}

const EVENT_ID_RE = /^[A-Za-z0-9-]{6,80}$/

function str(value: unknown): string | null {
  return typeof value === 'string' && value ? value : null
}

/** amount + currency of a sale / refund resource (v1 `amount.total`, v2 `amount.value`). */
export function moneyOf(resource: Record<string, unknown>): { amount: number | null; currency: string | null } {
  const raw = (resource.amount && typeof resource.amount === 'object' ? resource.amount : {}) as Record<string, unknown>
  const value = Number(raw.total ?? raw.value)
  const currency = str(raw.currency) ?? str(raw.currency_code)
  return {
    amount: Number.isFinite(value) ? Math.abs(value) : null,
    currency: currency && /^[A-Z]{3}$/.test(currency) ? currency : null,
  }
}

export async function handlePayPalEvent(event: PayPalWebhookEvent): Promise<WebhookOutcome> {
  const eventType = str(event.event_type) ?? ''
  const eventId = str(event.id)
  const resource = (event.resource && typeof event.resource === 'object' ? event.resource : {}) as Record<string, unknown>
  const isSale = eventType.startsWith('PAYMENT.SALE.')
  const isSubscription = eventType.startsWith('BILLING.SUBSCRIPTION.')

  if (!isAdminClientConfigured()) {
    console.error('[paypal webhook] service role is not configured')
    return { status: 500, body: { error: 'not_configured' } }
  }

  let subscriptionId: string | null = null
  let userId: string | null = null
  if (isSubscription && isValidSubscriptionId(resource.id)) subscriptionId = resource.id
  if (isSale && isValidSubscriptionId(resource.billing_agreement_id)) subscriptionId = resource.billing_agreement_id
  if (isSale && !subscriptionId) {
    // A refund names the sale it refunds, not the subscription — look the sale up in the ledger.
    const saleId = str(resource.sale_id) ?? str(resource.parent_payment)
    const owner = saleId ? await findSaleOwner(saleId) : null
    if (owner) {
      subscriptionId = isValidSubscriptionId(owner.subscriptionId) ? owner.subscriptionId : null
      userId = owner.userId
    }
  }

  const money = isSale ? moneyOf(resource) : { amount: null, currency: null }

  // 1 · ledger (idempotency gate)
  const claim =
    eventId && EVENT_ID_RE.test(eventId)
      ? await claimPayPalEvent({
          paypalEventId: eventId,
          eventType: eventType || 'UNKNOWN',
          subscriptionId,
          userId,
          amount: money.amount,
          currency: money.currency,
          occurredAt: str(event.create_time),
          raw: event,
        })
      : ({ state: 'unavailable' } as const)

  if (claim.state === 'duplicate' && claim.processed) {
    return { status: 200, body: { received: true, handled: false, duplicate: true } }
  }
  const rowId = claim.state === 'unavailable' ? null : claim.id

  // 2 · state
  if (!subscriptionId) {
    // An event type we do not act on, or a one-off sale that is not part of a subscription.
    await completeBillingEvent(rowId, { userId })
    return { status: 200, body: { received: true, handled: false } }
  }

  try {
    const sub = await getSubscription(subscriptionId)
    if (!sub) {
      await completeBillingEvent(rowId, { userId })
      return { status: 200, body: { received: true, handled: false } }
    }

    const result = await syncProfileWithSubscription(sub)
    if (!result.ok) {
      // Unknown user / superseded subscription: nothing to do, and retrying will not help.
      console.warn(`[paypal webhook] ${eventType} ignored: ${result.reason}`)
      await completeBillingEvent(rowId, { userId, statusAfter: sub.status })
      return { status: 200, body: { received: true, handled: false } }
    }
    await completeBillingEvent(rowId, { userId: result.userId, statusAfter: result.status, plan: result.plan })
    return { status: 200, body: { received: true, handled: true } }
  } catch {
    // The ledger row stays unprocessed; PayPal retries and the same row is completed then.
    console.error(`[paypal webhook] ${eventType} failed — PayPal will retry`)
    return { status: 500, body: { error: 'internal_error' } }
  }
}
