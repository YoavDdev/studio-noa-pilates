/**
 * The go-live checklist ("חיבור תשלומים") — SERVER ONLY.
 * Computed on the server from the environment and from read-only PayPal calls.
 * It reports NAMES of settings and yes/no facts — never a value of any setting.
 */
import { PRICES } from '@/config/site'
import { PAYPAL_WEBHOOK_EVENTS } from '@/lib/billing/webhook'
import { isEmailConfigured, studioInbox } from '@/lib/email'
import {
  canAuthenticate,
  getPlan,
  getWebhook,
  payPalEnvPresence,
  payPalMode,
  planIdFor,
  type PayPalPlan,
  type PlanKey,
} from '@/lib/paypal'
import { isAdminClientConfigured } from '@/lib/supabase/admin'

export type CheckState = 'ok' | 'fail' | 'warn' | 'unknown'

export interface CheckRow {
  id: string
  group: 'paypal' | 'email' | 'site'
  /** What is being checked, in Hebrew. */
  label: string
  state: CheckState
  /** What is wrong / what exactly was verified. */
  detail: string
  /** Names of the environment variables involved (names only). */
  env?: string[]
}

export interface GoLiveReport {
  rows: CheckRow[]
  /** Everything needed to take money is green. */
  ready: boolean
  mode: 'live' | 'sandbox'
}

const present = (name: string) => {
  const v = process.env[name]?.trim()
  return !!v && !/^your_|_here$|^re_xxxxx/i.test(v)
}

/** Does this PayPal plan charge what the site says, in ILS, at the right interval? Pure — unit-tested. */
export function checkPlan(plan: PayPalPlan | null, key: PlanKey, price: number): { state: CheckState; detail: string } {
  if (!plan) return { state: 'fail', detail: 'PayPal לא מכיר את מזהה התוכנית הזה (בסביבה הזו).' }
  if (plan.status && plan.status !== 'ACTIVE') return { state: 'fail', detail: `התוכנית קיימת אבל אינה פעילה ב־PayPal (${plan.status}).` }
  const regular = (plan.billing_cycles ?? []).filter((c) => c.tenure_type === 'REGULAR')
  if (regular.length !== 1) return { state: 'fail', detail: 'בתוכנית צריך להיות מחזור חיוב רגיל אחד (REGULAR).' }
  if ((plan.billing_cycles ?? []).some((c) => c.tenure_type === 'TRIAL')) {
    return { state: 'fail', detail: 'בתוכנית מוגדרת תקופת ניסיון ב־PayPal. הניסיון מנוהל באתר — צריך תוכנית בלי TRIAL.' }
  }
  const cycle = regular[0]
  const value = Number(cycle.pricing_scheme?.fixed_price?.value)
  const currency = cycle.pricing_scheme?.fixed_price?.currency_code
  const unit = cycle.frequency?.interval_unit
  const count = cycle.frequency?.interval_count ?? 1
  const problems: string[] = []
  if (currency !== 'ILS') problems.push(`המטבע הוא ${currency ?? 'לא ידוע'} ולא ILS`)
  if (!Number.isFinite(value) || Math.abs(value - price) > 0.001) {
    problems.push(`המחיר ב־PayPal הוא ${Number.isFinite(value) ? value : 'לא ידוע'} ובאתר ₪${price}`)
  }
  const intervalOk = key === 'monthly' ? unit === 'MONTH' && count === 1 : (unit === 'YEAR' && count === 1) || (unit === 'MONTH' && count === 12)
  if (!intervalOk) problems.push(`מחזור החיוב הוא ${count} ${unit ?? '?'} ולא ${key === 'monthly' ? 'חודש אחד' : 'שנה אחת'}`)
  // Monthly renews until cancelled; yearly is ONE year with no renewal (a single billing cycle).
  const cycles = cycle.total_cycles ?? 0
  if (key === 'monthly' && cycles !== 0) problems.push(`התוכנית מוגבלת ל־${cycles} חיובים — במנוי החודשי צריך חיוב מתחדש (total_cycles = 0)`)
  if (key === 'yearly' && cycles !== 1) {
    problems.push('התוכנית השנתית מתחדשת אוטומטית — באתר המנוי השנתי הוא לשנה אחת בלי חידוש, ולכן צריך מחזור חיוב אחד בלבד (total_cycles = 1)')
  }
  if (problems.length) return { state: 'fail', detail: `${problems.join(' · ')}.` }
  return {
    state: 'ok',
    detail: key === 'monthly' ? `₪${price} לחודש, ILS, מתחדש אוטומטית — תואם לאתר.` : `₪${price} לשנה אחת, ILS, בלי חידוש אוטומטי — תואם לאתר.`,
  }
}

export async function buildGoLiveReport(schemaApplied: boolean | null): Promise<GoLiveReport> {
  const rows: CheckRow[] = []
  const env = payPalEnvPresence()
  const mode = payPalMode()
  const add = (row: CheckRow) => rows.push(row)

  // ── PayPal ──
  add({
    id: 'paypal_mode',
    group: 'paypal',
    label: 'מצב PayPal: Live',
    state: mode === 'live' ? 'ok' : 'warn',
    detail: mode === 'live' ? 'האתר עובד מול PayPal האמיתי.' : 'האתר עובד מול סביבת הבדיקות (Sandbox). לגבייה אמיתית צריך PAYPAL_MODE=live.',
    env: ['PAYPAL_MODE'],
  })

  const credentials = env.NEXT_PUBLIC_PAYPAL_CLIENT_ID && env.PAYPAL_CLIENT_SECRET
  const missingCredentials = (['NEXT_PUBLIC_PAYPAL_CLIENT_ID', 'PAYPAL_CLIENT_SECRET'] as const).filter((n) => !env[n])
  add({
    id: 'paypal_credentials',
    group: 'paypal',
    label: 'פרטי האפליקציה ב־PayPal',
    state: credentials ? 'ok' : 'fail',
    detail: credentials ? 'Client ID ו־Secret מוגדרים.' : `חסר: ${missingCredentials.join(', ')}`,
    env: ['NEXT_PUBLIC_PAYPAL_CLIENT_ID', 'PAYPAL_CLIENT_SECRET'],
  })

  const token = credentials ? await canAuthenticate() : false
  add({
    id: 'paypal_token',
    group: 'paypal',
    label: 'התחברות ל־PayPal',
    state: !credentials ? 'unknown' : token ? 'ok' : 'fail',
    detail: !credentials
      ? 'ייבדק אחרי שיוגדרו פרטי האפליקציה.'
      : token
        ? 'PayPal מקבל את הפרטים.'
        : 'PayPal דוחה את הפרטים. בדקי ש־Client ID, Secret ו־PAYPAL_MODE שייכים לאותה אפליקציה ולאותה סביבה.',
  })

  for (const key of ['monthly', 'yearly'] as const) {
    const name = key === 'monthly' ? 'NEXT_PUBLIC_PAYPAL_PLAN_ID_MONTHLY' : 'NEXT_PUBLIC_PAYPAL_PLAN_ID_YEARLY'
    const label = key === 'monthly' ? `תוכנית חודשית (₪${PRICES.monthly})` : `תוכנית שנתית (₪${PRICES.yearly})`
    const planId = planIdFor(key)
    if (!planId) {
      add({ id: `plan_${key}`, group: 'paypal', label, state: 'fail', detail: `חסר: ${name}`, env: [name] })
      continue
    }
    if (!token) {
      add({ id: `plan_${key}`, group: 'paypal', label, state: 'unknown', detail: 'המזהה מוגדר. המחיר ייבדק אחרי שההתחברות ל־PayPal תצליח.', env: [name] })
      continue
    }
    try {
      const result = checkPlan(await getPlan(planId), key, PRICES[key])
      add({ id: `plan_${key}`, group: 'paypal', label, ...result, env: [name] })
    } catch {
      add({ id: `plan_${key}`, group: 'paypal', label, state: 'unknown', detail: 'לא הצלחנו לקרוא את התוכנית מ־PayPal כרגע. נסי לרענן.', env: [name] })
    }
  }

  if (!env.PAYPAL_WEBHOOK_ID) {
    add({
      id: 'webhook',
      group: 'paypal',
      label: 'Webhook (עדכונים מ־PayPal)',
      state: 'fail',
      detail: 'חסר: PAYPAL_WEBHOOK_ID. בלי זה האתר דוחה כל עדכון מ־PayPal.',
      env: ['PAYPAL_WEBHOOK_ID'],
    })
  } else if (!token) {
    add({ id: 'webhook', group: 'paypal', label: 'Webhook (עדכונים מ־PayPal)', state: 'unknown', detail: 'המזהה מוגדר. ייבדק אחרי שההתחברות ל־PayPal תצליח.', env: ['PAYPAL_WEBHOOK_ID'] })
  } else {
    try {
      const hook = await getWebhook()
      if (!hook) {
        add({ id: 'webhook', group: 'paypal', label: 'Webhook (עדכונים מ־PayPal)', state: 'fail', detail: 'PayPal לא מכיר את מזהה ה־Webhook הזה באפליקציה הזו.', env: ['PAYPAL_WEBHOOK_ID'] })
      } else {
        const names = new Set((hook.event_types ?? []).map((e) => e.name))
        const missing = names.has('*') ? [] : PAYPAL_WEBHOOK_EVENTS.filter((e) => !names.has(e))
        const urlOk = !!hook.url && /^https:\/\/.+\/api\/webhooks\/paypal\/?$/.test(hook.url)
        const problems: string[] = []
        if (!urlOk) problems.push('הכתובת צריכה להסתיים ב־/api/webhooks/paypal ולהתחיל ב־https')
        if (missing.length) problems.push(`אירועים חסרים: ${missing.join(', ')}`)
        add({
          id: 'webhook',
          group: 'paypal',
          label: 'Webhook (עדכונים מ־PayPal)',
          state: problems.length ? 'fail' : 'ok',
          detail: problems.length ? `${problems.join(' · ')}.` : 'קיים, מצביע על האתר ורשום לכל האירועים הדרושים.',
          env: ['PAYPAL_WEBHOOK_ID'],
        })
      }
    } catch {
      add({ id: 'webhook', group: 'paypal', label: 'Webhook (עדכונים מ־PayPal)', state: 'unknown', detail: 'לא הצלחנו לקרוא את ה־Webhook מ־PayPal כרגע. נסי לרענן.', env: ['PAYPAL_WEBHOOK_ID'] })
    }
  }

  // ── E-mail ──
  const resendKey = isEmailConfigured()
  const from = present('RESEND_FROM_EMAIL')
  add({
    id: 'resend',
    group: 'email',
    label: 'שירות המיילים (Resend)',
    state: resendKey && from ? 'ok' : 'fail',
    detail:
      resendKey && from
        ? 'מפתח וכתובת שולח מוגדרים.'
        : `חסר: ${[!resendKey && 'RESEND_API_KEY', !from && 'RESEND_FROM_EMAIL'].filter(Boolean).join(', ')}`,
    env: ['RESEND_API_KEY', 'RESEND_FROM_EMAIL'],
  })
  add({
    id: 'inbox',
    group: 'email',
    label: 'כתובת לקבלת עדכונים (מנויה חדשה, ביטול, תשלום שנכשל)',
    state: studioInbox() ? 'ok' : 'warn',
    detail: studioInbox() ? 'מוגדרת.' : 'לא מוגדרת — לא יישלחו אלייך עדכונים. מגדירים ב־NOA_EMAIL (או בכתובת יצירת הקשר של האתר).',
    env: ['NOA_EMAIL'],
  })

  // ── Site ──
  add({
    id: 'service_role',
    group: 'site',
    label: 'מפתח השרת של מסד הנתונים',
    state: isAdminClientConfigured() ? 'ok' : 'fail',
    detail: isAdminClientConfigured() ? 'מוגדר.' : 'חסר: SUPABASE_SERVICE_ROLE_KEY. בלעדיו האתר לא יכול לעדכן מנויים.',
    env: ['SUPABASE_SERVICE_ROLE_KEY'],
  })
  add({
    id: 'schema',
    group: 'site',
    label: 'טבלאות החיוב והמיילים במסד הנתונים',
    state: schemaApplied === null ? 'unknown' : schemaApplied ? 'ok' : 'fail',
    detail:
      schemaApplied === null
        ? 'לא הצלחנו לבדוק כרגע.'
        : schemaApplied
          ? 'קיימות.'
          : 'עדיין לא הוחל העדכון 20261203000000_customers_billing.sql (מריצים ב־Supabase → SQL Editor).',
  })
  const cron = (process.env.CRON_SECRET?.trim().length ?? 0) >= 16
  add({
    id: 'cron',
    group: 'site',
    label: 'המשימה היומית (תזכורות ניסיון, סנכרון מול PayPal)',
    state: cron ? 'ok' : 'fail',
    detail: cron ? 'הסיסמה מוגדרת.' : 'חסר: CRON_SECRET (לפחות 16 תווים). בלעדיו המשימה היומית לא רצה.',
    env: ['CRON_SECRET'],
  })
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() ?? ''
  add({
    id: 'site_url',
    group: 'site',
    label: 'כתובת האתר לקישורים במיילים',
    state: /^https:\/\//.test(siteUrl) ? 'ok' : 'warn',
    detail: /^https:\/\//.test(siteUrl) ? 'מוגדרת (https).' : 'NEXT_PUBLIC_SITE_URL חסרה או אינה כתובת https — הקישורים במיילים לא יובילו לאתר האמיתי.',
    env: ['NEXT_PUBLIC_SITE_URL'],
  })

  const required = ['paypal_credentials', 'paypal_token', 'plan_monthly', 'plan_yearly', 'webhook', 'resend', 'service_role', 'schema', 'cron']
  const ready = mode === 'live' && required.every((id) => rows.find((r) => r.id === id)?.state === 'ok')
  return { rows, ready, mode }
}
