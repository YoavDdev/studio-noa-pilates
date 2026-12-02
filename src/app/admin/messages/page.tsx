import type { Metadata } from 'next'
import { LoadError } from '@/components/admin/LoadError'
import { MessageComposer } from '@/components/admin/MessageComposer'
import { displayName } from '@/components/admin/model'
import { loadUsers, requireAdminPage } from '@/components/admin/server'
import { PageShell } from '@/components/site'

export const metadata: Metadata = { title: 'הודעות' }
export const dynamic = 'force-dynamic'

export default async function AdminMessagesPage() {
  await requireAdminPage()
  const loaded = await loadUsers()

  return (
    <PageShell width="content" eyebrow="ניהול" title="הודעות" lead="הודעה במייל, בפעמון שבאתר, או בשניהם.">
      {loaded ? (
        <MessageComposer
          users={loaded.users
            .map((u) => ({ id: u.id, name: displayName(u), email: u.email, user_type: u.user_type }))
            .sort((a, b) => a.name.localeCompare(b.name, 'he'))}
        />
      ) : (
        <LoadError href="/admin/messages" what="רשימת הנמענות" />
      )}
    </PageShell>
  )
}
