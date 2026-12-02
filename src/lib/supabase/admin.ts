/**
 * Service-role Supabase client — SERVER ONLY.
 *
 * It bypasses RLS and the `protect_profile_columns` trigger, so it is the only
 * way subscription state (user_type, subscription_id, paypal_*, …) gets written.
 * Never import this from a client component, and never pass a client-supplied
 * user id to it without authenticating the caller first.
 *
 * (The `server-only` package is not installed, hence the runtime guard.)
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

if (typeof window !== 'undefined') {
  throw new Error('src/lib/supabase/admin.ts must never be imported in the browser')
}

let adminClient: SupabaseClient | null = null

export function isAdminClientConfigured(): boolean {
  return !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.SUPABASE_SERVICE_ROLE_KEY
}

/** Throws when the service-role key is missing — callers should answer 503. */
export function createAdminClient(): SupabaseClient {
  if (typeof window !== 'undefined') {
    throw new Error('createAdminClient() called in the browser')
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    throw new Error('Supabase service role is not configured')
  }
  if (!adminClient) {
    adminClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
  }
  return adminClient
}
