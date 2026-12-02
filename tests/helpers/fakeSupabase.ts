/**
 * A tiny in-memory stand-in for the Supabase client — just the query-builder calls the
 * billing code uses (select / insert / update + eq / neq / is / in / not / or / like /
 * gte / lte / lt / order / limit / maybeSingle), with the two behaviours the code relies on:
 *   · unique indexes  → insert fails with Postgres code 23505
 *   · missing schema  → PGRST205 (table) / PGRST204 (column), as before a migration is applied
 */
import { randomUUID } from 'node:crypto'

export type Row = Record<string, unknown>
type Result = { data: unknown; error: { code: string; message: string } | null; count?: number | null }
type Predicate = (row: Row) => boolean

function read(row: Row, path: string): unknown {
  // "raw->resource->>id" → row.raw.resource.id
  const parts = path.split(/->>?/)
  let value: unknown = row
  for (const part of parts) {
    if (value === null || value === undefined || typeof value !== 'object') return undefined
    value = (value as Row)[part]
  }
  return value
}

function splitTopLevel(input: string): string[] {
  const out: string[] = []
  let depth = 0
  let current = ''
  for (const ch of input) {
    if (ch === '(') depth++
    if (ch === ')') depth--
    if (ch === ',' && depth === 0) {
      out.push(current)
      current = ''
    } else current += ch
  }
  if (current) out.push(current)
  return out
}

function list(value: string): string[] {
  return value.replace(/^\(|\)$/g, '').split(',')
}

/** One PostgREST condition such as `paypal_status.not.in.(ACTIVE,APPROVED)`. */
function condition(expr: string): Predicate {
  const [column, ...rest] = expr.split('.')
  let op = rest.shift() as string
  let negate = false
  if (op === 'not') {
    negate = true
    op = rest.shift() as string
  }
  const value = rest.join('.')
  const test: Predicate = (row) => {
    const actual = read(row, column)
    switch (op) {
      case 'is':
        return value === 'null' ? actual === null || actual === undefined : String(actual) === value
      case 'eq':
        return actual !== null && actual !== undefined && String(actual) === value
      case 'neq':
        return actual !== null && actual !== undefined && String(actual) !== value
      case 'in':
        return actual !== null && actual !== undefined && list(value).includes(String(actual))
      default:
        throw new Error(`fakeSupabase: unsupported operator "${op}"`)
    }
  }
  // SQL three-valued logic: NOT (null IN (…)) is null → the row does not match.
  return negate ? (row) => (op === 'in' && (read(row, column) === null || read(row, column) === undefined) ? false : !test(row)) : test
}

class Query implements PromiseLike<Result> {
  private predicates: Predicate[] = []
  private action: 'select' | 'insert' | 'update' = 'select'
  private payload: Row | Row[] | null = null
  private returning = false
  private single = false
  private max: number | null = null
  private sort: { column: string; ascending: boolean; nullsFirst: boolean } | null = null

  constructor(
    private db: FakeDb,
    private table: string,
  ) {}

  select(...args: unknown[]) {
    void args // column lists are not modelled: rows come back whole
    if (this.action !== 'select') this.returning = true
    return this
  }
  insert(rows: Row | Row[]) {
    this.action = 'insert'
    this.payload = rows
    return this
  }
  update(patch: Row) {
    this.action = 'update'
    this.payload = patch
    return this
  }
  eq(column: string, value: unknown) {
    this.predicates.push((row) => read(row, column) === value)
    return this
  }
  neq(column: string, value: unknown) {
    this.predicates.push((row) => read(row, column) !== null && read(row, column) !== undefined && read(row, column) !== value)
    return this
  }
  is(column: string, value: null) {
    this.predicates.push((row) => (read(row, column) ?? null) === value)
    return this
  }
  in(column: string, values: unknown[]) {
    this.predicates.push((row) => values.includes(read(row, column)))
    return this
  }
  not(column: string, op: string, value: unknown) {
    if (op !== 'is' || value !== null) throw new Error('fakeSupabase: only .not(col, "is", null) is supported')
    this.predicates.push((row) => read(row, column) !== null && read(row, column) !== undefined)
    return this
  }
  like(column: string, pattern: string) {
    const re = new RegExp(`^${pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*')}$`)
    this.predicates.push((row) => typeof read(row, column) === 'string' && re.test(read(row, column) as string))
    return this
  }
  gte(column: string, value: string) {
    this.predicates.push((row) => typeof read(row, column) === 'string' && (read(row, column) as string) >= value)
    return this
  }
  lte(column: string, value: string) {
    this.predicates.push((row) => typeof read(row, column) === 'string' && (read(row, column) as string) <= value)
    return this
  }
  lt(column: string, value: string) {
    this.predicates.push((row) => typeof read(row, column) === 'string' && (read(row, column) as string) < value)
    return this
  }
  or(filter: string) {
    const any = splitTopLevel(filter).map(condition)
    this.predicates.push((row) => any.some((test) => test(row)))
    return this
  }
  order(column: string, options: { ascending?: boolean; nullsFirst?: boolean } = {}) {
    this.sort = { column, ascending: options.ascending ?? true, nullsFirst: options.nullsFirst ?? false }
    return this
  }
  limit(n: number) {
    this.max = n
    return this
  }
  maybeSingle() {
    this.single = true
    return this
  }

  private run(): Result {
    const fail = (code: string): Result => ({ data: null, error: { code, message: code } })
    if (this.db.failNext.length && this.db.failNext[0].table === this.table && this.db.failNext[0].action === this.action) {
      return fail(this.db.failNext.shift()!.code)
    }
    if (this.db.missingTables.has(this.table)) return fail('PGRST205')
    const rows = (this.db.tables[this.table] ??= [])
    const missing = this.db.missingColumns[this.table] ?? []
    const matches = (row: Row) => this.predicates.every((test) => test(row))

    let result: Row[]
    if (this.action === 'insert') {
      const incoming = (Array.isArray(this.payload) ? this.payload : [this.payload]) as Row[]
      if (incoming.some((r) => Object.keys(r).some((k) => missing.includes(k)))) return fail('PGRST204')
      for (const row of incoming) {
        for (const column of this.db.unique[this.table] ?? []) {
          const value = row[column]
          if (value !== null && value !== undefined && rows.some((r) => r[column] === value)) return fail('23505')
        }
      }
      result = incoming.map((row) => ({ id: randomUUID(), created_at: new Date().toISOString(), ...row }))
      rows.push(...result)
    } else if (this.action === 'update') {
      const patch = this.payload as Row
      if (Object.keys(patch).some((k) => missing.includes(k))) return fail('PGRST204')
      result = rows.filter(matches)
      for (const row of result) Object.assign(row, patch)
      this.db.writes.push({ table: this.table, patch: { ...patch }, rows: result.length })
    } else {
      result = rows.filter(matches)
      if (this.sort) {
        const { column, ascending, nullsFirst } = this.sort
        result = [...result].sort((a, b) => {
          const va = (a[column] ?? null) as string | null
          const vb = (b[column] ?? null) as string | null
          if (va === vb) return 0
          if (va === null) return nullsFirst ? -1 : 1
          if (vb === null) return nullsFirst ? 1 : -1
          return (va < vb ? -1 : 1) * (ascending ? 1 : -1)
        })
      }
      if (this.max !== null) result = result.slice(0, this.max)
    }

    const visible = this.action === 'select' || this.returning ? result.map((r) => ({ ...r })) : null
    if (this.single) return { data: visible?.[0] ?? null, error: null }
    return { data: visible, error: null, count: result.length }
  }

  then<A = Result, B = never>(onOk?: ((value: Result) => A | PromiseLike<A>) | null, onErr?: ((reason: unknown) => B | PromiseLike<B>) | null): PromiseLike<A | B> {
    return Promise.resolve()
      .then(() => this.run())
      .then(onOk, onErr)
  }
}

export class FakeDb {
  tables: Record<string, Row[]> = {}
  /** table → columns with a unique index (nulls are not compared, as in Postgres) */
  unique: Record<string, string[]> = { billing_events: ['paypal_event_id'], email_log: ['dedupe_key'] }
  missingTables = new Set<string>()
  missingColumns: Record<string, string[]> = {}
  /** queue of forced errors: the next matching call fails with this code */
  failNext: { table: string; action: 'select' | 'insert' | 'update'; code: string }[] = []
  /** every update that ran, for assertions */
  writes: { table: string; patch: Row; rows: number }[] = []

  from(table: string) {
    return new Query(this, table)
  }

  seed(table: string, rows: Row[]) {
    this.tables[table] = rows.map((r) => ({ ...r }))
    return this
  }

  rows(table: string): Row[] {
    return this.tables[table] ?? []
  }
}

export const USER_ID = '11111111-1111-4111-8111-111111111111'
export const OTHER_USER_ID = '22222222-2222-4222-8222-222222222222'

/** A profile row as the lite baseline + customers-billing migration create it. */
export function profile(overrides: Row = {}): Row {
  return {
    id: USER_ID,
    email: 'dana@example.com',
    full_name: 'דנה לוי',
    is_admin: false,
    user_type: 'trial',
    subscription_id: null,
    trial_start_date: '2026-11-20T08:00:00.000Z',
    subscription_start_date: null,
    cancellation_date: null,
    paypal_id: null,
    paypal_subscription_id: null,
    paypal_status: null,
    paypal_cancellation_date: null,
    paypal_last_sync_at: null,
    current_period_end: null,
    paypal_plan_id: null,
    plan: null,
    payment_failed_at: null,
    marketing_opt_in: false,
    has_seen_welcome_message: true,
    created_at: '2026-11-20T08:00:00.000Z',
    ...overrides,
  }
}
