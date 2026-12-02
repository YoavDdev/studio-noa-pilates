import Link from 'next/link'
import { CONTACT, SITE } from '@/config/site'
import { FooterAccountLinks } from './FooterAccountLinks'
import { Mark } from './icons'

const COLUMNS: { title: string; links: { href: string; label: string }[] | null }[] = [
  {
    title: 'הסטודיו',
    links: [
      { href: '/videos', label: 'שיעורים' },
      { href: '/#method', label: 'השיטה' },
      { href: '/packages', label: 'מנויים' },
    ],
  },
  // The account column depends on the session — see FooterAccountLinks.
  { title: 'חשבון', links: null },
  {
    title: 'מידע',
    links: [
      { href: '/terms', label: 'תקנון' },
      { href: '/privacy', label: 'פרטיות' },
      { href: '/health', label: 'הצהרת בריאות' },
      { href: '/accessibility', label: 'נגישות' },
      { href: '/cancel', label: 'ביטול מנוי' },
    ],
  },
]

/** Site footer (ink). Contact links come from src/config/site.ts and only render once real values exist. */
export function SiteFooter() {
  const contact = [
    CONTACT.email && { href: `mailto:${CONTACT.email}`, label: CONTACT.email, ltr: true },
    CONTACT.whatsapp && { href: `https://wa.me/${CONTACT.whatsapp}`, label: 'וואטסאפ', ltr: false },
    CONTACT.instagram && { href: CONTACT.instagram, label: 'אינסטגרם', ltr: false },
  ].filter((c): c is { href: string; label: string; ltr: boolean } => !!c)

  return (
    <footer className="ng-footer">
      <div className="ng-wrap ng-footer-in">
        <div className="ng-footer-brand">
          <Link href="/" className="ng-wordmark ng-wordmark--dark">
            <Mark />
            <span>{SITE.name}</span>
          </Link>
          <p>תנועה, נשימה ותודעה. ספריית שיעורים אונליין, לתרגול בכל מקום.</p>
        </div>
        <nav className="ng-footer-nav" aria-label="קישורי תחתית">
          {COLUMNS.map((col) => (
            <ul key={col.title}>
              <li className="type-label">{col.title}</li>
              {col.links ? (
                col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href}>{l.label}</Link>
                  </li>
                ))
              ) : (
                <FooterAccountLinks />
              )}
            </ul>
          ))}
          {contact.length > 0 && (
            <ul>
              <li className="type-label">קשר</li>
              {contact.map((c) => (
                <li key={c.href}>
                  <a
                    href={c.href}
                    dir={c.ltr ? 'ltr' : undefined}
                    {...(c.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  >
                    {c.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </nav>
      </div>
      <p className="ng-footer-giant" aria-hidden="true">
        <span>{SITE.name}</span>
      </p>
      <span className="ng-stick ng-footer-stick" aria-hidden="true" />
      <div className="ng-wrap ng-footer-base">
        <p>
          © <span dir="ltr">{new Date().getFullYear()}</span> {SITE.name}. כל הזכויות שמורות.
        </p>
        <p dir="ltr" lang="en">
          {SITE.strap}
        </p>
      </div>
    </footer>
  )
}
