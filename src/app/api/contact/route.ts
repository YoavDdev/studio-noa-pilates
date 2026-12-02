import { NextRequest, NextResponse } from 'next/server'
import { sendContactEmail } from '@/lib/email'
import { createAdminClient, isAdminClientConfigured } from '@/lib/supabase/admin'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/*
 * The form is open to anyone, and every message becomes an e-mail to the studio.
 * Three brakes against flooding the inbox and burning the mail quota:
 *  · a hidden field only bots fill in (answered as if it worked, so they do not adapt);
 *  · a small per-address burst limit (per server instance — best effort);
 *  · a site-wide hourly cap counted in the mail log, which holds across instances.
 */
const PER_IP_MAX = 4
const PER_IP_WINDOW_MS = 10 * 60 * 1000
const SITE_MAX_PER_HOUR = 30
const recent = new Map<string, number[]>()

function tooManyFromHere(ip: string, now = Date.now()): boolean {
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < PER_IP_WINDOW_MS)
  if (hits.length >= PER_IP_MAX) {
    recent.set(ip, hits)
    return true
  }
  hits.push(now)
  recent.set(ip, hits)
  if (recent.size > 5000) recent.clear()
  return false
}

async function siteCapReached(): Promise<boolean> {
  if (!isAdminClientConfigured()) return false
  try {
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString()
    const { count, error } = await createAdminClient()
      .from('email_log')
      .select('id', { count: 'exact', head: true })
      .in('template', ['contact', 'cancel_request'])
      .gte('created_at', since)
    return !error && (count ?? 0) >= SITE_MAX_PER_HOUR
  } catch {
    return false
  }
}

const BUSY = 'נשלחו הרבה הודעות בזמן קצר. נסי שוב בעוד כמה דקות, או כתבי לנו ישירות באימייל.'

export async function POST(request: NextRequest) {
  let body: { name?: unknown; email?: unknown; message?: unknown; website?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'בקשה לא תקינה' }, { status: 400 })
  }

  // Honeypot: people never see this field.
  if (typeof body.website === 'string' && body.website.trim() !== '') {
    return NextResponse.json({ success: true })
  }

  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const email = typeof body.email === 'string' ? body.email.trim() : ''
  const message = typeof body.message === 'string' ? body.message.trim() : ''

  if (!name || !email || !message) {
    return NextResponse.json({ error: 'חסרים פרטים' }, { status: 400 })
  }
  if (name.length > 120 || email.length > 254 || message.length > 5000 || !EMAIL_RE.test(email)) {
    return NextResponse.json({ error: 'אחד הפרטים אינו תקין' }, { status: 400 })
  }

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  if (tooManyFromHere(ip) || (await siteCapReached())) {
    return NextResponse.json({ error: BUSY }, { status: 429 })
  }

  const sent = await sendContactEmail(email, name, message)
  if (!sent) {
    return NextResponse.json({ error: 'שגיאה בשליחת ההודעה' }, { status: 500 })
  }
  return NextResponse.json({ success: true })
}
