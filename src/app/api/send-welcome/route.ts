import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { sendWelcomeEmail } from '@/lib/email'

/** Only accounts created this recently get the welcome mail (protects long-standing users). */
const NEW_ACCOUNT_WINDOW_MS = 3 * 24 * 60 * 60 * 1000

/**
 * POST /api/send-welcome — sends the welcome e-mail once per new account.
 * Called by AuthContext the first time a fresh profile is loaded; safe to call repeatedly.
 *
 * Two locks: the `has_seen_welcome_message` flag (it is what makes AuthContext stop asking,
 * and it works before the e-mail log exists) and the `welcome:<user id>` dedupe key in
 * email_log, which is the real send-once guarantee.
 */
export async function POST() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user || !user.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Claim the flag first so concurrent calls (two tabs) send a single mail.
  const { data: claimed } = await supabase
    .from('profiles')
    .update({ has_seen_welcome_message: true })
    .eq('id', user.id)
    .eq('has_seen_welcome_message', false)
    .select('full_name, created_at')

  const profile = claimed?.[0]
  if (!profile) return NextResponse.json({ skipped: true })

  const created = Date.parse(profile.created_at)
  if (Number.isNaN(created) || Date.now() - created > NEW_ACCOUNT_WINDOW_MS) {
    return NextResponse.json({ skipped: true })
  }

  const sent = await sendWelcomeEmail(user.email, profile.full_name || '', user.id)
  return NextResponse.json({ success: true, sent })
}
