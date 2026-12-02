import { NextRequest, NextResponse } from 'next/server'
import { sendContactEmail } from '@/lib/email'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function POST(request: NextRequest) {
  let body: { name?: unknown; email?: unknown; message?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'בקשה לא תקינה' }, { status: 400 })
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

  const sent = await sendContactEmail(email, name, message)
  if (!sent) {
    return NextResponse.json({ error: 'שגיאה בשליחת ההודעה' }, { status: 500 })
  }
  return NextResponse.json({ success: true })
}
