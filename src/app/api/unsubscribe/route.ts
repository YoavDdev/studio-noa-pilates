import { NextResponse } from 'next/server'
import { z } from 'zod'
import { verifyUnsubscribeToken } from '@/lib/emails/unsubscribe'
import { createAdminClient, isAdminClientConfigured } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

const json = (body: Record<string, unknown>, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

const bodySchema = z.object({
  token: z.string().min(10).max(200).optional(),
  action: z.enum(['unsubscribe', 'resubscribe']).optional(),
})

/**
 * GET /api/unsubscribe?token=…
 * Opens the confirmation page. It deliberately changes NOTHING: mail scanners and link
 * previews follow every link in a message, and a GET that unsubscribed would opt people
 * out without them ever clicking.
 */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const token = url.searchParams.get('token') ?? ''
  const target = new URL('/unsubscribe', url.origin)
  if (token) target.searchParams.set('token', token)
  return NextResponse.redirect(target, 303)
}

/**
 * POST /api/unsubscribe
 *   · from the confirmation page: JSON { token, action? }
 *   · from a mail client ("List-Unsubscribe-Post: List-Unsubscribe=One-Click"): token in the query string
 *
 * The signed token is the only credential and names exactly one profile; the only thing it
 * can do is flip that profile's `marketing_opt_in`. Newsletters stop; receipts, payment
 * and account e-mails keep arriving.
 */
export async function POST(request: Request) {
  const url = new URL(request.url)
  let token = url.searchParams.get('token')
  let action: 'unsubscribe' | 'resubscribe' = 'unsubscribe'

  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    let raw: unknown
    try {
      raw = await request.json()
    } catch {
      return json({ error: 'הבקשה לא תקינה' }, 400)
    }
    const parsed = bodySchema.safeParse(raw)
    if (!parsed.success) return json({ error: 'הבקשה לא תקינה' }, 400)
    token = parsed.data.token ?? token
    action = parsed.data.action ?? 'unsubscribe'
  }

  const userId = verifyUnsubscribeToken(token)
  if (!userId) return json({ error: 'הקישור אינו תקין או שפג תוקפו' }, 400)
  if (!isAdminClientConfigured()) return json({ error: 'השירות אינו זמין כרגע. נסי שוב מאוחר יותר' }, 503)

  try {
    const optOut = action === 'unsubscribe'
    const { data, error } = await createAdminClient()
      .from('profiles')
      .update({ marketing_opt_in: !optOut, marketing_opt_in_at: new Date().toISOString() })
      .eq('id', userId)
      .select('id')
    if (error) {
      console.error(`[unsubscribe] update failed (${error.code ?? 'unknown'})`)
      return json({ error: 'לא הצלחנו לעדכן. נסי שוב מאוחר יותר' }, 503)
    }
    if (!data || data.length === 0) return json({ error: 'הקישור אינו תקין או שפג תוקפו' }, 400)
    return json({ ok: true, optedOut: optOut })
  } catch {
    console.error('[unsubscribe] failed')
    return json({ error: 'לא הצלחנו לעדכן. נסי שוב מאוחר יותר' }, 503)
  }
}
