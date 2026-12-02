import type { Metadata } from 'next'
import { LoadError } from '@/components/admin/LoadError'
import { StatusChip } from '@/components/admin/StatusChip'
import {
  displayName,
  formatDate,
  isWithinDays,
  joinedWithinDays,
  trialEndsAt,
  userStatus,
  type AdminUser,
} from '@/components/admin/model'
import { loadUsers, renderTime, requireAdminPage } from '@/components/admin/server'
import { ButtonLink, PageShell } from '@/components/site'

export const metadata: Metadata = { title: 'סקירה' }
export const dynamic = 'force-dynamic'

function summarise(users: AdminUser[], now: number) {
  const statuses = users.map((u) => userStatus(u, now))
  const count = (...wanted: string[]) => statuses.filter((s) => wanted.includes(s)).length
  return {
    total: users.length,
    subscribers: count('subscriber', 'manual'),
    manual: count('manual'),
    inTrial: count('trial'),
    trialsEnding: users.filter((u) => {
      const end = trialEndsAt(u, now)
      return end !== null && isWithinDays(end, now, 7)
    }).length,
    newThisWeek: users.filter((u) => joinedWithinDays(u, now, 7)).length,
    trialExpired: count('trial_expired'),
  }
}

export default async function AdminOverviewPage() {
  await requireAdminPage()
  const loaded = await loadUsers()
  const now = renderTime()

  if (!loaded) {
    return (
      <PageShell width="content" eyebrow="ניהול" title="סקירה">
        <LoadError href="/admin" what="הנתונים" />
      </PageShell>
    )
  }

  const { users } = loaded
  const stats = summarise(users, now)
  const recent = users.slice(0, 6)

  return (
    <PageShell width="content" eyebrow="ניהול" title="סקירה" lead="מה קורה באתר היום, במבט אחד.">
      <section aria-labelledby="adm-numbers">
        <h2 id="adm-numbers" className="sr-only">
          מספרים
        </h2>
        <dl className="adm-stats">
          <div className="adm-stat">
            <dt>רשומות באתר</dt>
            <dd>{stats.total}</dd>
          </div>
          <div className="adm-stat">
            <dt>
              מנויות פעילות
              {stats.manual > 0 && <span className="block text-[0.8125rem] text-muted">מתוכן {stats.manual} ידנית</span>}
            </dt>
            <dd>{stats.subscribers}</dd>
          </div>
          <div className="adm-stat">
            <dt>בתקופת ניסיון</dt>
            <dd>{stats.inTrial}</dd>
          </div>
          <div className="adm-stat">
            <dt>ניסיון שמסתיים בשבוע הקרוב</dt>
            <dd>{stats.trialsEnding}</dd>
          </div>
          <div className="adm-stat">
            <dt>הצטרפו השבוע</dt>
            <dd>{stats.newThisWeek}</dd>
          </div>
        </dl>
      </section>

      <div className="mt-16 grid gap-x-16 gap-y-16 lg:grid-cols-12">
        <section className="lg:col-span-7" aria-labelledby="adm-recent">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-ink pb-4">
            <h2 id="adm-recent" className="type-h3">
              הצטרפו לאחרונה
            </h2>
            <ButtonLink href="/admin/users" variant="quiet" size="sm" arrow>
              לכל המשתמשות
            </ButtonLink>
          </div>
          {recent.length === 0 ? (
            <p className="py-8 text-ink-soft">עדיין אין נרשמות.</p>
          ) : (
            <ul>
              {recent.map((u) => (
                <li key={u.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line py-4">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{displayName(u)}</p>
                    {u.full_name?.trim() && u.email && (
                      <p className="truncate text-sm text-muted">
                        <span dir="ltr">{u.email}</span>
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusChip status={userStatus(u, now)} />
                    <span className="text-sm text-muted">{formatDate(u.created_at)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-5" aria-labelledby="adm-quick">
          <h2 id="adm-quick" className="type-h3 border-b border-ink pb-4">
            קיצורי דרך
          </h2>
          <ul className="grid">
            {[
              { href: '/admin/users?filter=trial_expired', label: `מי שהניסיון שלהן הסתיים (${stats.trialExpired})` },
              { href: '/admin/users?filter=trial', label: `מי שבתקופת ניסיון (${stats.inTrial})` },
              { href: '/admin/folders', label: 'החלפת תמונות ותיאורים של התיקיות' },
              { href: '/admin/messages', label: 'כתיבת הודעה למשתמשות' },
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
    </PageShell>
  )
}
