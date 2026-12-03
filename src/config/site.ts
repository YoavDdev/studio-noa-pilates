/**
 * Site-wide constants: name, prices, contact details.
 * Edit here — the header, footer, homepage and metadata all read from this file.
 */

export const SITE = {
  name: 'נועה גורלניק',
  tagline: 'תנועה ונשימה',
  title: 'נועה גורלניק — תנועה ונשימה',
  description:
    'ספריית שיעורי וידאו אונליין עם נועה גורלניק: פילאטיס, פלייסטיק, כוח, גמישות ונשימה. מנוי חודשי או שנתי.',
  /** Latin strap line in the footer */
  strap: 'Contrology · Flystick · Movement · Breath',
} as const

/**
 * Logo slot. Her logo files are in public/img/brand/ (see the README there). To show an image
 * instead of the drawn mark + name, set the paths here,
 * e.g. logo: '/img/brand/logo.svg'. SVG (or a transparent PNG at least 400px wide), horizontal.
 * `logoOnDark` is the light version for the footer and dark sections; when null, `logo` is used there too.
 * While `logo` is null the header and footer show her logo mark redrawn as vectors (Mark in
 * src/components/site/icons.tsx) + the name in type.
 */
export const BRAND: { logo: string | null; logoOnDark: string | null; ringWords: readonly string[] } = {
  logo: null,
  logoOnDark: null,
  /**
   * Words on the logo ring around the hero photo. Noa's logo file reads "Noa Pilates Studio";
   * the site carries her own name, so the ring does too. To use the original wording:
   * ['Noa', 'Pilates', 'Studio'].
   */
  ringWords: ['Noa', 'Guralnik', '·', 'Movement', '&', 'Breath'],
}

/**
 * Public origin of the site, no trailing slash. Used for canonical / Open Graph URLs,
 * robots.txt, the sitemap and the links inside e-mails. Set NEXT_PUBLIC_SITE_URL in production.
 */
const rawSiteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.noaguralnik.co.il').replace(/\/+$/, '')
/**
 * The site answers on www (the bare domain redirects there), so every canonical link, the sitemap
 * and the sharing tags must say www too — otherwise search engines are sent through a redirect.
 */
export const SITE_URL = rawSiteUrl.replace(/^https?:\/\/noaguralnik\.co\.il$/i, 'https://www.noaguralnik.co.il')

/**
 * Search: how people look for her. `nameEn` and `alsoKnownAs` go into the structured data
 * (schema.org Person.alternateName) and the page title — spelling variants included, so a search
 * for a near-miss of the name still resolves to this site. They are never shown as page text.
 */
export const SEO = {
  nameEn: 'Noa Guralnik',
  title: 'נועה גורלניק | פילאטיס ופלייסטיק אונליין · Noa Guralnik',
  alsoKnownAs: [
    'Noa Guralnik',
    'נועה גורלניק פילאטיס',
    'נועה גורלניק פלייסטיק',
    'סטודיו נועה פילאטיס',
    'Studio Noa Pilates',
    'Noa Pilates Studio',
    'נעה גורלניק',
    'נועה גורליניק',
    'נועה גורלניק תנועה ונשימה',
    'Noa Guralnick',
    'Noa Gurelnik',
    'Noa Goralnik',
  ],
  /** What she teaches — the same list the site shows. */
  topics: ['פילאטיס', 'קונטרולוגיה', 'פלייסטיק', 'תנועה', 'נשימה', 'כוח', 'גמישות', 'Pilates', 'Flystick'],
} as const

/**
 * Her brand name and logo. The physical studio (and its Lee booking page) closed in 2026-12, so no
 * address is published. Face-to-face lessons (private and group) are arranged with her directly,
 * by WhatsApp or phone — see the homepage section #studio.
 */
export const STUDIO = {
  /** As in her logo */
  name: 'Noa Pilates Studio',
  logo: '/img/brand/logo-square-512.png',
} as const

/**
 * Subscription prices in ₪, VAT included. Display only — billing lives in /packages, and the
 * PayPal plans must be created with exactly these amounts (the go-live checklist compares them).
 * Set by the owner 2026-12-03 (was 69 / 690 at launch): yearly = 10 months.
 */
export const PRICES = {
  monthly: 99,
  yearly: 990,
} as const

/**
 * Contact details.
 * While a value is `null` the
 * footer simply does not render that link — nothing fake is shown to visitors.
 * (The old footer had the placeholders noa@studio-noa.com / wa.me/972500000000 /
 * instagram.com, which were never real.)
 */
export const CONTACT: {
  email: string | null
  /** International format, digits only, e.g. '972501234567' → https://wa.me/972501234567 */
  whatsapp: string | null
  /** Full profile URL, e.g. 'https://www.instagram.com/…' */
  instagram: string | null
} = {
  email: 'guralnikn@gmail.com',
  whatsapp: '972547388184', // the studio's number (054-7388184)
  instagram: 'https://www.instagram.com/studio_noa_movment/',
}

/**
 * Legal / trust layer — read by /terms, /privacy, /health, /accessibility, /cancel,
 * the registration consent and the pre-purchase disclosure.
 *
 * LEGAL_VERSION is the "last updated" date of the four documents (ISO, yyyy-mm-dd).
 * Bump it whenever the wording of any of them changes in substance: it is shown on
 * every document and stored with each new account as `terms_version`.
 *
 * NOTE: the documents were written in good faith from Israeli law and common
 * practice. They have NOT been reviewed by a lawyer.
 */
export const LEGAL_VERSION = '2026-12-02'

/**
 * Business identity shown in the legal documents. While a value is `null` the
 * pages render "פרטים יעודכנו" instead — nothing fake is shown.
 * The Consumer Protection Law (s.14ג) expects name, ID number and address to be
 * disclosed in a distance sale, so these should be filled before selling.
 */
export const LEGAL: {
  /** Trading / legal name of the seller as it appears on invoices */
  businessName: string | null
  /** ח.פ / ע.מ / עוסק פטור number */
  businessId: string | null
  /** 'עוסק מורשה' | 'עוסק פטור' | 'חברה בע״מ' … */
  businessType: string | null
  /** Postal address (also the address for cancellation by registered mail) */
  address: string | null
  /** Phone for service, cancellation and accessibility requests, as displayed, e.g. '050-1234567' */
  phone: string | null
  /** Address customers write to — service, cancellation, privacy requests */
  email: string | null
  /** Who handles accessibility requests (a formal coordinator is only mandatory from 25 employees) */
  accessibilityContactName: string | null
  accessibilityEmail: string | null
  /** Whether displayed prices include VAT. null = unknown → the text says "כולל מע״מ, ככל שהוא חל" */
  pricesIncludeVat: boolean | null
} = {
  // From her עוסק מורשה certificate (tax authority, registered 30/10/2022): registered name
  // "אברמן נועה", trade name "נועה גורלניק פלאטיס". Address: her current one, given by the owner
  // 2026-12-03 (the certificate still shows the previous address, דבורה בארון 3).
  businessName: 'נועה גורלניק פלאטיס (אברמן נועה)',
  businessId: '203036447',
  businessType: 'עוסק מורשה',
  address: 'ההזנק 5, ראשון לציון',
  phone: '054-7388184', // the studio's public number
  email: 'guralnikn@gmail.com',
  accessibilityContactName: 'נועה גורלניק',
  accessibilityEmail: 'guralnikn@gmail.com',
  pricesIncludeVat: true, // confirmed by the owner 2026-12-02: the prices include VAT
}
