import type { Metadata } from 'next'
import Link from 'next/link'
import { LoadError } from '@/components/admin/LoadError'
import { StatusChip } from '@/components/admin/StatusChip'
import { attentionList, computeMetrics, type AttentionReason } from '@/components/admin/metrics'
import {
  displayName,
  eventLabel,
  formatDate,
  formatDateTime,
  formatMoney,
  statusDetail,
  userStatus,
  type JobRunRow,
} from '@/components/admin/model'
import { loadCancelRequests, loadLastJobRun, loadLedgerAttention, loadUsers, renderTime, requireAdminPage } from '@/components/admin/server'
import { ButtonLink, Chevron, PageShell } from '@/components/site'
import { PRICES } from '@/config/site'

export const metadata: Metadata = { title: { absolute: 'סקירה · ניהול' } }
export const dynamic = 'force-dynamic'

const REASON_TEXT: Record<AttentionReason, string> = {
  payment_failed: 'התשלום נכשל — PayPal מנסה שוב',
  suspended: 'המנוי מושעה — אין לה גישה',
  trial_ending: 'הניסיון מסתיים בימים הקרובים',
}

const DAY_MS = 86_400_000

function Stat({ label, note, children }: { label: string; note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="adm-stat">
      <dt>
        {label}
        {note && <span className="block text-[0.8125rem] text-muted">{note}</span>}
      </dt>
      <dd className="type-num">{children}</dd>
    </div>
  )
}

/** One line about the daily job: when it last ran and whether it went well. */
function jobStatus(run: JobRunRow | null | undefined, now: number): { tone: 'ok' | 'bad' | 'quiet'; text: string } {
  if (run === null) return { tone: 'quiet', text: 'מצב המשימה היומית עדיין לא זמין (צריך להחיל את עדכון מסד הנתונים).' }
  if (run === undefined) return { tone: 'quiet', text: 'המשימה היומית עדיין לא רצה אף פעם.' }
  const when = formatDateTime(run.finished_at ?? run.started_at)
  const stale = now - Date.parse(run.started_at) > 2 * DAY_MS
  if (!run.ok) return { tone: 'bad', text: `הריצה האחרונה (${when}) הסתיימה עם תקלה. כדאי לעדכן את מי שמתחזק את האתר.` }
  if (stale) return { tone: 'bad', text: `המשימה היומית לא רצה מאז ${when}. כדאי לעדכן את מי שמתחזק את האתר.` }
  return { tone: 'ok', text: `רצה לאחרונה ב־${when} — הכול תקין.` }
}

export default async function AdminOverviewPage() {
  await requireAdminPage()
  const now = renderTime()
  const [loaded, lastRun, ledger, cancelRequests] = await Promise.all([loadUsers(), loadLastJobRun(), loadLedgerAttention(now), loadCancelRequests(now)])

  if (!loaded) {
    return (
      <PageShell width="content" eyebrow="ניהול" title="סקירה">
        <LoadError href="/admin" what="הנתונים" />
      </PageShell>
    )
  }

  const { users } = loaded
  const m = computeMetrics(users, now)
  const attention = attentionList(users, now)
  const recent = users.slice(0, 6)
  const job = jobStatus(lastRun, now)
  const failing = m.byStatus.payment_failed + m.byStatus.suspended
  const byId = new Map(users.map((u) => [u.id, u]))
  // A request is considered handled once the customer's subscription was cancelled after it arrived.
  const openRequests = (cancelRequests ?? []).filter((request) => {
    const customer = request.userId ? byId.get(request.userId) : undefined
    const cancelledAt = customer?.cancellation_date ? Date.parse(customer.cancellation_date) : NaN
    return !(cancelledAt >= Date.parse(request.at))
  })
  const systemIssues =
    (ledger?.unprocessed.length ?? 0) + (ledger?.refunds.length ?? 0) + openRequests.length + (job.tone === 'bad' ? 1 : 0)
  const nothingToDo = attention.length === 0 && systemIssues === 0

  return (
    <PageShell width="content" eyebrow="ניהול" title="סקירה" lead="מי משלמת, מי בניסיון, ומה מחכה לך היום.">
      {/* ── Money ── */}
      <section aria-labelledby="adm-money">
        <h2 id="adm-money" className="sr-only">
          הכנסות ומנויות
        </h2>
        <dl className="adm-stats adm-stats--4">
          <Stat
            label="משלמות עכשיו"
            note={
              m.payingNow > 0
                ? `${m.payingMonthly} חודשי · ${m.payingYearly} שנתי${m.payingUnknownPlan > 0 ? ` · ${m.payingUnknownPlan} לא ידוע` : ''}`
                : undefined
            }
          >
            {m.payingNow}
          </Stat>
          <Stat label="הכנסה חודשית משוערת" note={`לפי ₪${PRICES.monthly} לחודש · ₪${PRICES.yearly} לשנה`}>
            <span dir="ltr">{formatMoney(m.mrr)}</span>
          </Stat>
          <Stat label="בתקופת ניסיון" note={m.trialsEndingWeek > 0 ? `${m.trialsEndingWeek} מסתיימים השבוע` : undefined}>
            {m.byStatus.trial}
          </Stat>
          <Stat label="תשלומים שנכשלו" note={failing > 0 ? `${m.byStatus.suspended} מהן מושעות` : 'אין כרגע'}>
            {failing}
          </Stat>
          <Stat label="הצטרפו לאתר" note="7 ימים · 30 ימים">
            {m.signups7} <small>· {m.signups30}</small>
          </Stat>
          <Stat
            label="מעבר מניסיון למנוי"
            note={m.trialsEnded30 > 0 ? `${m.trialsConverted30} מתוך ${m.trialsEnded30} שהניסיון שלהן הסתיים ב־30 הימים האחרונים` : 'אין עדיין ניסיונות שהסתיימו ב־30 הימים האחרונים'}
          >
            {m.conversionRate === null ? '—' : <span dir="ltr">{Math.round(m.conversionRate * 100)}%</span>}
          </Stat>
          <Stat label="ביטלו מנוי" note="ב־30 הימים האחרונים">
            {m.churned30}
          </Stat>
          <Stat label="רשומות באתר" note={m.byStatus.manual > 0 ? `${m.byStatus.manual} עם גישה ידנית` : undefined}>
            {m.total}
          </Stat>
        </dl>
      </section>

      <div className="mt-16 grid gap-x-16 gap-y-16 lg:grid-cols-12">
        {/* ── Needs attention ── */}
        <section className="lg:col-span-7" aria-labelledby="adm-attention">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-ink pb-4">
            <h2 id="adm-attention" className="type-h3">
              דורש טיפול
            </h2>
            {attention.length > 0 && <span className="text-sm text-muted">{attention.length} לקוחות</span>}
          </div>

          {nothingToDo ? (
            <p className="py-8 text-ink-soft">אין כרגע שום דבר שמחכה לך.</p>
          ) : (
            <ul>
              {openRequests.map((request) => {
                const customer = request.userId ? byId.get(request.userId) : undefined
                const body = (
                  <span className="grid min-w-0 flex-1 gap-1">
                    <span className="font-medium text-danger">בקשת ביטול מנוי — לטפל בתוך 3 ימי עסקים</span>
                    <span className="text-sm text-ink-soft">
                      {customer ? displayName(customer) : 'מכתובת שלא נמצאה ברשימת הלקוחות'} · התקבלה {formatDateTime(request.at)}. הפרטים
                      במייל שהגיע אלייך; מבטלים ב־PayPal ושולחים לה אישור.
                    </span>
                  </span>
                )
                return (
                  <li key={request.id} className="border-b border-line">
                    {customer ? (
                      <Link href={`/admin/users/${customer.id}`} className="adm-rowlink">
                        {body}
                        <Chevron className="flex-none text-muted" />
                      </Link>
                    ) : (
                      <Link href="/admin/users" className="adm-rowlink">
                        {body}
                        <Chevron className="flex-none text-muted" />
                      </Link>
                    )}
                  </li>
                )
              })}
              {job.tone === 'bad' && (
                <li className="border-b border-line py-4" role="alert">
                  <p className="font-medium text-danger">המשימה היומית</p>
                  <p className="mt-1 text-sm text-ink-soft">{job.text}</p>
                </li>
              )}
              {(ledger?.unprocessed ?? []).map((event) => (
                <li key={event.id} className="border-b border-line py-4">
                  <p className="font-medium text-danger">עדכון מ־PayPal שלא נקלט באתר</p>
                  <p className="mt-1 text-sm text-ink-soft">
                    {eventLabel(event.event_type)} · {formatDateTime(event.occurred_at)}
                    {event.user_id && byId.get(event.user_id) ? ` · ${displayName(byId.get(event.user_id)!)}` : ''}. PayPal ינסה לשלוח שוב;
                    אם זה נשאר כאן יותר מיום — כדאי לעדכן את מי שמתחזק את האתר.
                  </p>
                </li>
              ))}
              {(ledger?.refunds ?? []).map((event) => {
                const customer = event.user_id ? byId.get(event.user_id) : undefined
                const body = (
                  <span className="grid min-w-0 flex-1 gap-1">
                    <span className="font-medium">
                      {eventLabel(event.event_type)}
                      {event.amount !== null && (
                        <>
                          {' '}
                          · <span dir="ltr">{formatMoney(Number(event.amount), event.currency)}</span>
                        </>
                      )}
                    </span>
                    <span className="text-sm text-ink-soft">
                      {customer ? `${displayName(customer)} · ` : ''}
                      {formatDate(event.occurred_at)} · החזר לא סוגר גישה לבד. אם צריך — מבטלים את המנוי ב־PayPal.
                    </span>
                  </span>
                )
                return (
                  <li key={event.id} className="border-b border-line">
                    {customer ? (
                      <Link href={`/admin/users/${customer.id}`} className="adm-rowlink">
                        {body}
                        <Chevron className="flex-none text-muted" />
                      </Link>
                    ) : (
                      <div className="adm-rowlink">{body}</div>
                    )}
                  </li>
                )
              })}
              {attention.slice(0, 20).map(({ user, reason }) => (
                <li key={`${reason}-${user.id}`} className="border-b border-line">
                  <Link href={`/admin/users/${user.id}`} className="adm-rowlink">
                    <span className="grid min-w-0 flex-1 gap-1.5">
                      <span className="truncate font-medium">{displayName(user)}</span>
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <StatusChip status={userStatus(user, now)} />
                        <span className="text-sm text-ink-soft">
                          {reason === 'trial_ending' ? statusDetail(user, now) : REASON_TEXT[reason]}
                        </span>
                      </span>
                    </span>
                    <Chevron className="flex-none text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {attention.length > 20 && (
            <p className="mt-4 text-sm text-muted">מוצגות 20 הראשונות. את כולן אפשר לראות ברשימת הלקוחות, לפי מצב.</p>
          )}

          <p
            className={`mt-6 text-sm leading-relaxed ${job.tone === 'bad' ? 'text-danger' : job.tone === 'ok' ? 'text-success' : 'text-muted'}`}
            role="status"
          >
            <span className="font-medium">בדיקה יומית מול PayPal ותזכורות ניסיון: </span>
            {job.text}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            <span className="font-medium text-ink">בקשות ביטול: </span>
            בקשה שמגיעה מטופס הביטול באתר (או במייל) צריך לבצע בתוך 3 ימי עסקים ולשלוח ללקוחה אישור.{' '}
            {cancelRequests === null ? 'הבקשות מגיעות למייל שלך; הן יופיעו גם כאן אחרי עדכון מסד הנתונים. ' : ''}
            <Link href="/admin/users" className="underline">
              לחיפוש הלקוחה
            </Link>
          </p>
          {ledger === null && (
            <p className="mt-2 text-sm text-muted">יומן התשלומים עדיין לא זמין, ולכן החזרים ותקלות קליטה לא מוצגים כאן.</p>
          )}
        </section>

        <div className="grid content-start gap-14 lg:col-span-5">
          <section aria-labelledby="adm-recent">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-ink pb-4">
              <h2 id="adm-recent" className="type-h3">
                הצטרפו לאחרונה
              </h2>
              <ButtonLink href="/admin/users" variant="quiet" size="sm" arrow>
                לכל הלקוחות
              </ButtonLink>
            </div>
            {recent.length === 0 ? (
              <p className="py-8 text-ink-soft">עדיין אין נרשמות.</p>
            ) : (
              <ul>
                {recent.map((u) => (
                  <li key={u.id} className="border-b border-line">
                    <Link href={`/admin/users/${u.id}`} className="adm-rowlink">
                      <span className="grid min-w-0 flex-1 gap-1.5">
                        <span className="truncate font-medium">{displayName(u)}</span>
                        <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                          <StatusChip status={userStatus(u, now)} />
                          <span className="text-sm text-muted">{formatDate(u.created_at)}</span>
                        </span>
                      </span>
                      <Chevron className="flex-none text-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="adm-quick">
            <h2 id="adm-quick" className="type-h3 border-b border-ink pb-4">
              קיצורי דרך
            </h2>
            <ul className="grid">
              {[
                { href: '/admin/users?filter=paying', label: `מי משלמת (${m.byStatus.paying})` },
                { href: '/admin/users?filter=trial', label: `מי בתקופת ניסיון (${m.byStatus.trial})` },
                { href: '/admin/users?filter=trial_expired', label: `מי שהניסיון שלהן הסתיים (${m.byStatus.trial_expired})` },
                { href: '/admin/users?filter=cancelled', label: `מי שביטלה ועדיין בתוקף (${m.byStatus.cancelled})` },
                { href: '/admin/messages', label: 'כתיבת הודעה או ניוזלטר' },
                { href: '/admin/billing', label: 'חיבור תשלומים — מה מוגדר ומה חסר' },
              ].map((link) => (
                <li key={link.href} className="border-b border-line">
                  <ButtonLink href={link.href} variant="quiet" block arrow className="min-h-14 border-b-0">
                    {link.label}
                  </ButtonLink>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </PageShell>
  )
}
