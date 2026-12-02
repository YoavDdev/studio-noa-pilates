// Proxy (Next 16 middleware): refreshes the Supabase session cookie and guards
// signed-in / admin areas. Access rules come from src/lib/access.ts — the same
// module the server helpers and AuthContext use; nothing is re-implemented here.
//
// Whether a signed-in user may watch premium lessons is decided by the pages
// themselves with hasAccessToPremiumContent() (src/lib/auth-helpers.ts).

import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { isAdminProfile } from '@/lib/access'

function redirectToLogin(request: NextRequest) {
  const url = request.nextUrl.clone()
  const next = `${request.nextUrl.pathname}${request.nextUrl.search}`
  url.pathname = '/login'
  url.search = ''
  url.searchParams.set('next', next)
  return NextResponse.redirect(url)
}

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request: { headers: request.headers } })

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const pathname = request.nextUrl.pathname
  const needsUser = pathname.startsWith('/admin') || pathname.startsWith('/profile') || pathname.startsWith('/videos')

  if (!url || !anonKey) {
    return needsUser ? redirectToLogin(request) : response
  }

  // @supabase/ssr 0.1.0: get/set/remove cookie API (getAll/setAll needs >= 0.4).
  const writeCookie = (name: string, value: string, options: CookieOptions) => {
    request.cookies.set({ name, value, ...options })
    response = NextResponse.next({ request: { headers: request.headers } })
    response.cookies.set({ name, value, ...options })
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      get(name: string) {
        return request.cookies.get(name)?.value
      },
      set(name: string, value: string, options: CookieOptions) {
        writeCookie(name, value, options)
      },
      remove(name: string, options: CookieOptions) {
        writeCookie(name, '', { ...options, maxAge: 0 })
      },
    },
  })

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!needsUser) return response // e.g. /packages: session refresh only
  if (!user) return redirectToLogin(request)

  if (pathname.startsWith('/admin')) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('is_admin, user_type, subscription_id')
      .eq('id', user.id)
      .maybeSingle()
    if (!isAdminProfile(profile)) {
      return NextResponse.redirect(new URL('/', request.url))
    }
  }

  return response
}

export const config = {
  matcher: ['/admin/:path*', '/profile/:path*', '/videos/:path*', '/packages'],
}
