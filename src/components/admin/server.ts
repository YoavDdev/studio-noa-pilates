// Server-side helpers for the admin pages (never import from a client component).
//
// Every loader is FAIL-SOFT: it resolves to `null` when its table / columns are not there
// yet (the customers-billing migration has not been applied) or the database is unreachable,
// and the page shows a designed "not available yet" state instead of crashing.
// All reads go through the signed-in admin's own session, so RLS (public.is_admin()) applies.
import { redirect } from 'next/navigation'
import { isAdmin } from '@/lib/auth-helpers'
import { createClient } from '@/lib/supabase/server'
import {
  ADMIN_USER_COLUMNS,
  ADMIN_USER_COLUMNS_FULL,
  BILLING_EVENT_COLUMNS,
  EMAIL_LOG_COLUMNS,
  FAILURE_EVENTS,
  REFUND_EVENTS,
  type AdminUser,
  type BillingEventRow,
  type EmailLogRow,
  type JobRunRow,
} from './model'

/** Every admin page calls this first. The proxy guards /admin too — this is the second lock. */
export async function requireAdminPage() {
  if (!(await isAdmin())) redirect('/')
}

type Supabase = Awaited<ReturnType<typeof createClient>>

/** PostgREST / Postgres "that column or table does not exist (yet)". */
export function isMissingSchema(error: { code?: string } | null | undefined): boolean {
  return !!error && ['42703', '42P01', 'PGRST204', 'PGRST205'].includes(error.code ?? '')
}

export type LoadedUsers = {
  users: AdminUser[]
  currentUserId: string | null
  /** false until 20261203000000_customers_billing.sql is applied (no plan / period / opt-out columns). */
  billingSchema: boolean
}

/** All profiles, newest first. `null` when the database could not be read. */
export async function loadUsers(): Promise<LoadedUsers | null> {
  try {
    const supabase = await createClient()
    const { data: auth } = await supabase.auth.getUser()
    const read = (columns: string) =>
      supabase.from('profiles').select(columns).order('created_at', { ascending: false }).limit(5000)

    let billingSchema = true
    let { data, error } = await read(ADMIN_USER_COLUMNS_FULL)
    if (error && isMissingSchema(error)) {
      billingSchema = false
      ;({ data, error } = await read(ADMIN_USER_COLUMNS))
    }
    if (error) return null
    return { users: (data ?? []) as unknown as AdminUser[], currentUserId: auth.user?.id ?? null, billingSchema }
  } catch {
    return null
  }
}

/** One profile. `undefined` = not found, `null` = could not be read. */
export async function loadUser(
  id: string,
  client?: Supabase,
): Promise<{ user: AdminUser; currentUserId: string | null; billingSchema: boolean } | null | undefined> {
  try {
    const supabase = client ?? (await createClient())
    const { data: auth } = await supabase.auth.getUser()
    const read = (columns: string) => supabase.from('profiles').select(columns).eq('id', id).maybeSingle()

    let billingSchema = true
    let { data, error } = await read(ADMIN_USER_COLUMNS_FULL)
    if (error && isMissingSchema(error)) {
      billingSchema = false
      ;({ data, error } = await read(ADMIN_USER_COLUMNS))
    }
    if (error) return null
    if (!data) return undefined
    return { user: data as unknown as AdminUser, currentUserId: auth.user?.id ?? null, billingSchema }
  } catch {
    return null
  }
}

/** Billing timeline of one customer, newest first. `null` = the ledger is not available. */
export async function loadBillingEvents(userId: string, limit = 100): Promise<BillingEventRow[] | null> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('billing_events')
      .select(BILLING_EVENT_COLUMNS)
      .eq('user_id', userId)
      .order('occurred_at', { ascending: false })
      .limit(limit)
    if (error) return null
    return (data ?? []) as unknown as BillingEventRow[]
  } catch {
    return null
  }
}

/** E-mails sent to one customer, newest first. `null` = the log is not available. */
export async function loadEmailLog(userId: string, limit = 100): Promise<EmailLogRow[] | null> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('email_log')
      .select(EMAIL_LOG_COLUMNS)
      .eq('user_id', userId)
      .not('template', 'in', '(admin_notice,cancel_request)')
      .order('created_at', { ascending: false })
      .limit(limit)
    if (error) return null
    return (data ?? []) as unknown as EmailLogRow[]
  } catch {
    return null
  }
}

export type LessonActivity = {
  started: number
  completed: number
  lastWatchedAt: string | null
  lastTitle: string | null
  recent: { title: string | null; folder: string | null; at: string; completed: boolean }[]
}

/** Watch summary of one customer. `null` = could not be read. */
export async function loadLessonActivity(userId: string): Promise<LessonActivity | null> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('lesson_progress')
      .select('title, folder_name, completed, updated_at')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
      .limit(1000)
    if (error) return null
    const rows = (data ?? []) as { title: string | null; folder_name: string | null; completed: boolean; updated_at: string }[]
    return {
      started: rows.length,
      completed: rows.filter((r) => r.completed).length,
      lastWatchedAt: rows[0]?.updated_at ?? null,
      lastTitle: rows[0]?.title ?? null,
      recent: rows.slice(0, 5).map((r) => ({ title: r.title, folder: r.folder_name, at: r.updated_at, completed: r.completed })),
    }
  } catch {
    return null
  }
}

/** The last run of the daily job. `undefined` = never ran, `null` = not available. */
export async function loadLastJobRun(): Promise<JobRunRow | null | undefined> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('job_runs')
      .select('id, job, started_at, finished_at, ok, summary')
      .eq('job', 'daily')
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (error) return null
    return (data as JobRunRow | null) ?? undefined
  } catch {
    return null
  }
}

export type LedgerAttention = {
  /** Webhook events that were received but not applied (PayPal is retrying / something is broken). */
  unprocessed: BillingEventRow[]
  /** Refunds and reversals of the last 30 days — the owner decides what happens to access. */
  refunds: BillingEventRow[]
  /** Failed charges reported by PayPal in the last 30 days (count). */
  failures30: number
}

/** `null` = the ledger is not available. */
export async function loadLedgerAttention(now: number): Promise<LedgerAttention | null> {
  try {
    const supabase = await createClient()
    const since = new Date(now - 30 * 86_400_000).toISOString()
    const stuckBefore = new Date(now - 15 * 60_000).toISOString()
    const [unprocessed, refunds, failures] = await Promise.all([
      supabase
        .from('billing_events')
        .select(BILLING_EVENT_COLUMNS)
        .is('processed_at', null)
        .lt('created_at', stuckBefore)
        .order('occurred_at', { ascending: false })
        .limit(20),
      supabase
        .from('billing_events')
        .select(BILLING_EVENT_COLUMNS)
        .in('event_type', REFUND_EVENTS)
        .gte('occurred_at', since)
        .order('occurred_at', { ascending: false })
        .limit(20),
      supabase
        .from('billing_events')
        .select('id', { count: 'exact', head: true })
        .in('event_type', FAILURE_EVENTS)
        .gte('occurred_at', since),
    ])
    if (unprocessed.error || refunds.error || failures.error) return null
    return {
      unprocessed: (unprocessed.data ?? []) as unknown as BillingEventRow[],
      refunds: (refunds.data ?? []) as unknown as BillingEventRow[],
      failures30: failures.count ?? 0,
    }
  } catch {
    return null
  }
}

export type CancelRequest = { id: string; userId: string | null; at: string; status: string }

/**
 * Cancellation requests sent from the public /cancel form in the last 14 days, newest first.
 * `null` = the log is not available (the requests still arrive in the studio inbox).
 */
export async function loadCancelRequests(now: number): Promise<CancelRequest[] | null> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('email_log')
      .select('id, user_id, status, created_at')
      .eq('template', 'cancel_request')
      .gte('created_at', new Date(now - 14 * 86_400_000).toISOString())
      .order('created_at', { ascending: false })
      .limit(30)
    if (error) return null
    return ((data ?? []) as { id: string; user_id: string | null; status: string; created_at: string }[]).map((r) => ({
      id: r.id,
      userId: r.user_id,
      at: r.created_at,
      status: r.status,
    }))
  } catch {
    return null
  }
}

export type NewsletterSend = {
  batchId: string
  subject: string
  at: string
  sent: number
  failed: number
  skipped: number
}

/** Past newsletter sends, newest first, grouped per send. `null` = the log is not available. */
export async function loadNewsletterHistory(limit = 15): Promise<NewsletterSend[] | null> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('email_log')
      .select('batch_id, subject, status, created_at')
      .eq('template', 'broadcast')
      .not('batch_id', 'is', null)
      .order('created_at', { ascending: false })
      .limit(5000)
    if (error) return null
    const sends = new Map<string, NewsletterSend>()
    for (const row of (data ?? []) as { batch_id: string; subject: string; status: string; created_at: string }[]) {
      let send = sends.get(row.batch_id)
      if (!send) {
        send = { batchId: row.batch_id, subject: row.subject, at: row.created_at, sent: 0, failed: 0, skipped: 0 }
        sends.set(row.batch_id, send)
      }
      if (row.status === 'sent') send.sent++
      else if (row.status === 'failed') send.failed++
      else send.skipped++
    }
    return [...sends.values()].slice(0, limit)
  } catch {
    return null
  }
}

/** The moment a page was rendered — passed to client components so both sides agree on "now". */
export function renderTime() {
  return Date.now()
}
