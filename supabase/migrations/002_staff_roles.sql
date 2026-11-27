-- Run AFTER 001_initial.sql. Safe to re-run.
begin;
-- Only these two staff roles are supported. Existing unsupported roles must
-- be reviewed explicitly rather than silently granting additional access.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('admin', 'receptionist'));
alter table public.profiles alter column role set default 'receptionist';

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role in ('admin', 'receptionist')
  );
$$;
revoke all on function public.is_staff() from public;
grant execute on function public.is_staff() to authenticated;

-- Receptionists can use Settings as well as customers, services and bookings.
drop policy if exists settings_insert on public.business_settings;
drop policy if exists settings_update on public.business_settings;
create policy settings_insert on public.business_settings for insert to authenticated
with check ((select public.is_staff()));
create policy settings_update on public.business_settings for update to authenticated
using ((select public.is_staff())) with check ((select public.is_staff()));

-- Roles are managed in the SQL editor, never from user-editable metadata.
revoke insert, update, delete on public.profiles from anon, authenticated;
commit;
