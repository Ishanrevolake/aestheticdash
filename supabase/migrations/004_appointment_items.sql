-- Run after 003_service_duration.sql. Line items are saved atomically with each visit.
begin;
alter table public.appointments add column items jsonb not null default '[]'::jsonb;
alter table public.appointments alter column service_id drop not null;
alter table public.appointments alter column customer_id drop not null;
alter table public.appointments add constraint treatment_customer_required check (service_id is null or customer_id is not null);

-- Historical prices were not previously recorded; capture the current price once.
update public.appointments a set items=jsonb_build_array(jsonb_build_object(
 'kind','treatment','service_id',s.id,'name',s.name,'quantity',1,
 'unit_price',s.price,'duration_minutes',(extract(epoch from (a.end_time-a.start_time))/60)::integer
)) from public.services s where s.id=a.service_id;

alter table public.appointments drop constraint appointments_check;
alter table public.appointments add constraint appointments_time_check check (
 end_time >= start_time and (end_time > start_time or service_id is null)
);

create or replace function public.set_appointment_end() returns trigger
language plpgsql set search_path=public as $$
declare item jsonb; normalized jsonb := '[]'::jsonb; duration integer := 0;
 svc public.services%rowtype; first_service uuid := null; old_item jsonb;
begin
 if jsonb_typeof(new.items) <> 'array' or jsonb_array_length(new.items)=0 then
  raise exception 'Add at least one treatment or product';
 end if;
 if jsonb_array_length(new.items)>100 then raise exception 'Too many items'; end if;
 for item in select value from jsonb_array_elements(new.items) loop
  if (item->>'kind') is null or (item->>'kind') not in ('treatment','product')
   or coalesce(trim(item->>'name'),'')='' or length(item->>'name')>200
   or (item->>'quantity') is null or (item->>'quantity')::numeric not between 1 and 999
   or (item->>'quantity')::numeric <> trunc((item->>'quantity')::numeric)
   or (item->>'unit_price') is null or (item->>'unit_price')::numeric not between 0 and 9999999999
   or (item->>'unit_price')::numeric <> round((item->>'unit_price')::numeric,2)
  then raise exception 'Each item needs a name, whole quantity and valid price'; end if;
  if item->>'kind'='treatment' then
   select * into svc from public.services where id=(item->>'service_id')::uuid for share;
   if not found then raise exception 'Treatment not found'; end if;
   old_item := null;
   if TG_OP='UPDATE' then
    select value into old_item from jsonb_array_elements(old.items)
     where value->>'service_id'=item->>'service_id' limit 1;
   end if;
   if not svc.is_active and old_item is null then raise exception 'Choose an active treatment'; end if;
   -- Existing visits preserve their duration unless the service-sync trigger updates it.
   item := item || jsonb_build_object('name',svc.name,'duration_minutes',
    case when old_item is not null and pg_trigger_depth()=1 then (old_item->>'duration_minutes')::integer
     else svc.duration_minutes end);
   first_service := coalesce(first_service,svc.id);
   duration := duration + (item->>'duration_minutes')::integer * (item->>'quantity')::integer;
  else
   item := item || jsonb_build_object('service_id',null,'duration_minutes',0);
  end if;
  normalized := normalized || jsonb_build_array(item);
 end loop;
 new.items := normalized;
 new.service_id := first_service;
 if new.start_time + make_interval(mins=>duration) < new.start_time
  or (duration>0 and new.start_time + make_interval(mins=>duration) <= new.start_time)
  or duration >= 1440 then raise exception 'Appointments must finish before midnight'; end if;
 new.end_time := new.start_time + make_interval(mins=>duration);
 return new;
end $$;

create or replace function public.sync_service_duration() returns trigger
language plpgsql set search_path=public as $$
begin
 -- Updating the item array invokes set_appointment_end, which recalculates the
 -- whole visit. The exclusion constraint rolls back any conflicting changes.
 update public.appointments a set items=(
  select jsonb_agg(case when item->>'service_id'=new.id::text
   then item || jsonb_build_object('duration_minutes',new.duration_minutes) else item end order by ord)
  from jsonb_array_elements(a.items) with ordinality as entry(item,ord)
 )
 where a.appointment_date >= (now() at time zone 'Asia/Colombo')::date
 and a.status in ('Pending','Confirmed')
 and exists(select 1 from jsonb_array_elements(a.items) item where item->>'service_id'=new.id::text);
 return new;
end $$;

-- Products have zero-length time ranges, so they do not block the calendar.
-- Protect references in additional treatments as well as the primary treatment.
create function public.protect_used_treatment() returns trigger
language plpgsql set search_path=public as $$
begin
 if exists(select 1 from public.appointments a, jsonb_array_elements(a.items) item
  where item->>'service_id'=old.id::text) then
  raise exception 'This treatment has appointment history; deactivate it instead' using errcode='23503';
 end if;
 return old;
end $$;
create trigger protect_used_treatment before delete on public.services
for each row execute function public.protect_used_treatment();
commit;
