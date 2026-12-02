import { NextResponse } from 'next/server'
import { z } from 'zod'
import {
  ADMIN_USER_COLUMNS,
  MANUAL_SUBSCRIPTION_ID,
  isPayPalManaged,
  userStatus,
  type AdminUser,
} from '@/components/admin/model'
import { jsonError, logFailure, parseJson, requireAdmin } from '../../_lib/guard'

export const dynamic = 'force-dynamic'

const idSchema = z.string().uuid()

const bodySchema = z.object({
  action: z.enum(['grant_access', 'revoke_access', 'restart_trial', 'make_admin', 'remove_admin'], {
    errorMap: () => ({ message: 'פעולה לא מוכרת' }),
  }),
})

type Action = z.infer<typeof bodySchema>['action']

const INACTIVE_PAYPAL = ['CANCELLED', 'SUSPENDED', 'EXPIRED']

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
      // A stale "cancelled / suspended / expired" PayPal status would keep the access rules
      // (src/lib/access.ts) from treating her as a subscriber, so it is cleared with the grant.
      if (target.paypal_status && INACTIVE_PAYPAL.includes(target.paypal_status)) update.paypal_status = null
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
  if (!idSchema.safeParse(id).success) return jsonError('מזהה משתמשת לא תקין', 400)

  const body = await parseJson(request, bodySchema)
  if (!body.ok) return body.response

  try {
    const { data: target, error: readError } = await guard.supabase
      .from('profiles')
      .select(ADMIN_USER_COLUMNS)
      .eq('id', id)
      .maybeSingle()
    if (readError) throw readError
    if (!target) return jsonError('המשתמשת לא נמצאה', 404)

    const plan = planUpdate(body.data.action, target as unknown as AdminUser, id === guard.userId)
    if ('refuse' in plan) return jsonError(plan.refuse, 409)

    const { data: updated, error: writeError } = await guard.supabase
      .from('profiles')
      .update(plan.update)
      .eq('id', id)
      .select(ADMIN_USER_COLUMNS)
      .maybeSingle()
    if (writeError) throw writeError
    if (!updated) return jsonError('השינוי לא נשמר. נסי שוב', 500)

    return NextResponse.json({ user: updated })
  } catch (error) {
    logFailure('users PATCH', error)
    return jsonError('השינוי לא נשמר. נסי שוב', 500)
  }
}
