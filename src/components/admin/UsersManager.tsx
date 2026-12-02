'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { Button, ButtonLink, Chevron, Chip, SearchIcon } from '@/components/site'
import { StatusChip } from './StatusChip'
import {
  STATUS_LABEL,
  USER_FILTERS,
  displayName,
  formatDate,
  matchesFilter,
  matchesQuery,
  sortUsers,
  statusDetail,
  userStatus,
  type AdminUser,
  type UserFilter,
  type UserSort,
} from './model'

const PAGE_SIZE = 40

const FILTER_LABEL: Record<UserFilter, string> = { all: 'הכול', ...STATUS_LABEL, admin: 'מנהלות' }

/**
 * The customers list: search, one filter chip per state, sort, CSV export.
 * Every row opens the customer page (/admin/users/:id), where the actions live.
 */
export function UsersManager({
  users,
  now,
  initialFilter,
}: {
  users: AdminUser[]
  /** Server render time, so "days left" is computed the same on both sides */
  now: number
  initialFilter: UserFilter
}) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<UserFilter>(initialFilter)
  const [sort, setSort] = useState<UserSort>('joined')
  const [shown, setShown] = useState(PAGE_SIZE)

  const rows = useMemo(() => users.map((user) => ({ user, status: userStatus(user, now) })), [users, now])

  const counts = useMemo(() => {
    const result = {} as Record<UserFilter, number>
    for (const f of USER_FILTERS) result[f] = rows.filter((r) => matchesFilter(r.status, f)).length
    return result
  }, [rows])

  const filtered = useMemo(
    () =>
      sortUsers(
        rows.filter((r) => matchesFilter(r.status, filter) && matchesQuery(r.user, query)),
        sort,
        now,
      ),
    [rows, query, filter, sort, now],
  )

  const visible = filtered.slice(0, shown)
  const exportHref = `/api/admin/users/export?${new URLSearchParams({ filter, sort, ...(query.trim() ? { q: query.trim() } : {}) })}`

  const changeFilter = (next: UserFilter) => {
    setFilter(next)
    setShown(PAGE_SIZE)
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
          {USER_FILTERS.filter((f) => f === 'all' || f === filter || counts[f] > 0).map((f) => (
            <Chip key={f} as="button" selected={filter === f} onClick={() => changeFilter(f)}>
              {FILTER_LABEL[f]} <span dir="ltr">{counts[f]}</span>
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p className="text-sm text-muted" role="status">
            {filtered.length === users.length ? `${users.length} לקוחות` : `מוצגות ${filtered.length} מתוך ${users.length} לקוחות`}
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <div className="flex items-center gap-2" role="group" aria-label="מיון">
              <span className="text-sm text-muted">מיון:</span>
              <Chip as="button" size="sm" selected={sort === 'joined'} onClick={() => setSort('joined')}>
                הצטרפות
              </Chip>
              <Chip as="button" size="sm" selected={sort === 'next_charge'} onClick={() => setSort('next_charge')}>
                החיוב הבא
              </Chip>
            </div>
            <a href={exportHref} className="ng-textlink" data-size="sm" download>
              <span>הורדה כקובץ CSV</span>
            </a>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6 border-t border-ink py-12">
          <p className="type-h4">לא נמצאו לקוחות</p>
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
            לכל הלקוחות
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
                  <th scope="col">פירוט</th>
                  <th scope="col">הצטרפה</th>
                  <th scope="col">
                    <span className="sr-only">כרטיס לקוחה</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map(({ user, status }) => (
                  <tr key={user.id}>
                    <td className="max-w-[18rem]">
                      <Link href={`/admin/users/${user.id}`} className="block truncate font-medium hover:underline">
                        {displayName(user)}
                      </Link>
                      {user.full_name?.trim() && user.email && (
                        <p className="truncate text-sm text-muted">
                          <span dir="ltr">{user.email}</span>
                        </p>
                      )}
                    </td>
                    <td className="whitespace-nowrap">
                      <StatusChip status={status} />
                    </td>
                    <td className="text-ink-soft">{statusDetail(user, now)}</td>
                    <td className="whitespace-nowrap text-ink-soft">{formatDate(user.created_at)}</td>
                    <td>
                      <ButtonLink href={`/admin/users/${user.id}`} variant="secondary" size="sm">
                        פרטים<span className="sr-only"> — {displayName(user)}</span>
                      </ButtonLink>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* <768px: stacked rows, the whole row opens the customer page */}
          <ul className="mt-6 border-t border-ink md:hidden">
            {visible.map(({ user, status }) => {
              const detail = statusDetail(user, now)
              return (
                <li key={user.id} className="border-b border-line">
                  <Link href={`/admin/users/${user.id}`} className="adm-rowlink">
                    <span className="grid min-w-0 flex-1 gap-1.5">
                      <span className="truncate font-medium">{displayName(user)}</span>
                      {user.full_name?.trim() && user.email && (
                        <span className="truncate text-sm text-muted">
                          <span dir="ltr">{user.email}</span>
                        </span>
                      )}
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <StatusChip status={status} />
                        <span className="text-sm text-ink-soft">{detail === '—' ? `הצטרפה ${formatDate(user.created_at)}` : detail}</span>
                      </span>
                    </span>
                    <Chevron className="flex-none text-muted" />
                  </Link>
                </li>
              )
            })}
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
    </>
  )
}
