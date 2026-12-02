import type { Metadata } from 'next'
import { PageShell } from '@/components/site'
import { ForgotPasswordForm } from '@/components/account/ForgotPasswordForm'

export const metadata: Metadata = { title: 'שכחת סיסמה' }

export default function ForgotPasswordPage() {
  return (
    <PageShell width="narrow" eyebrow="האזור האישי" title="שכחת סיסמה?" lead="קורה. נשלח לך קישור לבחירת סיסמה חדשה.">
      <ForgotPasswordForm />
    </PageShell>
  )
}
