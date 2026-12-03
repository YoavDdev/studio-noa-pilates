import Link from 'next/link'
import { LEGAL, PRICES } from '@/config/site'
import './legal.css'

/*
 * Pre-purchase disclosure, shown right above the PayPal buttons on /packages:
 * what is being bought, whether it renews (monthly) or not (yearly), the price,
 * how to cancel, the terms, and who the seller is. Prices come from src/config/site.ts.
 */

export function PurchaseDisclosure({ plan }: { plan: 'monthly' | 'yearly' }) {
  const vat = LEGAL.pricesIncludeVat === true ? 'כולל מע״מ' : 'מחיר סופי, כולל מע״מ ככל שחל'
  const seller = [
    LEGAL.businessName,
    LEGAL.businessId ? `${LEGAL.businessType ?? 'מספר עוסק'} ${LEGAL.businessId}` : null,
    LEGAL.address,
    LEGAL.phone,
    LEGAL.email,
  ].filter(Boolean)
  return (
    <p className="legal-disclosure">
      {plan === 'yearly' ? (
        <>
          <strong>
            מנוי שנתי: <span dir="ltr">₪{PRICES.yearly}</span> בתשלום אחד, לשנה אחת
          </strong>{' '}
          ({vat}), דרך PayPal. <strong>המנוי אינו מתחדש אוטומטית</strong>: בסוף השנה הוא מסתיים ולא יבוצע חיוב נוסף.
          <strong>אין החזר כספי על ביטול באמצע השנה</strong>, גם לא יחסי; הגישה נשארת עד סוף השנה.
        </>
      ) : (
        <>
          <strong>
            מנוי חודשי בחידוש אוטומטי: <span dir="ltr">₪{PRICES.monthly}</span> בכל חודש
          </strong>{' '}
          ({vat}), בחיוב מראש דרך PayPal, עד שתבטלי. אפשר לבטל בכל עת ב<Link href="/profile">אזור האישי</Link> או ב
          <Link href="/cancel">עמוד ביטול המנוי</Link>. ביטול עוצר את החיובים הבאים; <strong>אין החזר על חודש שכבר
          שולם</strong>, והגישה נשארת עד סופו.
        </>
      )}{' '}
      בלחיצה על כפתור התשלום את מאשרת את <Link href="/terms">התקנון</Link>, לרבות{' '}
      <Link href="/terms#cancel">תנאי הביטול וההחזר</Link>. הגישה לשיעורים נפתחת מיד עם אישור התשלום, ואפשר לבטל את העסקה
      בתוך 14 ימים מהרכישה ולקבל החזר, בניכוי החלק היחסי של הימים שבהם המנוי היה פעיל.
      {/* Seller identity before the sale (Consumer Protection Law s.14C(a)); unknown values are left out. */}
      <span className="legal-disclosure-seller">
        המוכרת: <bdi>{seller.join(' · ')}</bdi>
      </span>
    </p>
  )
}
