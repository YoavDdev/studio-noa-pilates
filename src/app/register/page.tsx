import type { Metadata } from 'next'
import { PageShell } from '@/components/site'
import { RegisterForm } from '@/components/account/RegisterForm'
import { TRIAL_DAYS } from '@/lib/access'
import { safeNextPath } from '@/lib/safe-next'

export const metadata: Metadata = { title: 'הרשמה' }

type Search = Promise<{ next?: string | string[] }>
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null

export default async function RegisterPage({ searchParams }: { searchParams: Search }) {
  const params = await searchParams
  return (
    <PageShell
      width="narrow"
      eyebrow="הצטרפות"
      title="הרשמה"
      lead={`${TRIAL_DAYS} ימי ניסיון עם גישה לכל השיעורים — בלי פרטי תשלום.`}
    >
      <RegisterForm next={safeNextPath(first(params.next))} />
    </PageShell>
  )
}
