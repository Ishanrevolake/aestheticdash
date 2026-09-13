-- Run once in the Supabase SQL editor or with `supabase db push`.
create extension if not exists btree_gist;
create type public.appointment_status as enum ('Pending','Confirmed','Arrived','In Progress','Completed','Cancelled','No Show');
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text not null check(length(trim(full_name))>0),
 role text not null default 'admin' check(role in ('admin','receptionist','therapist','manager')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.customers (
 id uuid primary key default gen_random_uuid(), full_name text not null check(length(trim(full_name))>0), phone text not null check(length(trim(phone))>0),
 email text not null default '', date_of_birth date, gender text not null default '', address text not null default '', notes text not null default '',
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.services (
 id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name))>0), category text not null default '', description text not null default '',
 duration_minutes integer not null check(duration_minutes between 1 and 720), price numeric(12,2) not null check(price>=0), is_active boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.appointments (
 id uuid primary key default gen_random_uuid(), customer_id uuid not null references public.customers(id) on delete restrict,
 service_id uuid not null references public.services(id) on delete restrict, appointment_date date not null, start_time time not null, end_time time not null,
 status public.appointment_status not null default 'Confirmed', notes text not null default '',
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), check(end_time>start_time),
 exclude using gist (tsrange(appointment_date+start_time,appointment_date+end_time,'[)') with &&) where (status not in ('Cancelled','No Show'))
);
create table public.business_settings (
 id uuid primary key default '00000000-0000-0000-0000-000000000001' check(id='00000000-0000-0000-0000-000000000001'),
 business_name text not null check(length(trim(business_name))>0), phone text not null default '', email text not null default '', address text not null default '',
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
insert into public.business_settings (business_name) values ('Aesthetic by Vinu');
create index appointments_date_time_idx on public.appointments(appointment_date,start_time);
create index appointments_customer_idx on public.appointments(customer_id);
create index appointments_service_idx on public.appointments(service_id);
create index appointments_status_idx on public.appointments(status);
create index customers_name_idx on public.customers(lower(full_name));
create index customers_phone_idx on public.customers(phone);
create function public.touch_updated_at() returns trigger language plpgsql set search_path=public as $$ begin new.updated_at=now(); return new; end $$;
create function public.set_appointment_end() returns trigger language plpgsql set search_path=public as $$
declare duration integer; active boolean;
begin
 if TG_OP='INSERT' or new.service_id is distinct from old.service_id or new.start_time is distinct from old.start_time then
  select duration_minutes,is_active into duration,active from public.services where id=new.service_id;
  if duration is null then raise exception 'Service not found'; end if;
  if not active and (TG_OP='INSERT' or new.service_id is distinct from old.service_id) then raise exception 'Choose an active service'; end if;
  if new.start_time+make_interval(mins=>duration)<=new.start_time then raise exception 'Appointments must finish before midnight'; end if;
  new.end_time=new.start_time+make_interval(mins=>duration);
 elsif new.end_time is distinct from old.end_time then
  new.end_time=old.end_time;
 end if;
 return new;
end $$;
create trigger appointment_end before insert or update on public.appointments for each row execute function public.set_appointment_end();
create function public.is_staff() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.profiles where id=(select auth.uid()) and role='admin'); $$;
create function public.is_admin() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.profiles where id=(select auth.uid()) and role='admin'); $$;
revoke all on function public.is_staff() from public;
revoke all on function public.is_admin() from public;
grant execute on function public.is_staff(),public.is_admin() to authenticated;
alter table public.profiles enable row level security;
alter table public.customers enable row level security;
alter table public.services enable row level security;
alter table public.appointments enable row level security;
alter table public.business_settings enable row level security;
create policy profile_read on public.profiles for select to authenticated using (id=(select auth.uid()));
-- Profiles are provisioned by a trusted administrator through SQL, never by signup metadata.
create policy customers_staff on public.customers for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy services_staff on public.services for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy appointments_staff on public.appointments for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy settings_read on public.business_settings for select to authenticated using ((select public.is_staff()));
create policy settings_insert on public.business_settings for insert to authenticated with check ((select public.is_admin()));
create policy settings_update on public.business_settings for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
grant select on public.profiles to authenticated;
grant select,insert,update,delete on public.customers,public.services,public.appointments to authenticated;
grant select,insert,update on public.business_settings to authenticated;
create trigger profiles_updated before update on public.profiles for each row execute function public.touch_updated_at();
create trigger customers_updated before update on public.customers for each row execute function public.touch_updated_at();
create trigger services_updated before update on public.services for each row execute function public.touch_updated_at();
create trigger appointments_updated before update on public.appointments for each row execute function public.touch_updated_at();
create trigger settings_updated before update on public.business_settings for each row execute function public.touch_updated_at();
