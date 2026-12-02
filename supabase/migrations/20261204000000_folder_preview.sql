-- Homepage library: a short, silent preview that plays inside the folder's picture.
-- Additive and idempotent. Apply AFTER 20261203000001_user_messages.sql.
--
--   preview_video_id  Vimeo id of the lesson the preview plays; null = the folder's newest lesson
--   preview_start     second the preview starts at; null = picked automatically
--   preview_enabled   false = this folder shows its picture only
alter table public.folder_settings
  add column if not exists preview_video_id text,
  add column if not exists preview_start integer,
  add column if not exists preview_enabled boolean not null default true;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'folder_settings_preview_video_id_check') then
    alter table public.folder_settings
      add constraint folder_settings_preview_video_id_check
      check (preview_video_id is null or preview_video_id ~ '^[0-9]{1,20}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'folder_settings_preview_start_check') then
    alter table public.folder_settings
      add constraint folder_settings_preview_start_check
      check (preview_start is null or (preview_start >= 0 and preview_start <= 86400));
  end if;
end $$;
