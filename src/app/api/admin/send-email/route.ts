import { NextResponse } from 'next/server'
import { z } from 'zod'
import { accessOf, planOf } from '@/components/admin/model'
import { loadUser } from '@/components/admin/server'
import { trialEndDate } from '@/lib/billing/reminders'
import { sendEmail } from '@/lib/email'
import { CUSTOMER_TEMPLATES } from '@/lib/emails/copy'
import { jsonError, logFailure, parseJson, requireAdmin } from '../_lib/guard'

export const dynamic = 'force-dynamic'

const bodySchema = z
  .object({
    userId: z.string({ required_error: 'חסרה לקוחה' }).uuid('מזהה לקוחה לא תקין'),
    template: z.enum([...CUSTOMER_TEMPLATES, 'custom'], { errorMap: () => ({ message: 'סוג מייל לא מוכר' }) }),
    subject: z.string().trim().max(150, 'הנושא ארוך מדי (עד 150 תווים)').optional(),
    body: z.string().trim().max(5000, 'ההודעה ארוכה מדי (עד 5,000 תווים)').optional(),
  })
  .refine((v) => v.template !== 'custom' || (!!v.subject && !!v.body), { message: 'למייל אישי צריך נושא ותוכן' })

// Sends one e-mail to one customer: a ready-made template or free text. The address and every
// fact in the mail (plan, dates) are read from the database by id — never taken from the request.
// The mail goes through the shared sender, so it is logged and shows on her customer page.
export async function POST(request: Request) {
  const guard = await requireAdmin()
  if (!guard.ok) return guard.response

  const parsed = await parseJson(request, bodySchema)
  if (!parsed.ok) return parsed.response
  const { userId, template, subject, body } = parsed.data

  try {
    const loaded = await loadUser(userId, guard.supabase)
    if (loaded === null) return jsonError('המייל לא נשלח. נסי שוב', 500)
    if (!loaded) return jsonError('הלקוחה לא נמצאה', 404)
    const target = loaded.user
    if (!target.email) return jsonError('ללקוחה אין כתובת מייל', 409)

    const access = accessOf(target, Date.now())
    const result = await sendEmail({
      template,
      to: target.email,
      userId,
      data: {
        name: target.full_name,
        subject,
        body,
        plan: planOf(target),
        nextBillingDate: access.kind === 'active' ? (access.renewsAt ?? access.endsAt ?? null) : null,
        accessUntil: access.kind === 'cancelled' ? access.until : null,
        trialEndsAt: trialEndDate(target.trial_start_date)?.toISOString() ?? null,
      },
    })
    if (result.status === 'skipped' && result.reason === 'resend_not_configured') {
      return jsonError('שירות המיילים עדיין לא מחובר לאתר', 503)
    }
    if (result.status !== 'sent') return jsonError('המייל לא נשלח. נסי שוב', 502)

    return NextResponse.json({ success: true })
  } catch (error) {
    logFailure('send-email POST', error)
    return jsonError('המייל לא נשלח. נסי שוב', 500)
  }
}
