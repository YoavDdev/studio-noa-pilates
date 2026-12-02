-- user_messages — in-site messages from the admin to a member (the bell in the header).
--
-- This table already exists in production: it was created by hand from the old, undated
-- `create_user_messages.sql`. That file was removed; this migration records the same table,
-- indexes and three policies so a fresh database can be built from the dated migrations alone.
--
-- IDEMPOTENT and ADDITIVE: every statement is "if not exists" / guarded, so running it against
-- the live database changes nothing. It has NOT been applied by the tooling — run it only when
-- building a new database (or to confirm the live one matches).
--
-- Read by   GET   /api/messages          (the member's own rows, through RLS)
-- Marked by PATCH /api/messages          (is_read, the member's own rows)
-- Written by POST /api/admin/broadcast   (admin session; the insert policy below)

create table if not exists public.user_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject text not null default '',
  body text not null default '',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists user_messages_user_id_idx on public.user_messages (user_id);
create index if not exists user_messages_is_read_idx on public.user_messages (is_read);

alter table public.user_messages enable row level security;

do $$
begin
  -- A member reads only her own messages.
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'user_messages' and policyname = 'Users read own messages'
  ) then
    create policy "Users read own messages" on public.user_messages
      for select using (auth.uid() = user_id);
  end if;

  -- A member may update (mark as read) only her own messages.
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'user_messages' and policyname = 'Users update own messages'
  ) then
    create policy "Users update own messages" on public.user_messages
      for update using (auth.uid() = user_id);
  end if;

  -- Only admins insert messages.
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'user_messages' and policyname = 'Admins insert messages'
  ) then
    create policy "Admins insert messages" on public.user_messages
      for insert with check (
        exists (
          select 1 from public.profiles
          where profiles.id = auth.uid() and profiles.is_admin = true
        )
      );
  end if;
end
$$;
