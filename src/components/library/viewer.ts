// SERVER ONLY — who is looking at the library, and may they watch lessons?
import { cache } from 'react'
import { getCurrentUserProfile, hasAccessToPremiumContent } from '@/lib/auth-helpers'

export interface Viewer {
  /** Supabase user id, or null when the profile could not be read */
  userId: string | null
  /** First name for the greeting, or null */
  firstName: string | null
  /**
   * May watch lessons: admin, active subscriber, or trial inside its window —
   * decided by hasAccessToPremiumContent() (src/lib/auth-helpers.ts).
   * Any failure counts as "no access".
   */
  hasAccess: boolean
}

export const getViewer = cache(async (): Promise<Viewer> => {
  const [profile, hasAccess] = await Promise.all([
    getCurrentUserProfile().catch((error) => {
      console.error('[library] could not read the profile:', error instanceof Error ? error.message : error)
      return null
    }),
    hasAccessToPremiumContent().catch((error) => {
      console.error('[library] could not check access:', error instanceof Error ? error.message : error)
      return false
    }),
  ])
  const firstName = profile?.full_name?.trim().split(/\s+/)[0] || null
  return { userId: profile?.id ?? null, firstName, hasAccess: hasAccess === true }
})
