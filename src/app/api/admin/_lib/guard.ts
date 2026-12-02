// Server-only helpers shared by every admin API route:
// auth check first, zod validation, one JSON error shape ({ error: <Hebrew> }).
import { NextResponse } from 'next/server'
import type { z } from 'zod'
import { isAdmin } from '@/lib/auth-helpers'
import { createClient } from '@/lib/supabase/server'

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status })
}

type ServerClient = Awaited<ReturnType<typeof createClient>>
type Guard = { ok: true; supabase: ServerClient; userId: string } | { ok: false; response: NextResponse }

/**
 * 401 when nobody is signed in, 403 when the signed-in user is not an admin.
 * The returned client is bound to the admin's session, so RLS still applies
 * (admins pass it through `public.is_admin()`).
 */
export async function requireAdmin(): Promise<Guard> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return { ok: false, response: jsonError('יש להתחבר כדי להמשיך', 401) }
    if (!(await isAdmin())) return { ok: false, response: jsonError('הפעולה מותרת למנהלות בלבד', 403) }
    return { ok: true, supabase, userId: user.id }
  } catch {
    return { ok: false, response: jsonError('לא הצלחנו לאמת את ההתחברות. נסי שוב', 500) }
  }
}

type Parsed<T> = { ok: true; data: T } | { ok: false; response: NextResponse }

/** Reads and validates a JSON body. The first zod message (written in Hebrew) goes to the UI. */
export async function parseJson<S extends z.ZodTypeAny>(request: Request, schema: S): Promise<Parsed<z.infer<S>>> {
  let raw: unknown
  try {
    raw = await request.json()
  } catch {
    return { ok: false, response: jsonError('הבקשה לא תקינה', 400) }
  }
  const result = schema.safeParse(raw)
  if (!result.success) {
    return { ok: false, response: jsonError(result.error.issues[0]?.message || 'הנתונים לא תקינים', 400) }
  }
  return { ok: true, data: result.data }
}

/** Log a failure without request or personal data: the route name and an error code only. */
export function logFailure(route: string, error: unknown) {
  const e = error as { code?: unknown; name?: unknown } | null
  const detail = typeof e?.code === 'string' ? e.code : typeof e?.name === 'string' ? e.name : 'unknown'
  console.error(`[admin] ${route} failed (${detail})`)
}
