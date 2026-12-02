import type { Metadata } from 'next'
import { LoadError } from '@/components/admin/LoadError'
import { MessageComposer } from '@/components/admin/MessageComposer'
import { SchemaNotice } from '@/components/admin/SchemaNotice'
import { displayName, formatDateTime } from '@/components/admin/model'
import { loadNewsletterHistory, loadUsers, requireAdminPage } from '@/components/admin/server'
import { PageShell } from '@/components/site'

export const metadata: Metadata = { title: 'הודעות וניוזלטר' }
export const dynamic = 'force-dynamic'

export default async function AdminMessagesPage() {
  await requireAdminPage()
  const [loaded, history] = await Promise.all([loadUsers(), loadNewsletterHistory()])

  return (
    <PageShell
      width="content"
      eyebrow="ניהול"
      title="הודעות וניוזלטר"
      lead="ניוזלטר במייל, הודעה בפעמון שבאתר, או שניהם — לכולן, לקבוצה או ללקוחות שתבחרי."
    >
      {loaded ? (
        <MessageComposer
          users={loaded.users
            .map((u) => ({ id: u.id, name: displayName(u), email: u.email, user_type: u.user_type, optIn: u.marketing_opt_in === true }))
            .sort((a, b) => a.name.localeCompare(b.name, 'he'))}
        />
      ) : (
        <LoadError href="/admin/messages" what="רשימת הנמענות" />
      )}

      <section className="mt-20" aria-labelledby="adm-newsletters">
        <h2 id="adm-newsletters" className="type-h3 pb-4">
          ניוזלטרים שנשלחו
        </h2>
        {history === null ? (
          <SchemaNotice what="היסטוריית הניוזלטרים" />
        ) : history.length === 0 ? (
          <p className="border-t border-ink py-6 text-ink-soft">עדיין לא נשלח ניוזלטר במייל.</p>
        ) : (
          <ol className="adm-timeline">
            {history.map((send) => (
              <li key={send.batchId}>
                <span className="type-num text-sm text-muted">{formatDateTime(send.at)}</span>
                <span className="min-w-0 break-words font-medium">{send.subject}</span>
                <span className="text-sm text-ink-soft">
                  {send.sent} נשלחו
                  {send.failed > 0 && <span className="font-medium text-danger"> · {send.failed} נכשלו</span>}
                  {send.skipped > 0 && ` · ${send.skipped} לא נשלחו`}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </PageShell>
  )
}
