-- The newsletter switch's timestamp (profiles.marketing_opt_in_at) was stamped only for ordinary
-- members: an admin's own toggle and the server's writes returned early and left it empty.
begin;

create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at := now();
  -- The moment the newsletter switch last changed is the proof of consent / withdrawal, so it is
  -- stamped for every writer (an admin toggling her own profile and the consent trigger included),
  -- unless that writer set the timestamp itself.
  if new.marketing_opt_in is distinct from old.marketing_opt_in
     and new.marketing_opt_in_at is not distinct from old.marketing_opt_in_at then
    new.marketing_opt_in_at := now();
  end if;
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
  if new.marketing_opt_in is not distinct from old.marketing_opt_in then
    new.marketing_opt_in_at := old.marketing_opt_in_at;
  else
    new.marketing_opt_in_at := now();
  end if;
  return new;
end;
$$;

revoke execute on function public.protect_profile_columns() from public, anon, authenticated;

-- Rows switched on before this fix: use the consent time recorded in the dialog, else now.
update public.profiles p
   set marketing_opt_in_at = coalesce(
         case when u.raw_user_meta_data->>'terms_accepted_at' ~ '^\d{4}-\d{2}-\d{2}T'
              then least((u.raw_user_meta_data->>'terms_accepted_at')::timestamptz, now()) end,
         now())
  from auth.users u
 where u.id = p.id and p.marketing_opt_in = true and p.marketing_opt_in_at is null;

commit;

select email, marketing_opt_in, marketing_opt_in_at from public.profiles order by email;
