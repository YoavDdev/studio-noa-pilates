import { ButtonLink, Card, LockIcon } from '@/components/site'
import { BackLink } from './BackLink'

// TODO(noa): confirm — paywall copy
const COPY = {
  label: 'למנויות הספרייה',
  title: 'השיעור הזה מחכה לך במנוי',
  text: 'הצפייה בשיעורים פתוחה למנויות ולמי שנמצאת בתקופת הניסיון. בחרי מסלול, ותוכלי להמשיך לתרגל מכאן — בקצב שלך.',
  cta: 'למסלולי המנוי',
  expiredLabel: 'תקופת הניסיון הסתיימה',
  expiredTitle: 'תקופת הניסיון שלך הסתיימה',
  expiredText: 'שבוע הניסיון נגמר, ולא חויבת בדבר. כדי להמשיך לצפות בשיעורים בחרי מסלול — ותוכלי להמשיך לתרגל מכאן, בקצב שלך.',
}

/**
 * Shown on a lesson page instead of the player when the viewer has no active
 * access. Deliberately generic: nothing about the specific video is rendered.
 */
export function Paywall({ backHref, backLabel, trialExpired = false }: { backHref: string; backLabel: string; trialExpired?: boolean }) {
  return (
    <Card tone="ink" pad="lg" className="lib-paywall" as="section" labelledBy="paywall-title">
      <span className="lib-paywall-icon" aria-hidden="true">
        <LockIcon size={20} />
      </span>
      <p className="type-label">{trialExpired ? COPY.expiredLabel : COPY.label}</p>
      <h2 id="paywall-title" className="type-h2">
        {trialExpired ? COPY.expiredTitle : COPY.title}
      </h2>
      <p className="lib-paywall-text">{trialExpired ? COPY.expiredText : COPY.text}</p>
      <div className="lib-paywall-actions">
        <ButtonLink href="/packages" tone="dark" arrow>
          {COPY.cta}
        </ButtonLink>
        <BackLink href={backHref} dark>
          {backLabel}
        </BackLink>
      </div>
    </Card>
  )
}
