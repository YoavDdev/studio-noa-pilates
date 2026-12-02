import { describe, expect, it } from 'vitest'
import { TRIAL_DAYS } from '@/lib/access'
import {
  trialEndDate,
  trialReminderDedupeKey,
  trialReminderKind,
  trialReminderQueryWindow,
  yearlyEndDedupeKey,
  yearlyEndQueryWindow,
  yearlyEndReminderStage,
} from '@/lib/billing/reminders'

const NOW = new Date('2026-12-02T05:00:00.000Z') // the cron hour
const DAY = 24 * 60 * 60 * 1000
const HOUR = 60 * 60 * 1000
/** A trial that ends `ms` from NOW. */
const endingIn = (ms: number) => new Date(NOW.getTime() + ms - TRIAL_DAYS * DAY).toISOString()

describe('trial reminder date windows', () => {
  it('nothing while more than 5 days are left', () => {
    expect(trialReminderKind(endingIn(TRIAL_DAYS * DAY), NOW)).toBeNull()
    expect(trialReminderKind(endingIn(5 * DAY + HOUR), NOW)).toBeNull()
  })

  it('"ends in 5 days" between 5 and 3 days before the end (a missed run is caught up)', () => {
    expect(trialReminderKind(endingIn(5 * DAY), NOW)).toBe('trial_ending_5d')
    expect(trialReminderKind(endingIn(4 * DAY + HOUR), NOW)).toBe('trial_ending_5d')
    expect(trialReminderKind(endingIn(3 * DAY + HOUR), NOW)).toBe('trial_ending_5d')
  })

  it('quiet gap between the two reminders', () => {
    expect(trialReminderKind(endingIn(3 * DAY), NOW)).toBeNull()
    expect(trialReminderKind(endingIn(2 * DAY), NOW)).toBeNull()
    expect(trialReminderKind(endingIn(DAY + HOUR), NOW)).toBeNull()
  })

  it('"ends tomorrow" in the last 24 hours', () => {
    expect(trialReminderKind(endingIn(DAY), NOW)).toBe('trial_ending_1d')
    expect(trialReminderKind(endingIn(HOUR), NOW)).toBe('trial_ending_1d')
    expect(trialReminderKind(endingIn(1000), NOW)).toBe('trial_ending_1d')
  })

  it('"ended" from the moment it ends, for 3 days', () => {
    expect(trialReminderKind(endingIn(0), NOW)).toBe('trial_ended')
    expect(trialReminderKind(endingIn(-HOUR), NOW)).toBe('trial_ended')
    expect(trialReminderKind(endingIn(-3 * DAY + HOUR), NOW)).toBe('trial_ended')
  })

  it('nothing for trials that ended long ago (no mail to old accounts on launch day)', () => {
    expect(trialReminderKind(endingIn(-3 * DAY), NOW)).toBeNull()
    expect(trialReminderKind(endingIn(-200 * DAY), NOW)).toBeNull()
  })

  it('missing / invalid start date → nothing', () => {
    expect(trialReminderKind(null, NOW)).toBeNull()
    expect(trialReminderKind('nope', NOW)).toBeNull()
    expect(trialEndDate(undefined)).toBeNull()
  })

  it('a daily run hits each window exactly once over the life of one trial', () => {
    const start = '2026-11-01T13:37:00.000Z'
    const seen: string[] = []
    for (let day = 0; day < 45; day++) {
      const run = new Date(Date.parse('2026-11-01T05:00:00.000Z') + day * DAY)
      const kind = trialReminderKind(start, run)
      if (kind) seen.push(trialReminderDedupeKey(kind, 'u1', start))
    }
    // several runs may fall inside a window, but they all produce the same send-once key
    expect([...new Set(seen)]).toEqual(['trial_ending_5d:u1:2026-11-01', 'trial_ending_1d:u1:2026-11-01', 'trial_ended:u1:2026-11-01'])
  })

  it('a restarted trial gets a new key, the same trial never does', () => {
    const a = trialReminderDedupeKey('trial_ended', 'u1', '2026-10-01T08:00:00.000Z')
    expect(trialReminderDedupeKey('trial_ended', 'u1', '2026-10-01T20:00:00.000Z')).toBe(a)
    expect(trialReminderDedupeKey('trial_ended', 'u1', '2026-12-01T08:00:00.000Z')).not.toBe(a)
    expect(trialReminderDedupeKey('trial_ended', 'u2', '2026-10-01T08:00:00.000Z')).not.toBe(a)
  })

  it('the query window covers every start date that can produce a reminder, and nothing wider than needed', () => {
    const { from, to } = trialReminderQueryWindow(NOW)
    for (let hours = -40 * 24; hours <= 40 * 24; hours++) {
      const start = endingIn(hours * HOUR)
      const inWindow = start >= from && start <= to
      if (trialReminderKind(start, NOW)) expect(inWindow).toBe(true)
    }
    expect(Date.parse(to) - Date.parse(from)).toBe(8 * DAY)
  })
})

describe('yearly plan: end-of-term notices', () => {
  const endsIn = (ms: number) => new Date(NOW.getTime() + ms).toISOString()

  it('a month ahead, then again in the last week — never after the end', () => {
    expect(yearlyEndReminderStage(endsIn(30 * DAY + HOUR), NOW)).toBe(null)
    expect(yearlyEndReminderStage(endsIn(30 * DAY), NOW)).toBe('month')
    expect(yearlyEndReminderStage(endsIn(7 * DAY + HOUR), NOW)).toBe('month')
    expect(yearlyEndReminderStage(endsIn(7 * DAY), NOW)).toBe('week')
    expect(yearlyEndReminderStage(endsIn(HOUR), NOW)).toBe('week')
    expect(yearlyEndReminderStage(endsIn(0), NOW)).toBe(null)
    expect(yearlyEndReminderStage(endsIn(-DAY), NOW)).toBe(null)
    expect(yearlyEndReminderStage(endsIn(300 * DAY), NOW)).toBe(null)
    expect(yearlyEndReminderStage(null, NOW)).toBe(null)
    expect(yearlyEndReminderStage('nope', NOW)).toBe(null)
  })

  it('one key per subscription, end date and stage', () => {
    const a = yearlyEndDedupeKey('I-ABC123DEF456', '2027-12-02T10:00:00.000Z', 'month')
    expect(a).toBe('yearly_end:I-ABC123DEF456:2027-12-02:month')
    expect(yearlyEndDedupeKey('I-ABC123DEF456', '2027-12-02T22:00:00.000Z', 'month')).toBe(a)
    expect(yearlyEndDedupeKey('I-ABC123DEF456', '2027-12-02T10:00:00.000Z', 'week')).not.toBe(a)
    expect(yearlyEndDedupeKey('I-ABC123DEF456', '2028-12-02T10:00:00.000Z', 'month')).not.toBe(a)
  })

  it('the query window covers every due notice', () => {
    const { from, to } = yearlyEndQueryWindow(NOW)
    for (let hours = -24; hours <= 40 * 24; hours++) {
      const end = endsIn(hours * HOUR)
      if (yearlyEndReminderStage(end, NOW)) expect(end >= from && end <= to).toBe(true)
    }
  })
})
