import { NextResponse } from 'next/server'
import { handlePayPalEvent, type PayPalWebhookEvent } from '@/lib/billing/webhook'
import { verifyWebhookSignature } from '@/lib/paypal'

export const dynamic = 'force-dynamic'

/**
 * PayPal webhook — the source of truth for subscription state.
 *
 * Subscribe the webhook to the events in PAYPAL_WEBHOOK_EVENTS (src/lib/billing/webhook.ts):
 *   BILLING.SUBSCRIPTION.ACTIVATED · RE-ACTIVATED · UPDATED · CANCELLED · SUSPENDED · EXPIRED
 *   BILLING.SUBSCRIPTION.PAYMENT.FAILED · PAYMENT.SALE.COMPLETED · REFUNDED · REVERSED
 *
 * Every verified event is written to the billing ledger once (unique PayPal event id) and,
 * when it names a subscription, the profile is re-synced from what PayPal says NOW.
 * See src/lib/billing/webhook.ts for the rules (idempotency, refunds).
 *
 * 401 bad signature · 400 bad body · 200 handled/ignored/duplicate · 500 → PayPal retries.
 */
export async function POST(request: Request) {
  const rawBody = await request.text()

  if (!(await verifyWebhookSignature(request.headers, rawBody))) {
    return NextResponse.json({ error: 'invalid_signature' }, { status: 401 })
  }

  let event: PayPalWebhookEvent
  try {
    event = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }
  if (!event || typeof event !== 'object') {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }

  const outcome = await handlePayPalEvent(event)
  return NextResponse.json(outcome.body, { status: outcome.status })
}
