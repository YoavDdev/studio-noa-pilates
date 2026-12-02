/**
 * Trial reminder date windows — pure, so the daily job's "who gets which mail today"
 * is unit-tested without a database.
 *
 * The job runs once a day. Each window is wider than a day on purpose: a missed run
 * is caught up the next day, and the dedupe key guarantees a mail is still sent once.
 *
 *   time left in the trial        mail
 *   3d  <  left  ≤  5d            trial_ending_5d   ("ends on <date>")
 *   0   <  left  ≤  1d            trial_ending_1d   ("ends tomorrow")
 *   -3d <  left  ≤  0             trial_ended
 *   anything else                 nothing
 */
import { TRIAL_DAYS } from '@/lib/access'

const DAY_MS = 24 * 60 * 60 * 1000

export type TrialReminderKind = 'trial_ending_5d' | 'trial_ending_1d' | 'trial_ended'

/** How long after the trial ended the "trial ended" mail may still be sent. */
export const TRIAL_ENDED_GRACE_DAYS = 3

export function trialEndDate(trialStartDate: string | null | undefined): Date | null {
  if (!trialStartDate) return null
  const start = Date.parse(trialStartDate)
  return Number.isNaN(start) ? null : new Date(start + TRIAL_DAYS * DAY_MS)
}

export function trialReminderKind(trialStartDate: string | null | undefined, now: Date = new Date()): TrialReminderKind | null {
  const end = trialEndDate(trialStartDate)
  if (!end) return null
  const left = end.getTime() - now.getTime()
  if (left > 5 * DAY_MS) return null
  if (left > 3 * DAY_MS) return 'trial_ending_5d'
  if (left > 1 * DAY_MS) return null
  if (left > 0) return 'trial_ending_1d'
  if (left > -TRIAL_ENDED_GRACE_DAYS * DAY_MS) return 'trial_ended'
  return null
}

/**
 * Send-once key. It includes the trial's start day, so a trial restarted by an admin
 * gets its own reminders while the same trial never gets one twice.
 */
export function trialReminderDedupeKey(kind: TrialReminderKind, userId: string, trialStartDate: string): string {
  return `${kind}:${userId}:${new Date(trialStartDate).toISOString().slice(0, 10)}`
}

/** trial_start_date range that can produce any reminder at `now` — the daily job's query bounds. */
export function trialReminderQueryWindow(now: Date = new Date()): { from: string; to: string } {
  return {
    from: new Date(now.getTime() - (TRIAL_DAYS + TRIAL_ENDED_GRACE_DAYS) * DAY_MS).toISOString(),
    to: new Date(now.getTime() - (TRIAL_DAYS - 5) * DAY_MS).toISOString(),
  }
}

// ───────────────────── yearly renewal reminder ─────────────────────

/** A yearly subscriber is told this many days before the renewal charge (promised in the terms). */
export const YEARLY_REMINDER_DAYS = 14
/** …and the reminder may still go out until this many days before (catches up missed runs, never "too late to act"). */
export const YEARLY_REMINDER_LATEST_DAYS = 3

/** Is the yearly-renewal reminder due now for a subscription whose paid period ends at `currentPeriodEnd`? */
export function yearlyRenewalReminderDue(currentPeriodEnd: string | null | undefined, now: Date = new Date()): boolean {
  if (!currentPeriodEnd) return false
  const end = Date.parse(currentPeriodEnd)
  if (Number.isNaN(end)) return false
  const left = end - now.getTime()
  return left <= YEARLY_REMINDER_DAYS * DAY_MS && left > YEARLY_REMINDER_LATEST_DAYS * DAY_MS
}

/** One reminder per subscription per renewal date. */
export function yearlyRenewalDedupeKey(subscriptionId: string, currentPeriodEnd: string): string {
  return `yearly_renewal:${subscriptionId}:${new Date(currentPeriodEnd).toISOString().slice(0, 10)}`
}

export function yearlyRenewalQueryWindow(now: Date = new Date()): { from: string; to: string } {
  return {
    from: new Date(now.getTime() + YEARLY_REMINDER_LATEST_DAYS * DAY_MS).toISOString(),
    to: new Date(now.getTime() + YEARLY_REMINDER_DAYS * DAY_MS).toISOString(),
  }
}
