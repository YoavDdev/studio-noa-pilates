'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import toast from 'react-hot-toast'
import { Button, ButtonLink, Card, Chip, Field, SectionHead } from '@/components/site'
import { PRICES } from '@/config/site'
import { useAuth } from '@/contexts/AuthContext'
import { accessLabel, formatHebrewDate, trialRemainingText, type AccessState } from '@/lib/access'
import { createClientSupabase } from '@/lib/supabase'
import { ConfirmDialog } from './ConfirmDialog'
import { Notice } from './Notice'
import './account.css'

type PlanKey = 'monthly' | 'yearly'

type Billing = { plan: PlanKey | null; nextBillingTime: string | null }

const PLAN_LABEL: Record<PlanKey, string> = { monthly: 'מנוי חודשי', yearly: 'מנוי שנתי' }

function Price({ plan }: { plan: PlanKey }) {
  return (
    <>
      <span dir="ltr">₪{PRICES[plan]}</span> {plan === 'yearly' ? 'לשנה' : 'לחודש'}
    </>
  )
}

export function ProfileView({
  email,
  fullName,
  memberSince,
  initialAccess,
  hasPayPalSubscription,
  cancelAvailable,
}: {
  email: string
  fullName: string
  memberSince: string | null
  initialAccess: AccessState
  /** The profile is bound to a PayPal subscription (so it can be read / cancelled online). */
  hasPayPalSubscription: boolean
  /** PayPal API credentials are configured on the server. */
  cancelAvailable: boolean
}) {
  const router = useRouter()
  const { user, signOut, updateProfile, refreshProfile } = useAuth()

  const [savedName, setSavedName] = useState(fullName)
  const [name, setName] = useState(fullName)
  const [saving, setSaving] = useState(false)
  const [nameError, setNameError] = useState<string | null>(null)

  const [access, setAccess] = useState<AccessState>(initialAccess)
  const [billing, setBilling] = useState<Billing | null>(null)
  const [billingLoading, setBillingLoading] = useState(hasPayPalSubscription)

  const [dialogOpen, setDialogOpen] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [cancelError, setCancelError] = useState<string | null>(null)
  const [justCancelled, setJustCancelled] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  // Plan and next billing date are not stored in the DB — ask the server (which asks PayPal).
  useEffect(() => {
    if (!hasPayPalSubscription) return
    let cancelled = false
    fetch('/api/subscriptions/status', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { access?: AccessState; plan?: PlanKey | null; nextBillingTime?: string | null } | null) => {
        if (cancelled || !data) return
        setBilling({ plan: data.plan ?? null, nextBillingTime: data.nextBillingTime ?? null })
        if (data.access) setAccess(data.access)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setBillingLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [hasPayPalSubscription])

  const trimmed = name.trim()
  const nameChanged = trimmed !== savedName.trim()

  const onSave = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    if (!trimmed) {
      setNameError('השם לא יכול להישאר ריק.')
      return
    }
    setNameError(null)
    setSaving(true)
    try {
      await updateProfile({ full_name: trimmed })
      setSavedName(trimmed)
      setName(trimmed)
      toast.success('הפרטים נשמרו')
      router.refresh()
    } catch {
      setNameError('לא הצלחנו לשמור את השם. נסי שוב בעוד רגע.')
    } finally {
      setSaving(false)
    }
  }

  const onCancelSubscription = async () => {
    setCancelling(true)
    setCancelError(null)
    try {
      const res = await fetch('/api/subscriptions/cancel', { method: 'POST' })
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; accessUntil?: string | null; message?: string }
      if (!res.ok || !body.ok) {
        setCancelError(body.message ?? 'לא הצלחנו לבטל את המנוי. נסי שוב בעוד רגע.')
        return
      }
      const until = body.accessUntil && Date.parse(body.accessUntil) > Date.now() ? body.accessUntil : null
      setAccess(until ? { kind: 'cancelled', hasAccess: true, until } : { kind: 'ended', hasAccess: false })
      setBilling((b) => (b ? { ...b, nextBillingTime: null } : b))
      setJustCancelled(true)
      setDialogOpen(false)
      void refreshProfile()
      router.refresh()
    } catch {
      setCancelError('החיבור נקטע. בדקי את החיבור לאינטרנט ונסי שוב.')
    } finally {
      setCancelling(false)
    }
  }

  const onSignOut = async () => {
    setSigningOut(true)
    await signOut()
    router.push('/')
    router.refresh()
  }

  const planLabel = billing?.plan ? PLAN_LABEL[billing.plan] : 'מנוי'
  const pending = <span className="acct-skeleton" aria-label="טוען" />
  // The yearly plan is one year with no renewal: there is no future charge to stop, so no cancel button.
  // (Ending it early with a pro-rata refund goes through /cancel.)
  const fixedTerm = access.kind === 'active' && access.plan === 'yearly'
  const canCancel = hasPayPalSubscription && cancelAvailable && !fixedTerm && (access.kind === 'active' || access.kind === 'suspended')
  const nextBilling = formatHebrewDate(billing?.nextBillingTime)

  let title: string
  let chip: { tone: 'gold' | 'outline'; text: string }
  let blurb: string | null = null
  const rows: { label: string; value: ReactNode }[] = []

  switch (access.kind) {
    case 'admin':
      title = 'גישה מלאה'
      chip = { tone: 'gold', text: accessLabel(access) }
      blurb = 'לחשבון מנהלת יש גישה לכל התכנים, ללא מנוי.'
      break
    case 'active':
      title = planLabel
      chip = { tone: 'gold', text: 'פעיל' }
      if (hasPayPalSubscription) {
        rows.push({ label: 'מחיר', value: billingLoading ? pending : billing?.plan ? <Price plan={billing.plan} /> : '—' })
        if (fixedTerm) {
          rows.push({ label: 'בתוקף עד', value: formatHebrewDate(access.endsAt) ?? '—' })
          blurb = 'מנוי לשנה אחת. הוא אינו מתחדש אוטומטית, ולא יבוצעו חיובים נוספים.'
        } else {
          rows.push({ label: 'החיוב הבא', value: billingLoading ? pending : (nextBilling ?? '—') })
        }
      } else {
        blurb = 'המנוי שלך הופעל ישירות על ידי הסטודיו.'
      }
      break
    case 'cancelled':
      title = planLabel
      chip = { tone: 'outline', text: 'בוטל' }
      blurb = 'לא יבוצעו חיובים נוספים. אפשר לחדש את המנוי בכל רגע.'
      rows.push({ label: 'הגישה פתוחה עד', value: formatHebrewDate(access.until) ?? '—' })
      break
    case 'trial':
      title = 'תקופת ניסיון'
      chip = { tone: 'gold', text: trialRemainingText(access.daysLeft) }
      blurb = 'גישה מלאה לכל השיעורים. כדי להמשיך אחרי הניסיון — בחרי מנוי.'
      rows.push({ label: 'הניסיון מסתיים', value: formatHebrewDate(access.endsAt) ?? '—' })
      break
    case 'trial_expired':
      title = 'תקופת הניסיון הסתיימה'
      chip = { tone: 'outline', text: 'ללא גישה' }
      blurb = 'כדי לחזור לספרייה — בחרי את המנוי שמתאים לך.'
      break
    case 'suspended':
      title = planLabel
      chip = { tone: 'outline', text: 'מושהה' }
      blurb = 'החיוב האחרון ב-PayPal לא עבר, ולכן הגישה מושהית. עדכני את אמצעי התשלום בחשבון ה-PayPal שלך — המנוי יחזור לפעול מעצמו.'
      break
    case 'ended':
      title = 'המנוי הסתיים'
      chip = { tone: 'outline', text: 'ללא גישה' }
      blurb = 'נשמח לראות אותך שוב. אפשר להצטרף מחדש בכל רגע.'
      break
    default:
      title = 'אין מנוי פעיל'
      chip = { tone: 'outline', text: 'ללא גישה' }
      blurb = 'בחרי מנוי כדי לפתוח את כל הספרייה.'
  }
  if (memberSince) rows.push({ label: 'חברה מאז', value: formatHebrewDate(memberSince) ?? '—' })

  const needsPlan = access.kind !== 'admin' && access.kind !== 'active'

  return (
    <div className="grid items-start gap-x-12 gap-y-16 lg:grid-cols-12">
      <section className="lg:col-span-7" aria-labelledby="profile-details">
        <SectionHead num="01" label="פרטים" title="פרטים אישיים" id="profile-details" reveal={false} />
        <form className="acct-form mt-8 border-t border-ink pt-8" onSubmit={onSave}>
          <Field
            label="שם מלא"
            name="fullName"
            autoComplete="name"
            required
            maxLength={120}
            error={nameError}
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              if (nameError) setNameError(null)
            }}
          />
          <Field label="אימייל" name="email" type="email" value={email} readOnly disabled hint="כתובת האימייל משמשת לכניסה ואי אפשר לשנות אותה כאן." />
          <Button type="submit" className="justify-self-start" arrow disabled={saving || !nameChanged || !user} aria-busy={saving || undefined}>
            {saving ? 'שומרת…' : 'שמירה'}
          </Button>
        </form>
      </section>

      <aside className="lg:col-span-5 lg:row-span-2" aria-labelledby="profile-plan">
        <SectionHead num="02" label="המנוי שלי" reveal={false} />
        <Card tone="ink" pad="lg" className="mt-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h2 id="profile-plan" className="type-h3">
              {title}
            </h2>
            <Chip tone={chip.tone}>{chip.text}</Chip>
          </div>
          {blurb && <p className="acct-small mt-4">{blurb}</p>}

          {justCancelled && (
            <Notice tone="success" title="המנוי בוטל" className="mt-6">
              {access.kind === 'cancelled'
                ? `לא יבוצעו חיובים נוספים, והגישה שלך פתוחה עד ${formatHebrewDate(access.until)}.`
                : 'לא יבוצעו חיובים נוספים.'}
            </Notice>
          )}

          {rows.length > 0 && (
            <dl className="acct-rows mt-8">
              {rows.map((row) => (
                <div key={row.label}>
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
          )}

          <div className="mt-10 grid gap-4">
            {needsPlan ? (
              <ButtonLink href="/packages" tone="dark" block arrow>
                {access.kind === 'cancelled' || access.kind === 'ended' ? 'חידוש המנוי' : access.kind === 'suspended' ? 'למסלולי המנוי' : 'בחירת מנוי'}
              </ButtonLink>
            ) : (
              <ButtonLink href="/videos" tone="dark" block arrow>
                לספריית השיעורים
              </ButtonLink>
            )}
            {needsPlan && access.hasAccess && (
              <ButtonLink href="/videos" tone="dark" variant="secondary" block>
                לספריית השיעורים
              </ButtonLink>
            )}
            {canCancel && (
              <Button
                variant="quiet"
                tone="dark"
                size="sm"
                className="justify-self-start"
                onClick={() => {
                  setCancelError(null)
                  setDialogOpen(true)
                }}
              >
                ביטול המנוי
              </Button>
            )}
            {fixedTerm && (
              <p className="acct-small">
                המנוי השנתי מסתיים מעצמו בסוף השנה, בלי חיוב נוסף. אין החזר כספי על ביטול באמצע התקופה — הפירוט ב<Link href="/terms#cancel" className="acct-link">תקנון</Link>.
              </p>
            )}
            {access.kind === 'active' && hasPayPalSubscription && !cancelAvailable && !fixedTerm && (
              <p className="acct-small">ביטול מקוון אינו זמין כרגע — אפשר לבטל ישירות בחשבון ה-PayPal שלך.</p>
            )}
          </div>
        </Card>
      </aside>

      <NewsletterConsent />

      <section className="lg:col-span-7" aria-labelledby="profile-account">
        <SectionHead num="03" label="חשבון" title="יציאה מהחשבון" id="profile-account" reveal={false} />
        <div className="mt-8 grid justify-items-start gap-5 border-t border-ink pt-8">
          <p className="type-body">תוכלי להיכנס שוב בכל רגע עם האימייל והסיסמה, או עם Google.</p>
          <Button variant="secondary" onClick={onSignOut} disabled={signingOut} aria-busy={signingOut || undefined}>
            {signingOut ? 'מנתקת…' : 'התנתקות'}
          </Button>
        </div>
      </section>

      <ConfirmDialog
        open={dialogOpen}
        title="לבטל את המנוי?"
        keepLabel="להשאיר את המנוי"
        confirmLabel="כן, לבטל"
        busyLabel="מבטלת…"
        busy={cancelling}
        error={cancelError}
        onConfirm={onCancelSubscription}
        onClose={() => {
          if (!cancelling) setDialogOpen(false)
        }}
      >
        {access.kind === 'suspended' ? (
          <p>המנוי המושהה יבוטל ב-PayPal ולא יבוצעו חיובים נוספים.</p>
        ) : (
          <p>
            החיובים ייפסקו, והגישה שלך לשיעורים תישאר פתוחה{' '}
            {nextBilling ? (
              <>
                עד <strong className="font-medium text-ink">{nextBilling}</strong> — סוף התקופה שכבר שולמה.
              </>
            ) : (
              'עד סוף התקופה שכבר שולמה.'
            )}{' '}
            אפשר לחזור ולהצטרף בכל רגע.
          </p>
        )}
      </ConfirmDialog>
    </div>
  )
}

/**
 * Newsletter consent (profiles.marketing_opt_in) — the one billing-adjacent column a user may
 * change herself (see protect_profile_columns). Renders nothing until the column exists.
 * Receipts, payment and account e-mails are not affected by this switch.
 */
function NewsletterConsent() {
  const { user, profile, refreshProfile } = useAuth()
  const stored = (profile as { marketing_opt_in?: boolean | null } | null)?.marketing_opt_in
  const [value, setValue] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)

  if (!user || stored === undefined || stored === null) return null
  const checked = value ?? stored

  const onToggle = async (next: boolean) => {
    const supabase = createClientSupabase()
    if (!supabase || busy) return
    setBusy(true)
    setValue(next)
    const { error } = await supabase.from('profiles').update({ marketing_opt_in: next }).eq('id', user.id)
    if (error) {
      setValue(!next)
      toast.error('לא הצלחנו לשמור. נסי שוב בעוד רגע.')
    } else {
      toast.success(next ? 'נרשמת לעדכונים במייל' : 'הוסרת מהעדכונים במייל')
      void refreshProfile()
    }
    setBusy(false)
  }

  return (
    <section className="lg:col-span-7" aria-labelledby="profile-newsletter">
      <h2 id="profile-newsletter" className="type-h4 border-b border-ink pb-3">
        עדכונים במייל
      </h2>
      <label className="mt-6 flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          className="mt-1 h-[1.125rem] w-[1.125rem] flex-none accent-ink"
          checked={checked}
          disabled={busy}
          onChange={(e) => void onToggle(e.target.checked)}
        />
        <span className="type-body">
          אני מאשרת לקבל במייל ניוזלטר ועדכונים על שיעורים חדשים. אפשר לבטל בכל רגע — כאן, או בקישור שבתחתית כל מייל.
          <span className="mt-1 block text-sm text-muted">אישורי תשלום והודעות על המנוי שלך יישלחו בכל מקרה.</span>
        </span>
      </label>
    </section>
  )
}
