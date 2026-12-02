import { NextResponse } from 'next/server'
import { z } from 'zod'
import { sendTrialReminderEmail, sendWelcomeEmail } from '@/lib/email'
import { jsonError, logFailure, parseJson, requireAdmin } from '../_lib/guard'

export const dynamic = 'force-dynamic'

const bodySchema = z.object({
  userId: z.string({ required_error: 'חסרה משתמשת' }).uuid('מזהה משתמשת לא תקין'),
  type: z.enum(['welcome', 'trial_reminder'], { errorMap: () => ({ message: 'סוג מייל לא מוכר' }) }),
})

// Sends one of the ready-made emails to one user. The address is read from the
// database by id — it is never taken from the request.
export async function POST(request: Request) {
  const guard = await requireAdmin()
  if (!guard.ok) return guard.response

  const body = await parseJson(request, bodySchema)
  if (!body.ok) return body.response

  try {
    const { data: target, error } = await guard.supabase
      .from('profiles')
      .select('email, full_name')
      .eq('id', body.data.userId)
      .maybeSingle()
    if (error) throw error
    if (!target) return jsonError('המשתמשת לא נמצאה', 404)
    if (!target.email) return jsonError('למשתמשת אין כתובת מייל', 409)

    const name = target.full_name?.trim() || target.email
    // The senders in src/lib/email.ts never throw; they resolve to false when the mail did not go out.
    const sent =
      body.data.type === 'welcome'
        ? await sendWelcomeEmail(target.email, name)
        : await sendTrialReminderEmail(target.email, name)
    if (!sent) return jsonError('המייל לא נשלח. נסי שוב', 502)

    return NextResponse.json({ success: true })
  } catch (error) {
    logFailure('send-email POST', error)
    return jsonError('המייל לא נשלח. נסי שוב', 500)
  }
}
