import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient, isAdminClientConfigured } from '@/lib/supabase/admin'
import { recordBillingEvent } from '@/lib/billing/events'
import {
  cancelSubscription,
  getSubscription,
  isPayPalApiConfigured,
  paidThrough,
  syncProfileWithSubscription,
} from '@/lib/paypal'

export const dynamic = 'force-dynamic'

const json = (body: Record<string, unknown>, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/**
 * POST /api/subscriptions/cancel
 *
 * Cancels the caller's own subscription at PayPal. The subscription id is read
 * from her profile row on the server — the request body is ignored.
 * Access continues until the end of the period already paid for
 * (PayPal's `billing_info.next_billing_time`, captured BEFORE cancelling) and is then
 * closed by the daily job (/api/cron/daily).
 */
export async function POST() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return json({ error: 'unauthorized', message: 'יש להתחבר כדי לבטל מנוי.' }, 401)

  if (!isPayPalApiConfigured() || !isAdminClientConfigured()) {
    return json({ error: 'not_configured', message: 'ביטול מקוון אינו זמין כרגע. אפשר לבטל ישירות בחשבון ה-PayPal שלך.' }, 503)
  }

  try {
    const admin = createAdminClient()
    const { data: profile, error } = await admin
      .from('profiles')
      .select('paypal_subscription_id')
      .eq('id', user.id)
      .maybeSingle()
    if (error) throw new Error('profile lookup failed')

    const subscriptionId = profile?.paypal_subscription_id as string | null | undefined
    if (!subscriptionId) return json({ error: 'no_subscription', message: 'לא נמצא מנוי פעיל לביטול.' }, 400)

    const sub = await getSubscription(subscriptionId)
    if (!sub) return json({ error: 'not_found', message: 'לא מצאנו את המנוי ב-PayPal.' }, 404)
    // Subscriptions created by this site carry the user id; refuse a mismatch.
    if (sub.custom_id && sub.custom_id !== user.id) {
      return json({ error: 'forbidden', message: 'המנוי הזה אינו משויך לחשבון שלך.' }, 403)
    }

    const accessUntil = paidThrough(sub)
    if (sub.status === 'ACTIVE' || sub.status === 'APPROVED' || sub.status === 'SUSPENDED') {
      await cancelSubscription(sub.id, 'Cancelled by the subscriber on the website')
    }

    const after = sub.status === 'EXPIRED' ? sub : { ...sub, status: 'CANCELLED' }
    const result = await syncProfileWithSubscription(after, { userId: user.id, accessUntil })
    if (!result.ok) return json({ error: 'sync_failed', message: 'המנוי בוטל ב-PayPal, אבל העדכון באתר מתעכב. רענני בעוד רגע.' }, 500)

    await recordBillingEvent({
      userId: user.id,
      subscriptionId: sub.id,
      eventType: 'SITE.SUBSCRIPTION.CANCELLED',
      statusAfter: after.status,
      plan: result.plan,
    })

    return json({ ok: true, accessUntil: result.accessUntil })
  } catch {
    console.error('[subscriptions/cancel] failed')
    return json({ error: 'server_error', message: 'לא הצלחנו לבטל את המנוי. נסי שוב, או בטלי ישירות בחשבון ה-PayPal שלך.' }, 502)
  }
}
