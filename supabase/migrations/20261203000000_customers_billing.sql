-- Customers back-office: billing ledger, e-mail log, daily-job log, period/plan columns.
-- Idempotent — safe to run more than once. Apply AFTER 20261202000000_lite_baseline.sql.
--
--   profiles         + current_period_end, paypal_plan_id, plan, payment_failed_at,
--                      marketing_opt_in (+ _at), terms_version, terms_accepted_at, health_declared
--   billing_events   one row per verified PayPal webhook event / site / admin billing action
--   email_log        one row per e-mail the system tried to send (dedupe_key = send-once guarantee)
--   job_runs         one row per run of /api/cron/daily ("last sync: … ok/failed")
--
-- Reads: admins only (public.is_admin()). Writes: the server with the service-role key only
-- (the service role bypasses RLS, so there are deliberately NO insert/update/delete policies).

-- ───────────────────────── profiles ─────────────────────────
alter table public.profiles
  add column if not exists current_period_end timestamptz,   -- end of the period already paid for (next charge / access-until)
  add column if not exists paypal_plan_id text,              -- PayPal plan id (P-…) of the bound subscription
  add column if not exists plan text,                        -- 'monthly' | 'yearly' (our plan key for paypal_plan_id)
  add column if not exists payment_failed_at timestamptz,    -- first failed charge of the current failure streak; null = no open failure
  -- Consent recorded at sign-up (RegisterForm → auth metadata → handle_new_user below).
  -- Marketing e-mail is OPT-IN: newsletters go only to marketing_opt_in = true. Existing rows stay false.
  -- Transactional mail (receipts, payment, cancellation, access) always sends.
  add column if not exists marketing_opt_in boolean not null default false,
  add column if not exists marketing_opt_in_at timestamptz,   -- when she last changed it (proof of consent / withdrawal)
  add column if not exists terms_version text,                -- LEGAL_VERSION she accepted at sign-up
  add column if not exists terms_accepted_at timestamptz,
  add column if not exists health_declared boolean not null default false;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_plan_check') then
    alter table public.profiles
      add constraint profiles_plan_check check (plan is null or plan in ('monthly', 'yearly'));
  end if;
end $$;

-- Before this migration `paypal_cancellation_date` doubled as "access until" for cancelled
-- subscriptions. Carry it over once; the app keeps reading the old column as a fallback.
update public.profiles
   set current_period_end = paypal_cancellation_date
 where current_period_end is null
   and paypal_cancellation_date is not null
   and paypal_status = 'CANCELLED';

create index if not exists profiles_current_period_end_idx on public.profiles (current_period_end);
create index if not exists profiles_created_at_idx on public.profiles (created_at desc);

-- A signed-in user may edit their own name/avatar and `marketing_opt_in`, but never their
-- own subscription, billing or admin state. Only an admin, or the server using the
-- service-role key (PayPal webhook, daily job), may change those.
create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at := now();
  if auth.uid() is null or public.is_admin() then
    return new; -- service role / SQL editor / admin
  end if;
  new.id := old.id;
  new.email := old.email;
  new.is_admin := old.is_admin;
  new.user_type := old.user_type;
  new.subscription_id := old.subscription_id;
  new.trial_start_date := old.trial_start_date;
  new.subscription_start_date := old.subscription_start_date;
  new.cancellation_date := old.cancellation_date;
  new.paypal_id := old.paypal_id;
  new.paypal_subscription_id := old.paypal_subscription_id;
  new.paypal_status := old.paypal_status;
  new.paypal_cancellation_date := old.paypal_cancellation_date;
  new.paypal_last_sync_at := old.paypal_last_sync_at;
  -- added by this migration
  new.current_period_end := old.current_period_end;
  new.paypal_plan_id := old.paypal_plan_id;
  new.plan := old.plan;
  new.payment_failed_at := old.payment_failed_at;
  -- the consent record is written once at sign-up and is not hers to rewrite
  new.terms_version := old.terms_version;
  new.terms_accepted_at := old.terms_accepted_at;
  new.health_declared := old.health_declared;
  -- marketing_opt_in is intentionally NOT protected: she may switch the newsletter on and off
  -- herself (/profile). The timestamp of the change is set here, not by the client.
  if new.marketing_opt_in is distinct from old.marketing_opt_in then
    new.marketing_opt_in_at := now();
  else
    new.marketing_opt_in_at := old.marketing_opt_in_at;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_columns on public.profiles;
create trigger profiles_protect_columns
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- New accounts: 30-day trial (as before) + the consent record from the sign-up form.
-- Sign-ups without the form (Google) carry no metadata → no marketing consent, no terms record.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  opt_in boolean := lower(coalesce(meta->>'marketing_opt_in', 'false')) = 'true';
  accepted_at timestamptz;
begin
  begin
    accepted_at := (meta->>'terms_accepted_at')::timestamptz;
  exception when others then
    accepted_at := null; -- a malformed client value must never block a sign-up
  end;

  insert into public.profiles (
    id, email, full_name, avatar_url, user_type, trial_start_date,
    marketing_opt_in, marketing_opt_in_at, terms_version, terms_accepted_at, health_declared
  )
  values (
    new.id,
    new.email,
    coalesce(meta->>'full_name', meta->>'name', split_part(new.email, '@', 1)),
    meta->>'avatar_url',
    'trial',
    now(),
    opt_in,
    case when opt_in then now() end,
    left(meta->>'terms_version', 40),
    -- the server's clock is the record; the client's timestamp only says that she accepted
    case when meta ? 'terms_version' then coalesce(least(accepted_at, now()), now()) end,
    lower(coalesce(meta->>'health_declared', 'false')) = 'true'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─────────────────────── billing_events ───────────────────────
create table if not exists public.billing_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  paypal_subscription_id text,
  paypal_event_id text,            -- PayPal webhook event id (WH-…); null for site / admin entries
  event_type text not null,        -- PayPal event type, or SITE.* / ADMIN.* for our own entries
  status_after text,               -- PayPal subscription status after the event was applied
  amount numeric(12, 2),           -- payments / refunds (always positive; the type says which)
  currency text,
  plan text,                       -- 'monthly' | 'yearly' when known
  occurred_at timestamptz not null default now(),
  processed_at timestamptz,        -- null = received but not applied yet (PayPal will retry)
  raw jsonb,
  created_at timestamptz not null default now()
);
alter table public.billing_events
  add column if not exists processed_at timestamptz;

-- Idempotency: one ledger row per PayPal event id (nulls are not compared, so site/admin rows are free).
create unique index if not exists billing_events_paypal_event_id_key
  on public.billing_events (paypal_event_id);
create index if not exists billing_events_user_idx on public.billing_events (user_id, occurred_at desc);
create index if not exists billing_events_subscription_idx on public.billing_events (paypal_subscription_id);
create index if not exists billing_events_occurred_idx on public.billing_events (occurred_at desc);
create index if not exists billing_events_type_idx on public.billing_events (event_type, occurred_at desc);

alter table public.billing_events enable row level security;
drop policy if exists "billing_events: admin read" on public.billing_events;
create policy "billing_events: admin read" on public.billing_events
  for select using (public.is_admin());

-- ───────────────────────── email_log ─────────────────────────
create table if not exists public.email_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  to_email text not null,
  template text not null,
  subject text not null,
  status text not null default 'pending',   -- pending (claimed, being sent) | sent | failed | skipped
  provider_id text,                         -- Resend message id
  error text,                               -- short error code, never message content
  dedupe_key text,                          -- unique → the same key is sent once
  batch_id uuid,                            -- one newsletter send = one batch
  created_at timestamptz not null default now()
);
alter table public.email_log
  add column if not exists batch_id uuid;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'email_log_status_check') then
    alter table public.email_log
      add constraint email_log_status_check check (status in ('pending', 'sent', 'failed', 'skipped'));
  end if;
end $$;

create unique index if not exists email_log_dedupe_key_key on public.email_log (dedupe_key);
create index if not exists email_log_user_idx on public.email_log (user_id, created_at desc);
create index if not exists email_log_created_idx on public.email_log (created_at desc);
create index if not exists email_log_template_idx on public.email_log (template, created_at desc);
create index if not exists email_log_batch_idx on public.email_log (batch_id);

alter table public.email_log enable row level security;
drop policy if exists "email_log: admin read" on public.email_log;
create policy "email_log: admin read" on public.email_log
  for select using (public.is_admin());

-- ───────────────────────── job_runs ─────────────────────────
create table if not exists public.job_runs (
  id uuid primary key default gen_random_uuid(),
  job text not null,                 -- 'daily'
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  ok boolean not null default false,
  summary jsonb
);
create index if not exists job_runs_job_idx on public.job_runs (job, started_at desc);

alter table public.job_runs enable row level security;
drop policy if exists "job_runs: admin read" on public.job_runs;
create policy "job_runs: admin read" on public.job_runs
  for select using (public.is_admin());

-- ───────────────────── lesson_progress ─────────────────────
-- The customer page shows a watch summary (count, last watched). Admins may read; nobody else's rows change.
drop policy if exists "lesson_progress: admin read" on public.lesson_progress;
create policy "lesson_progress: admin read" on public.lesson_progress
  for select using (public.is_admin());
