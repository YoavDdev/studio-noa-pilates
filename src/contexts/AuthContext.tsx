'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js'
import { createClientSupabase, type ProfileRow } from '@/lib/supabase'
import { resolveAccess, type AccessState } from '@/lib/access'
import { rememberNext } from '@/lib/safe-next'

type Profile = ProfileRow

/** What a signed-in user may change about herself. Subscription state is server-only. */
export type ProfileUpdate = { full_name?: string | null; avatar_url?: string | null }

interface AuthContextType {
  user: User | null
  profile: Profile | null
  loading: boolean
  /** Access decision derived from the profile with the shared rules (src/lib/access.ts). */
  access: AccessState
  signIn: (email: string, password: string) => Promise<void>
  /** @param next same-site path to land on after Google returns (default: the library) */
  signInWithGoogle: (next?: string | null) => Promise<void>
  /** Resolves to `true` when the account still needs e-mail confirmation. */
  signUp: (email: string, password: string, fullName: string) => Promise<boolean>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<void>
  /** Name / avatar only. There is deliberately no way to write subscription fields from the browser. */
  updateProfile: (updates: ProfileUpdate) => Promise<void>
  /** Re-read the profile row (e.g. after the server activated or cancelled a subscription). */
  refreshProfile: () => Promise<Profile | null>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

const NOT_CONFIGURED = 'Supabase not configured'
const NEW_ACCOUNT_WINDOW_MS = 3 * 24 * 60 * 60 * 1000

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const supabase = createClientSupabase()
  const welcomeRequested = useRef(false)

  const loadProfile = useCallback(
    async (userId: string): Promise<Profile | null> => {
      if (!supabase) return null
      const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
      if (error) return null
      return (data as Profile | null) ?? null
    },
    [supabase],
  )

  useEffect(() => {
    if (!supabase) return

    let cancelled = false
    let initialSessionHandled = false
    let timer: ReturnType<typeof setTimeout> | undefined

    const applyProfile = async (userId: string, retry = true) => {
      const row = await loadProfile(userId).catch(() => null)
      if (cancelled) return
      // The row is created by a DB trigger right after sign-up; give it one more chance.
      if (!row && retry) {
        timer = setTimeout(() => void applyProfile(userId, false), 2000)
        return
      }
      setProfile(row)
      setLoading(false)

      // Welcome e-mail, once, for brand-new accounts (the route is idempotent).
      if (
        row &&
        !row.has_seen_welcome_message &&
        !welcomeRequested.current &&
        Date.now() - Date.parse(row.created_at) < NEW_ACCOUNT_WINDOW_MS
      ) {
        welcomeRequested.current = true
        fetch('/api/send-welcome', { method: 'POST' }).catch(() => {})
      }
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event: AuthChangeEvent, session: Session | null) => {
      const nextUser = session?.user ?? null
      setUser(nextUser)

      // SIGNED_IN fires before INITIAL_SESSION while the client boots — wait for the latter.
      if (event === 'SIGNED_IN' && !initialSessionHandled) return
      if (event === 'INITIAL_SESSION') initialSessionHandled = true
      if (event === 'TOKEN_REFRESHED') return

      if (nextUser) {
        // Deferred: Supabase calls made inside this callback can deadlock the auth client.
        setTimeout(() => void applyProfile(nextUser.id), 0)
      } else {
        setProfile(null)
        setLoading(false)
      }
    })

    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
      subscription.unsubscribe()
    }
  }, [supabase, loadProfile])

  const signIn = useCallback(
    async (email: string, password: string) => {
      if (!supabase) throw new Error(NOT_CONFIGURED)
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
    },
    [supabase],
  )

  const signInWithGoogle = useCallback(
    async (next?: string | null) => {
      if (!supabase) throw new Error(NOT_CONFIGURED)
      // The return path travels in a short-lived cookie so the OAuth redirect URL
      // stays exactly the one allow-listed in Supabase.
      rememberNext(next)
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          // Always show Google's account chooser. Without it, a browser where someone else is signed in
          // to Google (a shared or borrowed device) goes straight into THEIR account.
          queryParams: { prompt: 'select_account' },
        },
      })
      if (error) throw error
    },
    [supabase],
  )

  const signUp = useCallback(
    async (email: string, password: string, fullName: string) => {
      if (!supabase) throw new Error(NOT_CONFIGURED)
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName } },
      })
      if (error) throw error
      // With "confirm e-mail" on, Supabase answers an existing address with a user that has no identities.
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        throw new Error('User already registered')
      }
      // The profile row is created by a DB trigger; the welcome e-mail goes out on first sign-in.
      return !data.session
    },
    [supabase],
  )

  const resetPassword = useCallback(
    async (email: string) => {
      if (!supabase) throw new Error(NOT_CONFIGURED)
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      })
      if (error) throw error
    },
    [supabase],
  )

  const signOut = useCallback(async () => {
    if (supabase) {
      try {
        await supabase.auth.signOut()
      } catch {
        // Local state is cleared below either way.
      }
    }
    setUser(null)
    setProfile(null)
  }, [supabase])

  const updateProfile = useCallback(
    async (updates: ProfileUpdate) => {
      if (!user || !supabase) throw new Error(NOT_CONFIGURED)
      // Whitelist: only these two columns ever leave the browser.
      const patch: ProfileUpdate = {}
      if (updates.full_name !== undefined) patch.full_name = updates.full_name
      if (updates.avatar_url !== undefined) patch.avatar_url = updates.avatar_url
      if (Object.keys(patch).length === 0) return

      const { error } = await supabase.from('profiles').update(patch).eq('id', user.id)
      if (error) throw error
      setProfile((prev) => (prev ? { ...prev, ...patch } : prev))
    },
    [supabase, user],
  )

  const refreshProfile = useCallback(async () => {
    if (!user) return null
    const row = await loadProfile(user.id)
    if (row) setProfile(row)
    return row
  }, [loadProfile, user])

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      profile,
      loading: supabase ? loading : false,
      access: resolveAccess(profile),
      signIn,
      signInWithGoogle,
      signUp,
      signOut,
      resetPassword,
      updateProfile,
      refreshProfile,
    }),
    [user, profile, loading, supabase, signIn, signInWithGoogle, signUp, signOut, resetPassword, updateProfile, refreshProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
