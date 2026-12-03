-- The library's one-time consent dialog also asks about the newsletter. Its answer was written to
-- auth metadata only, so a yes given there never reached profiles.marketing_opt_in: the profile
-- showed the box unticked and newsletters skipped her. sync_user_consent now copies a yes as well.
-- A no changes nothing (the column is already false for accounts that never chose).
begin;

create or replace function public.sync_user_consent()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  version text := left(new.raw_user_meta_data->>'terms_version', 40);
  opt_in boolean := lower(coalesce(new.raw_user_meta_data->>'marketing_opt_in', 'false')) = 'true';
begin
  if version is not null and version is distinct from left(old.raw_user_meta_data->>'terms_version', 40) then
    begin
      update public.profiles
         set terms_version = version,
             terms_accepted_at = now(), -- the server's clock is the record
             health_declared = lower(coalesce(new.raw_user_meta_data->>'health_declared', 'false')) = 'true',
             marketing_opt_in = marketing_opt_in or opt_in
       where id = new.id;
    exception when others then
      null; -- the consent stays in auth.users; a profile hiccup must not fail the request
    end;
  end if;
  return new;
end;
$$;

revoke execute on function public.sync_user_consent() from public, anon, authenticated;

-- Backfill: a yes given in the dialog by someone who has never touched the switch since.
update public.profiles p
   set marketing_opt_in = true
  from auth.users u
 where u.id = p.id
   and p.marketing_opt_in = false
   and p.marketing_opt_in_at is null
   and lower(coalesce(u.raw_user_meta_data->>'marketing_opt_in', 'false')) = 'true';

commit;

select email, marketing_opt_in, marketing_opt_in_at from public.profiles order by email;
