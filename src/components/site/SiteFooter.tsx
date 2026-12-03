import Link from 'next/link'
import { BRAND, CONTACT, LEGAL, SEO, SITE, STUDIO } from '@/config/site'
import { FooterAccountLinks } from './FooterAccountLinks'
import { Brand } from './icons'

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
    { href: STUDIO.bookingUrl, label: 'שיעורים בסטודיו', ltr: false },
  ].filter((c): c is { href: string; label: string; ltr: boolean } => !!c)

  const cancelEmail = LEGAL.email ?? CONTACT.email

  return (
    <footer className="ng-footer">
      <div className="ng-wrap ng-footer-in">
        <div className="ng-footer-brand">
          <Link href="/" className="ng-wordmark ng-wordmark--dark">
            <Brand name={SITE.name} logo={BRAND.logo} logoOnDark={BRAND.logoOnDark} dark />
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
                    {c.href.startsWith('http') && <span className="sr-only"> (נפתח בלשונית חדשה)</span>}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </nav>
      </div>
      {/* The dedicated cancellation link with the ways to cancel next to it, on every page incl. the homepage
          (Consumer Protection Law s.14I(b), (e)(2)). Details that are not known yet are left out. */}
      <div className="ng-wrap ng-footer-cancel">
        <p>
          <Link href="/cancel">ביטול עסקה / ביטול מנוי</Link>
          <span>
            אפשר לבטל בכל עת: בטופס המקוון
            {cancelEmail && (
              <>
                , באימייל <a href={`mailto:${cancelEmail}`} dir="ltr">{cancelEmail}</a>
              </>
            )}
            {LEGAL.phone && (
              <>
                , בטלפון <a href={`tel:${LEGAL.phone.replace(/[^\d+]/g, '')}`} dir="ltr">{LEGAL.phone}</a>
              </>
            )}
            {LEGAL.address && <>, או בדואר רשום אל {LEGAL.address}</>}. בהודעת הביטול מציינים שם מלא ואת כתובת האימייל של
            החשבון.
          </span>
        </p>
      </div>
      <div className="ng-wrap ng-footer-base">
        <p>
          © <span dir="ltr">{new Date().getFullYear()}</span> {SITE.name}{' '}
          <span dir="ltr" lang="en">
            ({SEO.nameEn})
          </span>
          . כל הזכויות שמורות.
        </p>
        <p dir="ltr" lang="en">
          {SITE.strap}
        </p>
      </div>
    </footer>
  )
}
