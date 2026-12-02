'use client'

import { useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { Button, Chevron, Chip, CloseIcon, SearchIcon } from '@/components/site'
import { TRIAL_DAYS } from '@/lib/access'
import { ConfirmDialog, Modal, adminRequest } from './Modal'
import { StatusChip } from './StatusChip'
import {
  USER_FILTERS,
  displayName,
  formatDate,
  accessOf,
  isPayPalManaged,
  matchesFilter,
  statusDetail,
  userStatus,
  type AdminUser,
  type UserFilter,
} from './model'

const PAGE_SIZE = 40

const FILTER_LABEL: Record<UserFilter, string> = {
  all: 'הכול',
  subscribers: 'מנויות',
  trial: 'בניסיון',
  trial_expired: 'הניסיון הסתיים',
  free: 'ללא מנוי',
  admin: 'מנהלות',
}

type ProfileAction = 'grant_access' | 'revoke_access' | 'restart_trial' | 'make_admin' | 'remove_admin'
type EmailAction = 'welcome' | 'trial_reminder'
type Pending = { kind: 'profile'; action: ProfileAction } | { kind: 'email'; type: EmailAction }

type Copy = { title: string; body: (name: string) => string; confirm: string; done: string; danger?: boolean }

const PROFILE_COPY: Record<ProfileAction, Copy> = {
  grant_access: {
    title: 'להעניק גישה מלאה?',
    body: (name) => `${name} תקבל גישה לכל השיעורים בלי תשלום, עד שתבטלי. היא תסומן כ״הוענק ידנית״.`,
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
    body: (name) => `${name} תוכל להיכנס לאזור הניהול: לראות את כל המשתמשות, לשנות גישה ולשלוח הודעות.`,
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

const EMAIL_COPY: Record<EmailAction, Copy> = {
  welcome: {
    title: 'לשלוח מייל ״ברוכה הבאה״?',
    body: (name) => `המייל יישלח עכשיו אל ${name}.`,
    confirm: 'כן, לשלוח',
    done: 'המייל נשלח',
  },
  trial_reminder: {
    title: 'לשלוח תזכורת על סיום הניסיון?',
    body: (name) => `המייל יישלח עכשיו אל ${name}.`,
    confirm: 'כן, לשלוח',
    done: 'התזכורת נשלחה',
  },
}

export function UsersManager({
  initialUsers,
  currentUserId,
  now,
  initialFilter,
}: {
  initialUsers: AdminUser[]
  currentUserId: string | null
  /** Server render time, so "trial ends" is computed the same on both sides */
  now: number
  initialFilter: UserFilter
}) {
  const [users, setUsers] = useState(initialUsers)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<UserFilter>(initialFilter)
  const [shown, setShown] = useState(PAGE_SIZE)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [pending, setPending] = useState<Pending | null>(null)
  const [busy, setBusy] = useState(false)

  const rows = useMemo(() => users.map((user) => ({ user, status: userStatus(user, now) })), [users, now])

  const counts = useMemo(() => {
    const result = {} as Record<UserFilter, number>
    for (const f of USER_FILTERS) result[f] = rows.filter((r) => matchesFilter(r.status, f)).length
    return result
  }, [rows])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rows.filter(
      (r) =>
        matchesFilter(r.status, filter) &&
        (q === '' || r.user.email?.toLowerCase().includes(q) || r.user.full_name?.toLowerCase().includes(q)),
    )
  }, [rows, query, filter])

  const visible = filtered.slice(0, shown)
  const selected = rows.find((r) => r.user.id === selectedId) ?? null
  const copy = pending ? (pending.kind === 'profile' ? PROFILE_COPY[pending.action] : EMAIL_COPY[pending.type]) : null

  const changeFilter = (next: UserFilter) => {
    setFilter(next)
    setShown(PAGE_SIZE)
  }

  const runPending = async () => {
    if (!pending || !selected || !copy) return
    setBusy(true)
    try {
      if (pending.kind === 'profile') {
        const data = await adminRequest<{ user: AdminUser }>(`/api/admin/users/${selected.user.id}`, 'PATCH', {
          action: pending.action,
        })
        setUsers((prev) => prev.map((u) => (u.id === data.user.id ? data.user : u)))
      } else {
        await adminRequest('/api/admin/send-email', 'POST', { userId: selected.user.id, type: pending.type })
      }
      toast.success(copy.done)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'משהו השתבש. נסי שוב')
    } finally {
      setBusy(false)
      setPending(null)
    }
  }

  return (
    <>
      <div className="grid gap-5">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="search"
            className="ng-input ps-11"
            placeholder="חיפוש לפי שם או אימייל"
            aria-label="חיפוש לפי שם או אימייל"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setShown(PAGE_SIZE)
            }}
          />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="סינון לפי מצב">
          {USER_FILTERS.map((f) => (
            <Chip key={f} as="button" selected={filter === f} onClick={() => changeFilter(f)}>
              {FILTER_LABEL[f]} <span dir="ltr">{counts[f]}</span>
            </Chip>
          ))}
        </div>
        <p className="text-sm text-muted" role="status">
          {filtered.length === users.length
            ? `${users.length} משתמשות`
            : `מוצגות ${filtered.length} מתוך ${users.length} משתמשות`}
        </p>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6 border-t border-ink py-12">
          <p className="type-h4">לא נמצאו משתמשות</p>
          <p className="mt-2 text-ink-soft">נסי חיפוש אחר, או חזרי לכל הרשימה.</p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-6"
            onClick={() => {
              setQuery('')
              changeFilter('all')
            }}
          >
            לכל המשתמשות
          </Button>
        </div>
      ) : (
        <>
          {/* ≥768px: table */}
          <div className="mt-6 hidden md:block">
            <table className="adm-table">
              <thead>
                <tr>
                  <th scope="col">שם ואימייל</th>
                  <th scope="col">מצב</th>
                  <th scope="col">הצטרפה</th>
                  <th scope="col">ניסיון / מנוי</th>
                  <th scope="col">
                    <span className="sr-only">פעולות</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map(({ user, status }) => (
                  <tr key={user.id}>
                    <td className="max-w-[18rem]">
                      <p className="truncate font-medium">{displayName(user)}</p>
                      {user.full_name?.trim() && user.email && (
                        <p className="truncate text-sm text-muted">
                          <span dir="ltr">{user.email}</span>
                        </p>
                      )}
                    </td>
                    <td>
                      <StatusChip status={status} />
                    </td>
                    <td className="whitespace-nowrap text-ink-soft">{formatDate(user.created_at)}</td>
                    <td className="text-ink-soft">{statusDetail(user, now)}</td>
                    <td>
                      <Button variant="secondary" size="sm" onClick={() => setSelectedId(user.id)}>
                        פרטים<span className="sr-only"> — {displayName(user)}</span>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* <768px: stacked cards, the whole card opens the details */}
          <ul className="mt-6 border-t border-ink md:hidden">
            {visible.map(({ user, status }) => (
              <li key={user.id} className="border-b border-line">
                <button
                  type="button"
                  className="flex w-full items-center gap-4 py-4 text-start"
                  onClick={() => setSelectedId(user.id)}
                >
                  <span className="grid min-w-0 flex-1 gap-1.5">
                    <span className="truncate font-medium">{displayName(user)}</span>
                    {user.full_name?.trim() && user.email && (
                      <span className="truncate text-sm text-muted">
                        <span dir="ltr">{user.email}</span>
                      </span>
                    )}
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <StatusChip status={status} />
                      <span className="text-sm text-ink-soft">
                        {statusDetail(user, now) === '—' ? `הצטרפה ${formatDate(user.created_at)}` : statusDetail(user, now)}
                      </span>
                    </span>
                  </span>
                  <Chevron className="flex-none text-muted" />
                </button>
              </li>
            ))}
          </ul>

          {filtered.length > visible.length && (
            <div className="mt-8 flex justify-center">
              <Button variant="secondary" onClick={() => setShown((n) => n + PAGE_SIZE)}>
                הצגת עוד {Math.min(PAGE_SIZE, filtered.length - visible.length)}
              </Button>
            </div>
          )}
        </>
      )}

      <Modal open={!!selected} onClose={() => setSelectedId(null)} labelledBy="adm-user-title" variant="drawer">
        {selected && (
          <UserDetails
            user={selected.user}
            now={now}
            isSelf={selected.user.id === currentUserId}
            onClose={() => setSelectedId(null)}
            onAction={setPending}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={!!pending && !!selected}
        title={copy?.title ?? ''}
        confirmLabel={copy?.confirm ?? ''}
        danger={copy?.danger}
        busy={busy}
        onConfirm={runPending}
        onCancel={() => setPending(null)}
      >
        {copy && selected ? copy.body(displayName(selected.user)) : null}
      </ConfirmDialog>
    </>
  )
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line py-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-end text-[0.9375rem]">{children}</dd>
    </div>
  )
}

function ActionBlock({ title, note, children }: { title: string; note: string; children?: React.ReactNode }) {
  return (
    <section className="border-t border-line py-6">
      <h3 className="font-medium">{title}</h3>
      <p className="mt-1 text-sm leading-relaxed text-ink-soft">{note}</p>
      {children && <div className="mt-4 flex flex-wrap gap-3">{children}</div>}
    </section>
  )
}

function UserDetails({
  user,
  now,
  isSelf,
  onClose,
  onAction,
}: {
  user: AdminUser
  now: number
  isSelf: boolean
  onClose: () => void
  onAction: (pending: Pending) => void
}) {
  const status = userStatus(user, now)
  const access = accessOf(user, now)
  const admin = status === 'admin'
  const manual = status === 'manual'
  const paid = isPayPalManaged(status)
  const act = (action: ProfileAction) => () => onAction({ kind: 'profile', action })

  return (
    <div className="flex min-h-full flex-col px-5 pb-10 sm:px-8">
      <div className="sticky top-0 z-10 -mx-5 flex items-center justify-between gap-4 border-b border-line bg-chalk px-5 py-3 sm:-mx-8 sm:px-8">
        <p className="type-label">פרטי משתמשת</p>
        <button type="button" className="adm-iconbtn" onClick={onClose} aria-label="סגירה">
          <CloseIcon />
        </button>
      </div>

      <div className="pt-6">
        <h2 id="adm-user-title" className="type-h3 break-words">
          {displayName(user)}
        </h2>
        {user.email && (
          <p className="mt-1 break-all text-ink-soft">
            <span dir="ltr">{user.email}</span>
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <StatusChip status={status} />
          {isSelf && (
            <Chip size="sm" tone="outline">
              זו את
            </Chip>
          )}
        </div>
      </div>

      <dl className="mt-6 border-t border-ink">
        <Fact label="הצטרפה">{formatDate(user.created_at)}</Fact>
        {access.kind === 'trial' && <Fact label="הניסיון מסתיים">{formatDate(access.endsAt)}</Fact>}
        {access.kind === 'cancelled' && <Fact label="גישה עד">{formatDate(access.until)}</Fact>}
        {(paid || manual) && <Fact label="מנויה מאז">{formatDate(user.subscription_start_date)}</Fact>}
        {(paid || manual) && <Fact label="סוג המנוי">{manual ? 'הוענק ידנית' : 'בתשלום (PayPal)'}</Fact>}
        {user.paypal_status && (
          <Fact label="מצב ב־PayPal">
            <span dir="ltr">{user.paypal_status}</span>
          </Fact>
        )}
        {user.cancellation_date && <Fact label="בוטל בתאריך">{formatDate(user.cancellation_date)}</Fact>}
      </dl>

      <div className="mt-8">
        {admin ? (
          <ActionBlock title="גישה לשיעורים" note="למנהלת יש גישה מלאה לכל השיעורים." />
        ) : manual ? (
          <ActionBlock title="גישה לשיעורים" note="הגישה הוענקה ידנית, בלי תשלום. היא נשארת עד שתבטלי אותה.">
            <Button variant="secondary" size="sm" className="adm-danger" onClick={act('revoke_access')}>
              ביטול הגישה
            </Button>
          </ActionBlock>
        ) : paid ? (
          <ActionBlock
            title="גישה לשיעורים"
            note="מנוי בתשלום. ביטול או שינוי נעשים דרך PayPal, ולכן אין כאן פעולות."
          />
        ) : (
          <>
            <ActionBlock title="גישה במתנה" note="גישה מלאה לכל השיעורים בלי תשלום, עד שתבטלי.">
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

        <ActionBlock title="מיילים מוכנים" note="נשלחים מיד לכתובת של המשתמשת.">
          <Button variant="secondary" size="sm" disabled={!user.email} onClick={() => onAction({ kind: 'email', type: 'welcome' })}>
            ברוכה הבאה
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={!user.email}
            onClick={() => onAction({ kind: 'email', type: 'trial_reminder' })}
          >
            תזכורת סיום ניסיון
          </Button>
        </ActionBlock>

        {admin ? (
          <ActionBlock
            title="הרשאת ניהול"
            note={isSelf ? 'אי אפשר להסיר את הרשאת הניהול של עצמך.' : 'מנהלת רואה את כל המשתמשות ויכולה לשנות גישה ולשלוח הודעות.'}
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
      </div>
    </div>
  )
}
