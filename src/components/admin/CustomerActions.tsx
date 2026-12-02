'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent, type ReactNode } from 'react'
import toast from 'react-hot-toast'
import { Button, Field } from '@/components/site'
import { TRIAL_DAYS } from '@/lib/access'
import { ConfirmDialog, Modal, adminRequest } from './Modal'
import { displayName, isPayPalManaged, userStatus, type AdminUser } from './model'

type ProfileAction = 'grant_access' | 'revoke_access' | 'restart_trial' | 'make_admin' | 'remove_admin'
type Pending = { kind: 'profile'; action: ProfileAction } | { kind: 'sync' }

type Copy = { title: string; body: (name: string) => string; confirm: string; done: string; danger?: boolean }

const PROFILE_COPY: Record<ProfileAction, Copy> = {
  grant_access: {
    title: 'להעניק גישה מלאה?',
    body: (name) => `${name} תקבל גישה לכל השיעורים בלי תשלום, עד שתבטלי. יישלח אליה מייל שמספר לה על כך.`,
    confirm: 'כן, להעניק גישה',
    done: 'הגישה הוענקה',
  },
  revoke_access: {
    title: 'לבטל את הגישה שהוענקה?',
    body: (name) => `${name} לא תוכל יותר לצפות בשיעורים למנויות. אפשר להעניק שוב בכל רגע.`,
    confirm: 'כן, לבטל גישה',
    done: 'הגישה בוטלה',
    danger: true,
  },
  restart_trial: {
    title: 'להתחיל ניסיון חדש?',
    body: (name) => `${name} תקבל ${TRIAL_DAYS} ימי ניסיון חדשים, החל מהיום.`,
    confirm: 'כן, ניסיון חדש',
    done: 'הניסיון התחיל מחדש',
  },
  make_admin: {
    title: 'להפוך למנהלת?',
    body: (name) => `${name} תוכל להיכנס לאזור הניהול: לראות את כל הלקוחות, לשנות גישה ולשלוח הודעות.`,
    confirm: 'כן, להפוך למנהלת',
    done: 'נוספה כמנהלת',
    danger: true,
  },
  remove_admin: {
    title: 'להסיר הרשאת ניהול?',
    body: (name) => `${name} לא תוכל יותר להיכנס לאזור הניהול.`,
    confirm: 'כן, להסיר',
    done: 'הרשאת הניהול הוסרה',
    danger: true,
  },
}

const SYNC_COPY: Copy = {
  title: 'לסנכרן עם PayPal עכשיו?',
  body: (name) => `נבדוק ב־PayPal מה מצב המנוי של ${name} ונעדכן את האתר בהתאם. שום דבר לא משתנה ב־PayPal עצמו.`,
  confirm: 'כן, לסנכרן',
  done: 'המצב עודכן מול PayPal',
}

function ActionBlock({ title, note, children }: { title: string; note: string; children?: ReactNode }) {
  return (
    <section className="border-b border-line py-6">
      <h3 className="font-medium">{title}</h3>
      <p className="mt-1 text-sm leading-relaxed text-ink-soft">{note}</p>
      {children && <div className="mt-4 flex flex-wrap gap-3">{children}</div>}
    </section>
  )
}

/** The safe actions of the customer page. Every one is confirmed first and re-checked on the server. */
export function CustomerActions({
  user,
  now,
  isSelf,
  paypalConnected,
  templates,
}: {
  user: AdminUser
  now: number
  isSelf: boolean
  /** PayPal API credentials are configured (otherwise there is nothing to sync against) */
  paypalConnected: boolean
  /** Ready-made e-mails: value + Hebrew label (from src/lib/emails/copy.ts) */
  templates: { value: string; label: string }[]
}) {
  const router = useRouter()
  const [pending, setPending] = useState<Pending | null>(null)
  const [busy, setBusy] = useState(false)
  const [mailOpen, setMailOpen] = useState(false)

  const name = displayName(user)
  const status = userStatus(user, now)
  const admin = status === 'admin'
  const manual = status === 'manual'
  const paid = isPayPalManaged(status)
  const hasPayPal = !!user.paypal_subscription_id
  const copy = pending ? (pending.kind === 'profile' ? PROFILE_COPY[pending.action] : SYNC_COPY) : null
  const act = (action: ProfileAction) => () => setPending({ kind: 'profile', action })

  const run = async () => {
    if (!pending || !copy) return
    setBusy(true)
    try {
      if (pending.kind === 'profile') {
        await adminRequest(`/api/admin/users/${user.id}`, 'PATCH', { action: pending.action })
      } else {
        await adminRequest(`/api/admin/users/${user.id}/sync`, 'POST', {})
      }
      toast.success(copy.done)
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'משהו השתבש. נסי שוב')
    } finally {
      setBusy(false)
      setPending(null)
    }
  }

  return (
    <div className="border-t border-ink">
      {admin ? (
        <ActionBlock title="גישה לשיעורים" note="למנהלת יש גישה מלאה לכל השיעורים." />
      ) : manual ? (
        <ActionBlock title="גישה לשיעורים" note="הגישה הוענקה ידנית, בלי תשלום. היא נשארת עד שתבטלי אותה.">
          <Button variant="secondary" size="sm" className="adm-danger" onClick={act('revoke_access')}>
            ביטול הגישה
          </Button>
        </ActionBlock>
      ) : paid ? (
        <ActionBlock title="גישה לשיעורים" note="מנוי בתשלום. ביטול, החזר כספי או שינוי נעשים בחשבון ה־PayPal, והאתר מתעדכן לבד." />
      ) : (
        <>
          <ActionBlock title="גישה במתנה" note="גישה מלאה לכל השיעורים בלי תשלום, עד שתבטלי. יישלח אליה מייל.">
            <Button size="sm" onClick={act('grant_access')}>
              הענקת גישה
            </Button>
          </ActionBlock>
          <ActionBlock title="תקופת ניסיון" note={`${TRIAL_DAYS} ימי ניסיון חדשים, החל מהיום.`}>
            <Button variant="secondary" size="sm" onClick={act('restart_trial')}>
              ניסיון חדש מהיום
            </Button>
          </ActionBlock>
        </>
      )}

      {hasPayPal && (
        <ActionBlock
          title="סנכרון עם PayPal"
          note={
            paypalConnected
              ? 'האתר מתעדכן מ־PayPal לבד. אם משהו נראה לא מעודכן — אפשר לבדוק עכשיו.'
              : 'PayPal עדיין לא מחובר לאתר, ולכן אי אפשר לסנכרן.'
          }
        >
          <Button variant="secondary" size="sm" disabled={!paypalConnected} onClick={() => setPending({ kind: 'sync' })}>
            סנכרון עכשיו
          </Button>
        </ActionBlock>
      )}

      <ActionBlock
        title="שליחת מייל"
        note={user.email ? 'מייל מוכן מראש או הודעה אישית. נשלח מיד ונרשם ברשימת המיילים שלה.' : 'ללקוחה אין כתובת מייל.'}
      >
        <Button variant="secondary" size="sm" disabled={!user.email} onClick={() => setMailOpen(true)}>
          שליחת מייל…
        </Button>
      </ActionBlock>

      {admin ? (
        <ActionBlock
          title="הרשאת ניהול"
          note={isSelf ? 'אי אפשר להסיר את הרשאת הניהול של עצמך.' : 'מנהלת רואה את כל הלקוחות ויכולה לשנות גישה ולשלוח הודעות.'}
        >
          {!isSelf && (
            <Button variant="secondary" size="sm" className="adm-danger" onClick={act('remove_admin')}>
              הסרת הרשאת ניהול
            </Button>
          )}
        </ActionBlock>
      ) : (
        <ActionBlock title="הרשאת ניהול" note="רק למי שעוזרת לך לנהל את האתר.">
          <Button variant="secondary" size="sm" onClick={act('make_admin')}>
            הפיכה למנהלת
          </Button>
        </ActionBlock>
      )}

      <ConfirmDialog
        open={!!pending}
        title={copy?.title ?? ''}
        confirmLabel={copy?.confirm ?? ''}
        danger={copy?.danger}
        busy={busy}
        onConfirm={run}
        onCancel={() => setPending(null)}
      >
        {copy ? copy.body(name) : null}
      </ConfirmDialog>

      <Modal open={mailOpen} onClose={() => setMailOpen(false)} labelledBy="adm-mail-title">
        <SendEmailForm
          userId={user.id}
          name={name}
          email={user.email ?? ''}
          templates={templates}
          onDone={() => {
            setMailOpen(false)
            router.refresh()
          }}
          onCancel={() => setMailOpen(false)}
        />
      </Modal>
    </div>
  )
}

function SendEmailForm({
  userId,
  name,
  email,
  templates,
  onDone,
  onCancel,
}: {
  userId: string
  name: string
  email: string
  templates: { value: string; label: string }[]
  onDone: () => void
  onCancel: () => void
}) {
  const [template, setTemplate] = useState(templates[0]?.value ?? 'custom')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [errors, setErrors] = useState<{ subject?: string; body?: string }>({})
  const [confirming, setConfirming] = useState(false)
  const [sending, setSending] = useState(false)
  const custom = template === 'custom'

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!confirming) {
      const next: typeof errors = {}
      if (custom && !subject.trim()) next.subject = 'חסר נושא'
      if (custom && !body.trim()) next.body = 'חסר תוכן'
      setErrors(next)
      if (Object.keys(next).length === 0) setConfirming(true)
      return
    }
    setSending(true)
    try {
      await adminRequest('/api/admin/send-email', 'POST', {
        userId,
        template,
        ...(custom ? { subject: subject.trim(), body: body.trim() } : {}),
      })
      toast.success('המייל נשלח')
      onDone()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'המייל לא נשלח. נסי שוב')
      setConfirming(false)
    } finally {
      setSending(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-5 p-6 sm:p-8">
      <div>
        <h2 id="adm-mail-title" className="type-h4">
          שליחת מייל
        </h2>
        <p className="mt-2 break-words text-sm text-ink-soft">
          אל {name}
          {email && email !== name && (
            <>
              {' '}
              · <span dir="ltr">{email}</span>
            </>
          )}
        </p>
      </div>

      <Field
        as="select"
        label="איזה מייל"
        value={template}
        disabled={confirming}
        onChange={(e) => {
          setTemplate(e.target.value)
          setErrors({})
        }}
      >
        {templates.map((t) => (
          <option key={t.value} value={t.value}>
            {t.label}
          </option>
        ))}
        <option value="custom">הודעה אישית (טקסט חופשי)</option>
      </Field>

      {custom ? (
        <>
          <Field
            label="נושא"
            value={subject}
            maxLength={150}
            required
            disabled={confirming}
            error={errors.subject}
            onChange={(e) => setSubject(e.target.value)}
          />
          <Field
            as="textarea"
            label="תוכן"
            value={body}
            maxLength={5000}
            rows={6}
            required
            disabled={confirming}
            error={errors.body}
            hint="טקסט פשוט. ירידת שורה נשמרת. המייל ייפתח ב״שלום״ ובשם שלה."
            onChange={(e) => setBody(e.target.value)}
          />
        </>
      ) : (
        <p className="text-sm leading-relaxed text-ink-soft">
          מייל מוכן בעיצוב האתר. הפרטים שבו (מסלול, תאריכים) נלקחים מהכרטיס שלה כפי שהוא עכשיו.
        </p>
      )}

      {confirming && (
        <p className="border border-ink bg-cream p-4 text-[0.9375rem] font-medium" role="status">
          לשלוח עכשיו? אחרי השליחה אי אפשר לבטל.
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={confirming ? () => setConfirming(false) : onCancel} disabled={sending}>
          {confirming ? 'חזרה לעריכה' : 'ביטול'}
        </Button>
        <Button type="submit" disabled={sending}>
          {sending ? 'שולחת…' : confirming ? 'כן, לשלוח' : 'המשך'}
        </Button>
      </div>
    </form>
  )
}
