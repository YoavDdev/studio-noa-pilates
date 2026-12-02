import Link from 'next/link'
import { Children, Fragment, isValidElement, type ReactElement, type ReactNode } from 'react'
import { PageShell } from '@/components/site'
import { CONTACT, LEGAL, LEGAL_VERSION } from '@/config/site'
import './legal.css'

/*
 * Shared frame for the long legal documents: page title, "last updated" line,
 * plain-language summary box, table of contents with anchors, numbered
 * sections and clauses (1, 1.1, 1.2 …), related-documents footer.
 * Numbers are real text (not CSS counters) so they survive copy/paste, print
 * and screen readers, and a clause can be cited ("סעיף 5.3").
 */

/** Shown wherever a business detail in `LEGAL` is still null. */
export const PENDING = 'פרטים יעודכנו'

const HEBREW_MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר']

/** '2026-12-02' → '2 בדצמבר 2026' */
export function formatLegalDate(iso: string = LEGAL_VERSION): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ב${HEBREW_MONTHS[m - 1]} ${y}`
}

/** The contact address for legal matters (falls back to the public contact address). */
export const LEGAL_EMAIL = LEGAL.email ?? CONTACT.email

/** E-mail link, or the "details will be updated" text while the address is unknown. */
export function LegalEmail({ address = LEGAL_EMAIL }: { address?: string | null }) {
  if (!address) return <span>{PENDING}</span>
  return (
    <a href={`mailto:${address}`} dir="ltr">
      {address}
    </a>
  )
}

/** One numbered clause. Use inside a section's `clauses` fragment. */
export function C({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="legal-clause">
      {title && <h3>{title}</h3>}
      {children}
    </div>
  )
}

export function Callout({ tone, title, children }: { tone?: 'stop'; title?: string; children: ReactNode }) {
  return (
    <div className="legal-callout" data-tone={tone}>
      {title && <strong>{title}</strong>}
      {children}
    </div>
  )
}

export type LegalSection = {
  /** Anchor id (latin, stable — other pages link to it) */
  id: string
  title: string
  /** A fragment whose direct children are the clauses: <><C>…</C><C>…</C></> */
  clauses: ReactNode
}

function clauseList(node: ReactNode): ReactNode[] {
  if (isValidElement(node) && node.type === Fragment) {
    return Children.toArray((node as ReactElement<{ children?: ReactNode }>).props.children)
  }
  return Children.toArray(node)
}

const DOCS = [
  { href: '/terms', label: 'תקנון ותנאי שימוש' },
  { href: '/privacy', label: 'מדיניות פרטיות' },
  { href: '/health', label: 'הצהרת בריאות' },
  { href: '/accessibility', label: 'הצהרת נגישות' },
  { href: '/cancel', label: 'ביטול מנוי' },
]

export function LegalDoc({
  path,
  title,
  lead,
  summaryTitle = 'בקצרה',
  summary,
  sections,
}: {
  /** This page's own path — left out of the related-documents list */
  path: string
  title: string
  lead?: ReactNode
  summaryTitle?: string
  /** Plain-language summary shown in a box above the table of contents */
  summary?: ReactNode
  sections: LegalSection[]
}) {
  return (
    <PageShell width="narrow" eyebrow="מסמכים" title={title} lead={lead}>
      <article className="legal-doc">
        <p className="legal-updated">
          עודכן לאחרונה: <time dateTime={LEGAL_VERSION}>{formatLegalDate()}</time>
        </p>

        {summary && (
          <section className="legal-summary" aria-labelledby="legal-summary-title">
            <h2 id="legal-summary-title">{summaryTitle}</h2>
            {summary}
          </section>
        )}

        <nav className="legal-toc" aria-labelledby="legal-toc-title">
          <h2 id="legal-toc-title" className="type-label">
            תוכן העניינים
          </h2>
          <ol>
            {sections.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`}>
                  <span className="legal-num" aria-hidden="true">
                    {i + 1}.
                  </span>
                  <span>{s.title}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {sections.map((s, i) => (
          <section key={s.id} id={s.id} className="legal-section" aria-labelledby={`${s.id}-title`}>
            <h2 id={`${s.id}-title`}>
              <span className="legal-num">{i + 1}.</span>
              <span>{s.title}</span>
            </h2>
            <ol className="legal-clauses">
              {clauseList(s.clauses).map((clause, j) => (
                <li key={j}>
                  <span className="legal-num">
                    {i + 1}.{j + 1}
                  </span>
                  {clause}
                </li>
              ))}
            </ol>
          </section>
        ))}

        <footer className="legal-foot legal-noprint">
          <nav className="legal-related" aria-label="מסמכים נוספים">
            {DOCS.filter((d) => d.href !== path).map((d) => (
              <Link key={d.href} href={d.href}>
                {d.label}
              </Link>
            ))}
          </nav>
        </footer>
      </article>
    </PageShell>
  )
}

/** Who stands behind the site — rendered in every document. Null values show "פרטים יעודכנו". */
export function BusinessDetails() {
  const rows: { label: string; value: string | null; ltr?: boolean; href?: string }[] = [
    { label: 'שם העסק', value: LEGAL.businessName },
    { label: 'סוג העוסק', value: LEGAL.businessType },
    { label: 'מספר עוסק / ח.פ', value: LEGAL.businessId, ltr: true },
    { label: 'כתובת', value: LEGAL.address },
    { label: 'טלפון', value: LEGAL.phone, ltr: true, href: LEGAL.phone ? `tel:${LEGAL.phone.replace(/[^\d+]/g, '')}` : undefined },
    { label: 'דואר אלקטרוני', value: LEGAL_EMAIL, ltr: true, href: LEGAL_EMAIL ? `mailto:${LEGAL_EMAIL}` : undefined },
  ]
  return (
    <dl className="legal-details">
      {rows.map((r) => (
        <div key={r.label}>
          <dt>{r.label}</dt>
          {r.value ? (
            <dd>
              {r.href ? (
                <a href={r.href} dir={r.ltr ? 'ltr' : undefined}>
                  {r.value}
                </a>
              ) : (
                <span dir={r.ltr ? 'ltr' : undefined}>{r.value}</span>
              )}
            </dd>
          ) : (
            <dd data-pending>{PENDING}</dd>
          )}
        </div>
      ))}
    </dl>
  )
}
