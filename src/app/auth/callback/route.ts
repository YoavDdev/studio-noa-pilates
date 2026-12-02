import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { NEXT_COOKIE, safeNextPath } from '@/lib/safe-next'

/**
 * Supabase PKCE callback (Google sign-in, e-mail links that carry ?code=).
 * Exchanges the code for a session cookie, then sends the user on:
 *   recovery links          → /reset-password
 *   a remembered "next"     → that page (set by the login / register forms)
 *   otherwise               → the library
 */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const origin = url.origin
  const code = url.searchParams.get('code')
  const type = url.searchParams.get('type')

  const cookieStore = await cookies()
  const next = safeNextPath(url.searchParams.get('next')) ?? safeNextPath(cookieStore.get(NEXT_COOKIE)?.value)
  if (cookieStore.get(NEXT_COOKIE)) cookieStore.delete(NEXT_COOKIE)

  if (url.searchParams.get('error')) {
    return NextResponse.redirect(`${origin}/login?error=oauth`)
  }

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (error) {
      return NextResponse.redirect(`${origin}/login?error=callback`)
    }
    if (type === 'recovery') {
      return NextResponse.redirect(`${origin}/reset-password`)
    }
  }

  return NextResponse.redirect(`${origin}${next ?? '/videos'}`)
}
