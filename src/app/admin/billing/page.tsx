import type { Metadata } from 'next'
import { loadUsers, requireAdminPage } from '@/components/admin/server'
import { ButtonLink, Chip, PageShell } from '@/components/site'
import { buildGoLiveReport, type CheckRow, type CheckState } from '@/lib/billing/golive'

export const metadata: Metadata = { title: 'חיבור תשלומים' }
export const dynamic = 'force-dynamic'

const MARK: Record<CheckState, string> = { ok: '✓', fail: '✕', warn: '!', unknown: '?' }
const STATE_LABEL: Record<CheckState, string> = { ok: 'תקין', fail: 'חסר או שגוי', warn: 'לתשומת לב', unknown: 'עדיין לא נבדק' }

const GROUPS: { id: CheckRow['group']; title: string }[] = [
  { id: 'paypal', title: 'PayPal' },
  { id: 'email', title: 'מיילים' },
  { id: 'site', title: 'האתר' },
]

// The go-live switch: one checklist, computed on the server on every load.
// It shows names of settings and yes/no facts only — never the value of a setting.
export default async function AdminBillingPage() {
  await requireAdminPage()
  const loaded = await loadUsers()
  const report = await buildGoLiveReport(loaded ? loaded.billingSchema : null)
  const open = report.rows.filter((r) => r.state === 'fail').length

  return (
    <PageShell
      width="content"
      eyebrow="ניהול"
      title="חיבור תשלומים"
      lead="כל מה שצריך להיות מוגדר כדי שהאתר יגבה מנויים דרך PayPal. הבדיקה רצה מחדש בכל טעינה של העמוד."
    >
      <section aria-labelledby="adm-golive-state" className="border-t border-ink pt-8">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="adm-golive-state" className="type-h3">
            {report.ready ? 'הכול מוכן — אפשר לגבות' : open > 0 ? `נשארו ${open} דברים להשלים` : 'כמעט מוכן'}
          </h2>
          <Chip tone={report.ready ? 'gold' : 'paper'} size="sm">
            {report.mode === 'live' ? 'PayPal אמיתי' : 'סביבת בדיקות'}
          </Chip>
        </div>
        <p className="mt-3 max-w-prose leading-relaxed text-ink-soft">
          {report.ready
            ? 'כל הבדיקות ירוקות. מומלץ לעשות עכשיו רכישת ניסיון אחת מקצה לקצה, לפי ההוראות במסמך.'
            : 'עד שכל השורות האדומות יהפכו לירוקות, בעמוד המנויים מופיע ״התשלום יופעל בקרוב״ ואף אחת לא מחויבת.'}
        </p>
        <p className="mt-2 text-sm text-muted">
          ההוראות המלאות, צעד אחר צעד: <span className="adm-code">docs/paypal-go-live.md</span>. את הערכים עצמם מגדירים ב־Vercel
          (
          <span dir="ltr" lang="en" className="inline-block">
            Settings → Environment Variables
          </span>
          ) ואז מפרסמים מחדש.
        </p>
      </section>

      <div className="mt-14 grid gap-14">
        {GROUPS.map((group) => (
          <section key={group.id} aria-labelledby={`adm-golive-${group.id}`}>
            <h2 id={`adm-golive-${group.id}`} className="type-h4 border-b border-ink pb-3">
              {group.title}
            </h2>
            <ul>
              {report.rows
                .filter((row) => row.group === group.id)
                .map((row) => (
                  <li key={row.id} className="adm-check" data-state={row.state}>
                    <span className="adm-check-mark" aria-hidden="true">
                      {MARK[row.state]}
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium">
                        {row.label}
                        <span className="sr-only"> — {STATE_LABEL[row.state]}</span>
                      </p>
                      <p className={`mt-1 text-sm leading-relaxed ${row.state === 'fail' ? 'text-danger' : 'text-ink-soft'}`}>{row.detail}</p>
                      {row.env && row.env.length > 0 && (
                        <p className="mt-1 text-muted">
                          {row.env.map((name) => (
                            <span key={name} className="adm-code me-3 inline-block">
                              {name}
                            </span>
                          ))}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="mt-12">
        <ButtonLink href="/admin/billing" variant="secondary" size="sm">
          בדיקה מחדש
        </ButtonLink>
      </div>
    </PageShell>
  )
}
