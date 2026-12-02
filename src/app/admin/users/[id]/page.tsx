import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CustomerActions } from '@/components/admin/CustomerActions'
import { LoadError } from '@/components/admin/LoadError'
import { SchemaNotice } from '@/components/admin/SchemaNotice'
import { StatusChip } from '@/components/admin/StatusChip'
import {
  EMAIL_STATUS_LABEL,
  PLAN_LABEL,
  REFUND_EVENTS,
  accessOf,
  displayName,
  emailErrorLabel,
  eventLabel,
  formatDate,
  formatDateTime,
  formatMoney,
  nextChargeAt,
  planOf,
  statusExplanation,
  userStatus,
} from '@/components/admin/model'
import { loadBillingEvents, loadEmailLog, loadLessonActivity, loadUser, renderTime, requireAdminPage } from '@/components/admin/server'
import { ButtonLink, Chip, PageShell } from '@/components/site'
import { CUSTOMER_TEMPLATES, TEMPLATE_LABEL, type EmailTemplate } from '@/lib/emails/copy'
import { isPayPalApiConfigured } from '@/lib/paypal'

export const metadata: Metadata = { title: 'כרטיס לקוחה' }
export const dynamic = 'force-dynamic'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line py-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-end text-[0.9375rem]">{children}</dd>
    </div>
  )
}

export default async function AdminCustomerPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage()
  const { id } = await params
  if (!UUID_RE.test(id)) notFound()

  const loaded = await loadUser(id)
  if (loaded === undefined) notFound()
  if (loaded === null) {
    return (
      <PageShell width="content" eyebrow="לקוחות" title="כרטיס לקוחה">
        <LoadError href={`/admin/users/${id}`} what="פרטי הלקוחה" />
      </PageShell>
    )
  }

  const { user, currentUserId, billingSchema } = loaded
  const now = renderTime()
  const [events, emails, activity] = await Promise.all([loadBillingEvents(id), loadEmailLog(id), loadLessonActivity(id)])

  const status = userStatus(user, now)
  const access = accessOf(user, now)
  const explanation = statusExplanation(user, now)
  const plan = planOf(user)
  const nextCharge = nextChargeAt(user, now)
  const isSelf = user.id === currentUserId

  return (
    <PageShell
      width="content"
      eyebrow="כרטיס לקוחה"
      title={displayName(user)}
      actions={
        <ButtonLink href="/admin/users" variant="quiet" size="sm">
          לכל הלקוחות
        </ButtonLink>
      }
    >
      <div className="grid gap-x-16 gap-y-14 lg:grid-cols-12">
        <div className="grid content-start gap-14 lg:col-span-7">
          {/* ── Who she is + why she does / does not have access ── */}
          <section aria-labelledby="adm-c-status">
            <h2 id="adm-c-status" className="sr-only">
              מצב הלקוחה
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <StatusChip status={status} />
              <Chip size="sm" tone={explanation.hasAccess ? 'outline' : 'paper'}>
                {explanation.hasAccess ? 'יש גישה לשיעורים' : 'אין גישה לשיעורים'}
              </Chip>
              {isSelf && (
                <Chip size="sm" tone="outline">
                  זו את
                </Chip>
              )}
              {billingSchema && (
                <Chip size="sm" tone={user.marketing_opt_in ? 'outline' : 'paper'}>
                  {user.marketing_opt_in ? 'אישרה קבלת ניוזלטר' : 'לא מקבלת ניוזלטר'}
                </Chip>
              )}
            </div>
            <p className="mt-5 max-w-prose text-[1.0625rem] leading-relaxed text-ink">{explanation.text}</p>

            <dl className="mt-8 border-t border-ink">
              {user.email && (
                <Fact label="אימייל">
                  <span dir="ltr">{user.email}</span>
                </Fact>
              )}
              <Fact label="הצטרפה">{formatDate(user.created_at)}</Fact>
              {access.kind === 'trial' && <Fact label="הניסיון מסתיים">{formatDate(access.endsAt)}</Fact>}
              {plan && <Fact label="מסלול">מנוי {PLAN_LABEL[plan]}</Fact>}
              {nextCharge !== null && <Fact label="החיוב הבא">{formatDate(nextCharge)}</Fact>}
              {access.kind === 'cancelled' && <Fact label="גישה עד">{formatDate(access.until)}</Fact>}
              {user.subscription_start_date && (status === 'paying' || status === 'payment_failed' || status === 'manual' || status === 'cancelled') && (
                <Fact label={status === 'manual' ? 'גישה מאז' : 'מנויה מאז'}>{formatDate(user.subscription_start_date)}</Fact>
              )}
              {user.cancellation_date && <Fact label="בוטל בתאריך">{formatDate(user.cancellation_date)}</Fact>}
              {user.payment_failed_at && <Fact label="החיוב נכשל בתאריך">{formatDate(user.payment_failed_at)}</Fact>}
              {billingSchema && (
                <Fact label="ניוזלטר במייל">
                  {user.marketing_opt_in ? 'אישרה' : 'לא אישרה'}
                  {user.marketing_opt_in_at ? ` · ${formatDate(user.marketing_opt_in_at)}` : ''}
                </Fact>
              )}
              {user.terms_accepted_at && (
                <Fact label="אישרה תקנון">
                  {formatDate(user.terms_accepted_at)}
                  {user.terms_version ? (
                    <>
                      {' '}
                      · גרסה <span dir="ltr">{user.terms_version}</span>
                    </>
                  ) : null}
                </Fact>
              )}
              {user.paypal_status && (
                <Fact label="מצב ב־PayPal">
                  <span dir="ltr">{user.paypal_status}</span>
                </Fact>
              )}
              {user.paypal_subscription_id && (
                <Fact label="מזהה מנוי ב־PayPal">
                  <span className="adm-code">{user.paypal_subscription_id}</span>
                </Fact>
              )}
              {user.paypal_last_sync_at && <Fact label="נבדק מול PayPal">{formatDateTime(user.paypal_last_sync_at)}</Fact>}
            </dl>
          </section>

          {/* ── Billing timeline ── */}
          <section aria-labelledby="adm-c-billing">
            <h2 id="adm-c-billing" className="type-h3 pb-4">
              תשלומים ומנוי
            </h2>
            {events === null ? (
              <SchemaNotice what="יומן התשלומים" />
            ) : events.length === 0 ? (
              <p className="border-t border-ink py-6 text-ink-soft">עדיין אין תשלומים או שינויים במנוי.</p>
            ) : (
              <ol className="adm-timeline">
                {events.map((event) => {
                  const refund = REFUND_EVENTS.includes(event.event_type)
                  return (
                    <li key={event.id}>
                      <span className="type-num text-sm text-muted">{formatDateTime(event.occurred_at)}</span>
                      <span className="min-w-0">
                        <span className={refund ? 'font-medium text-danger' : 'font-medium'}>{eventLabel(event.event_type)}</span>
                        {event.plan === 'monthly' || event.plan === 'yearly' ? (
                          <span className="text-sm text-ink-soft"> · מנוי {PLAN_LABEL[event.plan]}</span>
                        ) : null}
                        {!event.processed_at && <span className="text-sm text-danger"> · התקבל, עדיין לא עודכן באתר</span>}
                      </span>
                      <span className="type-num whitespace-nowrap text-[0.9375rem]">
                        {event.amount !== null ? (
                          <span dir="ltr">
                            {refund ? '−' : ''}
                            {formatMoney(Number(event.amount), event.currency)}
                          </span>
                        ) : (
                          <span className="sr-only">בלי סכום</span>
                        )}
                      </span>
                    </li>
                  )
                })}
              </ol>
            )}
          </section>

          {/* ── E-mails ── */}
          <section aria-labelledby="adm-c-emails">
            <h2 id="adm-c-emails" className="type-h3 pb-4">
              מיילים שנשלחו אליה
            </h2>
            {emails === null ? (
              <SchemaNotice what="יומן המיילים" />
            ) : emails.length === 0 ? (
              <p className="border-t border-ink py-6 text-ink-soft">עדיין לא נשלחו אליה מיילים מהאתר.</p>
            ) : (
              <ol className="adm-timeline">
                {emails.map((mail) => (
                  <li key={mail.id}>
                    <span className="type-num text-sm text-muted">{formatDateTime(mail.created_at)}</span>
                    <span className="min-w-0">
                      <span className="block break-words font-medium">{mail.subject}</span>
                      <span className="block text-sm text-ink-soft">
                        {TEMPLATE_LABEL[mail.template as EmailTemplate] ?? mail.template}
                        {mail.status !== 'sent' && emailErrorLabel(mail.error) ? ` · ${emailErrorLabel(mail.error)}` : ''}
                      </span>
                    </span>
                    <span
                      className={
                        mail.status === 'sent' ? 'text-sm text-success' : mail.status === 'failed' ? 'text-sm font-medium text-danger' : 'text-sm text-muted'
                      }
                    >
                      {EMAIL_STATUS_LABEL[mail.status] ?? mail.status}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {/* ── Lesson activity ── */}
          <section aria-labelledby="adm-c-activity">
            <h2 id="adm-c-activity" className="type-h3 pb-4">
              פעילות בשיעורים
            </h2>
            {!billingSchema || activity === null ? (
              <SchemaNotice what="סיכום הצפייה" />
            ) : activity.started === 0 ? (
              <p className="border-t border-ink py-6 text-ink-soft">עדיין לא התחילה לצפות בשיעורים.</p>
            ) : (
              <>
                <dl className="border-t border-ink">
                  <Fact label="שיעורים שהתחילה">{activity.started}</Fact>
                  <Fact label="שיעורים שסיימה">{activity.completed}</Fact>
                  <Fact label="צפתה לאחרונה">
                    {formatDate(activity.lastWatchedAt)}
                    {activity.lastTitle ? ` · ${activity.lastTitle}` : ''}
                  </Fact>
                </dl>
                {activity.recent.length > 1 && (
                  <ul className="mt-4 grid gap-2 text-sm text-ink-soft">
                    {activity.recent.slice(1).map((lesson, index) => (
                      <li key={index} className="flex items-baseline justify-between gap-4">
                        <span className="min-w-0 truncate">{lesson.title ?? 'שיעור'}</span>
                        <span className="type-num flex-none text-muted">{formatDate(lesson.at)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </section>
        </div>

        {/* ── Actions ── */}
        <aside className="lg:col-span-5" aria-labelledby="adm-c-actions">
          <h2 id="adm-c-actions" className="type-h3 pb-4">
            פעולות
          </h2>
          <CustomerActions
            user={user}
            now={now}
            isSelf={isSelf}
            paypalConnected={isPayPalApiConfigured()}
            templates={CUSTOMER_TEMPLATES.map((value) => ({ value, label: TEMPLATE_LABEL[value] }))}
          />
        </aside>
      </div>
    </PageShell>
  )
}
