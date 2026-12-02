import { NextResponse } from 'next/server'
import { isAdminClientConfigured } from '@/lib/supabase/admin'
import { getSubscription, isValidSubscriptionId, syncProfileWithSubscription, verifyWebhookSignature } from '@/lib/paypal'

export const dynamic = 'force-dynamic'

/**
 * PayPal webhook — the source of truth for subscription state.
 *
 * Subscribe the webhook to:
 *   BILLING.SUBSCRIPTION.ACTIVATED · RE-ACTIVATED · UPDATED · CANCELLED · SUSPENDED · EXPIRED
 *   BILLING.SUBSCRIPTION.PAYMENT.FAILED · PAYMENT.SALE.COMPLETED
 *
 * Every handled event does the same thing: take the subscription id from the
 * event, fetch that subscription from PayPal, and bring the profile in line
 * with what PayPal says NOW (syncProfileWithSubscription). So deliveries are
 * idempotent, may arrive in any order, and a replayed old event cannot roll a
 * profile back. The user is resolved from `custom_id` (the Supabase user id set
 * at checkout), then from `paypal_subscription_id`.
 *
 * 401 bad signature · 400 bad body · 200 handled/ignored · 500 → PayPal retries.
 */

const HANDLED = new Set([
  'BILLING.SUBSCRIPTION.ACTIVATED',
  'BILLING.SUBSCRIPTION.RE-ACTIVATED',
  'BILLING.SUBSCRIPTION.UPDATED',
  'BILLING.SUBSCRIPTION.CANCELLED',
  'BILLING.SUBSCRIPTION.SUSPENDED',
  'BILLING.SUBSCRIPTION.EXPIRED',
  'BILLING.SUBSCRIPTION.PAYMENT.FAILED',
  'PAYMENT.SALE.COMPLETED',
])

function subscriptionIdOf(eventType: string, resource: Record<string, unknown>): string | null {
  const id = eventType.startsWith('PAYMENT.SALE.') ? resource.billing_agreement_id : resource.id
  return isValidSubscriptionId(id) ? id : null
}

export async function POST(request: Request) {
  const rawBody = await request.text()

  if (!(await verifyWebhookSignature(request.headers, rawBody))) {
    return NextResponse.json({ error: 'invalid_signature' }, { status: 401 })
  }

  let event: { event_type?: unknown; resource?: unknown }
  try {
    event = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }

  const eventType = typeof event.event_type === 'string' ? event.event_type : ''
  if (!HANDLED.has(eventType)) {
    return NextResponse.json({ received: true, handled: false })
  }

  const resource = (event.resource && typeof event.resource === 'object' ? event.resource : {}) as Record<string, unknown>
  const subscriptionId = subscriptionIdOf(eventType, resource)
  if (!subscriptionId) {
    // e.g. a one-off sale that is not part of a subscription
    return NextResponse.json({ received: true, handled: false })
  }

  if (!isAdminClientConfigured()) {
    console.error('[paypal webhook] service role is not configured')
    return NextResponse.json({ error: 'not_configured' }, { status: 500 })
  }

  try {
    const sub = await getSubscription(subscriptionId)
    if (!sub) return NextResponse.json({ received: true, handled: false })

    const result = await syncProfileWithSubscription(sub)
    if (!result.ok) {
      // Unknown user / superseded subscription: nothing to do, and retrying will not help.
      console.warn(`[paypal webhook] ${eventType} ignored: ${result.reason}`)
      return NextResponse.json({ received: true, handled: false })
    }
    return NextResponse.json({ received: true, handled: true })
  } catch {
    console.error(`[paypal webhook] ${eventType} failed — PayPal will retry`)
    return NextResponse.json({ error: 'internal_error' }, { status: 500 })
  }
}
