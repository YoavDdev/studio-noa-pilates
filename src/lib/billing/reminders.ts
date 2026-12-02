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

// ───────────────────── yearly plan: end-of-term notices ─────────────────────
// The yearly plan is a fixed term that does not renew by itself. She is told when it is about to end
// (and that nothing will be charged), once a month ahead and once in the last week.

export type YearlyEndStage = 'month' | 'week'
/** First notice: this many days before the year ends. */
export const YEARLY_END_FIRST_DAYS = 30
/** Second notice: within the last days before the end. */
export const YEARLY_END_LAST_DAYS = 7

/** Which end-of-term notice is due now for a yearly subscription that ends at `termEnd`? */
export function yearlyEndReminderStage(termEnd: string | null | undefined, now: Date = new Date()): YearlyEndStage | null {
  if (!termEnd) return null
  const end = Date.parse(termEnd)
  if (Number.isNaN(end)) return null
  const left = end - now.getTime()
  if (left <= 0 || left > YEARLY_END_FIRST_DAYS * DAY_MS) return null
  return left <= YEARLY_END_LAST_DAYS * DAY_MS ? 'week' : 'month'
}

/** One notice per subscription, per end date, per stage. */
export function yearlyEndDedupeKey(subscriptionId: string, termEnd: string, stage: YearlyEndStage): string {
  return `yearly_end:${subscriptionId}:${new Date(termEnd).toISOString().slice(0, 10)}:${stage}`
}

export function yearlyEndQueryWindow(now: Date = new Date()): { from: string; to: string } {
  return {
    from: now.toISOString(),
    to: new Date(now.getTime() + YEARLY_END_FIRST_DAYS * DAY_MS).toISOString(),
  }
}
