/**
 * The billing ledger (public.billing_events) — SERVER ONLY, service role.
 * One row per verified PayPal webhook event (unique on paypal_event_id) plus our own
 * SITE.* / ADMIN.* entries. Everything here is fail-soft: until the migration is applied
 * the table does not exist, and billing itself must keep working without the ledger.
 */
import { createAdminClient, isAdminClientConfigured } from '@/lib/supabase/admin'

export interface BillingEventInput {
  userId?: string | null
  subscriptionId?: string | null
  /** PayPal webhook event id — omit for site / admin entries. */
  paypalEventId?: string | null
  eventType: string
  statusAfter?: string | null
  amount?: number | null
  currency?: string | null
  plan?: string | null
  occurredAt?: string | null
  processed?: boolean
  raw?: unknown
}

export type ClaimResult =
  | { state: 'new'; id: string }
  /** Seen before. `processed` = it was fully applied the first time. */
  | { state: 'duplicate'; id: string | null; processed: boolean }
  /** The ledger cannot be written (table missing / service role not configured). */
  | { state: 'unavailable' }

function db() {
  if (!isAdminClientConfigured()) return null
  try {
    return createAdminClient()
  } catch {
    return null
  }
}

function validIso(value: string | null | undefined): string {
  const t = value ? Date.parse(value) : NaN
  return Number.isNaN(t) ? new Date().toISOString() : new Date(t).toISOString()
}

function toRow(e: BillingEventInput) {
  return {
    user_id: e.userId ?? null,
    paypal_subscription_id: e.subscriptionId ?? null,
    paypal_event_id: e.paypalEventId ?? null,
    event_type: e.eventType,
    status_after: e.statusAfter ?? null,
    amount: typeof e.amount === 'number' && Number.isFinite(e.amount) ? e.amount : null,
    currency: e.currency ?? null,
    plan: e.plan ?? null,
    occurred_at: validIso(e.occurredAt),
    processed_at: e.processed === false ? null : new Date().toISOString(),
    raw: e.raw ?? null,
  }
}

/** Append a site / admin entry. Never throws; resolves to whether the row was written. */
export async function recordBillingEvent(event: BillingEventInput): Promise<boolean> {
  const client = db()
  if (!client) return false
  try {
    const { error } = await client.from('billing_events').insert(toRow(event))
    if (error) {
      console.warn(`[billing] ledger write failed (${error.code ?? 'unknown'})`)
      return false
    }
    return true
  } catch {
    console.warn('[billing] ledger write failed')
    return false
  }
}

/**
 * Claim a PayPal webhook event by its id. The unique index on paypal_event_id makes this
 * the idempotency gate: the first delivery gets `new`, every redelivery gets `duplicate`.
 * The row starts unprocessed; `completeBillingEvent` stamps it once the event was applied.
 */
export async function claimPayPalEvent(event: BillingEventInput & { paypalEventId: string }): Promise<ClaimResult> {
  const client = db()
  if (!client) return { state: 'unavailable' }
  try {
    const { data, error } = await client
      .from('billing_events')
      .insert(toRow({ ...event, processed: false }))
      .select('id')
      .maybeSingle()
    if (!error && data) return { state: 'new', id: (data as { id: string }).id }
    if (error?.code === '23505') {
      const { data: existing } = await client
        .from('billing_events')
        .select('id, processed_at')
        .eq('paypal_event_id', event.paypalEventId)
        .maybeSingle()
      const row = existing as { id: string; processed_at: string | null } | null
      return { state: 'duplicate', id: row?.id ?? null, processed: !!row?.processed_at }
    }
    console.warn(`[billing] ledger claim failed (${error?.code ?? 'unknown'})`)
    return { state: 'unavailable' }
  } catch {
    console.warn('[billing] ledger claim failed')
    return { state: 'unavailable' }
  }
}

/** Mark a claimed event as applied and attach what we learned while applying it. */
export async function completeBillingEvent(
  id: string | null,
  patch: { userId?: string | null; statusAfter?: string | null; plan?: string | null; subscriptionId?: string | null },
): Promise<void> {
  const client = db()
  if (!client || !id) return
  try {
    const update: Record<string, string | null> = { processed_at: new Date().toISOString() }
    if (patch.userId) update.user_id = patch.userId
    if (patch.statusAfter) update.status_after = patch.statusAfter
    if (patch.plan) update.plan = patch.plan
    if (patch.subscriptionId) update.paypal_subscription_id = patch.subscriptionId
    const { error } = await client.from('billing_events').update(update).eq('id', id)
    if (error) console.warn(`[billing] ledger update failed (${error.code ?? 'unknown'})`)
  } catch {
    console.warn('[billing] ledger update failed')
  }
}

/** The subscription a sale belongs to, from the ledger row of that sale (used for refunds). */
export async function findSaleOwner(saleId: string): Promise<{ userId: string | null; subscriptionId: string | null } | null> {
  const client = db()
  if (!client || !/^[A-Za-z0-9-]{6,40}$/.test(saleId)) return null
  try {
    const { data } = await client
      .from('billing_events')
      .select('user_id, paypal_subscription_id')
      .eq('event_type', 'PAYMENT.SALE.COMPLETED')
      .eq('raw->resource->>id', saleId)
      .limit(1)
      .maybeSingle()
    const row = data as { user_id: string | null; paypal_subscription_id: string | null } | null
    return row ? { userId: row.user_id, subscriptionId: row.paypal_subscription_id } : null
  } catch {
    return null
  }
}
