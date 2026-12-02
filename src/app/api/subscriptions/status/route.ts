import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient, isAdminClientConfigured } from '@/lib/supabase/admin'
import { ACCESS_COLUMNS, resolveAccess, type AccessProfile } from '@/lib/access'
import { getSubscription, isPayPalApiConfigured, planKeyFromPlanId, syncProfileWithSubscription, type PlanKey } from '@/lib/paypal'

export const dynamic = 'force-dynamic'

const json = (body: Record<string, unknown>, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/**
 * GET /api/subscriptions/status
 *
 * The caller's own billing details for /profile: plan and next billing date
 * are not stored in the DB, so they are read live from PayPal. If PayPal's
 * status differs from the profile (a missed webhook), the profile is re-synced.
 * Degrades to DB-only data when PayPal is not configured or unreachable.
 */
export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return json({ error: 'unauthorized' }, 401)

  const { data } = await supabase.from('profiles').select(ACCESS_COLUMNS).eq('id', user.id).maybeSingle()
  let profile = (data ?? null) as AccessProfile | null

  let plan: PlanKey | null = null
  let nextBillingTime: string | null = null
  let live = false

  const subscriptionId = profile?.paypal_subscription_id
  if (subscriptionId && isPayPalApiConfigured()) {
    try {
      const sub = await getSubscription(subscriptionId)
      // Only trust it if it is unowned (legacy) or owned by the caller.
      if (sub && (!sub.custom_id || sub.custom_id === user.id)) {
        live = true
        plan = planKeyFromPlanId(sub.plan_id)
        if (sub.status === 'ACTIVE' || sub.status === 'APPROVED') {
          nextBillingTime = sub.billing_info?.next_billing_time ?? null
        }
        if (sub.status !== profile?.paypal_status && isAdminClientConfigured()) {
          const synced = await syncProfileWithSubscription(sub, { userId: user.id })
          if (synced.ok) {
            const { data: fresh } = await createAdminClient()
              .from('profiles')
              .select(ACCESS_COLUMNS)
              .eq('id', user.id)
              .maybeSingle()
            if (fresh) profile = fresh as AccessProfile
          }
        }
      }
    } catch {
      // PayPal unreachable — answer from the DB.
    }
  }

  return json({
    access: resolveAccess(profile),
    plan,
    nextBillingTime,
    hasPayPalSubscription: !!subscriptionId,
    live,
  })
}
