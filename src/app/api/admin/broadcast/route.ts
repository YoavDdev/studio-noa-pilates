import { NextResponse } from 'next/server'
import { z } from 'zod'
import { AUDIENCE_USER_TYPES } from '@/components/admin/model'
import { isMissingSchema } from '@/components/admin/server'
import { sendNewsletter } from '@/lib/email'
import { createAdminClient, isAdminClientConfigured } from '@/lib/supabase/admin'
import { jsonError, logFailure, parseJson, requireAdmin } from '../_lib/guard'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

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

type DeliveryStatus = 'sent' | 'failed' | 'skipped' | 'not_opted_in'
type Recipient = { id: string; email: string | null; full_name: string | null; marketing_opt_in?: boolean | null }

/**
 * Ids (out of `ids`) whose e-mail address was confirmed by its owner. null when it cannot be
 * checked (no service role) — the caller then sends as before rather than to nobody.
 */
async function confirmedUserIds(ids: string[]): Promise<Set<string> | null> {
  if (!isAdminClientConfigured()) return null
  try {
    const wanted = new Set(ids)
    const confirmed = new Set<string>()
    const admin = createAdminClient()
    for (let page = 1; page <= 10; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 })
      if (error) return null
      for (const u of data.users) if (wanted.has(u.id) && u.email_confirmed_at) confirmed.add(u.id)
      if (data.users.length < 1000) break
    }
    return confirmed
  } catch {
    return null
  }
}

// The newsletter / system message: one message to a group or to chosen customers — by e-mail,
// as an in-site message (the bell), or both. Answers with one result per recipient.
//   · e-mail goes through the shared sender (src/lib/email.ts): branded layout, unsubscribe link,
//     one email_log row per recipient
//   · e-mail is marketing mail and OPT-IN: only customers with profiles.marketing_opt_in = true get it;
//     the in-site message is not e-mail and reaches everyone chosen
export async function POST(request: Request) {
  const guard = await requireAdmin()
  if (!guard.ok) return guard.response

  const parsed = await parseJson(request, bodySchema)
  if (!parsed.ok) return parsed.response
  const { subject, body, channel, audience, userIds } = parsed.data

  try {
    const read = (columns: string) => {
      let query = guard.supabase.from('profiles').select(columns).limit(MAX_RECIPIENTS)
      if (userIds) query = query.in('id', userIds)
      else if (audience && audience !== 'all') query = query.in('user_type', AUDIENCE_USER_TYPES[audience])
      return query
    }
    let { data, error } = await read('id, email, full_name, marketing_opt_in')
    // Before the customers-billing migration there is no consent column — so nobody has opted in, and no e-mail goes out.
    if (error && isMissingSchema(error)) ({ data, error } = await read('id, email, full_name'))
    if (error) throw error
    const recipients = (data ?? []) as unknown as Recipient[]
    if (recipients.length === 0) return jsonError('לא נמצאו נמענות לשליחה', 404)

    const wantsEmail = channel !== 'site'
    const wantsSite = channel !== 'email'
    let emailStatus = new Map<string, DeliveryStatus>()
    const siteStatus = new Map<string, DeliveryStatus>()

    if (wantsSite) {
      const { error: insertError } = await guard.supabase
        .from('user_messages')
        .insert(recipients.map((r) => ({ user_id: r.id, subject, body, is_read: false })))
      if (insertError) logFailure('broadcast site messages', insertError)
      for (const r of recipients) siteStatus.set(r.id, insertError ? 'failed' : 'sent')
    }

    if (wantsEmail) {
      // Marketing mail goes only to addresses their owner has confirmed (anyone can sign up with someone else's).
      const confirmed = await confirmedUserIds(recipients.map((r) => r.id))
      emailStatus = (await sendNewsletter(confirmed ? recipients.filter((r) => confirmed.has(r.id)) : recipients, { subject, body })).results
      if (confirmed) for (const r of recipients) if (!confirmed.has(r.id)) emailStatus.set(r.id, 'skipped')
    }

    const results = recipients.map((r) => ({
      id: r.id,
      name: r.full_name?.trim() || r.email || 'ללא שם',
      email: wantsEmail ? (emailStatus.get(r.id) ?? 'failed') : null,
      site: siteStatus.get(r.id) ?? null,
    }))
    const count = (status: DeliveryStatus, key: 'email' | 'site') => results.filter((r) => r[key] === status).length

    return NextResponse.json({
      count: recipients.length,
      email: wantsEmail
        ? { sent: count('sent', 'email'), failed: count('failed', 'email'), skipped: count('skipped', 'email'), notOptedIn: count('not_opted_in', 'email') }
        : null,
      site: wantsSite ? { sent: count('sent', 'site'), failed: count('failed', 'site') } : null,
      results,
    })
  } catch (error) {
    logFailure('broadcast POST', error)
    return jsonError('ההודעה לא נשלחה. נסי שוב', 500)
  }
}
