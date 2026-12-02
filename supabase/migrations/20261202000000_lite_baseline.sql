-- Lite baseline for Studio Noa: the only tables the app needs.
-- Idempotent: safe on a fresh project and on the restored legacy project.
--   profiles         one row per auth user, holds subscription state
--   folder_settings  per-Vimeo-folder subtitle / order / image, edited in admin
--   lesson_progress  watch position per user per lesson (continue watching)

-- ───────────────────────── profiles ─────────────────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists is_admin boolean not null default false,
  add column if not exists user_type text not null default 'free',
  add column if not exists subscription_id text,
  add column if not exists trial_start_date timestamptz,
  add column if not exists subscription_start_date timestamptz,
  add column if not exists cancellation_date timestamptz,
  add column if not exists paypal_id text,
  add column if not exists paypal_subscription_id text,
  add column if not exists paypal_status text,
  add column if not exists paypal_cancellation_date timestamptz,
  add column if not exists paypal_last_sync_at timestamptz,
  add column if not exists has_seen_welcome_message boolean not null default false;

create index if not exists profiles_paypal_subscription_id_idx
  on public.profiles (paypal_subscription_id);

-- Admin check that does not recurse through profiles RLS.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and (is_admin or user_type = 'admin' or subscription_id = 'Admin')
  );
$$;

-- A signed-in user may edit their own name/avatar, but never their own
-- subscription or admin state. Only an admin, or the server using the
-- service-role key (PayPal webhook), may change those.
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
  return new;
end;
$$;

drop trigger if exists profiles_protect_columns on public.profiles;
create trigger profiles_protect_columns
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

alter table public.profiles enable row level security;

do $$
declare p record;
begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'profiles' loop
    execute format('drop policy %I on public.profiles', p.policyname);
  end loop;
end $$;

create policy "profiles: read own or admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "profiles: update own or admin" on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
create policy "profiles: admin delete" on public.profiles
  for delete using (public.is_admin());
-- No insert policy: rows are created only by the trigger below.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url, user_type, trial_start_date)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url',
    'trial',
    now()
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────────────── folder_settings ─────────────────────
create table if not exists public.folder_settings (
  folder_name text primary key,
  subtitle text default '',
  sort_order integer default 50,
  image_url text,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.folder_settings
  add column if not exists image_url text,
  add column if not exists is_visible boolean not null default true;

alter table public.folder_settings enable row level security;

do $$
declare p record;
begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'folder_settings' loop
    execute format('drop policy %I on public.folder_settings', p.policyname);
  end loop;
end $$;

create policy "folder_settings: public read" on public.folder_settings
  for select using (true);
create policy "folder_settings: admin write" on public.folder_settings
  for all using (public.is_admin()) with check (public.is_admin());

insert into storage.buckets (id, name, public)
values ('folder-images', 'folder-images', true)
on conflict (id) do update set public = true;

drop policy if exists "Admins can upload folder images" on storage.objects;
drop policy if exists "Admins can update folder images" on storage.objects;
drop policy if exists "Admins can delete folder images" on storage.objects;
drop policy if exists "Anyone can read folder images" on storage.objects;
create policy "Anyone can read folder images" on storage.objects
  for select using (bucket_id = 'folder-images');
create policy "Admins can upload folder images" on storage.objects
  for insert with check (bucket_id = 'folder-images' and public.is_admin());
create policy "Admins can update folder images" on storage.objects
  for update using (bucket_id = 'folder-images' and public.is_admin());
create policy "Admins can delete folder images" on storage.objects
  for delete using (bucket_id = 'folder-images' and public.is_admin());

-- ───────────────────── lesson_progress ─────────────────────
create table if not exists public.lesson_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  vimeo_id text not null,
  folder_name text,
  title text,
  thumbnail_url text,
  position_seconds integer not null default 0,
  duration_seconds integer not null default 0,
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, vimeo_id)
);
create index if not exists lesson_progress_recent_idx
  on public.lesson_progress (user_id, updated_at desc);

alter table public.lesson_progress enable row level security;

drop policy if exists "lesson_progress: own rows" on public.lesson_progress;
create policy "lesson_progress: own rows" on public.lesson_progress
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
