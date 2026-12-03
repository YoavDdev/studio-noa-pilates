/**
 * E-mail (Resend) — SERVER ONLY. Every e-mail the system sends goes through `sendEmail`
 * (one message) or `sendNewsletter` (the same pipeline, batched):
 *
 *   wording   src/lib/emails/copy.ts     (one function per template)
 *   layout    src/lib/emails/layout.ts   (the shared branded RTL layout)
 *   log       public.email_log           (one row per attempt: sent / failed / skipped)
 *
 * FAIL-SOFT: nothing here throws. Resend not configured → "skipped"; API error → "failed";
 * the log table missing or the service role not configured → the mail still goes out
 * (unless the caller asked for `dedupe: 'strict'`), it just is not logged.
 *
 * SEND-ONCE: pass `dedupeKey`. The key is claimed in email_log (unique index) BEFORE the
 * mail is sent, so two concurrent callers send one mail. A failed or skipped attempt
 * releases the key, so a later retry may send it.
 *
 * Nothing personal is written to the server logs — only template names and error codes.
 */
import { randomUUID } from 'node:crypto'
import { Resend } from 'resend'
import { CONTACT, SITE } from '@/config/site'
import { EMAIL_COPY, type AdminNoticeKind, type EmailData, type EmailTemplate, type PlanKey } from '@/lib/emails/copy'
import { SITE_URL, escapeHtml, renderEmail } from '@/lib/emails/layout'
import { createUnsubscribeToken, unsubscribeUrl } from '@/lib/emails/unsubscribe'
import { createAdminClient, isAdminClientConfigured } from '@/lib/supabase/admin'

export { escapeHtml }
export type { EmailData, EmailTemplate }

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const BATCH_SIZE = 100 // Resend batch limit

function fromAddress(): string {
  return `${SITE.name} <${process.env.RESEND_FROM_EMAIL || 'noreply@noaguralnik.co.il'}>`
}

function validAddress(value: string | null | undefined): string | null {
  const v = (value ?? '').trim()
  return v && EMAIL_RE.test(v) ? v : null
}

/** Replies to any system mail land in Noa's inbox (site config first, then env). */
export function replyToAddress(): string | null {
  return validAddress(CONTACT.email) ?? validAddress(process.env.NOA_EMAIL)
}

/** Where admin notifications and the contact form go. */
export function studioInbox(): string | null {
  return validAddress(process.env.NOA_EMAIL) ?? validAddress(CONTACT.email)
}

/**
 * Extra people who get a copy of everything sent to the studio inbox (admin notices, contact
 * messages, cancellation requests): STUDIO_CC_EMAIL, comma-separated. Used so the developer
 * sees failed payments and requests alongside Noa. Never includes the inbox itself.
 */
export function studioCopies(): string[] {
  const inbox = studioInbox()?.toLowerCase()
  const seen = new Set<string>()
  for (const part of (process.env.STUDIO_CC_EMAIL ?? '').split(',')) {
    const address = validAddress(part)
    if (address && address.toLowerCase() !== inbox) seen.add(address)
  }
  return [...seen].slice(0, 5)
}

export function isEmailConfigured(): boolean {
  const key = process.env.RESEND_API_KEY
  return !!key && !key.startsWith('re_xxxxx')
}

let client: Resend | null = null
function resend(): Resend | null {
  if (!isEmailConfigured()) return null
  if (!client) client = new Resend(process.env.RESEND_API_KEY as string)
  return client
}

type LogRow = {
  user_id: string | null
  to_email: string
  template: string
  subject: string
  status: 'pending' | 'sent' | 'failed' | 'skipped'
  provider_id?: string | null
  error?: string | null
  dedupe_key?: string | null
  batch_id?: string | null
}

function logClient() {
  if (!isAdminClientConfigured()) return null
  try {
    return createAdminClient()
  } catch {
    return null
  }
}

/** Best-effort insert of finished log rows. */
async function writeLog(rows: LogRow[]): Promise<void> {
  const db = logClient()
  if (!db || rows.length === 0) return
  try {
    const { error } = await db.from('email_log').insert(rows)
    if (error) console.warn(`[email] log write failed (${error.code ?? 'unknown'})`)
  } catch {
    console.warn('[email] log write failed')
  }
}

function errorCode(error: unknown): string {
  const e = error as { name?: unknown; statusCode?: unknown } | null
  if (typeof e?.name === 'string' && e.name) return e.name.slice(0, 80)
  if (typeof e?.statusCode === 'number') return `http_${e.statusCode}`
  return 'send_failed'
}

export type SendStatus = 'sent' | 'failed' | 'skipped' | 'duplicate'

export interface SendEmailInput {
  template: EmailTemplate
  to: string
  /** The profile the mail is about — stored in the log so it shows on her customer page. */
  userId?: string | null
  data?: EmailData
  /** Same key = sent once, ever. */
  dedupeKey?: string | null
  /**
   * What to do when the key cannot be claimed because the log is unavailable:
   * 'best-effort' (default) sends anyway; 'strict' skips — use it for scheduled mail,
   * where sending without a claim would repeat the mail on every run.
   */
  dedupe?: 'best-effort' | 'strict'
  replyTo?: string | null
  /** Copies (studio mail only). Not part of the dedupe key and not logged per recipient. */
  cc?: string[]
}

export interface SendEmailResult {
  status: SendStatus
  /** Short machine-readable reason for skipped / failed. */
  reason?: string
}

/** THE sender. Renders the template, sends it, logs it. Never throws. */
export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  try {
    return await deliver(input)
  } catch {
    console.error(`[email] ${input.template}: unexpected failure`)
    return { status: 'failed', reason: 'unexpected' }
  }
}

async function deliver(input: SendEmailInput): Promise<SendEmailResult> {
  const to = validAddress(input.to)
  const content = EMAIL_COPY[input.template](input.data ?? {})
  const base: LogRow = {
    user_id: input.userId ?? null,
    to_email: to ?? String(input.to ?? '').slice(0, 254),
    template: input.template,
    subject: content.subject,
    status: 'pending',
  }
  if (!to) {
    await writeLog([{ ...base, status: 'skipped', error: 'invalid_address' }])
    return { status: 'skipped', reason: 'invalid_address' }
  }

  // 1 · claim the dedupe key
  let claimedId: string | null = null
  const key = input.dedupeKey || null
  if (key) {
    const db = logClient()
    let claimError: { code?: string } | null = db ? null : { code: 'no_log_client' }
    if (db) {
      try {
        const { data, error } = await db.from('email_log').insert({ ...base, dedupe_key: key }).select('id').maybeSingle()
        if (error) claimError = error
        else claimedId = (data as { id?: string } | null)?.id ?? null
      } catch {
        claimError = { code: 'log_unreachable' }
      }
    }
    if (claimError?.code === '23505') return { status: 'duplicate' }
    if (claimError && input.dedupe === 'strict') {
      console.warn(`[email] ${input.template}: skipped — the e-mail log is unavailable (${claimError.code ?? 'unknown'})`)
      return { status: 'skipped', reason: 'log_unavailable' }
    }
  }

  const finish = async (status: 'sent' | 'failed' | 'skipped', extra: { provider_id?: string | null; error?: string | null }) => {
    if (claimedId) {
      try {
        // A failed / skipped attempt releases the key so it can be retried.
        await logClient()
          ?.from('email_log')
          .update({ status, ...extra, dedupe_key: status === 'sent' ? key : null })
          .eq('id', claimedId)
      } catch {
        console.warn('[email] log update failed')
      }
    } else {
      await writeLog([{ ...base, status, ...extra }])
    }
  }

  // 2 · send
  const api = resend()
  if (!api) {
    console.warn(`[email] ${input.template}: Resend is not configured — skipped`)
    await finish('skipped', { error: 'resend_not_configured' })
    return { status: 'skipped', reason: 'resend_not_configured' }
  }

  const replyTo = validAddress(input.replyTo) ?? replyToAddress()
  const cc = (input.cc ?? []).filter((address) => validAddress(address) && address.toLowerCase() !== to.toLowerCase())
  try {
    const { data, error } = await api.emails.send({
      from: fromAddress(),
      to,
      subject: content.subject,
      html: renderEmail(content),
      ...(replyTo ? { replyTo } : {}),
      ...(cc.length ? { cc } : {}),
    })
    if (error) {
      const code = errorCode(error)
      console.error(`[email] ${input.template}: send failed (${code})`)
      await finish('failed', { error: code })
      return { status: 'failed', reason: code }
    }
    await finish('sent', { provider_id: data?.id ?? null })
    return { status: 'sent' }
  } catch (error) {
    const code = errorCode(error)
    console.error(`[email] ${input.template}: send failed (${code})`)
    await finish('failed', { error: code })
    return { status: 'failed', reason: code }
  }
}

// ───────────────────────── newsletter ─────────────────────────

export interface NewsletterRecipient {
  id: string
  email: string | null
  full_name?: string | null
  marketing_opt_in?: boolean | null
}

export type NewsletterDelivery = 'sent' | 'failed' | 'skipped' | 'not_opted_in'

/**
 * The admin newsletter: the same layout and log as every other mail, sent in Resend batches.
 * Marketing mail is OPT-IN (Israeli Communications Law §30A): only recipients with
 * profiles.marketing_opt_in = true are mailed; everyone else is logged as skipped. Every mail
 * carries "פרסומת" in the subject, the sender's details and a personal unsubscribe link
 * (see EMAIL_COPY.broadcast) + List-Unsubscribe headers.
 */
export async function sendNewsletter(
  recipients: NewsletterRecipient[],
  message: { subject: string; body: string },
): Promise<{ batchId: string; results: Map<string, NewsletterDelivery> }> {
  const batchId = randomUUID()
  const results = new Map<string, NewsletterDelivery>()
  const log: LogRow[] = []
  const subject = EMAIL_COPY.broadcast({ subject: message.subject, body: message.body }).subject
  const row = (r: NewsletterRecipient, status: LogRow['status'], extra: Partial<LogRow> = {}): LogRow => ({
    user_id: r.id,
    to_email: r.email ?? '',
    template: 'broadcast',
    subject,
    status,
    batch_id: batchId,
    ...extra,
  })

  const deliverable: (NewsletterRecipient & { email: string })[] = []
  for (const r of recipients) {
    const email = validAddress(r.email)
    if (r.marketing_opt_in !== true) {
      results.set(r.id, 'not_opted_in')
      log.push(row(r, 'skipped', { error: 'not_opted_in', to_email: r.email ?? '—' }))
    } else if (!email) {
      results.set(r.id, 'skipped')
      log.push(row(r, 'skipped', { error: 'no_address', to_email: r.email ?? '—' }))
    } else {
      deliverable.push({ ...r, email })
    }
  }

  const api = resend()
  const replyTo = replyToAddress()
  for (let i = 0; i < deliverable.length; i += BATCH_SIZE) {
    const chunk = deliverable.slice(i, i + BATCH_SIZE)
    if (!api) {
      for (const r of chunk) {
        results.set(r.id, 'failed')
        log.push(row(r, 'skipped', { error: 'resend_not_configured' }))
      }
      continue
    }
    try {
      const { data, error } = await api.batch.send(
        chunk.map((r) => {
          const token = createUnsubscribeToken(r.id)
          return {
            from: fromAddress(),
            to: r.email,
            subject,
            html: renderEmail(
              EMAIL_COPY.broadcast({ subject: message.subject, body: message.body, unsubscribeUrl: unsubscribeUrl(SITE_URL, r.id) }),
            ),
            ...(replyTo ? { replyTo } : {}),
            ...(token
              ? {
                  headers: {
                    'List-Unsubscribe': `<${SITE_URL}/api/unsubscribe?token=${token}>`,
                    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
                  },
                }
              : {}),
          }
        }),
      )
      if (error) {
        const code = errorCode(error)
        console.error(`[email] newsletter batch failed (${code})`)
        for (const r of chunk) {
          results.set(r.id, 'failed')
          log.push(row(r, 'failed', { error: code }))
        }
      } else {
        const ids = (data as { data?: { id?: string }[] } | null)?.data ?? []
        chunk.forEach((r, index) => {
          results.set(r.id, 'sent')
          log.push(row(r, 'sent', { provider_id: ids[index]?.id ?? null }))
        })
      }
    } catch (error) {
      const code = errorCode(error)
      console.error(`[email] newsletter batch failed (${code})`)
      for (const r of chunk) {
        results.set(r.id, 'failed')
        log.push(row(r, 'failed', { error: code }))
      }
    }
  }

  for (let i = 0; i < log.length; i += 500) await writeLog(log.slice(i, i + 500))
  return { batchId, results }
}

// ───────────────────── admin notifications ─────────────────────

/** A short note to Noa (new subscriber / cancellation / failed payment). Deduped per subscription. */
export async function notifyAdmin(
  notice: AdminNoticeKind,
  customer: { id: string; email: string | null; full_name: string | null },
  details: { subscriptionId: string; plan?: PlanKey | null; accessUntil?: string | null; bucket?: string },
): Promise<SendEmailResult> {
  const inbox = studioInbox()
  if (!inbox) return { status: 'skipped', reason: 'no_inbox' }
  return sendEmail({
    template: 'admin_notice',
    to: inbox,
    cc: studioCopies(),
    userId: customer.id,
    dedupeKey: `admin:${notice}:${details.subscriptionId}${details.bucket ? `:${details.bucket}` : ''}`,
    // Activation / cancellation are already claimed by the sync; a failure streak is not, so it needs the log.
    dedupe: notice === 'payment_failed' ? 'strict' : 'best-effort',
    data: {
      notice,
      customerName: customer.full_name,
      customerEmail: customer.email,
      customerUrl: `${SITE_URL}/admin/users/${customer.id}`,
      plan: details.plan ?? null,
      accessUntil: details.accessUntil ?? null,
    },
  })
}

// ───────────── named senders kept for existing callers ─────────────
// Each resolves to `true` when the mail went out.

const ok = (r: SendEmailResult) => r.status === 'sent'

export async function sendWelcomeEmail(to: string, name: string, userId?: string): Promise<boolean> {
  return ok(await sendEmail({ template: 'welcome', to, userId, data: { name }, dedupeKey: userId ? `welcome:${userId}` : null }))
}

export async function sendSubscriptionConfirmEmail(to: string, name: string, plan: PlanKey): Promise<boolean> {
  return ok(await sendEmail({ template: 'subscription_confirmed', to, data: { name, plan } }))
}

/** @param accessUntil ISO date the paid period ends; omit/null when access has already ended. */
export async function sendSubscriptionCancelEmail(to: string, name: string, accessUntil?: string | null): Promise<boolean> {
  return ok(await sendEmail({ template: 'subscription_cancelled', to, data: { name, accessUntil } }))
}

export async function sendTrialReminderEmail(to: string, name: string): Promise<boolean> {
  return ok(await sendEmail({ template: 'trial_ending_5d', to, data: { name } }))
}

export async function sendTrialExpiredEmail(to: string, name: string): Promise<boolean> {
  return ok(await sendEmail({ template: 'trial_ended', to, data: { name } }))
}

/** First line of a message sent by the public cancellation form (src/components/legal/CancelRequestForm.tsx). */
export const CANCEL_REQUEST_MARKER = 'בקשת ביטול מנוי'

export function isCancelRequest(message: string): boolean {
  return message.trimStart().slice(0, 40).includes(CANCEL_REQUEST_MARKER)
}

/** The profile behind an e-mail address, for linking a logged request to its customer. Best effort. */
async function profileIdByEmail(address: string): Promise<string | null> {
  const db = logClient()
  if (!db) return null
  try {
    const { data } = await db.from('profiles').select('id').eq('email', address.trim().toLowerCase()).limit(1).maybeSingle()
    return (data as { id?: string } | null)?.id ?? null
  } catch {
    return null
  }
}

/**
 * Contact form → the studio inbox. All user input is escaped by the layout.
 * A cancellation request from /cancel is logged as its own template (`cancel_request`, linked
 * to the customer when the address matches a profile) so the admin overview can show it under
 * "needs attention" — the law gives 3 business days to act on it.
 */
export async function sendContactEmail(from: string, name: string, message: string): Promise<boolean> {
  const inbox = studioInbox()
  if (!inbox) {
    console.warn('[email] no studio inbox is configured — contact message skipped')
    return false
  }
  if (isCancelRequest(message)) {
    const userId = await profileIdByEmail(from)
    return ok(
      await sendEmail({
        template: 'cancel_request',
        to: inbox,
        cc: studioCopies(),
        replyTo: from,
        userId,
        data: { fromName: name, fromEmail: from, body: message, customerUrl: userId ? `${SITE_URL}/admin/users/${userId}` : null },
      }),
    )
  }
  return ok(
    await sendEmail({
      template: 'contact',
      to: inbox,
      cc: studioCopies(),
      replyTo: from,
      data: { fromName: name, fromEmail: from, body: message },
    }),
  )
}
