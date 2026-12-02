import type { Metadata } from 'next'
import { PageShell } from '@/components/site'
import { ResetPasswordForm } from '@/components/account/ResetPasswordForm'

export const metadata: Metadata = { title: 'סיסמה חדשה', robots: { index: false } }

type Search = Promise<{ token_hash?: string | string[]; type?: string | string[] }>
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null

export default async function ResetPasswordPage({ searchParams }: { searchParams: Search }) {
  const params = await searchParams
  const tokenHash = first(params.type) === 'recovery' ? first(params.token_hash) : null
  return (
    <PageShell width="narrow" eyebrow="האזור האישי" title="סיסמה חדשה" lead="בחרי סיסמה חדשה לחשבון שלך.">
      <ResetPasswordForm tokenHash={tokenHash} />
    </PageShell>
  )
}
