'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useState } from 'react'
import { PayPalButtons, PayPalScriptProvider, usePayPalScriptReducer } from '@paypal/react-paypal-js'
import { Button, ButtonLink, CheckIcon, Chip } from '@/components/site'
import { PurchaseDisclosure } from '@/components/legal/PurchaseDisclosure'
import { PRICING } from '@/content/home'
import { useAuth } from '@/contexts/AuthContext'
import { formatHebrewDate, trialRemainingText, type AccessState } from '@/lib/access'
import { Notice } from './Notice'
import './account.css'

type PlanKey = 'monthly' | 'yearly'

export type CheckoutConfig = {
  clientId: string
  plans: Record<PlanKey, string>
} | null

type Phase =
  | { kind: 'idle' }
  | { kind: 'cancelled' }
  | { kind: 'activating'; plan: PlanKey }
  | { kind: 'success'; plan: PlanKey }
  | { kind: 'error'; plan: PlanKey; message: string; retryId: string | null }

const PLAN_NAME: Record<PlanKey, string> = { monthly: 'המנוי החודשי', yearly: 'המנוי השנתי' }
const RETURN_TO = '/packages'

function PayPalSubscribe({
  planId,
  userId,
  disabled,
  onApproved,
  onCancelled,
  onFailed,
}: {
  planId: string
  userId: string
  disabled: boolean
  onApproved: (subscriptionId: string) => Promise<void>
  onCancelled: () => void
  onFailed: () => void
}) {
  const [{ isPending, isRejected }] = usePayPalScriptReducer()

  if (isRejected) {
    return <p className="acct-paypal-note">לא הצלחנו לטעון את PayPal. רענני את העמוד ונסי שוב.</p>
  }
  return (
    <>
      {isPending && (
        <p className="acct-paypal-note" role="status">
          טוענת את PayPal…
        </p>
      )}
      <PayPalButtons
        style={{ layout: 'vertical', shape: 'rect', color: 'black', label: 'subscribe', tagline: false, height: 48 }}
        disabled={disabled}
        forceReRender={[planId, userId]}
        createSubscription={(_data, actions) =>
          // custom_id ties the PayPal subscription to this account; the server checks it.
          actions.subscription.create({ plan_id: planId, custom_id: userId })
        }
        onApprove={async (data) => {
          if (data.subscriptionID) await onApproved(data.subscriptionID)
          else onFailed()
        }}
        onCancel={onCancelled}
        onError={onFailed}
      />
    </>
  )
}

/**
 * /packages body. The server decides who the visitor is (`userId`, `access`)
 * and whether checkout is configured; the browser only ever reports a PayPal
 * subscription id back to POST /api/subscriptions/activate.
 */
export function Plans({ userId, access, checkout }: { userId: string | null; access: AccessState; checkout: CheckoutConfig }) {
  const router = useRouter()
  const { refreshProfile } = useAuth()
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })

  const activate = useCallback(
    async (plan: PlanKey, subscriptionId: string) => {
      setPhase({ kind: 'activating', plan })
      try {
        const res = await fetch('/api/subscriptions/activate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subscriptionID: subscriptionId }),
        })
        const body = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string }
        if (!res.ok || !body.ok) {
          setPhase({
            kind: 'error',
            plan,
            retryId: subscriptionId,
            message: body.message ?? 'לא הצלחנו להפעיל את המנוי. אם חויבת, הוא יופעל אוטומטית בדקות הקרובות.',
          })
          return
        }
        setPhase({ kind: 'success', plan })
        void refreshProfile()
        router.refresh()
      } catch {
        setPhase({
          kind: 'error',
          plan,
          retryId: subscriptionId,
          message: 'החיבור נקטע בזמן הפעלת המנוי. אם חויבת, הוא יופעל אוטומטית בדקות הקרובות.',
        })
      }
    },
    [refreshProfile, router],
  )

  if (phase.kind === 'success') {
    return (
      <div className="acct-done" role="status">
        <span className="acct-done-mark">
          <CheckIcon size={20} />
        </span>
        <h2 className="type-h2">המנוי שלך פעיל</h2>
        <p className="type-body">
          תודה שהצטרפת. {PLAN_NAME[phase.plan]} הופעל, וכל הספרייה פתוחה בפנייך. אישור נשלח אלייך גם במייל.
        </p>
        <div className="acct-actions">
          <ButtonLink href="/videos" arrow>
            לספריית השיעורים
          </ButtonLink>
          <ButtonLink href="/profile" variant="quiet">
            לניהול המנוי
          </ButtonLink>
        </div>
      </div>
    )
  }

  const subscribed = access.kind === 'active'
  const isAdmin = access.kind === 'admin'
  const canBuy = !!userId && !subscribed && !isAdmin
  const busy = phase.kind === 'activating'

  const plans = (
    <div className="acct-plans">
      {PRICING.plans.map((plan) => {
        const key = plan.id as PlanKey
        const featured = plan.featured
        return (
          <article
            key={plan.id}
            className={`acct-plan ${featured ? 'on-dark' : ''}`}
            data-featured={featured || undefined}
            aria-labelledby={`plan-${plan.id}`}
          >
            <header className="acct-plan-head">
              <h2 id={`plan-${plan.id}`} className="type-label">
                {plan.label}
              </h2>
              {plan.badge && <Chip tone="gold">{plan.badge}</Chip>}
            </header>
            <p className="acct-price">
              <span className="acct-price-num" dir="ltr">
                <small>₪</small>
                {plan.price}
              </span>
              <span className="acct-price-per">{plan.per}</span>
            </p>
            <ul className="acct-plan-list">
              {plan.features.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>

            <div className="acct-plan-cta">
              {!userId && (
                <ButtonLink
                  href={`/register?next=${encodeURIComponent(RETURN_TO)}`}
                  variant={featured ? 'primary' : 'secondary'}
                  tone={featured ? 'dark' : 'light'}
                  block
                  arrow
                >
                  הרשמה והצטרפות
                </ButtonLink>
              )}

              {canBuy && !checkout && (
                <p className="acct-soon" role="note">
                  התשלום יופעל בקרוב
                </p>
              )}

              {canBuy && checkout && (
                <>
                  {phase.kind === 'error' && phase.plan === key && (
                    <Notice tone="error" title="המנוי עדיין לא הופעל">
                      {phase.message}
                      {phase.retryId && (
                        <>
                          {' '}
                          <button type="button" className="acct-link" onClick={() => void activate(key, phase.retryId!)}>
                            נסי שוב
                          </button>
                        </>
                      )}
                    </Notice>
                  )}
                  {busy && phase.plan === key ? (
                    <p className="acct-soon" role="status">
                      מפעילה את המנוי…
                    </p>
                  ) : (
                    <div className="acct-paypal">
                      <PurchaseDisclosure plan={key} />
                      <PayPalSubscribe
                        planId={checkout.plans[key]}
                        userId={userId!}
                        disabled={busy}
                        onApproved={(id) => activate(key, id)}
                        onCancelled={() => setPhase({ kind: 'cancelled' })}
                        onFailed={() =>
                          setPhase({
                            kind: 'error',
                            plan: key,
                            retryId: null,
                            message: 'התשלום לא הושלם ב-PayPal. אפשר לנסות שוב.',
                          })
                        }
                      />
                      <p className="acct-paypal-note">
                        {key === 'yearly'
                          ? 'תשלום מאובטח ב-PayPal · תשלום אחד · בלי חידוש אוטומטי'
                          : 'תשלום מאובטח ב-PayPal · חידוש אוטומטי · ביטול בכל עת'}
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          </article>
        )
      })}
    </div>
  )

  return (
    <>
      {/* ── Where the visitor stands ── */}
      {!userId && (
        <Notice tone="info" title="כדי להצטרף צריך חשבון">
          ההרשמה לוקחת דקה ופותחת תקופת ניסיון עם גישה לכל השיעורים. כבר רשומה?{' '}
          <Link href={`/login?next=${encodeURIComponent(RETURN_TO)}`} className="acct-link">
            כניסה
          </Link>
        </Notice>
      )}
      {isAdmin && (
        <Notice tone="info" title="חשבון מנהלת">
          יש לך גישה מלאה לכל התכנים — אין צורך במנוי.
        </Notice>
      )}
      {subscribed && (
        <div className="acct-done">
          <Chip tone="gold">מנוי פעיל</Chip>
          <h2 className="type-h3">את כבר מנויה</h2>
          <p className="type-body">כל הספרייה פתוחה בפנייך. את פרטי החיוב והביטול תמצאי באזור האישי.</p>
          <div className="acct-actions">
            <ButtonLink href="/videos" arrow>
              לספריית השיעורים
            </ButtonLink>
            <ButtonLink href="/profile" variant="quiet">
              לניהול המנוי
            </ButtonLink>
          </div>
        </div>
      )}
      {access.kind === 'trial' && (
        <Notice tone="info" title={`תקופת ניסיון — ${trialRemainingText(access.daysLeft)}`}>
          {/* Without checkout the next notice says payment opens soon — don't promise "now" above it. */}
          {checkout
            ? `אפשר להצטרף כבר עכשיו, או להמשיך ליהנות מהניסיון עד ${formatHebrewDate(access.endsAt)}.`
            : `הגישה לכל השיעורים פתוחה עד ${formatHebrewDate(access.endsAt)}.`}
        </Notice>
      )}
      {access.kind === 'trial_expired' && (
        <Notice tone="info" title="תקופת הניסיון הסתיימה">
          כדי להמשיך לתרגל — בחרי את המנוי שמתאים לך.
        </Notice>
      )}
      {access.kind === 'cancelled' && (
        <Notice tone="info" title="המנוי שלך בוטל">
          הגישה שלך פתוחה עד {formatHebrewDate(access.until)}. מנוי חדש יתחיל ויחויב מיד עם ההצטרפות.
        </Notice>
      )}
      {access.kind === 'suspended' && (
        <Notice tone="error" title="המנוי שלך מושהה">
          החיוב האחרון ב-PayPal לא עבר. אפשר לעדכן את אמצעי התשלום בחשבון ה-PayPal שלך, או לבטל את המנוי המושהה{' '}
          <Link href="/profile" className="acct-link">
            באזור האישי
          </Link>{' '}
          ולהצטרף מחדש.
        </Notice>
      )}
      {access.kind === 'ended' && (
        <Notice tone="info" title="המנוי שלך הסתיים">
          נשמח לראות אותך שוב — בחרי מנוי כדי לחזור לספרייה.
        </Notice>
      )}
      {canBuy && !checkout && (
        <Notice tone="info" title="התשלום יופעל בקרוב" className="mt-4">
          אנחנו משלימות את חיבור התשלומים. בינתיים החשבון שלך פעיל, ונעדכן כאן ברגע שאפשר יהיה להצטרף.
        </Notice>
      )}
      {phase.kind === 'cancelled' && (
        <Notice tone="info" title="התשלום בוטל" className="mt-4">
          לא בוצע חיוב. אפשר לנסות שוב מתי שנוח לך.{' '}
          <Button variant="quiet" size="sm" onClick={() => setPhase({ kind: 'idle' })}>
            הבנתי
          </Button>
        </Notice>
      )}

      {canBuy && checkout ? (
        <PayPalScriptProvider
          options={{
            clientId: checkout.clientId,
            vault: true,
            intent: 'subscription',
            currency: 'ILS',
            locale: 'he_IL',
            components: 'buttons',
          }}
        >
          {plans}
        </PayPalScriptProvider>
      ) : (
        plans
      )}
    </>
  )
}
