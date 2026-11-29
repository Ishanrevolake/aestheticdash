-- Keep upcoming bookings aligned with service duration, atomically. Historical
-- and terminal bookings retain their original scheduled duration.
begin;

create or replace function public.set_appointment_end() returns trigger
language plpgsql set search_path=public as $$
declare duration integer; active boolean;
begin
 if TG_OP='INSERT' or new.service_id is distinct from old.service_id or new.start_time is distinct from old.start_time then
  select duration_minutes,is_active into duration,active from public.services where id=new.service_id for share;
  if duration is null then raise exception 'Service not found'; end if;
  if not active and (TG_OP='INSERT' or new.service_id is distinct from old.service_id) then raise exception 'Choose an active service'; end if;
  if new.start_time+make_interval(mins=>duration)<=new.start_time then raise exception 'Appointments must finish before midnight'; end if;
  new.end_time=new.start_time+make_interval(mins=>duration);
 elsif new.end_time is distinct from old.end_time and pg_trigger_depth() = 1 then
  new.end_time=old.end_time;
 end if;
 return new;
end $$;

create function public.sync_service_duration() returns trigger
language plpgsql set search_path=public as $$
begin
 if exists (
  select 1 from public.appointments
  where service_id=new.id
   and appointment_date >= (now() at time zone 'Asia/Colombo')::date
   and status in ('Pending','Confirmed')
   and start_time + make_interval(mins=>new.duration_minutes) <= start_time
 ) then
  raise exception 'This duration would make an upcoming appointment finish at or after midnight. Adjust the booking first.';
 end if;
 update public.appointments
 set end_time=start_time + make_interval(mins=>new.duration_minutes)
 where service_id=new.id
  and appointment_date >= (now() at time zone 'Asia/Colombo')::date
  and status in ('Pending','Confirmed');
 -- The existing exclusion constraint rejects overlaps and rolls back both
 -- the service change and all appointment changes together.
 return new;
end $$;

create trigger service_duration_updated after update of duration_minutes on public.services
for each row when (old.duration_minutes is distinct from new.duration_minutes)
execute function public.sync_service_duration();

commit;
