import type { Metadata } from 'next'
import { LoadError } from '@/components/admin/LoadError'
import { UsersManager } from '@/components/admin/UsersManager'
import { USER_FILTERS, type UserFilter } from '@/components/admin/model'
import { loadUsers, renderTime, requireAdminPage } from '@/components/admin/server'
import { PageShell } from '@/components/site'

export const metadata: Metadata = { title: 'משתמשות' }
export const dynamic = 'force-dynamic'

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ filter?: string | string[] }> }) {
  await requireAdminPage()
  const [{ filter }, loaded] = await Promise.all([searchParams, loadUsers()])
  const initialFilter = USER_FILTERS.find((f) => f === filter) ?? ('all' satisfies UserFilter)

  return (
    <PageShell width="content" eyebrow="ניהול" title="משתמשות" lead="חיפוש, מצב המנוי, והענקת גישה.">
      {loaded ? (
        <UsersManager
          initialUsers={loaded.users}
          currentUserId={loaded.currentUserId}
          now={renderTime()}
          initialFilter={initialFilter}
        />
      ) : (
        <LoadError href="/admin/users" what="רשימת המשתמשות" />
      )}
    </PageShell>
  )
}
