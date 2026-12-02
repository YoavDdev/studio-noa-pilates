import { NextResponse } from 'next/server'
import { z } from 'zod'
import { loadUser } from '@/components/admin/server'
import { recordBillingEvent } from '@/lib/billing/events'
import { getSubscription, isPayPalApiConfigured, isValidSubscriptionId, syncProfileWithSubscription } from '@/lib/paypal'
import { isAdminClientConfigured } from '@/lib/supabase/admin'
import { jsonError, logFailure, requireAdmin } from '../../../_lib/guard'

export const dynamic = 'force-dynamic'

const idSchema = z.string().uuid()

/**
 * POST /api/admin/users/:id/sync — "sync with PayPal now".
 * Reads the subscription id stored on the profile (nothing from the request body), fetches
 * that subscription from PayPal and brings the profile in line with it. Read-only at PayPal.
 */
export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin()
  if (!guard.ok) return guard.response

  const { id } = await context.params
  if (!idSchema.safeParse(id).success) return jsonError('מזהה לקוחה לא תקין', 400)

  if (!isPayPalApiConfigured() || !isAdminClientConfigured()) {
    return jsonError('PayPal עדיין לא מחובר לאתר, ולכן אין מול מה לסנכרן', 503)
  }

  try {
    const loaded = await loadUser(id, guard.supabase)
    if (loaded === null) return jsonError('הסנכרון נכשל. נסי שוב', 500)
    if (!loaded) return jsonError('הלקוחה לא נמצאה', 404)

    const subscriptionId = loaded.user.paypal_subscription_id
    if (!isValidSubscriptionId(subscriptionId)) return jsonError('ללקוחה הזו אין מנוי ב־PayPal', 409)

    const sub = await getSubscription(subscriptionId)
    if (!sub) return jsonError('PayPal לא מכיר את המנוי הזה', 404)
    // A subscription created by this site carries the customer's id — refuse a mismatch.
    if (sub.custom_id && sub.custom_id !== id) return jsonError('המנוי ב־PayPal שייך לחשבון אחר', 409)

    const result = await syncProfileWithSubscription(sub, { userId: id })
    if (!result.ok) return jsonError('אין מה לעדכן: המנוי הזה כבר לא המנוי הנוכחי של הלקוחה', 409)

    await recordBillingEvent({
      userId: id,
      subscriptionId: sub.id,
      eventType: 'ADMIN.SYNC',
      statusAfter: sub.status,
      plan: result.plan,
      raw: { by: guard.userId },
    })

    const fresh = await loadUser(id, guard.supabase)
    return NextResponse.json({ user: fresh ? fresh.user : loaded.user, status: sub.status, changed: result.transition !== 'none' })
  } catch (error) {
    logFailure('users sync POST', error)
    return jsonError('לא הצלחנו להגיע ל־PayPal. נסי שוב בעוד רגע', 502)
  }
}
