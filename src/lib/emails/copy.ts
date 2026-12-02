/**
 * ALL e-mail wording lives in this file — one function per template.
 * Voice: Noa, first person, warm, feminine singular ("את", "בחרי", "שמחה שהצטרפת").
 * Lines marked `// TODO(noa): confirm` are waiting for Noa's approval of the wording.
 *
 * Prices are read from src/config/site.ts — never typed here.
 */
import { LEGAL, PRICES, SITE } from '@/config/site'
import { TRIAL_DAYS, formatHebrewDate } from '@/lib/access'
import { SITE_URL, escapeHtml, link, ltr, shekel, strong, type EmailContent } from './layout'

export type PlanKey = 'monthly' | 'yearly'

/** Lifecycle templates an admin may also send by hand from the customer page. */
export const CUSTOMER_TEMPLATES = [
  'welcome',
  'trial_ending_5d',
  'trial_ending_1d',
  'trial_ended',
  'subscription_confirmed',
  'payment_failed',
  'yearly_renewal_reminder',
  'subscription_cancelled',
  'subscription_ended',
  'manual_access_granted',
] as const

export type CustomerTemplate = (typeof CUSTOMER_TEMPLATES)[number]
export type EmailTemplate = CustomerTemplate | 'broadcast' | 'custom' | 'contact' | 'cancel_request' | 'admin_notice'

/** Hebrew names of the templates — the admin's e-mail log and "send e-mail" menu. */
export const TEMPLATE_LABEL: Record<EmailTemplate, string> = {
  welcome: 'ברוכה הבאה (תחילת ניסיון)',
  trial_ending_5d: 'הניסיון מסתיים בעוד 5 ימים',
  trial_ending_1d: 'הניסיון מסתיים מחר',
  trial_ended: 'הניסיון הסתיים',
  subscription_confirmed: 'אישור מנוי',
  payment_failed: 'תשלום נכשל',
  yearly_renewal_reminder: 'המנוי השנתי מסתיים בקרוב',
  subscription_cancelled: 'המנוי בוטל',
  subscription_ended: 'המנוי הסתיים',
  manual_access_granted: 'גישה במתנה',
  broadcast: 'ניוזלטר',
  custom: 'הודעה אישית',
  contact: 'טופס יצירת קשר',
  cancel_request: 'בקשת ביטול מנוי (מהטופס באתר)',
  admin_notice: 'עדכון למנהלת',
}

export type AdminNoticeKind = 'new_subscriber' | 'cancellation' | 'payment_failed'

export interface EmailData {
  /** Recipient's full name (only the first name is used in the greeting). */
  name?: string | null
  plan?: PlanKey | null
  /** Amount actually charged, when known (otherwise the plan price from the site config). */
  amount?: number | null
  /** ISO dates */
  nextBillingDate?: string | null
  accessUntil?: string | null
  trialEndsAt?: string | null
  /** broadcast / custom / contact */
  subject?: string
  body?: string
  unsubscribeUrl?: string | null
  /** contact form */
  fromName?: string
  fromEmail?: string
  /** admin notice */
  notice?: AdminNoticeKind
  customerName?: string | null
  customerEmail?: string | null
  customerUrl?: string | null
}

const PLAN_NAME: Record<PlanKey, string> = { monthly: 'מנוי חודשי', yearly: 'מנוי שנתי' }

/** "שלום נועה," — or a plain "שלום," when we have no name. */
function greeting(name: string | null | undefined): string {
  const first = (name ?? '').trim().split(/\s+/)[0]
  // An e-mail address is not a name.
  return first && !first.includes('@') ? `שלום ${escapeHtml(first)},` : 'שלום,'
}

const p = (html: string) => ({ type: 'p' as const, html })
const note = (html: string) => ({ type: 'note' as const, html })
const rule = { type: 'rule' as const }
const button = (label: string, path: string) => ({ type: 'button' as const, label, href: `${SITE_URL}${path}` })

const priceLine = () => `מנוי חודשי ${shekel(PRICES.monthly)} · מנוי שנתי ${shekel(PRICES.yearly)}`

/**
 * Marketing e-mail must be marked as such (Communications Law §30A): the word "פרסומת" opens
 * the subject. Applied to the newsletter only — service notices and receipts are not advertising.
 */
export const AD_PREFIX = 'פרסומת'
export function adSubject(subject: string): string {
  const clean = subject.trim()
  return clean.startsWith(AD_PREFIX) ? clean : `${AD_PREFIX}: ${clean}`
}

/** Who sent this and how to reach them — required in marketing mail and in the purchase confirmation. */
function senderLine(): string {
  const parts = [escapeHtml(LEGAL.businessName ?? SITE.name)]
  if (LEGAL.businessType && LEGAL.businessId) parts.push(`${escapeHtml(LEGAL.businessType)} ${ltr(LEGAL.businessId)}`)
  else if (LEGAL.businessId) parts.push(ltr(LEGAL.businessId))
  if (LEGAL.address) parts.push(escapeHtml(LEGAL.address))
  if (LEGAL.phone) parts.push(ltr(LEGAL.phone))
  if (LEGAL.email) parts.push(ltr(LEGAL.email))
  return parts.join(' · ')
}

/** The other ways to send a cancellation notice; channels whose details are not known yet are left out. */
function cancelWays(): string {
  const ways: string[] = []
  if (LEGAL.email) ways.push(`באימייל ${ltr(LEGAL.email)}`)
  if (LEGAL.phone) ways.push(`בטלפון ${ltr(LEGAL.phone)}`)
  if (LEGAL.address) ways.push(`בדואר רשום אל ${escapeHtml(LEGAL.address)}`)
  ways.push('או ישירות בחשבון ה־PayPal שלך')
  return `${ways.join(', ')}.`
}

/** The seller's details for a distance sale. Rows whose value is not known yet are simply left out. */
function sellerRows(): [string, string][] {
  const rows: [string, string][] = [['העסק', escapeHtml(LEGAL.businessName ?? SITE.name)]]
  if (LEGAL.businessId) rows.push([LEGAL.businessType ?? 'מספר עוסק', ltr(LEGAL.businessId)])
  if (LEGAL.address) rows.push(['כתובת', escapeHtml(LEGAL.address)])
  if (LEGAL.phone) rows.push(['טלפון', ltr(LEGAL.phone)])
  if (LEGAL.email) rows.push(['אימייל', ltr(LEGAL.email)])
  return rows
}
const subjectLine = (value: string | undefined, fallback: string) =>
  (value ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, 150) || fallback

export const EMAIL_COPY: Record<EmailTemplate, (d: EmailData) => EmailContent> = {
  // ── Trial ────────────────────────────────────────────────────────────
  welcome: (d) => ({
    subject: 'ברוכה הבאה — הספרייה פתוחה בפנייך', // TODO(noa): confirm
    preheader: `${TRIAL_DAYS} ימי ניסיון עם גישה מלאה לכל השיעורים.`,
    eyebrow: 'ברוכה הבאה',
    title: 'טוב שהצטרפת', // TODO(noa): confirm
    blocks: [
      p(greeting(d.name)),
      // TODO(noa): confirm
      p(
        `שמחה שאת כאן. לרשותך ${strong(`${TRIAL_DAYS} ימי ניסיון`)} עם גישה מלאה לכל השיעורים בספרייה — בזמן שלך, בקצב שלך, ובלי להשאיר פרטי תשלום.`,
      ),
      // TODO(noa): confirm
      p('אם את בהיריון, אחרי לידה או חוזרת לתנועה אחרי הפסקה — התחילי בעדינות, הקשיבי לגוף, ובחרי את השיעורים שמרגישים לך נכון היום.'),
      button('לספריית השיעורים', '/videos'),
      rule,
      note(`בתום תקופת הניסיון אפשר להמשיך עם ${priceLine()}. ביטול בכל עת.`),
    ],
  }),

  // The three trial notices are SERVICE notices: what happens to her access and how to continue.
  // They are deliberately informational (no offers, no urging) so they are not advertising.
  trial_ending_5d: (d) => {
    const ends = formatHebrewDate(d.trialEndsAt)
    return {
      subject: 'תקופת הניסיון שלך מסתיימת בקרוב', // TODO(noa): confirm
      preheader: 'מה קורה לגישה שלך בסיום הניסיון.',
      eyebrow: 'תקופת ניסיון',
      title: 'הניסיון שלך מתקרב לסיום', // TODO(noa): confirm
      blocks: [
        p(greeting(d.name)),
        // TODO(noa): confirm
        p(
          ends
            ? `רציתי לעדכן אותך שתקופת הניסיון שלך מסתיימת ב־${strong(ends)}. עד אז הגישה שלך לכל השיעורים נשארת פתוחה כרגיל.`
            : 'רציתי לעדכן אותך שתקופת הניסיון שלך מסתיימת בעוד כמה ימים. עד אז הגישה שלך לכל השיעורים נשארת פתוחה כרגיל.',
        ),
        // TODO(noa): confirm
        p('בסיום הניסיון הגישה לשיעורים נסגרת. לא יתבצע שום חיוב — לא השארת פרטי תשלום. אם תרצי להמשיך לתרגל, אפשר לפתוח מנוי בעמוד המסלולים.'),
        button('למסלולי המנוי', '/packages'),
      ],
    }
  },

  trial_ending_1d: (d) => ({
    subject: 'מחר מסתיימת תקופת הניסיון שלך', // TODO(noa): confirm
    preheader: 'מה קורה לגישה שלך מחר.',
    eyebrow: 'תקופת ניסיון',
    title: 'מחר מסתיים הניסיון', // TODO(noa): confirm
    blocks: [
      p(greeting(d.name)),
      // TODO(noa): confirm
      p('מחר מסתיימת תקופת הניסיון שלך, והגישה לשיעורים תיסגר. לא יתבצע שום חיוב. אם תרצי להמשיך בלי הפסקה, אפשר לפתוח מנוי בעמוד המסלולים.'),
      button('למסלולי המנוי', '/packages'),
    ],
  }),

  trial_ended: (d) => ({
    subject: 'תקופת הניסיון שלך הסתיימה', // TODO(noa): confirm
    preheader: 'הגישה לשיעורים נסגרה; החשבון שלך נשאר.',
    eyebrow: 'תקופת ניסיון',
    title: 'תקופת הניסיון הסתיימה',
    blocks: [
      p(greeting(d.name)),
      // TODO(noa): confirm
      p('תקופת הניסיון שלך הסתיימה והגישה לשיעורים נסגרה. לא חויבת בדבר, והחשבון שלך נשאר כמו שהוא. תודה שתרגלת איתי.'),
      p('אם תרצי לחזור לספרייה, אפשר לפתוח מנוי בכל רגע בעמוד המסלולים.'), // TODO(noa): confirm
      button('למסלולי המנוי', '/packages'),
    ],
  }),

  // ── Subscription ─────────────────────────────────────────────────────
  // Doubles as the written confirmation of a distance sale (Consumer Protection Law §14C(b)):
  // seller details, what was bought, price, billing period, renewal, how to cancel, the 14-day right.
  subscription_confirmed: (d) => {
    const plan: PlanKey = d.plan === 'yearly' ? 'yearly' : 'monthly'
    const amount = typeof d.amount === 'number' && d.amount > 0 ? d.amount : PRICES[plan]
    const next = formatHebrewDate(d.nextBillingDate)
    const vat = LEGAL.pricesIncludeVat === true ? ' (כולל מע״מ)' : LEGAL.pricesIncludeVat === false ? '' : ' (כולל מע״מ, ככל שהוא חל)'
    const rows: [string, string][] = [
      ['השירות', 'גישה מלאה לספריית שיעורי הווידאו באתר'],
      ['מסלול', PLAN_NAME[plan]],
      ['מחיר', `${shekel(amount)} ${plan === 'yearly' ? 'לשנה' : 'לחודש'}${vat}`],
      ['תקופה', plan === 'yearly' ? 'שנה אחת, בתשלום אחד. המנוי אינו מתחדש אוטומטית' : 'חודש, מתחדש אוטומטית עד לביטול'],
    ]
    if (next) rows.push([plan === 'yearly' ? 'המנוי בתוקף עד' : 'החידוש הבא', escapeHtml(next)])
    rows.push(['אמצעי תשלום', 'PayPal'])
    return {
      subject: 'אישור הצטרפות — המנוי שלך פעיל', // TODO(noa): confirm
      preheader: plan === 'yearly' ? 'פרטי העסקה, עד מתי המנוי בתוקף ואיך מבטלים.' : 'פרטי העסקה, מועד החידוש ואיך מבטלים.',
      eyebrow: 'אישור מנוי',
      title: 'המנוי שלך פעיל',
      blocks: [
        p(greeting(d.name)),
        p('תודה שהצטרפת. מעכשיו כל הספרייה פתוחה בפנייך — מתי שנוח לך. אלה פרטי העסקה, כדאי לשמור את המייל הזה:'), // TODO(noa): confirm
        { type: 'facts', rows },
        button('לספריית השיעורים', '/videos'),
        rule,
        // TODO(noa): confirm — legal wording, to be reviewed together with /terms
        p(
          plan === 'yearly'
            ? `${strong('בסוף השנה')} המנוי מסתיים מעצמו ולא יבוצע שום חיוב נוסף. אם תרצי להמשיך, תוכלי לפתוח מנוי חדש. ${strong('רוצה לסיים לפני כן?')} אפשר לבקש ביטול בכל רגע ב${link('טופס הביטול', `${SITE_URL}/cancel`)}, ולקבל החזר יחסי על התקופה שנותרה.`
            : `${strong('איך מבטלים?')} בכל רגע, ב${link('אזור האישי', `${SITE_URL}/profile`)} או ב${link('טופס הביטול', `${SITE_URL}/cancel`)}. אחרי ביטול לא יהיו חיובים נוספים, והגישה נשארת עד סוף התקופה ששולמה.`,
        ),
        // TODO(noa): confirm — legal wording
        p(
          `${strong('זכות ביטול בתוך 14 יום:')} לפי חוק הגנת הצרכן אפשר לבטל את העסקה בתוך 14 ימים מהיום שבו קיבלת את המייל הזה, ולקבל החזר בהתאם לתנאים שב${link('תקנון', `${SITE_URL}/terms`)}.`,
        ),
        // Ways to cancel and what the notice should say (Consumer Protection Law s.14I(d)), next to the seller details.
        p(`${strong('דרכים נוספות לביטול:')} ${cancelWays()} בהודעת ביטול מציינים שם מלא ואת כתובת האימייל של החשבון.`),
        { type: 'facts', rows: sellerRows() },
      ],
    }
  },

  payment_failed: (d) => ({
    subject: 'התשלום על המנוי לא עבר', // TODO(noa): confirm
    preheader: 'כמה צעדים קצרים כדי שהגישה שלך לא תיפסק.',
    eyebrow: 'תשלום',
    title: 'התשלום לא עבר', // TODO(noa): confirm
    blocks: [
      p(greeting(d.name)),
      // TODO(noa): confirm
      p('ניסינו לחדש את המנוי שלך, אבל החיוב ב־PayPal לא עבר. זה קורה — בדרך כלל בגלל כרטיס שפג תוקפו או מסגרת שהתמלאה.'),
      p(`${strong('מה עושים?')} נכנסים לחשבון ה־PayPal שלך, מעדכנים את אמצעי התשלום, ו־PayPal ינסה לחייב שוב בימים הקרובים.`), // TODO(noa): confirm
      { type: 'button', label: 'לחשבון ה־PayPal שלי', href: 'https://www.paypal.com/myaccount/autopay/' },
      rule,
      // TODO(noa): confirm
      note(
        `אם החיוב לא יצליח גם בניסיונות הבאים, PayPal ישהה את המנוי והגישה לשיעורים תיסגר עד שהתשלום יוסדר. את מצב המנוי אפשר לראות ב${link('אזור האישי', `${SITE_URL}/profile`)}. צריכה עזרה? פשוט השיבי למייל הזה.`,
      ),
    ],
  }),

  // The yearly plan does not renew. This is the notice that its term is about to end (and that nothing
  // will be charged) — informational, like the trial notices.
  yearly_renewal_reminder: (d) => {
    const ends = formatHebrewDate(d.nextBillingDate)
    return {
      subject: 'המנוי השנתי שלך מסתיים בקרוב', // TODO(noa): confirm
      preheader: ends ? `המנוי בתוקף עד ${ends}. לא יבוצע חיוב נוסף.` : 'המנוי השנתי מתקרב לסיום. לא יבוצע חיוב נוסף.',
      eyebrow: 'מנוי שנתי',
      title: 'השנה שלך מתקרבת לסיום', // TODO(noa): confirm
      blocks: [
        p(greeting(d.name)),
        // TODO(noa): confirm
        p(
          ends
            ? `המנוי השנתי שלך בתוקף עד ${strong(ends)}. עד אז הגישה שלך לכל השיעורים נשארת פתוחה כרגיל.`
            : 'המנוי השנתי שלך מסתיים בקרוב. עד אז הגישה שלך לכל השיעורים נשארת פתוחה כרגיל.',
        ),
        p(`${strong('המנוי אינו מתחדש אוטומטית, ולא יבוצע שום חיוב.')} בסיום השנה הגישה לשיעורים נסגרת, והחשבון שלך נשאר. אם תרצי להמשיך לתרגל, אפשר לפתוח מנוי חדש בעמוד המסלולים מהיום שבו המנוי מסתיים.`), // TODO(noa): confirm
        button('למסלולי המנוי', '/packages'),
      ],
    }
  },

  subscription_cancelled: (d) => {
    const until = formatHebrewDate(d.accessUntil)
    const stillOpen = !!until && !!d.accessUntil && Date.parse(d.accessUntil) > Date.now()
    return {
      subject: 'המנוי שלך בוטל', // TODO(noa): confirm
      preheader: stillOpen ? `הגישה שלך נשארת פתוחה עד ${until}.` : 'לא יבוצעו חיובים נוספים.',
      eyebrow: 'ביטול מנוי',
      title: 'המנוי בוטל',
      blocks: [
        p(greeting(d.name)),
        p('המנוי שלך בוטל ולא יבוצעו חיובים נוספים.'),
        ...(stillOpen ? [p(`הגישה שלך לכל השיעורים נשארת פתוחה עד ${strong(until as string)} — סוף התקופה שכבר שולמה.`)] : []),
        p('תודה שתרגלת איתי. הדלת נשארת פתוחה — אפשר לחזור בכל רגע.'), // TODO(noa): confirm
        button('חידוש המנוי', '/packages'),
      ],
    }
  },

  subscription_ended: (d) => ({
    subject: 'המנוי שלך הסתיים', // TODO(noa): confirm
    preheader: 'הגישה לשיעורים נסגרה — אפשר לחדש בכל רגע.',
    eyebrow: 'מנוי',
    title: 'המנוי הסתיים',
    blocks: [
      p(greeting(d.name)),
      // TODO(noa): confirm
      p('התקופה ששולמה במנוי שלך הסתיימה, והגישה לשיעורים נסגרה. לא יבוצעו חיובים נוספים.'),
      p('אם תרצי לחזור — אשמח לראות אותך שוב. מנוי חדש נפתח בכמה לחיצות.'), // TODO(noa): confirm
      button('חידוש המנוי', '/packages'),
    ],
  }),

  manual_access_granted: (d) => ({
    subject: 'קיבלת גישה מלאה לספרייה', // TODO(noa): confirm
    preheader: 'כל השיעורים פתוחים בפנייך.',
    eyebrow: 'גישה במתנה',
    title: 'הספרייה פתוחה בפנייך', // TODO(noa): confirm
    blocks: [
      p(greeting(d.name)),
      // TODO(noa): confirm
      p('פתחתי לך גישה מלאה לכל השיעורים בספרייה — בלי תשלום ובלי צורך בפרטי אשראי. תיהני, ותרגלי בקצב שלך.'),
      button('לספריית השיעורים', '/videos'),
    ],
  }),

  // ── Written by the admin ─────────────────────────────────────────────
  // The newsletter is marketing mail: "פרסומת" in the subject, sender details and a working
  // unsubscribe link in the body. It is sent only to customers who opted in.
  broadcast: (d) => ({
    subject: adSubject(subjectLine(d.subject, 'עדכון מנועה')),
    preheader: (d.body ?? '').replace(/\s+/g, ' ').trim().slice(0, 110),
    eyebrow: 'ניוזלטר · פרסומת',
    title: subjectLine(d.subject, 'עדכון מנועה'),
    blocks: [{ type: 'text', text: d.body ?? '' }, button('לכניסה לאתר', '/videos')],
    // TODO(noa): confirm
    footerHtml: `${
      d.unsubscribeUrl
        ? `קיבלת את המייל הזה כי אישרת לקבל עדכונים מהאתר. לא רוצה לקבל עוד? ${link('להסרה מרשימת התפוצה', d.unsubscribeUrl)} — או פשוט השיבי למייל הזה עם המילה ״הסר״.`
        : 'קיבלת את המייל הזה כי אישרת לקבל עדכונים מהאתר. להסרה מרשימת התפוצה — השיבי למייל הזה עם המילה ״הסר״.'
    }<br>נשלח על ידי: ${senderLine()}`,
  }),

  custom: (d) => ({
    subject: subjectLine(d.subject, 'הודעה מנועה'),
    preheader: (d.body ?? '').replace(/\s+/g, ' ').trim().slice(0, 110),
    eyebrow: 'הודעה אישית',
    title: subjectLine(d.subject, 'הודעה מנועה'),
    blocks: [p(greeting(d.name)), { type: 'text', text: d.body ?? '' }],
  }),

  // ── To the studio ────────────────────────────────────────────────────
  contact: (d) => ({
    subject: `הודעה חדשה מהאתר — ${subjectLine(d.fromName, 'ללא שם').slice(0, 80)}`,
    preheader: 'הודעה חדשה מטופס יצירת הקשר.',
    eyebrow: 'טופס יצירת קשר',
    title: 'הודעה חדשה',
    blocks: [
      {
        type: 'facts',
        rows: [
          ['שם', escapeHtml(d.fromName ?? '')],
          ['אימייל', ltr(d.fromEmail ?? '')],
        ],
      },
      { type: 'text', text: d.body ?? '' },
    ],
  }),

  // A cancellation request from the public /cancel form — goes to the studio inbox and is kept
  // in the log so the admin overview can remind that it must be handled within 3 business days.
  cancel_request: (d) => ({
    subject: `בקשת ביטול מנוי — ${subjectLine(d.fromName, 'ללא שם').slice(0, 80)}`,
    preheader: 'יש לטפל בתוך 3 ימי עסקים.',
    eyebrow: 'בקשת ביטול מנוי',
    title: 'בקשת ביטול מנוי',
    blocks: [
      p(`${strong('יש לטפל בבקשה בתוך 3 ימי עסקים')} ולשלוח ללקוחה אישור בכתב.`),
      // The form is open to anyone: the address below was typed in, not proven.
      note('הבקשה נשלחה מהטופס הפתוח באתר, בלי כניסה לחשבון, כך שלא ידוע בוודאות מי שלחה אותה. לפני הביטול כדאי להשיב למייל הזה (התשובה מגיעה לכתובת שלמטה) ולוודא שהבקשה באמת שלה.'),
      {
        type: 'facts',
        rows: [
          ['שם', escapeHtml(d.fromName ?? '')],
          ['אימייל', ltr(d.fromEmail ?? '')],
        ],
      },
      { type: 'text', text: d.body ?? '' },
      ...(d.customerUrl ? [{ type: 'button' as const, label: 'לכרטיס הלקוחה', href: d.customerUrl }] : []),
    ],
  }),

  admin_notice: (d) => {
    const who = (d.customerName ?? '').trim() || d.customerEmail || 'לקוחה'
    const plan = d.plan ? PLAN_NAME[d.plan] : null
    const until = formatHebrewDate(d.accessUntil)
    const rows: [string, string][] = [['שם', escapeHtml(who)]]
    if (d.customerEmail) rows.push(['אימייל', ltr(d.customerEmail)])
    if (plan) rows.push(['מסלול', plan])
    const byKind: Record<AdminNoticeKind, { subject: string; title: string; line: string }> = {
      new_subscriber: {
        subject: `מנויה חדשה — ${who}`,
        title: 'מנויה חדשה',
        line: 'הצטרפה מנויה משלמת חדשה.',
      },
      cancellation: {
        subject: `ביטול מנוי — ${who}`,
        title: 'מנוי בוטל',
        line: until ? `המנוי בוטל. הגישה שלה פתוחה עד ${escapeHtml(until)}.` : 'המנוי בוטל.',
      },
      payment_failed: {
        subject: `תשלום נכשל — ${who}`,
        title: 'תשלום נכשל',
        line: 'החיוב ב־PayPal לא עבר. PayPal ינסה שוב, ושלחנו לה מייל עם הסבר מה לעשות.',
      },
    }
    const copy = byKind[d.notice ?? 'new_subscriber']
    return {
      subject: subjectLine(copy.subject, copy.title),
      preheader: copy.line.replace(/<[^>]+>/g, ''),
      eyebrow: 'עדכון מהאתר',
      title: copy.title,
      blocks: [
        p(copy.line),
        { type: 'facts', rows },
        ...(d.customerUrl ? [{ type: 'button' as const, label: 'לכרטיס הלקוחה', href: d.customerUrl }] : []),
      ],
    }
  },
}
