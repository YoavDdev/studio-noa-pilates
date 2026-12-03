-- Consent given AFTER sign-up reaches the profile too.
--
-- The sign-up form stores the consent record on the profile (handle_new_user). Someone who signs
-- up with Google has no form: she accepts the documents in the library's one-time dialog, which
-- writes the record to her auth metadata only — so the customer page showed no consent for her.
-- This copies a newly accepted version from auth.users to profiles. It never blocks the auth update.
begin;

create or replace function public.sync_user_consent()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  version text := left(new.raw_user_meta_data->>'terms_version', 40);
begin
  if version is not null and version is distinct from left(old.raw_user_meta_data->>'terms_version', 40) then
    begin
      update public.profiles
         set terms_version = version,
             terms_accepted_at = now(), -- the server's clock is the record
             health_declared = lower(coalesce(new.raw_user_meta_data->>'health_declared', 'false')) = 'true'
       where id = new.id;
    exception when others then
      null; -- the consent stays in auth.users; a profile hiccup must not fail the request
    end;
  end if;
  return new;
end;
$$;

revoke execute on function public.sync_user_consent() from public, anon, authenticated;

drop trigger if exists on_auth_user_consent on auth.users;
create trigger on_auth_user_consent
  after update of raw_user_meta_data on auth.users
  for each row execute function public.sync_user_consent();

-- Backfill: accounts that already accepted through the dialog.
update public.profiles p
   set terms_version = left(u.raw_user_meta_data->>'terms_version', 40),
       terms_accepted_at = coalesce(
         case when u.raw_user_meta_data->>'terms_accepted_at' ~ '^\d{4}-\d{2}-\d{2}T' then least((u.raw_user_meta_data->>'terms_accepted_at')::timestamptz, now()) end,
         now()),
       health_declared = lower(coalesce(u.raw_user_meta_data->>'health_declared', 'false')) = 'true'
  from auth.users u
 where u.id = p.id
   and p.terms_version is null
   and u.raw_user_meta_data ? 'terms_version';

commit;
