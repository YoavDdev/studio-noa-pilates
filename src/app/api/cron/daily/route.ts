import { timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { runDailyJob } from '@/lib/billing/daily'
import { isAdminClientConfigured } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/** Constant-time comparison of the bearer token with CRON_SECRET. No secret configured → nobody gets in. */
function authorised(request: Request): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret || secret.length < 16) return false
  const given = Buffer.from(request.headers.get('authorization') ?? '')
  const expected = Buffer.from(`Bearer ${secret}`)
  return given.length === expected.length && timingSafeEqual(given, expected)
}

/**
 * GET /api/cron/daily — Vercel Cron (vercel.json), `Authorization: Bearer <CRON_SECRET>`.
 * Trial e-mails, PayPal reconciliation, expiry of paid-through cancellations.
 * See src/lib/billing/daily.ts. Answers with the run summary (counts only, nothing personal).
 *
 * 401 wrong / missing secret · 503 service role not configured · 200 all steps ok · 500 a step failed.
 */
export async function GET(request: Request) {
  if (!authorised(request)) return json({ error: 'unauthorized' }, 401)
  if (!isAdminClientConfigured()) {
    console.error('[cron/daily] service role is not configured')
    return json({ error: 'not_configured' }, 503)
  }
  try {
    const summary = await runDailyJob()
    return json(summary, summary.ok ? 200 : 500)
  } catch {
    console.error('[cron/daily] failed')
    return json({ ok: false, error: 'internal_error' }, 500)
  }
}
