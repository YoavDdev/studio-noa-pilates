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

/** Subscription prices in ₪. Display only — billing lives in /packages. */
export const PRICES = {
  monthly: 99,
  yearly: 990,
} as const

/**
 * Contact details.
 * TODO(noa): the real values are not known yet. While a value is `null` the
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
  email: null, // TODO(noa): public contact e-mail
  whatsapp: null, // TODO(noa): WhatsApp number
  instagram: null, // TODO(noa): Instagram profile URL
}
