/**
 * Transactional e-mail (Resend). Brand look: cream paper, ink text, serif
 * heading, sharp corners, one thin gold rule. RTL, table layout, inline styles.
 *
 * Every sender is FAIL-SOFT: it never throws and resolves to `false` when the
 * mail could not be sent (Resend not configured, API error). Callers may
 * ignore the result; nothing personal is logged.
 */
import { Resend } from 'resend'
import { PRICES, SITE } from '@/config/site'
import { TRIAL_DAYS, formatHebrewDate } from '@/lib/access'

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://noaguralnik.co.il').replace(/\/+$/, '')
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'noreply@noaguralnik.co.il'
const FROM = `${SITE.name} <${FROM_EMAIL}>`

const C = {
  cream: '#faf7f1',
  paper: '#f1ebdf',
  chalk: '#fdfcfa',
  ink: '#1a1410',
  inkSoft: '#4a3f33',
  muted: '#6f6355',
  gold: '#c9a871',
  line: '#ddd3c3',
}
const SERIF = "'Frank Ruhl Libre', 'David Libre', David, Georgia, 'Times New Roman', serif"
const SANS = "Heebo, Assistant, Arial, 'Helvetica Neue', Helvetica, sans-serif"

let client: Resend | null = null
function resend(): Resend | null {
  const key = process.env.RESEND_API_KEY
  if (!key || key.startsWith('re_xxxxx')) return null
  if (!client) client = new Resend(key)
  return client
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

const shekel = (n: number) => `<span dir="ltr" style="unicode-bidi:isolate;">₪${n.toLocaleString('en-US')}</span>`

/** "שלום נועה," — or a plain "שלום," when we have no name. */
function greeting(name: string): string {
  const first = name.trim().split(/\s+/)[0]
  return first ? `שלום ${escapeHtml(first)},` : 'שלום,'
}

const p = (html: string) =>
  `<p style="margin:0 0 16px;font-family:${SANS};font-size:16px;line-height:1.75;color:${C.inkSoft};">${html}</p>`

const note = (html: string) =>
  `<p style="margin:0;font-family:${SANS};font-size:14px;line-height:1.7;color:${C.muted};">${html}</p>`

const rule = `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:28px 0;"><tr><td style="border-top:1px solid ${C.line};font-size:0;line-height:0;">&nbsp;</td></tr></table>`

function button(label: string, href: string): string {
  return `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:12px 0 4px;"><tr>
    <td bgcolor="${C.ink}" style="background:${C.ink};">
      <a href="${href}" style="display:inline-block;padding:16px 34px;font-family:${SANS};font-size:15px;font-weight:500;letter-spacing:0.04em;color:${C.chalk};text-decoration:none;">${label}</a>
    </td></tr></table>`
}

function facts(rows: [string, string][]): string {
  const body = rows
    .map(
      ([k, v], i) => `<tr>
      <td style="padding:12px 0;${i ? `border-top:1px solid ${C.line};` : ''}font-family:${SANS};font-size:13px;letter-spacing:0.08em;color:${C.muted};">${k}</td>
      <td align="left" style="padding:12px 0;${i ? `border-top:1px solid ${C.line};` : ''}font-family:${SANS};font-size:15px;color:${C.ink};">${v}</td>
    </tr>`,
    )
    .join('')
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:8px 0 20px;border-top:1px solid ${C.ink};border-bottom:1px solid ${C.line};">${body}</table>`
}

function layout(opts: { preheader: string; eyebrow: string; title: string; body: string }): string {
  return `<!DOCTYPE html>
<html dir="rtl" lang="he">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="color-scheme" content="light only">
<title>${opts.title}</title>
</head>
<body style="margin:0;padding:0;background:${C.paper};direction:rtl;text-align:right;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${opts.preheader}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${C.paper}" style="background:${C.paper};">
  <tr><td align="center" style="padding:32px 16px;">
    <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" dir="rtl" style="width:100%;max-width:600px;background:${C.cream};border:1px solid ${C.ink};">
      <tr><td style="padding:28px 40px 0;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr>
          <td style="font-family:${SERIF};font-size:20px;font-weight:400;color:${C.ink};">${SITE.name}</td>
          <td align="left" style="font-family:${SANS};font-size:11px;letter-spacing:0.14em;color:${C.muted};">${SITE.tagline}</td>
        </tr></table>
      </td></tr>
      <tr><td style="padding:20px 40px 0;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr>
          <td width="56" style="border-top:2px solid ${C.gold};font-size:0;line-height:0;">&nbsp;</td>
          <td style="border-top:1px solid ${C.ink};font-size:0;line-height:0;">&nbsp;</td>
        </tr></table>
      </td></tr>
      <tr><td style="padding:36px 40px 8px;">
        <p style="margin:0 0 14px;font-family:${SANS};font-size:12px;font-weight:500;letter-spacing:0.14em;color:${C.muted};">${opts.eyebrow}</p>
        <h1 style="margin:0 0 24px;font-family:${SERIF};font-size:36px;line-height:1.15;font-weight:300;color:${C.ink};">${opts.title}</h1>
        ${opts.body}
      </td></tr>
      <tr><td style="padding:28px 40px 32px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td style="border-top:1px solid ${C.line};padding-top:20px;font-family:${SANS};font-size:12px;line-height:1.7;color:${C.muted};">
          ${SITE.title}<br>
          <a href="${SITE_URL}" style="color:${C.muted};text-decoration:underline;">${SITE_URL.replace(/^https?:\/\//, '')}</a>
          &nbsp;·&nbsp;
          <a href="${SITE_URL}/profile" style="color:${C.muted};text-decoration:underline;">האזור האישי</a>
        </td></tr></table>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`
}

async function send(message: { to: string; subject: string; html: string; replyTo?: string }): Promise<boolean> {
  const api = resend()
  if (!api) {
    console.warn('[email] Resend is not configured — message skipped')
    return false
  }
  try {
    const { error } = await api.emails.send({ from: FROM, ...message })
    if (error) {
      console.error('[email] send failed:', error.name)
      return false
    }
    return true
  } catch {
    console.error('[email] send failed')
    return false
  }
}

const priceLine = `מנוי חודשי ${shekel(PRICES.monthly)} · מנוי שנתי ${shekel(PRICES.yearly)}`

export async function sendWelcomeEmail(to: string, name: string): Promise<boolean> {
  return send({
    to,
    subject: 'ברוכה הבאה — הספרייה פתוחה בפנייך',
    html: layout({
      preheader: `${TRIAL_DAYS} ימי ניסיון עם גישה מלאה לכל השיעורים.`,
      eyebrow: 'ברוכה הבאה',
      title: 'טוב שהצטרפת',
      body: `
        ${p(greeting(name))}
        ${p(`שמחה שאת כאן. לרשותך <strong style="color:${C.ink};font-weight:500;">${TRIAL_DAYS} ימי ניסיון</strong> עם גישה מלאה לכל השיעורים בספרייה — בזמן שלך ובקצב שלך.`)}
        ${button('לספריית השיעורים', `${SITE_URL}/videos`)}
        ${rule}
        ${note(`בתום תקופת הניסיון אפשר להמשיך עם ${priceLine}. ביטול בכל עת.`)}
      `,
    }),
  })
}

export async function sendSubscriptionConfirmEmail(to: string, name: string, plan: 'monthly' | 'yearly'): Promise<boolean> {
  const yearly = plan === 'yearly'
  return send({
    to,
    subject: 'המנוי שלך פעיל',
    html: layout({
      preheader: 'גישה מלאה לכל השיעורים.',
      eyebrow: 'אישור מנוי',
      title: 'המנוי שלך פעיל',
      body: `
        ${p(greeting(name))}
        ${p('תודה שהצטרפת. מעכשיו כל הספרייה פתוחה בפנייך.')}
        ${facts([
          ['מסלול', yearly ? 'מנוי שנתי' : 'מנוי חודשי'],
          ['מחיר', yearly ? `${shekel(PRICES.yearly)} לשנה` : `${shekel(PRICES.monthly)} לחודש`],
          ['חידוש', yearly ? 'אוטומטי, פעם בשנה' : 'אוטומטי, פעם בחודש'],
        ])}
        ${button('לספריית השיעורים', `${SITE_URL}/videos`)}
        ${rule}
        ${note(`את המנוי אפשר לנהל ולבטל בכל עת ב<a href="${SITE_URL}/profile" style="color:${C.ink};">אזור האישי</a>.`)}
      `,
    }),
  })
}

/** @param accessUntil ISO date the paid period ends; omit/null when access has already ended. */
export async function sendSubscriptionCancelEmail(to: string, name: string, accessUntil?: string | null): Promise<boolean> {
  const until = formatHebrewDate(accessUntil)
  return send({
    to,
    subject: 'המנוי שלך בוטל',
    html: layout({
      preheader: until ? `הגישה שלך נשארת פתוחה עד ${until}.` : 'לא יבוצעו חיובים נוספים.',
      eyebrow: 'ביטול מנוי',
      title: 'המנוי בוטל',
      body: `
        ${p(greeting(name))}
        ${p('המנוי שלך בוטל ולא יבוצעו חיובים נוספים.')}
        ${until ? p(`הגישה שלך לכל השיעורים נשארת פתוחה עד <strong style="color:${C.ink};font-weight:500;">${until}</strong>.`) : ''}
        ${p('תודה שתרגלת איתי. הדלת נשארת פתוחה — אפשר לחזור בכל רגע.')}
        ${button('חידוש המנוי', `${SITE_URL}/packages`)}
      `,
    }),
  })
}

export async function sendTrialReminderEmail(to: string, name: string): Promise<boolean> {
  return send({
    to,
    subject: 'תקופת הניסיון שלך עומדת להסתיים',
    html: layout({
      preheader: 'כדי להמשיך לתרגל — בחרי מנוי.',
      eyebrow: 'תקופת ניסיון',
      title: 'עוד רגע מסתיימת תקופת הניסיון',
      body: `
        ${p(greeting(name))}
        ${p('תקופת הניסיון שלך עומדת להסתיים. כדי להמשיך לתרגל בלי הפסקה — בחרי את המנוי שמתאים לך.')}
        ${button('בחירת מנוי', `${SITE_URL}/packages`)}
        ${rule}
        ${note(`${priceLine}. ביטול בכל עת.`)}
      `,
    }),
  })
}

export async function sendTrialExpiredEmail(to: string, name: string): Promise<boolean> {
  return send({
    to,
    subject: 'תקופת הניסיון שלך הסתיימה',
    html: layout({
      preheader: 'הספרייה מחכה לך.',
      eyebrow: 'תקופת ניסיון',
      title: 'תקופת הניסיון הסתיימה',
      body: `
        ${p(greeting(name))}
        ${p('תקופת הניסיון שלך הסתיימה. כדי לחזור לספרייה — בחרי מנוי.')}
        ${button('בחירת מנוי', `${SITE_URL}/packages`)}
        ${rule}
        ${note(`${priceLine}. ביטול בכל עת.`)}
      `,
    }),
  })
}

/** Contact form → the studio inbox (NOA_EMAIL). All user input is escaped. */
export async function sendContactEmail(from: string, name: string, message: string): Promise<boolean> {
  const inbox = process.env.NOA_EMAIL || process.env.ADMIN_EMAIL
  if (!inbox) {
    console.warn('[email] NOA_EMAIL is not set — contact message skipped')
    return false
  }
  const safeName = escapeHtml(name)
  return send({
    to: inbox,
    replyTo: from,
    subject: `הודעה חדשה מהאתר — ${name.replace(/[\r\n]+/g, ' ').slice(0, 80)}`,
    html: layout({
      preheader: 'הודעה חדשה מטופס יצירת הקשר.',
      eyebrow: 'טופס יצירת קשר',
      title: 'הודעה חדשה',
      body: `
        ${facts([
          ['שם', safeName],
          ['אימייל', `<span dir="ltr" style="unicode-bidi:isolate;">${escapeHtml(from)}</span>`],
        ])}
        ${p(escapeHtml(message).replace(/\r?\n/g, '<br>'))}
      `,
    }),
  })
}
