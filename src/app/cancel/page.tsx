import type { Metadata } from 'next'
import Link from 'next/link'
import { ButtonLink, PageShell } from '@/components/site'
import { CancelRequestForm } from '@/components/legal/CancelRequestForm'
import { BusinessDetails, LegalEmail, formatLegalDate } from '@/components/legal/LegalDoc'
import { LEGAL_VERSION } from '@/config/site'
import '@/components/legal/legal.css'

/*
 * Public "cancel subscription" page, linked from the footer of every page
 * (Consumer Protection Law s.14ט: a deal that can be made online must be
 * cancellable online, via a dedicated, visible link). Signed-in users are sent
 * to the existing cancel flow on /profile; everyone else can send a request
 * without signing in. NOT reviewed by a lawyer.
 */

export const metadata: Metadata = {
  title: 'ביטול מנוי',
  description: 'כל הדרכים לבטל מנוי לספריית השיעורים של נועה גורלניק — באזור האישי, בטופס, באימייל או בטלפון.',
}

export default function CancelPage() {
  return (
    <PageShell
      width="narrow"
      eyebrow="מנוי"
      title="ביטול מנוי"
      lead="אפשר לבטל בכל עת, בלי לנמק ובלי דמי ביטול. בחרי בדרך שנוחה לך."
    >
      <div className="legal-doc">
        <p className="legal-updated">
          עודכן לאחרונה: <time dateTime={LEGAL_VERSION}>{formatLegalDate()}</time>
        </p>

        <div className="legal-ways">
          <section className="legal-way" aria-labelledby="cancel-profile">
            <h2 id="cancel-profile">יש לך גישה לחשבון</h2>
            <p>
              במנוי חודשי, הדרך המהירה: באזור האישי, תחת פרטי המנוי, לוחצים על ״ביטול המנוי״. הביטול נכנס לתוקף מיד —
              החידוש האוטומטי נעצר, והגישה לשיעורים נשארת עד סוף התקופה ששולמה. מנוי שנתי אינו מתחדש ואין בו חיובים
              נוספים: הוא מסתיים מעצמו בסוף השנה, ואין צורך לבטל אותו.
            </p>
            <ButtonLink href="/profile" arrow>
              לביטול באזור האישי
            </ButtonLink>
          </section>

          <section className="legal-way" aria-labelledby="cancel-form">
            <h2 id="cancel-form">בלי להתחבר</h2>
            <p>
              לא מצליחה להיכנס לחשבון, או מעדיפה שנטפל בזה בשבילך? מלאי את הטופס. נבטל את המנוי בתוך 3 ימי עסקים ונשלח לך
              אישור באימייל.
            </p>
            <CancelRequestForm />
          </section>

          <section className="legal-way" aria-labelledby="cancel-other">
            <h2 id="cancel-other">דרכים נוספות</h2>
            <ul>
              <li>
                <strong>באימייל:</strong> <LegalEmail /> — צייני שם מלא ואת כתובת האימייל של החשבון.
              </li>
              <li>
                <strong>בטלפון או בדואר רשום:</strong> לפי הפרטים שלמטה.
              </li>
              <li>
                <strong>ב-PayPal (מנוי חודשי):</strong> בחשבון ה-PayPal שלך, תחת הגדרות ← תשלומים ← תשלומים אוטומטיים.
              </li>
            </ul>
            <BusinessDetails />
          </section>

          <section className="legal-way" aria-labelledby="cancel-after">
            <h2 id="cancel-after">מה קורה אחרי הביטול</h2>
            <ul>
              <li>לא יהיו חיובים נוספים.</li>
              <li>הגישה שלך נשארת פתוחה עד סוף התקופה שכבר שולמה.</li>
              <li>
                <strong>אין החזר כספי על תקופה שכבר שולמה</strong>, גם לא יחסי — במנוי חודשי ובמנוי שנתי. היוצא מן הכלל:
                ביטול בתוך 14 ימים מההצטרפות.
              </li>
              <li>החשבון וההתקדמות שלך נשמרים, ואפשר לחזור בכל עת.</li>
            </ul>
            <p>
              הפירוט המלא, כולל ביטול בתוך 14 ימים מההצטרפות, נמצא ב<Link href="/terms#cancel">תקנון</Link>.
            </p>
          </section>
        </div>
      </div>
    </PageShell>
  )
}
