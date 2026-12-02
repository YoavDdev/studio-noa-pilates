import { NextResponse } from 'next/server'
import { Resend } from 'resend'
import { z } from 'zod'
import { AUDIENCE_USER_TYPES } from '@/components/admin/model'
import { SITE } from '@/config/site'
import { escapeHtml } from '@/lib/email'
import { jsonError, logFailure, parseJson, requireAdmin } from '../_lib/guard'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const EMAIL_BATCH = 100 // Resend batch limit
const MAX_RECIPIENTS = 2000

const bodySchema = z
  .object({
    subject: z.string({ required_error: 'חסר נושא להודעה' }).trim().min(1, 'חסר נושא להודעה').max(150, 'הנושא ארוך מדי (עד 150 תווים)'),
    body: z.string({ required_error: 'חסר תוכן להודעה' }).trim().min(1, 'חסר תוכן להודעה').max(5000, 'ההודעה ארוכה מדי (עד 5,000 תווים)'),
    channel: z.enum(['email', 'site', 'both'], { errorMap: () => ({ message: 'יש לבחור איך לשלוח' }) }),
    audience: z.enum(['all', 'subscription', 'trial', 'free'], { errorMap: () => ({ message: 'קבוצת נמענות לא מוכרת' }) }).optional(),
    userIds: z
      .array(z.string().uuid('נמענת לא תקינה'), { invalid_type_error: 'רשימת הנמענות לא תקינה' })
      .min(1, 'יש לבחור לפחות נמענת אחת')
      .max(500, 'אפשר לבחור עד 500 נמענות בכל שליחה')
      .optional(),
  })
  .refine((v) => (v.audience === undefined) !== (v.userIds === undefined), { message: 'יש לבחור למי לשלוח' })

type DeliveryStatus = 'sent' | 'failed' | 'skipped'
type Recipient = { id: string; email: string | null; full_name: string | null }

function emailHtml(body: string) {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://noaguralnik.co.il').replace(/\/$/, '')
  return `<!DOCTYPE html>
<html dir="rtl" lang="he">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#faf7f1;font-family:Arial,Helvetica,sans-serif;direction:rtl;">
  <div style="max-width:560px;margin:40px auto;background:#fdfcfa;border:1px solid #1a1410;">
    <div style="padding:28px 36px;border-bottom:1px solid #ddd3c3;font-size:20px;color:#1a1410;">${escapeHtml(SITE.name)}</div>
    <div style="padding:32px 36px;color:#4a3f33;font-size:16px;line-height:1.8;">${escapeHtml(body).replace(/\r?\n/g, '<br>')}</div>
    <div style="padding:20px 36px;border-top:1px solid #ddd3c3;font-size:13px;">
      <a href="${siteUrl}" style="color:#1a1410;">לכניסה לאתר</a>
    </div>
  </div>
</body>
</html>`
}

// Sends one message to a group or to chosen users: by email, as an in-site
// message (the bell), or both. Answers with one result per recipient.
export async function POST(request: Request) {
  const guard = await requireAdmin()
  if (!guard.ok) return guard.response

  const parsed = await parseJson(request, bodySchema)
  if (!parsed.ok) return parsed.response
  const { subject, body, channel, audience, userIds } = parsed.data

  try {
    let query = guard.supabase.from('profiles').select('id, email, full_name').limit(MAX_RECIPIENTS)
    if (userIds) query = query.in('id', userIds)
    else if (audience && audience !== 'all') query = query.in('user_type', AUDIENCE_USER_TYPES[audience])
    const { data, error } = await query
    if (error) throw error
    const recipients = (data ?? []) as Recipient[]
    if (recipients.length === 0) return jsonError('לא נמצאו נמענות לשליחה', 404)

    const wantsEmail = channel !== 'site'
    const wantsSite = channel !== 'email'
    const emailStatus = new Map<string, DeliveryStatus>()
    const siteStatus = new Map<string, DeliveryStatus>()

    if (wantsSite) {
      const { error: insertError } = await guard.supabase
        .from('user_messages')
        .insert(recipients.map((r) => ({ user_id: r.id, subject, body, is_read: false })))
      if (insertError) logFailure('broadcast site messages', insertError)
      for (const r of recipients) siteStatus.set(r.id, insertError ? 'failed' : 'sent')
    }

    if (wantsEmail) {
      const withEmail = recipients.filter((r) => !!r.email)
      for (const r of recipients) emailStatus.set(r.id, r.email ? 'failed' : 'skipped')

      const apiKey = process.env.RESEND_API_KEY
      if (!apiKey) {
        console.error('[admin] broadcast: RESEND_API_KEY is not set')
      } else {
        const resend = new Resend(apiKey)
        const from = `${SITE.name} <${process.env.RESEND_FROM_EMAIL || 'noreply@noaguralnik.co.il'}>`
        const html = emailHtml(body)
        for (let i = 0; i < withEmail.length; i += EMAIL_BATCH) {
          const chunk = withEmail.slice(i, i + EMAIL_BATCH)
          try {
            const result = await resend.batch.send(chunk.map((r) => ({ from, to: r.email as string, subject, html })))
            if (result.error) logFailure('broadcast email batch', result.error)
            else for (const r of chunk) emailStatus.set(r.id, 'sent')
          } catch (batchError) {
            logFailure('broadcast email batch', batchError)
          }
        }
      }
    }

    const results = recipients.map((r) => ({
      id: r.id,
      name: r.full_name?.trim() || r.email || 'ללא שם',
      email: emailStatus.get(r.id) ?? null,
      site: siteStatus.get(r.id) ?? null,
    }))
    const count = (status: DeliveryStatus, key: 'email' | 'site') => results.filter((r) => r[key] === status).length

    return NextResponse.json({
      count: recipients.length,
      email: wantsEmail ? { sent: count('sent', 'email'), failed: count('failed', 'email'), skipped: count('skipped', 'email') } : null,
      site: wantsSite ? { sent: count('sent', 'site'), failed: count('failed', 'site') } : null,
      results,
    })
  } catch (error) {
    logFailure('broadcast POST', error)
    return jsonError('ההודעה לא נשלחה. נסי שוב', 500)
  }
}
