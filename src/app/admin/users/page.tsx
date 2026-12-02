import type { Metadata } from 'next'
import { LoadError } from '@/components/admin/LoadError'
import { SchemaNotice } from '@/components/admin/SchemaNotice'
import { UsersManager } from '@/components/admin/UsersManager'
import { USER_FILTERS, type UserFilter } from '@/components/admin/model'
import { loadUsers, renderTime, requireAdminPage } from '@/components/admin/server'
import { PageShell } from '@/components/site'

export const metadata: Metadata = { title: 'לקוחות' }
export const dynamic = 'force-dynamic'

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ filter?: string | string[] }> }) {
  await requireAdminPage()
  const [{ filter }, loaded] = await Promise.all([searchParams, loadUsers()])
  const initialFilter = USER_FILTERS.find((f) => f === filter) ?? ('all' satisfies UserFilter)

  return (
    <PageShell width="content" eyebrow="ניהול" title="לקוחות" lead="מי נרשמה, מי משלמת, מי בניסיון ומי צריכה תשומת לב.">
      {loaded ? (
        <>
          {!loaded.billingSchema && (
            <div className="mb-8">
              <SchemaNotice what="פירוט המסלול ותאריך החיוב הבא" />
            </div>
          )}
          <UsersManager users={loaded.users} now={renderTime()} initialFilter={initialFilter} />
        </>
      ) : (
        <LoadError href="/admin/users" what="רשימת הלקוחות" />
      )}
    </PageShell>
  )
}
