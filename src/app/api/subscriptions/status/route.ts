import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient, isAdminClientConfigured } from '@/lib/supabase/admin'
import { resolveAccess, type AccessProfile } from '@/lib/access'
import { effectiveSubscription, getSubscription, isPayPalApiConfigured, planKeyFromPlanId, syncProfileWithSubscription, type PlanKey } from '@/lib/paypal'

export const dynamic = 'force-dynamic'

const json = (body: Record<string, unknown>, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/**
 * GET /api/subscriptions/status
 *
 * The caller's own billing details for /profile. Plan and next billing date are read
 * live from PayPal; if PayPal's status differs from the profile (a missed webhook), the
 * profile is re-synced. When PayPal is not configured or unreachable the answer comes
 * from the stored `plan` / `current_period_end` columns instead.
 */
export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return json({ error: 'unauthorized' }, 401)

  const { data } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()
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
        // A fixed-term yearly subscription is judged by its term, not by PayPal's label for it.
        const seen = effectiveSubscription(sub)
        if (seen.status === 'ACTIVE' || seen.status === 'APPROVED') {
          nextBillingTime = seen.billing_info?.next_billing_time ?? null
        }
        if (seen.status !== profile?.paypal_status && isAdminClientConfigured()) {
          const synced = await syncProfileWithSubscription(sub, { userId: user.id })
          if (synced.ok) {
            const { data: fresh } = await createAdminClient()
              .from('profiles')
              .select('*')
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

  if (!live && profile) {
    const access = resolveAccess(profile)
    if (access.kind === 'active' && !access.manual) {
      plan = access.plan ?? null
      nextBillingTime = access.renewsAt ?? null
    } else if (profile.plan === 'monthly' || profile.plan === 'yearly') {
      plan = profile.plan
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
