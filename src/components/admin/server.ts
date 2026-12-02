// Server-side helpers for the admin pages (never import from a client component).
import { redirect } from 'next/navigation'
import { isAdmin } from '@/lib/auth-helpers'
import { createClient } from '@/lib/supabase/server'
import { ADMIN_USER_COLUMNS, type AdminUser } from './model'

/** Every admin page calls this first. The proxy guards /admin too — this is the second lock. */
export async function requireAdminPage() {
  if (!(await isAdmin())) redirect('/')
}

/** All profiles, newest first. `null` when the database could not be read. */
export async function loadUsers(): Promise<{ users: AdminUser[]; currentUserId: string | null } | null> {
  try {
    const supabase = await createClient()
    const [{ data: auth }, { data, error }] = await Promise.all([
      supabase.auth.getUser(),
      supabase.from('profiles').select(ADMIN_USER_COLUMNS).order('created_at', { ascending: false }).limit(5000),
    ])
    if (error) return null
    return { users: (data ?? []) as unknown as AdminUser[], currentUserId: auth.user?.id ?? null }
  } catch {
    return null
  }
}

/** The moment a page was rendered — passed to client components so both sides agree on "now". */
export function renderTime() {
  return Date.now()
}
