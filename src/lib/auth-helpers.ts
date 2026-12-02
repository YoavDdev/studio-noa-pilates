/**
 * Server-side auth helpers — the single source of truth for "who is this and
 * what may they watch". The rules themselves live in `./access` (pure, also
 * imported by the proxy and by AuthContext) and are re-exported from here.
 *
 * Server only: these read the session cookie. Client components should use
 * `useAuth()` (which exposes the same `access` decision) or import `@/lib/access`.
 */
import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { getUserType, isAdminProfile, resolveAccess, type AccessState, type UserType } from '@/lib/access'

export {
  MANUAL_SUBSCRIPTION_ID,
  TRIAL_DAYS,
  accessLabel,
  formatHebrewDate,
  getSubscriptionStatusText,
  getTrialDaysRemaining,
  getUserType,
  hasPremiumAccess,
  isAdminProfile,
  isManualGrant,
  isTrialExpired,
  resolveAccess,
  type AccessProfile,
  type AccessState,
  type UserType,
} from '@/lib/access'

export interface UserProfile {
  id: string
  email: string
  full_name: string | null
  avatar_url: string | null
  is_admin: boolean
  user_type: string
  subscription_id: string | null
  trial_start_date: string | null
  subscription_start_date: string | null
  cancellation_date: string | null
  paypal_id: string | null
  paypal_subscription_id: string | null
  paypal_status: string | null
  /** Access-until date of a cancelled subscription (see src/lib/access.ts). */
  paypal_cancellation_date: string | null
  paypal_last_sync_at: string | null
  has_seen_welcome_message: boolean
  created_at: string
  updated_at: string
}

/** One auth check + one profile read per request, shared by every helper below. */
const loadCurrentProfile = cache(async (): Promise<UserProfile | null> => {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const { data: profile, error } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()
  if (error || !profile) return null
  return profile as UserProfile
})

/** The signed-in user's profile row, or null (signed out / no row). */
export async function getCurrentUserProfile(): Promise<UserProfile | null> {
  return loadCurrentProfile()
}

/** The signed-in user's access decision (signed out → `free`, no access). */
export async function getCurrentAccess(): Promise<AccessState> {
  return resolveAccess(await loadCurrentProfile())
}

/** Admin; active subscription; cancelled but paid through; or trial younger than TRIAL_DAYS. */
export async function hasAccessToPremiumContent(): Promise<boolean> {
  return (await getCurrentAccess()).hasAccess
}

export async function isAdmin(): Promise<boolean> {
  return isAdminProfile(await loadCurrentProfile())
}

export async function canAccessPage(requiredType: UserType[]): Promise<boolean> {
  const profile = await loadCurrentProfile()
  if (!profile) return false
  return requiredType.includes(getUserType(profile))
}
