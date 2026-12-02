/**
 * The daily job — SERVER ONLY, service role. Called by /api/cron/daily.
 *
 *   a. trial e-mails        "ends in 5 days" / "ends tomorrow" / "ended", by date window
 *                           (src/lib/billing/reminders.ts), each sent once (dedupe key)
 *   a2. yearly notices     the yearly plan does not renew: she is told a month and a week before it ends
 *   b. reconciliation       every profile bound to a PayPal subscription that PayPal may still
 *                           change is compared with PayPal and re-synced when it differs —
 *                           a missed webhook heals within a day. Oldest check first, bounded batch.
 *   c. expiry               cancelled subscriptions whose paid period has passed lose access
 *   d. summary              returned as JSON and stored in job_runs ("last sync: … ok/failed")
 *
 * Every step is independent and fail-soft: one bad row or one PayPal error is counted and
 * skipped, never aborts the run. Nothing personal is logged.
 */
import { accessUntilOf, resolveAccess, type AccessProfile } from '@/lib/access'
import { recordBillingEvent } from '@/lib/billing/events'
import {
  trialEndDate,
  trialReminderDedupeKey,
  trialReminderKind,
  trialReminderQueryWindow,
  yearlyEndDedupeKey,
  yearlyEndQueryWindow,
  yearlyEndReminderStage,
} from '@/lib/billing/reminders'
import { sendEmail } from '@/lib/email'
import {
  effectiveSubscription,
  getSubscription,
  isPayPalApiConfigured,
  isValidSubscriptionId,
  periodEnd,
  syncProfileWithSubscription,
} from '@/lib/paypal'
import { createAdminClient } from '@/lib/supabase/admin'

export const SWEEP_BATCH = 60
const TRIAL_BATCH = 500
const EXPIRY_BATCH = 200

type StepBase = { ok: boolean; skipped?: string; error?: string }

export interface DailySummary {
  ok: boolean
  startedAt: string
  finishedAt: string
  trialEmails: StepBase & { checked: number; sent: number; duplicate: number; failed: number; skippedSend: number }
  yearlyReminders: StepBase & { checked: number; sent: number; duplicate: number; failed: number }
  sweep: StepBase & { checked: number; changed: number; unchanged: number; missing: number; errors: number }
  expiry: StepBase & { checked: number; expired: number; errors: number }
}

type Row = AccessProfile & {
  id: string
  email: string | null
  full_name: string | null
  paypal_plan_id?: string | null
  paypal_last_sync_at?: string | null
}

type Admin = ReturnType<typeof createAdminClient>

function code(error: unknown): string {
  const e = error as { code?: unknown; name?: unknown; status?: unknown } | null
  if (typeof e?.code === 'string') return e.code
  if (typeof e?.status === 'number') return `http_${e.status}`
  return typeof e?.name === 'string' ? e.name : 'unknown'
}

/** Did this account confirm its e-mail address (or sign in with Google, which is confirmed)? Unknown → no. */
async function emailConfirmed(admin: Admin, userId: string): Promise<boolean> {
  try {
    const { data, error } = await admin.auth.admin.getUserById(userId)
    return !error && !!data.user?.email_confirmed_at
  } catch {
    return false
  }
}

async function trialEmails(admin: Admin, now: Date): Promise<DailySummary['trialEmails']> {
  const out = { ok: true, checked: 0, sent: 0, duplicate: 0, failed: 0, skippedSend: 0 } as DailySummary['trialEmails']
  const window = trialReminderQueryWindow(now)
  const { data, error } = await admin
    .from('profiles')
    .select('*')
    .eq('user_type', 'trial')
    .gte('trial_start_date', window.from)
    .lte('trial_start_date', window.to)
    .order('trial_start_date', { ascending: true })
    .limit(TRIAL_BATCH)
  if (error) return { ...out, ok: false, error: code(error) }

  for (const row of (data ?? []) as Row[]) {
    out.checked++
    if (!row.email || !row.trial_start_date) continue
    // Only people whose access really is the trial (not admins, subscribers, complimentary).
    const access = resolveAccess(row, now)
    if (access.kind !== 'trial' && access.kind !== 'trial_expired') continue
    const kind = trialReminderKind(row.trial_start_date, now)
    if (!kind) continue
    // Never write to an address nobody proved is theirs (someone can sign up with another person's e-mail).
    if (!(await emailConfirmed(admin, row.id))) {
      out.skippedSend++
      continue
    }
    const result = await sendEmail({
      template: kind,
      to: row.email,
      userId: row.id,
      dedupeKey: trialReminderDedupeKey(kind, row.id, row.trial_start_date),
      dedupe: 'strict',
      data: { name: row.full_name, trialEndsAt: trialEndDate(row.trial_start_date)?.toISOString() ?? null },
    })
    if (result.status === 'sent') out.sent++
    else if (result.status === 'duplicate') out.duplicate++
    else if (result.status === 'failed') out.failed++
    else {
      out.skippedSend++
      if (result.reason === 'log_unavailable') {
        // Without the log nothing can be sent once — stop instead of trying every row.
        return { ...out, skipped: 'email_log_unavailable' }
      }
      if (result.reason === 'resend_not_configured') return { ...out, skipped: 'resend_not_configured' }
    }
  }
  if (out.failed > 0) out.ok = false
  return out
}

async function yearlyReminders(admin: Admin, now: Date): Promise<DailySummary['yearlyReminders']> {
  const out = { ok: true, checked: 0, sent: 0, duplicate: 0, failed: 0 } as DailySummary['yearlyReminders']
  const window = yearlyEndQueryWindow(now)
  const { data, error } = await admin
    .from('profiles')
    .select('*')
    .eq('plan', 'yearly')
    .in('paypal_status', ['ACTIVE', 'APPROVED'])
    .gte('current_period_end', window.from)
    .lte('current_period_end', window.to)
    .limit(TRIAL_BATCH)
  // The plan / period columns arrive with the customers-billing migration.
  if (error) return ['42703', 'PGRST204'].includes(code(error)) ? { ...out, skipped: 'schema_not_applied' } : { ...out, ok: false, error: code(error) }

  for (const row of (data ?? []) as Row[]) {
    out.checked++
    const subscriptionId = row.paypal_subscription_id
    if (!row.email || !subscriptionId || !row.current_period_end) continue
    const stage = yearlyEndReminderStage(row.current_period_end, now)
    if (!stage) continue
    const result = await sendEmail({
      template: 'yearly_renewal_reminder',
      to: row.email,
      userId: row.id,
      dedupeKey: yearlyEndDedupeKey(subscriptionId, row.current_period_end, stage),
      dedupe: 'strict',
      data: { name: row.full_name, nextBillingDate: row.current_period_end },
    })
    if (result.status === 'sent') out.sent++
    else if (result.status === 'duplicate') out.duplicate++
    else if (result.status === 'failed') out.failed++
    else if (result.reason === 'log_unavailable') return { ...out, skipped: 'email_log_unavailable' }
    else if (result.reason === 'resend_not_configured') return { ...out, skipped: 'resend_not_configured' }
  }
  if (out.failed > 0) out.ok = false
  return out
}

function sameInstant(a: string | null | undefined, b: string | null | undefined): boolean {
  const ta = a ? Date.parse(a) : NaN
  const tb = b ? Date.parse(b) : NaN
  if (Number.isNaN(ta) && Number.isNaN(tb)) return true
  return ta === tb
}

async function sweep(admin: Admin): Promise<DailySummary['sweep']> {
  const out = { ok: true, checked: 0, changed: 0, unchanged: 0, missing: 0, errors: 0 } as DailySummary['sweep']
  if (!isPayPalApiConfigured()) {
    console.warn('[cron/daily] PayPal is not configured — reconciliation skipped')
    return { ...out, skipped: 'paypal_not_configured' }
  }
  // CANCELLED and EXPIRED are final at PayPal; everything else can still change behind our back.
  const { data, error } = await admin
    .from('profiles')
    .select('*')
    .not('paypal_subscription_id', 'is', null)
    .or('paypal_status.is.null,paypal_status.in.(ACTIVE,APPROVED,SUSPENDED,APPROVAL_PENDING)')
    .order('paypal_last_sync_at', { ascending: true, nullsFirst: true })
    .limit(SWEEP_BATCH)
  if (error) return { ...out, ok: false, error: code(error) }

  for (const row of (data ?? []) as Row[]) {
    out.checked++
    const subscriptionId = row.paypal_subscription_id
    if (!isValidSubscriptionId(subscriptionId)) continue
    try {
      const sub = await getSubscription(subscriptionId)
      if (!sub) {
        out.missing++
        await admin.from('profiles').update({ paypal_last_sync_at: new Date().toISOString() }).eq('id', row.id)
        continue
      }
      // Compare what the site would store, so a fixed-term yearly subscription is not "different" every day.
      const seen = effectiveSubscription(sub)
      const live = seen.status === 'ACTIVE' || seen.status === 'APPROVED'
      const failing = (sub.billing_info?.failed_payments_count ?? 0) > 0
      const differs =
        seen.status !== row.paypal_status ||
        (row.paypal_plan_id !== undefined && (sub.plan_id ?? null) !== (row.paypal_plan_id ?? null)) ||
        (live && row.current_period_end !== undefined && !sameInstant(periodEnd(seen), row.current_period_end)) ||
        (live && row.payment_failed_at !== undefined && failing !== !!row.payment_failed_at)
      if (differs) {
        const result = await syncProfileWithSubscription(sub)
        if (result.ok) {
          out.changed++
          await recordBillingEvent({
            userId: result.userId,
            subscriptionId: sub.id,
            eventType: 'SITE.RECONCILED',
            statusAfter: sub.status,
            plan: result.plan,
          })
        } else {
          out.unchanged++
        }
      } else {
        out.unchanged++
        await admin.from('profiles').update({ paypal_last_sync_at: new Date().toISOString() }).eq('id', row.id)
      }
    } catch (error) {
      out.errors++
      console.error(`[cron/daily] reconciliation of one profile failed (${code(error)})`)
    }
  }
  if (out.errors > 0) out.ok = false
  return out
}

async function expiry(admin: Admin, now: Date): Promise<DailySummary['expiry']> {
  const out = { ok: true, checked: 0, expired: 0, errors: 0 } as DailySummary['expiry']
  // Cancelled subscriptions that still hold the access marker (subscription_id = the PayPal id).
  const { data, error } = await admin
    .from('profiles')
    .select('*')
    .eq('paypal_status', 'CANCELLED')
    .like('subscription_id', 'I-%')
    .limit(EXPIRY_BATCH)
  if (error) return { ...out, ok: false, error: code(error) }

  for (const row of (data ?? []) as Row[]) {
    out.checked++
    const until = accessUntilOf(row)
    if (until && Date.parse(until) > now.getTime()) continue
    const subscriptionId = row.subscription_id as string
    try {
      // Guarded: only if she is still on this cancelled subscription (not re-subscribed meanwhile).
      const { data: updated, error: writeError } = await admin
        .from('profiles')
        .update({ user_type: 'free', subscription_id: null })
        .eq('id', row.id)
        .eq('subscription_id', subscriptionId)
        .eq('paypal_status', 'CANCELLED')
        .select('id')
      if (writeError) throw writeError
      if (!updated || updated.length === 0) continue
      out.expired++
      await recordBillingEvent({ userId: row.id, subscriptionId, eventType: 'SITE.ACCESS.ENDED', statusAfter: 'CANCELLED' })
      if (row.email) {
        await sendEmail({
          template: 'subscription_ended',
          to: row.email,
          userId: row.id,
          dedupeKey: `subscription_ended:${subscriptionId}`,
          data: { name: row.full_name },
        })
      }
    } catch (error) {
      out.errors++
      console.error(`[cron/daily] expiry of one profile failed (${code(error)})`)
    }
  }
  if (out.errors > 0) out.ok = false
  return out
}

async function guarded<T extends StepBase>(empty: T, run: () => Promise<T>): Promise<T> {
  try {
    return await run()
  } catch (error) {
    return { ...empty, ok: false, error: code(error) }
  }
}

export async function runDailyJob(now: Date = new Date()): Promise<DailySummary> {
  const admin = createAdminClient()
  const startedAt = now.toISOString()

  const trial = await guarded({ ok: true, checked: 0, sent: 0, duplicate: 0, failed: 0, skippedSend: 0 }, () => trialEmails(admin, now))
  const yearly = await guarded({ ok: true, checked: 0, sent: 0, duplicate: 0, failed: 0 }, () => yearlyReminders(admin, now))
  const swept = await guarded({ ok: true, checked: 0, changed: 0, unchanged: 0, missing: 0, errors: 0 }, () => sweep(admin))
  const expired = await guarded({ ok: true, checked: 0, expired: 0, errors: 0 }, () => expiry(admin, now))

  const summary: DailySummary = {
    ok: trial.ok && yearly.ok && swept.ok && expired.ok,
    startedAt,
    finishedAt: new Date().toISOString(),
    trialEmails: trial,
    yearlyReminders: yearly,
    sweep: swept,
    expiry: expired,
  }

  try {
    const { error } = await admin
      .from('job_runs')
      .insert({ job: 'daily', started_at: summary.startedAt, finished_at: summary.finishedAt, ok: summary.ok, summary })
    if (error) console.warn(`[cron/daily] could not store the run summary (${error.code ?? 'unknown'})`)
  } catch {
    console.warn('[cron/daily] could not store the run summary')
  }
  return summary
}
