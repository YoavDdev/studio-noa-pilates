import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { isAdminClientConfigured } from '@/lib/supabase/admin'
import { recordBillingEvent } from '@/lib/billing/events'
import {
  effectiveSubscription,
  getSubscription,
  isPayPalCheckoutConfigured,
  isValidSubscriptionId,
  paymentProblem,
  planKeyFromPlanId,
  syncProfileWithSubscription,
} from '@/lib/paypal'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

/** How long to wait for PayPal to record the first payment after the approval: 4 × 2s. */
const PAYMENT_WAIT_ATTEMPTS = 4
const PAYMENT_WAIT_MS = 2000

const json = (body: Record<string, unknown>, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/**
 * POST /api/subscriptions/activate   { subscriptionID }
 *
 * Called by /packages after PayPal approves a subscription. Nothing the browser
 * sends is trusted except the id, which is only used to ask PayPal: the user
 * comes from the session cookie, and status / plan / owner come from PayPal.
 */
export async function POST(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return json({ error: 'unauthorized', message: 'יש להתחבר כדי להפעיל מנוי.' }, 401)

  let subscriptionId: unknown
  try {
    subscriptionId = ((await request.json()) as { subscriptionID?: unknown })?.subscriptionID
  } catch {
    return json({ error: 'invalid_request', message: 'בקשה לא תקינה.' }, 400)
  }
  if (!isValidSubscriptionId(subscriptionId)) {
    return json({ error: 'invalid_request', message: 'מזהה המנוי אינו תקין.' }, 400)
  }

  if (!isPayPalCheckoutConfigured() || !isAdminClientConfigured()) {
    return json({ error: 'not_configured', message: 'התשלום עדיין לא הופעל באתר.' }, 503)
  }

  try {
    let sub = await getSubscription(subscriptionId)
    if (!sub) return json({ error: 'not_found', message: 'לא מצאנו את המנוי ב-PayPal.' }, 404)

    // The subscription must have been created for THIS user, on one of OUR plans.
    if (!sub.custom_id || sub.custom_id !== user.id) {
      return json({ error: 'forbidden', message: 'המנוי הזה אינו משויך לחשבון שלך.' }, 403)
    }
    const plan = planKeyFromPlanId(sub.plan_id)
    if (!plan) return json({ error: 'unknown_plan', message: 'המסלול שנבחר אינו מוכר.' }, 400)

    // The yearly plan is a single billing cycle: PayPal may report it EXPIRED the moment its only
    // payment is taken. effectiveSubscription() reads that as live until the paid year is over.
    const seenStatus = effectiveSubscription(sub).status
    if (seenStatus !== 'ACTIVE' && seenStatus !== 'APPROVED') {
      return json({ error: 'not_active', message: 'התשלום עדיין לא אושר ב-PayPal. אם חויבת, המנוי יופעל אוטומטית בדקות הקרובות.' }, 409)
    }

    // Approval is not payment. PayPal records the charge a moment after the approval, so give it a
    // few seconds; access opens only once a payment at the plan's price is on record.
    let problem = paymentProblem(sub, true)
    for (let attempt = 0; problem === 'pending' && attempt < PAYMENT_WAIT_ATTEMPTS; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, PAYMENT_WAIT_MS))
      const fresh = await getSubscription(subscriptionId)
      if (!fresh || fresh.custom_id !== user.id || fresh.plan_id !== sub.plan_id) break
      sub = fresh
      problem = paymentProblem(sub, true)
    }
    if (problem === 'not_our_terms') {
      console.warn('[subscriptions/activate] refused: the subscription does not match the plan terms')
      return json({ error: 'not_our_terms', message: 'המנוי הזה לא נוצר בתנאי המסלול שבאתר, ולכן לא הופעל. אם חויבת, כתבי לנו ונסדר את זה.' }, 400)
    }
    if (problem === 'pending') {
      return json({ error: 'payment_pending', message: 'התשלום עדיין לא נרשם ב-PayPal. ברגע שהוא יירשם המנוי יופעל אוטומטית — בדרך כלל תוך דקות.' }, 409)
    }

    const result = await syncProfileWithSubscription(sub, { userId: user.id })
    if (!result.ok) return json({ error: 'sync_failed', message: 'לא הצלחנו לעדכן את המנוי. נסי שוב בעוד רגע.' }, 500)

    await recordBillingEvent({
      userId: user.id,
      subscriptionId: sub.id,
      eventType: 'SITE.SUBSCRIPTION.ACTIVATED',
      statusAfter: result.status,
      plan,
    })

    return json({ ok: true, plan })
  } catch {
    console.error('[subscriptions/activate] failed')
    return json({ error: 'server_error', message: 'משהו השתבש בהפעלת המנוי. אם חויבת, המנוי יופעל אוטומטית בדקות הקרובות.' }, 502)
  }
}
