'use client'

import { useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { Button, CheckIcon, Chip, CloseIcon, Field } from '@/components/site'
import { ConfirmDialog, adminRequest } from './Modal'
import { AUDIENCE_LABEL, inAudience, type Audience } from './model'

type Recipient = { id: string; name: string; email: string | null; user_type: string | null; optIn: boolean }
type Target = Audience | 'specific'
type Channel = 'both' | 'email' | 'site'
type Delivery = 'sent' | 'failed' | 'skipped' | 'not_opted_in' | null

type BroadcastResponse = {
  count: number
  email: { sent: number; failed: number; skipped: number; notOptedIn?: number } | null
  site: { sent: number; failed: number } | null
  results: { id: string; name: string; email: Delivery; site: Delivery }[]
}

type SentMessage = BroadcastResponse & { key: number; subject: string; to: string }

const TARGETS: Target[] = ['all', 'subscription', 'trial', 'free', 'specific']

const CHANNELS: { value: Channel; label: string; note: string }[] = [
  { value: 'both', label: 'ניוזלטר במייל וגם הודעה באתר', note: 'במייל ובפעמון שבאתר' },
  { value: 'email', label: 'ניוזלטר במייל בלבד', note: 'במייל' },
  { value: 'site', label: 'הודעה באתר בלבד', note: 'בפעמון שבאתר' },
]

const DELIVERY_LABEL: Record<Exclude<Delivery, null>, string> = {
  sent: 'נשלח',
  failed: 'נכשל',
  skipped: 'אין כתובת מייל',
  not_opted_in: 'לא אישרה ניוזלטר',
}

function DeliveryCell({ value }: { value: Delivery }) {
  if (value === null) return <span className="text-muted">—</span>
  return (
    <span className={value === 'sent' ? 'text-success' : value === 'failed' ? 'font-medium text-danger' : 'text-muted'}>
      {DELIVERY_LABEL[value]}
    </span>
  )
}

export function MessageComposer({ users }: { users: Recipient[] }) {
  const [target, setTarget] = useState<Target>('all')
  const [channel, setChannel] = useState<Channel>('both')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [errors, setErrors] = useState<{ subject?: string; body?: string; target?: string }>({})
  const [confirming, setConfirming] = useState(false)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState<SentMessage[]>([])

  const audienceCounts = useMemo(() => {
    const counts = {} as Record<Audience, number>
    for (const a of ['all', 'subscription', 'trial', 'free'] as const) counts[a] = users.filter((u) => inAudience(u, a)).length
    return counts
  }, [users])

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = q ? users.filter((u) => u.name.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q)) : users
    return list.slice(0, 50)
  }, [users, search])

  const selectedUsers = users.filter((u) => selected.has(u.id))
  const recipientCount = target === 'specific' ? selected.size : audienceCounts[target]
  /** Of the chosen recipients, how many agreed to marketing e-mail and have an address. */
  const emailCount = users.filter(
    (u) => u.optIn && !!u.email && (target === 'specific' ? selected.has(u.id) : inAudience(u, target)),
  ).length
  const targetLabel = target === 'specific' ? 'בחירה ידנית' : AUDIENCE_LABEL[target]
  const channelNote = CHANNELS.find((c) => c.value === channel)?.note ?? ''

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
    setErrors((prev) => ({ ...prev, target: undefined }))
  }

  const review = (e: React.FormEvent) => {
    e.preventDefault()
    const next: typeof errors = {}
    if (!subject.trim()) next.subject = 'חסר נושא להודעה'
    if (!body.trim()) next.body = 'חסר תוכן להודעה'
    if (recipientCount === 0) next.target = target === 'specific' ? 'בחרי לפחות נמענת אחת' : 'אין נמענות בקבוצה הזו'
    setErrors(next)
    if (Object.keys(next).length === 0) setConfirming(true)
  }

  const send = async () => {
    setSending(true)
    try {
      const data = await adminRequest<BroadcastResponse>('/api/admin/broadcast', 'POST', {
        subject: subject.trim(),
        body: body.trim(),
        channel,
        ...(target === 'specific' ? { userIds: [...selected] } : { audience: target }),
      })
      setSent((prev) => [{ ...data, key: prev.length + 1, subject: subject.trim(), to: targetLabel }, ...prev])
      const failed = (data.email?.failed ?? 0) + (data.site?.failed ?? 0)
      if (failed > 0) {
        toast.error('חלק מההודעות לא נשלחו. הפירוט למטה')
      } else {
        toast.success(`ההודעה נשלחה ל־${data.count} נמענות`)
        setSubject('')
        setBody('')
        setSelected(new Set())
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'ההודעה לא נשלחה. נסי שוב')
    } finally {
      setSending(false)
      setConfirming(false)
    }
  }

  return (
    <div className="grid gap-x-16 gap-y-16 lg:grid-cols-12">
      <form onSubmit={review} noValidate className="grid content-start gap-10 lg:col-span-7">
        <fieldset className="grid gap-3">
          <legend className="type-h4 mb-4 w-full border-b border-ink pb-3">למי לשלוח</legend>
          {TARGETS.map((value) => (
            <label key={value} className="adm-choice">
              <input
                type="radio"
                name="target"
                value={value}
                checked={target === value}
                onChange={() => {
                  setTarget(value)
                  setErrors((prev) => ({ ...prev, target: undefined }))
                }}
              />
              <span className="flex-1">{value === 'specific' ? 'בחירה ידנית' : AUDIENCE_LABEL[value]}</span>
              <span className="text-sm text-muted" dir="ltr">
                {value === 'specific' ? selected.size : audienceCounts[value]}
              </span>
            </label>
          ))}

          {target === 'specific' && (
            <div className="mt-2 grid gap-3 border border-line bg-chalk p-4">
              {selectedUsers.length > 0 && (
                <ul className="ng-tags" aria-label="נמענות שנבחרו">
                  {selectedUsers.map((u) => (
                    <li key={u.id}>
                      <Chip as="button" tone="paper" onClick={() => toggle(u.id)} aria-label={`הסרת ${u.name}`} aria-pressed={undefined}>
                        {u.name}
                        <CloseIcon size={12} />
                      </Chip>
                    </li>
                  ))}
                </ul>
              )}
              <input
                type="search"
                className="ng-input"
                placeholder="חיפוש לפי שם או אימייל"
                aria-label="חיפוש נמענת לפי שם או אימייל"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {matches.length === 0 ? (
                <p className="py-3 text-sm text-ink-soft">לא נמצאו משתמשות.</p>
              ) : (
                <ul className="max-h-72 overflow-y-auto border-t border-line">
                  {matches.map((u) => (
                    <li key={u.id} className="border-b border-line">
                      <label className="flex min-h-12 cursor-pointer items-center gap-3 py-2">
                        <input
                          type="checkbox"
                          className="h-[1.125rem] w-[1.125rem] flex-none accent-ink"
                          checked={selected.has(u.id)}
                          onChange={() => toggle(u.id)}
                        />
                        <span className="min-w-0">
                          <span className="block truncate">{u.name}</span>
                          {u.email && u.email !== u.name && (
                            <span className="block truncate text-sm text-muted">
                              <span dir="ltr">{u.email}</span>
                            </span>
                          )}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              {!search.trim() && users.length > matches.length && (
                <p className="text-sm text-muted">מוצגות 50 הראשונות. חפשי כדי למצוא משתמשת אחרת.</p>
              )}
            </div>
          )}
          {errors.target && (
            <p className="ng-field-error" role="alert">
              {errors.target}
            </p>
          )}
        </fieldset>

        <fieldset className="grid gap-3">
          <legend className="type-h4 mb-4 w-full border-b border-ink pb-3">איך לשלוח</legend>
          {CHANNELS.map((option) => (
            <label key={option.value} className="adm-choice">
              <input
                type="radio"
                name="channel"
                value={option.value}
                checked={channel === option.value}
                onChange={() => setChannel(option.value)}
              />
              <span>{option.label}</span>
            </label>
          ))}
          <p className="text-sm leading-relaxed text-muted">
            ניוזלטר במייל נשלח רק למי שאישרה לקבל דיוור (בהרשמה או באזור האישי). לנושא המייל מתווספת המילה ״פרסומת״, ובתחתיתו
            קישור להסרה — כך דורש החוק. הודעה באתר מגיעה לכל מי שנבחרה.
          </p>
        </fieldset>

        <div className="grid gap-5">
          <h2 className="type-h4 border-b border-ink pb-3">ההודעה</h2>
          <Field
            label="נושא"
            value={subject}
            maxLength={150}
            required
            error={errors.subject}
            onChange={(e) => {
              setSubject(e.target.value)
              setErrors((prev) => ({ ...prev, subject: undefined }))
            }}
          />
          <Field
            as="textarea"
            label="תוכן"
            value={body}
            maxLength={5000}
            rows={8}
            required
            error={errors.body}
            hint="טקסט פשוט. ירידת שורה נשמרת."
            onChange={(e) => {
              setBody(e.target.value)
              setErrors((prev) => ({ ...prev, body: undefined }))
            }}
          />
        </div>

        <div className="grid gap-3 border-t border-ink pt-6">
          <p className="text-ink-soft">
            תישלח אל <strong className="font-medium text-ink">{recipientCount} נמענות</strong> ({targetLabel}), {channelNote}.
          </p>
          {channel !== 'site' && (
            <p className="text-sm text-ink-soft">
              מתוכן <strong className="font-medium text-ink">{emailCount}</strong> אישרו קבלת ניוזלטר ויקבלו את המייל.
              {channel === 'email' && emailCount === 0 ? ' כרגע אין למי לשלוח במייל.' : ''}
            </p>
          )}
          <Button type="submit" arrow className="justify-self-start" disabled={sending}>
            המשך לשליחה
          </Button>
        </div>
      </form>

      <section className="lg:col-span-5" aria-labelledby="adm-sent">
        <h2 id="adm-sent" className="type-h4 border-b border-ink pb-3">
          מה נשלח עכשיו
        </h2>
        {sent.length === 0 ? (
          <p className="py-6 text-sm leading-relaxed text-ink-soft">
            אחרי שליחה יופיע כאן פירוט לפי נמענת: למי נשלח, ולמי לא הצלחנו לשלוח.
          </p>
        ) : (
          <ul aria-live="polite">
            {sent.map((item) => {
              const failures = item.results.filter((r) => r.email === 'failed' || r.site === 'failed')
              return (
                <li key={item.key} className="border-b border-line py-5">
                  <p className="font-medium">{item.subject}</p>
                  <p className="mt-1 text-sm text-muted">
                    {item.to} · {item.count} נמענות
                  </p>
                  <ul className="mt-3 grid gap-1 text-sm">
                    {item.email && (
                      <li className="flex items-center gap-2">
                        {item.email.failed === 0 && <CheckIcon className="text-success" />}
                        <span>
                          מייל: {item.email.sent} נשלחו
                          {item.email.failed > 0 && <span className="font-medium text-danger"> · {item.email.failed} נכשלו</span>}
                          {item.email.skipped > 0 && ` · ${item.email.skipped} בלי כתובת מייל`}
                          {(item.email.notOptedIn ?? 0) > 0 && ` · ${item.email.notOptedIn} לא אישרו ניוזלטר`}
                        </span>
                      </li>
                    )}
                    {item.site && (
                      <li className="flex items-center gap-2">
                        {item.site.failed === 0 && <CheckIcon className="text-success" />}
                        <span>
                          באתר: {item.site.sent} נשלחו
                          {item.site.failed > 0 && <span className="font-medium text-danger"> · {item.site.failed} נכשלו</span>}
                        </span>
                      </li>
                    )}
                  </ul>
                  <details className="mt-3" open={failures.length > 0}>
                    <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium">
                      פירוט לפי נמענת ({item.results.length})
                    </summary>
                    <div className="max-h-80 overflow-y-auto">
                      <table className="adm-table">
                        <thead>
                          <tr>
                            <th scope="col">שם</th>
                            <th scope="col">מייל</th>
                            <th scope="col">באתר</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[...failures, ...item.results.filter((r) => !failures.includes(r))].map((r) => (
                            <tr key={r.id}>
                              <td className="break-words">{r.name}</td>
                              <td>
                                <DeliveryCell value={r.email} />
                              </td>
                              <td>
                                <DeliveryCell value={r.site} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={confirming}
        title="לשלוח את ההודעה?"
        confirmLabel={`כן, לשלוח ל־${recipientCount}`}
        busyLabel="שולחת…"
        busy={sending}
        onConfirm={send}
        onCancel={() => setConfirming(false)}
      >
        <p>
          ״{subject.trim()}״ תישלח אל {recipientCount} נמענות ({targetLabel}), {channelNote}.
          {channel !== 'site' ? ` המייל יגיע ל־${emailCount} שאישרו ניוזלטר.` : ''}
        </p>
        <p className="mt-2 font-medium text-ink">אחרי השליחה אי אפשר לבטל.</p>
      </ConfirmDialog>
    </div>
  )
}
