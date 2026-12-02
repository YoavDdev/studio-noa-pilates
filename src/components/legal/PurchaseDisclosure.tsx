import Link from 'next/link'
import { LEGAL, PRICES } from '@/config/site'
import './legal.css'

/*
 * Pre-purchase disclosure, shown right above the PayPal buttons on /packages:
 * what is being bought, that it renews automatically, the price per period,
 * how to cancel, and the terms. Prices come from src/config/site.ts.
 */

const PERIOD = {
  monthly: { each: 'בכל חודש', name: 'מנוי חודשי' },
  yearly: { each: 'בכל שנה', name: 'מנוי שנתי' },
} as const

export function PurchaseDisclosure({ plan }: { plan: 'monthly' | 'yearly' }) {
  const vat = LEGAL.pricesIncludeVat === true ? 'כולל מע״מ' : 'מחיר סופי, כולל מע״מ ככל שחל'
  return (
    <p className="legal-disclosure">
      <strong>
        {PERIOD[plan].name} בחידוש אוטומטי: <span dir="ltr">₪{PRICES[plan]}</span> {PERIOD[plan].each}
      </strong>{' '}
      ({vat}), בחיוב מראש דרך PayPal, עד שתבטלי. אפשר לבטל בכל עת ב<Link href="/profile">אזור האישי</Link> או ב
      <Link href="/cancel">עמוד ביטול המנוי</Link>. בלחיצה על כפתור התשלום את מאשרת את <Link href="/terms">התקנון</Link>,
      לרבות <Link href="/terms#cancel">תנאי הביטול וההחזר</Link>.
    </p>
  )
}
