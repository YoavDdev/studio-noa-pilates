import { NextResponse } from 'next/server'
import { z } from 'zod'
import { MANUAL_SUBSCRIPTION_ID, isPayPalManaged, userStatus, type AdminUser } from '@/components/admin/model'
import { loadUser } from '@/components/admin/server'
import { recordBillingEvent } from '@/lib/billing/events'
import { sendEmail } from '@/lib/email'
import { jsonError, logFailure, parseJson, requireAdmin } from '../../_lib/guard'

export const dynamic = 'force-dynamic'

const idSchema = z.string().uuid()

const bodySchema = z.object({
  action: z.enum(['grant_access', 'revoke_access', 'restart_trial', 'make_admin', 'remove_admin'], {
    errorMap: () => ({ message: 'פעולה לא מוכרת' }),
  }),
})

type Action = z.infer<typeof bodySchema>['action']

/** Decides what to write, or why not. Runs on the server against the row as it is now. */
function planUpdate(action: Action, target: AdminUser, isSelf: boolean): { update: Partial<AdminUser> } | { refuse: string } {
  const now = new Date()
  const status = userStatus(target, now.getTime())
  switch (action) {
    case 'grant_access': {
      if (status === 'admin') return { refuse: 'למנהלת כבר יש גישה מלאה' }
      if (status === 'manual') return { refuse: 'הגישה כבר הוענקה' }
      if (isPayPalManaged(status)) return { refuse: 'למשתמשת כבר יש מנוי בתוקף' }
      const update: Partial<AdminUser> = {
        user_type: 'subscription',
        subscription_id: MANUAL_SUBSCRIPTION_ID,
        subscription_start_date: now.toISOString(),
      }
      // The 'Manual' marker wins over any PayPal status in src/lib/access.ts and is never touched by
      // the PayPal sync, so the PayPal columns are left as they are (they stay true to PayPal).
      if (userStatus({ ...target, ...update }, now.getTime()) !== 'manual') return { refuse: 'לא ניתן להעניק גישה למשתמשת הזו' }
      return { update }
    }
    case 'revoke_access':
      // Only access that was granted here can be taken back here. Paid subscriptions belong to PayPal.
      if (status !== 'manual') return { refuse: 'אפשר לבטל כאן רק גישה שהוענקה ידנית' }
      return { update: { user_type: 'free', subscription_id: null } }
    case 'restart_trial':
      if (status === 'admin') return { refuse: 'למנהלת כבר יש גישה מלאה' }
      if (status === 'manual' || isPayPalManaged(status)) return { refuse: 'למשתמשת יש מנוי, אין צורך בניסיון' }
      return { update: { user_type: 'trial', trial_start_date: now.toISOString() } }
    case 'make_admin':
      if (status === 'admin') return { refuse: 'המשתמשת כבר מנהלת' }
      return { update: { is_admin: true } }
    case 'remove_admin': {
      if (isSelf) return { refuse: 'אי אפשר להסיר את הרשאת הניהול של עצמך' }
      if (status !== 'admin') return { refuse: 'המשתמשת אינה מנהלת' }
      // Clear every legacy admin marker, otherwise she would still count as an admin.
      const update: Partial<AdminUser> = { is_admin: false }
      if (target.user_type === 'admin') update.user_type = 'free'
      if (target.subscription_id === 'Admin') update.subscription_id = null
      return { update }
    }
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin()
  if (!guard.ok) return guard.response

  const { id } = await context.params
  if (!idSchema.safeParse(id).success) return jsonError('מזהה לקוחה לא תקין', 400)

  const body = await parseJson(request, bodySchema)
  if (!body.ok) return body.response

  try {
    const loaded = await loadUser(id, guard.supabase)
    if (loaded === null) return jsonError('השינוי לא נשמר. נסי שוב', 500)
    if (!loaded) return jsonError('הלקוחה לא נמצאה', 404)
    const target = loaded.user

    const plan = planUpdate(body.data.action, target, id === guard.userId)
    if ('refuse' in plan) return jsonError(plan.refuse, 409)

    const { data: written, error: writeError } = await guard.supabase.from('profiles').update(plan.update).eq('id', id).select('id')
    if (writeError) throw writeError
    if (!written || written.length === 0) return jsonError('השינוי לא נשמר. נסי שוב', 500)

    const fresh = await loadUser(id, guard.supabase)
    const user = fresh ? fresh.user : ({ ...target, ...plan.update } as AdminUser)

    // Ledger entry + (for a grant) a note to the customer. Both are fail-soft.
    await recordBillingEvent({
      userId: id,
      subscriptionId: target.paypal_subscription_id,
      eventType: `ADMIN.${body.data.action.toUpperCase()}`,
      raw: { by: guard.userId },
    })
    if (body.data.action === 'grant_access' && target.email) {
      await sendEmail({
        template: 'manual_access_granted',
        to: target.email,
        userId: id,
        dedupeKey: `manual_access_granted:${id}:${new Date().toISOString().slice(0, 10)}`,
        data: { name: target.full_name },
      })
    }

    return NextResponse.json({ user })
  } catch (error) {
    logFailure('users PATCH', error)
    return jsonError('השינוי לא נשמר. נסי שוב', 500)
  }
}
