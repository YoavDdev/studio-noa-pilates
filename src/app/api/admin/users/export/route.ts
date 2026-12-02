import {
  PLAN_LABEL,
  STATUS_LABEL,
  USER_FILTERS,
  USER_SORTS,
  accessOf,
  matchesFilter,
  matchesQuery,
  nextChargeAt,
  planOf,
  sortUsers,
  trialEndsAt,
  userStatus,
  type UserFilter,
  type UserSort,
} from '@/components/admin/model'
import { loadUsers } from '@/components/admin/server'
import { jsonError, requireAdmin } from '../../_lib/guard'

export const dynamic = 'force-dynamic'

const isoDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' })

function day(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '' : isoDay.format(d)
}

/** RFC 4180 quoting, plus a leading apostrophe on anything a spreadsheet would run as a formula. */
function cell(value: string | null | undefined): string {
  let v = value ?? ''
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`
  return `"${v.replace(/"/g, '""')}"`
}

/**
 * GET /api/admin/users/export?filter=…&q=…&sort=… — the customers list as CSV (admins only).
 * Same filters and status model as the list on screen. UTF-8 with BOM so Excel reads Hebrew.
 */
export async function GET(request: Request) {
  const guard = await requireAdmin()
  if (!guard.ok) return guard.response

  const params = new URL(request.url).searchParams
  const filter: UserFilter = USER_FILTERS.find((f) => f === params.get('filter')) ?? 'all'
  const sort: UserSort = USER_SORTS.find((s) => s === params.get('sort')) ?? 'joined'
  const query = (params.get('q') ?? '').slice(0, 100)

  const loaded = await loadUsers()
  if (!loaded) return jsonError('לא הצלחנו להכין את הקובץ. נסי שוב', 500)

  const now = Date.now()
  const rows = sortUsers(
    loaded.users
      .map((user) => ({ user, status: userStatus(user, now) }))
      .filter((r) => matchesFilter(r.status, filter) && matchesQuery(r.user, query)),
    sort,
    now,
  )

  const header = ['שם', 'אימייל', 'מצב', 'יש גישה', 'מסלול', 'הצטרפה', 'סוף ניסיון', 'חיוב הבא', 'גישה עד', 'בוטל בתאריך', 'מצב ב-PayPal', 'מזהה מנוי PayPal', 'ניוזלטר']
  const lines = [header.map(cell).join(',')]
  for (const { user, status } of rows) {
    const access = accessOf(user, now)
    const plan = planOf(user)
    const trialEnd = trialEndsAt(user, now)
    lines.push(
      [
        user.full_name?.trim() ?? '',
        user.email ?? '',
        STATUS_LABEL[status],
        access.hasAccess ? 'כן' : 'לא',
        plan ? PLAN_LABEL[plan] : '',
        day(user.created_at),
        day(trialEnd),
        day(nextChargeAt(user, now)),
        access.kind === 'cancelled' ? day(access.until) : '',
        day(user.cancellation_date),
        user.paypal_status ?? '',
        user.paypal_subscription_id ?? '',
        user.marketing_opt_in === undefined || user.marketing_opt_in === null ? '' : user.marketing_opt_in ? 'אישרה' : 'לא אישרה',
      ]
        .map(cell)
        .join(','),
    )
  }

  return new Response(`﻿${lines.join('\r\n')}\r\n`, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="customers-${day(now)}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
