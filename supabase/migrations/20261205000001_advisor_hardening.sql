-- Closes the warnings of Supabase's security advisor (2026-12-02).
begin;

-- 1 · Trigger functions with no fixed search_path.
alter function public.update_folder_settings_timestamp() set search_path = public;
-- Leftover of a table that no longer exists; nothing calls it.
do $$
begin
  if not exists (select 1 from pg_trigger t join pg_proc p on p.oid = t.tgfoid where p.proname = 'update_folder_metadata_updated_at') then
    drop function if exists public.update_folder_metadata_updated_at();
  else
    alter function public.update_folder_metadata_updated_at() set search_path = public;
  end if;
end $$;

-- 2 · Trigger functions are run by their triggers, never called by a visitor: nobody needs EXECUTE.
--     (is_admin() stays callable: the row-level policies call it as the visiting role. It only ever
--     answers whether the caller herself is an admin.)
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.protect_profile_columns() from public, anon, authenticated;

-- 3 · The folder pictures are served through the bucket's public URLs, which need no policy.
--     The broad SELECT policy only added the ability to LIST every file; keep that for admins
--     (uploading over an existing picture needs it).
drop policy if exists "Anyone can read folder images" on storage.objects;
create policy "Admins can list folder images" on storage.objects
  for select using (bucket_id = 'folder-images' and public.is_admin());

commit;
