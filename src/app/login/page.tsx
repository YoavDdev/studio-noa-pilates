import type { Metadata } from 'next'
import { PageShell } from '@/components/site'
import { LoginForm } from '@/components/account/LoginForm'
import { safeNextPath } from '@/lib/safe-next'

export const metadata: Metadata = { title: 'כניסה' }

type Search = Promise<{ next?: string | string[]; error?: string | string[] }>
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null

export default async function LoginPage({ searchParams }: { searchParams: Search }) {
  const params = await searchParams
  return (
    <PageShell width="narrow" eyebrow="האזור האישי" title="כניסה" lead="טוב לראות אותך שוב. הספרייה מחכה.">
      <LoginForm next={safeNextPath(first(params.next))} errorCode={first(params.error)} />
    </PageShell>
  )
}
