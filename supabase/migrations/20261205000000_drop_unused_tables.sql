-- Removes eleven tables that this site never used. All were empty (0 rows) when removed on
-- 2026-12-02, nothing referenced them (no foreign keys, views, functions or code), and one of them
-- (newsletter_subscribers) accepted inserts from anyone without signing in.
-- Their columns at the time, in case one is ever wanted back:
--
--   email_logs: id uuid not null default gen_random_uuid(), to_email text not null, from_email text not null, subject text not null, email_type text not null, status text not null, resend_id text, error_message text, user_id uuid, metadata jsonb, created_at timestamp with time zone default now()
--   live_event_registrations: id uuid not null default gen_random_uuid(), event_id uuid, user_id uuid, registered_at timestamp with time zone default now(), wants_email_updates boolean default true
--   live_events: id uuid not null default gen_random_uuid(), title text not null, description text, scheduled_at timestamp with time zone not null, estimated_duration integer default 60, status text default 'scheduled'::text, vimeo_embed_url text, vimeo_event_url text, created_at timestamp with time zone default now(), updated_at timestamp with time zone default now()
--   message_dismisses: id uuid not null default gen_random_uuid(), user_id uuid, message_id uuid, created_at timestamp with time zone default now()
--   message_reads: id uuid not null default gen_random_uuid(), user_id uuid, message_id uuid, read_at timestamp with time zone default now()
--   message_replies: id uuid not null default gen_random_uuid(), message_id uuid, user_id uuid, content text not null, is_read boolean default false, created_at timestamp with time zone default now()
--   messages: id uuid not null default gen_random_uuid(), title text not null, content text not null, link text, link_text text, target_user_ids ARRAY, allow_reply boolean default false, target_group text, is_active boolean default true, created_at timestamp with time zone default now(), updated_at timestamp with time zone default now()
--   newsletter_subscribers: id uuid not null default gen_random_uuid(), email text not null, name text, is_active boolean default true, source text, subscribed_at timestamp with time zone default now(), unsubscribed_at timestamp with time zone, unsubscribe_token text
--   site_settings: id uuid not null default gen_random_uuid(), key text not null, value text not null, updated_at timestamp with time zone default now()
--   user_favorites: id uuid not null default gen_random_uuid(), user_id uuid, video_id uuid, created_at timestamp with time zone default now()
--   user_progress: id uuid not null default gen_random_uuid(), user_id uuid, video_id uuid, vimeo_id text not null, completed boolean default false, watch_time integer default 0, resume_time double precision, completed_at timestamp with time zone, created_at timestamp with time zone default now(), updated_at timestamp with time zone default now()

begin;
-- Safety: refuse to run if any of them holds data.
do $$
declare t text; n bigint;
begin
  foreach t in array array['email_logs','live_event_registrations','live_events','message_dismisses','message_reads','message_replies','messages','newsletter_subscribers','site_settings','user_favorites','user_progress'] loop
    if to_regclass('public.'||t) is not null then
      execute format('select count(*) from public.%I', t) into n;
      if n > 0 then raise exception 'table % is not empty (% rows) - nothing was dropped', t, n; end if;
    end if;
  end loop;
end $$;
drop table if exists public.email_logs;
drop table if exists public.live_event_registrations;
drop table if exists public.live_events;
drop table if exists public.message_dismisses;
drop table if exists public.message_reads;
drop table if exists public.message_replies;
drop table if exists public.messages;
drop table if exists public.newsletter_subscribers;
drop table if exists public.site_settings;
drop table if exists public.user_favorites;
drop table if exists public.user_progress;
commit;
