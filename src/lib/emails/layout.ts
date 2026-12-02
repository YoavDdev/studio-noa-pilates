/**
 * The one branded e-mail layout. RTL, table layout, inline styles only (mail clients).
 * Look: cream paper, ink text, thin sans heading, sharp corners, hairlines, one thin gold rule.
 * Pure — no I/O; `src/lib/email.ts` is the only sender.
 */
import { CONTACT, SITE, SITE_URL } from '@/config/site'

export { SITE_URL }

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

/** Assistant is the site face; mail clients that cannot load it fall back to the system sans. */
const SANS =
  "Assistant, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans Hebrew', sans-serif"

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Emphasis inside a paragraph (the value is escaped). */
export const strong = (text: string) => `<strong style="color:${C.ink};font-weight:600;">${escapeHtml(text)}</strong>`

/** A latin / numeric fragment that must not be reordered inside Hebrew text (the value is escaped). */
export const ltr = (text: string) => `<span dir="ltr" style="unicode-bidi:isolate;">${escapeHtml(text)}</span>`

export const shekel = (n: number) => ltr(`₪${Number.isInteger(n) ? n.toLocaleString('en-US') : n.toFixed(2)}`)

export const link = (label: string, href: string) =>
  `<a href="${escapeHtml(href)}" style="color:${C.ink};text-decoration:underline;">${escapeHtml(label)}</a>`

/**
 * Content blocks. `html` fields are trusted markup written in src/lib/emails/copy.ts
 * (dynamic values inside them go through escapeHtml / strong / ltr). `text` is escaped here.
 */
export type EmailBlock =
  | { type: 'p'; html: string }
  | { type: 'text'; text: string }
  | { type: 'facts'; rows: [label: string, valueHtml: string][] }
  | { type: 'button'; label: string; href: string }
  | { type: 'rule' }
  | { type: 'note'; html: string }

export interface EmailContent {
  subject: string
  preheader: string
  eyebrow: string
  title: string
  blocks: EmailBlock[]
  /** Small print above the footer links (the unsubscribe line of a newsletter). */
  footerHtml?: string
}

function renderBlock(block: EmailBlock): string {
  switch (block.type) {
    case 'p':
      return `<p style="margin:0 0 16px;font-family:${SANS};font-size:16px;line-height:1.75;color:${C.inkSoft};">${block.html}</p>`
    case 'text':
      return `<p style="margin:0 0 16px;font-family:${SANS};font-size:16px;line-height:1.75;color:${C.inkSoft};">${escapeHtml(block.text).replace(/\r?\n/g, '<br>')}</p>`
    case 'note':
      return `<p style="margin:0;font-family:${SANS};font-size:14px;line-height:1.7;color:${C.muted};">${block.html}</p>`
    case 'rule':
      return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:28px 0;"><tr><td style="border-top:1px solid ${C.line};font-size:0;line-height:0;">&nbsp;</td></tr></table>`
    case 'button':
      return `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:12px 0 4px;"><tr>
    <td bgcolor="${C.ink}" style="background:${C.ink};">
      <a href="${escapeHtml(block.href)}" style="display:inline-block;padding:16px 34px;font-family:${SANS};font-size:15px;font-weight:500;letter-spacing:0.04em;color:${C.chalk};text-decoration:none;">${escapeHtml(block.label)}</a>
    </td></tr></table>`
    case 'facts': {
      const body = block.rows
        .map(
          ([k, v], i) => `<tr>
      <td style="padding:12px 0;${i ? `border-top:1px solid ${C.line};` : ''}font-family:${SANS};font-size:13px;letter-spacing:0.08em;color:${C.muted};">${escapeHtml(k)}</td>
      <td align="left" style="padding:12px 0;${i ? `border-top:1px solid ${C.line};` : ''}font-family:${SANS};font-size:15px;color:${C.ink};">${v}</td>
    </tr>`,
        )
        .join('')
      return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:8px 0 20px;border-top:1px solid ${C.ink};border-bottom:1px solid ${C.line};">${body}</table>`
    }
  }
}

export function renderEmail(content: EmailContent): string {
  const body = content.blocks.map(renderBlock).join('\n        ')
  const contact = CONTACT.email
    ? `&nbsp;·&nbsp;<a href="mailto:${escapeHtml(CONTACT.email)}" style="color:${C.muted};text-decoration:underline;">${ltr(CONTACT.email)}</a>`
    : ''
  return `<!DOCTYPE html>
<html dir="rtl" lang="he">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="color-scheme" content="light only">
<title>${escapeHtml(content.title)}</title>
</head>
<body style="margin:0;padding:0;background:${C.paper};direction:rtl;text-align:right;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(content.preheader)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${C.paper}" style="background:${C.paper};">
  <tr><td align="center" style="padding:32px 16px;">
    <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" dir="rtl" style="width:100%;max-width:600px;background:${C.cream};border:1px solid ${C.ink};">
      <tr><td style="padding:28px 32px 0;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr>
          <td style="font-family:${SANS};font-size:20px;font-weight:300;color:${C.ink};">${escapeHtml(SITE.name)}</td>
          <td align="left" style="font-family:${SANS};font-size:11px;letter-spacing:0.14em;color:${C.muted};">${escapeHtml(SITE.tagline)}</td>
        </tr></table>
      </td></tr>
      <tr><td style="padding:20px 32px 0;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr>
          <td width="56" style="border-top:2px solid ${C.gold};font-size:0;line-height:0;">&nbsp;</td>
          <td style="border-top:1px solid ${C.ink};font-size:0;line-height:0;">&nbsp;</td>
        </tr></table>
      </td></tr>
      <tr><td style="padding:36px 32px 8px;">
        <p style="margin:0 0 14px;font-family:${SANS};font-size:12px;font-weight:500;letter-spacing:0.14em;color:${C.muted};">${escapeHtml(content.eyebrow)}</p>
        <h1 style="margin:0 0 24px;font-family:${SANS};font-size:34px;line-height:1.15;font-weight:200;letter-spacing:-0.02em;color:${C.ink};">${escapeHtml(content.title)}</h1>
        ${body}
      </td></tr>
      <tr><td style="padding:28px 32px 32px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td style="border-top:1px solid ${C.line};padding-top:20px;font-family:${SANS};font-size:12px;line-height:1.7;color:${C.muted};">
          ${content.footerHtml ? `${content.footerHtml}<br><br>` : ''}${escapeHtml(SITE.title)}<br>
          <a href="${SITE_URL}" style="color:${C.muted};text-decoration:underline;">${SITE_URL.replace(/^https?:\/\//, '')}</a>
          &nbsp;·&nbsp;
          <a href="${SITE_URL}/profile" style="color:${C.muted};text-decoration:underline;">האזור האישי</a>${contact}
        </td></tr></table>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`
}
