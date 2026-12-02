import { createBrowserClient } from '@supabase/ssr'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

// Lazy browser singleton. Returns null when the environment is not configured,
// so the UI can render a signed-out state instead of crashing.
let supabaseSingleton: ReturnType<typeof createBrowserClient> | null = null

export const getSupabaseClient = () => {
  if (!supabaseUrl || !supabaseAnonKey || !supabaseUrl.startsWith('https://')) {
    return null
  }
  if (!supabaseSingleton) {
    supabaseSingleton = createBrowserClient(supabaseUrl, supabaseAnonKey)
  }
  return supabaseSingleton
}

export const createClientSupabase = () => getSupabaseClient()

/** `public.profiles` — see supabase/migrations/20261202000000_lite_baseline.sql */
export interface ProfileRow {
  id: string
  email: string | null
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

/** The only columns a signed-in user may change on her own row (the DB trigger reverts the rest). */
export type ProfileSelfUpdate = Partial<Pick<ProfileRow, 'full_name' | 'avatar_url' | 'has_seen_welcome_message'>>

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow
        Insert: Partial<ProfileRow> & { id: string }
        Update: Partial<ProfileRow>
      }
      folder_settings: {
        Row: {
          folder_name: string
          subtitle: string | null
          sort_order: number | null
          image_url: string | null
          is_visible: boolean
          preview_video_id: string | null
          preview_start: number | null
          preview_enabled: boolean
          created_at: string
          updated_at: string
        }
        Insert: { folder_name: string; subtitle?: string | null; sort_order?: number | null; image_url?: string | null; is_visible?: boolean; preview_video_id?: string | null; preview_start?: number | null; preview_enabled?: boolean }
        Update: { subtitle?: string | null; sort_order?: number | null; image_url?: string | null; is_visible?: boolean; preview_video_id?: string | null; preview_start?: number | null; preview_enabled?: boolean }
      }
      lesson_progress: {
        Row: {
          user_id: string
          vimeo_id: string
          folder_name: string | null
          title: string | null
          thumbnail_url: string | null
          position_seconds: number
          duration_seconds: number
          completed: boolean
          updated_at: string
        }
        Insert: {
          user_id: string
          vimeo_id: string
          folder_name?: string | null
          title?: string | null
          thumbnail_url?: string | null
          position_seconds?: number
          duration_seconds?: number
          completed?: boolean
        }
        Update: {
          folder_name?: string | null
          title?: string | null
          thumbnail_url?: string | null
          position_seconds?: number
          duration_seconds?: number
          completed?: boolean
        }
      }
    }
  }
}
