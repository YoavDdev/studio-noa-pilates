import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

// In-site messages of the signed-in user (the bell in the header).
// Not an admin route: every query is limited to the caller's own rows, and RLS enforces the same.

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status })
}

const patchSchema = z.union([
  z.object({ markAllRead: z.literal(true) }).strict(),
  z.object({ id: z.string().uuid() }).strict(),
])

export async function GET() {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return jsonError('יש להתחבר כדי לראות הודעות', 401)

    const { data, error } = await supabase
      .from('user_messages')
      .select('id, subject, body, is_read, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50)
    if (error) throw error

    const messages = data ?? []
    return NextResponse.json({ messages, unread: messages.filter((m) => !m.is_read).length })
  } catch {
    console.error('[messages] GET failed')
    return jsonError('לא הצלחנו לטעון את ההודעות', 500)
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return jsonError('יש להתחבר כדי להמשיך', 401)

    let raw: unknown
    try {
      raw = await request.json()
    } catch {
      return jsonError('הבקשה לא תקינה', 400)
    }
    const parsed = patchSchema.safeParse(raw)
    if (!parsed.success) return jsonError('הבקשה לא תקינה', 400)

    let query = supabase.from('user_messages').update({ is_read: true }).eq('user_id', user.id)
    query = 'id' in parsed.data ? query.eq('id', parsed.data.id) : query.eq('is_read', false)
    const { error } = await query
    if (error) throw error

    return NextResponse.json({ success: true })
  } catch {
    console.error('[messages] PATCH failed')
    return jsonError('לא הצלחנו לעדכן את ההודעות', 500)
  }
}
