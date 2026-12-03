import type { Metadata } from 'next'
import { PageShell } from '@/components/site'
import { Plans, type CheckoutConfig } from '@/components/account/Plans'
import { PRICES } from '@/config/site'
import { PRICING } from '@/content/home'
import { TRIAL_DAYS } from '@/lib/access'
import { getCurrentUserProfile, resolveAccess } from '@/lib/auth-helpers'
import { isPayPalCheckoutConfigured } from '@/lib/paypal'
import '@/components/account/account.css'

export const metadata: Metadata = {
  title: 'מנויים ומחירים — פילאטיס ופלייסטיק אונליין',
  description: `מנוי לספריית השיעורים של נועה גורלניק: ₪${PRICES.monthly} לחודש או ₪${PRICES.yearly} לשנה, אחרי ${TRIAL_DAYS} ימי ניסיון חינם. פילאטיס, פלייסטיק, כוח, גמישות ונשימה — בכל זמן ומכל מקום.`,
}

export const dynamic = 'force-dynamic'

/** Public ids only — the secret never leaves the server. Null = checkout not configured yet. */
function checkoutConfig(): CheckoutConfig {
  if (!isPayPalCheckoutConfigured()) return null
  return {
    clientId: process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID!,
    plans: {
      monthly: process.env.NEXT_PUBLIC_PAYPAL_PLAN_ID_MONTHLY!,
      yearly: process.env.NEXT_PUBLIC_PAYPAL_PLAN_ID_YEARLY!,
    },
  }
}

export default async function PackagesPage() {
  const profile = await getCurrentUserProfile()

  return (
    <PageShell width="content" eyebrow={PRICING.label} titleLines={PRICING.titleLines} lead={PRICING.lead}>
      <Plans userId={profile?.id ?? null} access={resolveAccess(profile)} checkout={checkoutConfig()} />

      <dl className="acct-terms">
        <div>
          <dt>ביטול בכל עת</dt>
          <dd>מנוי חודשי מבטלים בלחיצה באזור האישי: החיובים הבאים נעצרים, והגישה נשארת עד סוף החודש ששולם. מנוי שנתי מסתיים מעצמו בסוף השנה. אין החזר כספי על תקופה ששולמה, מלבד ביטול בתוך 14 ימים מהרכישה.</dd>
        </div>
        <div>
          <dt>חידוש</dt>
          <dd>המנוי החודשי מתחדש מעצמו בכל חודש, עד שמבטלים. המנוי השנתי הוא לשנה אחת ואינו מתחדש אוטומטית.</dd>
        </div>
        <div>
          <dt>תשלום מאובטח</dt>
          <dd>התשלום מתבצע ב-PayPal. פרטי אמצעי התשלום שלך לא נשמרים באתר.</dd>
        </div>
      </dl>
    </PageShell>
  )
}
