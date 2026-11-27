-- 1. First create both email/password accounts in Supabase:
--    Authentication > Users > Add user (confirm their emails).
-- 2. Replace these addresses and names, then run this in the SQL editor.
--    Passwords are set in Authentication, never in this file.
do $$
begin
  if not exists (select 1 from auth.users where lower(email) = lower('ishan.thathsara2@gmail.com'))
     or not exists (select 1 from auth.users where lower(email) = lower('glowaestheticsbyvinu@gmail.com')) then
    raise exception 'Create both Auth users first and replace the example email addresses in this script.';
  end if;
end $$;

insert into public.profiles (id, full_name, role)
select id, 'Center Admin', 'admin' from auth.users
where lower(email) = lower('ishan.thathsara2@gmail.com')
on conflict (id) do update set full_name = excluded.full_name, role = excluded.role;

insert into public.profiles (id, full_name, role)
select id, 'Receptionist', 'receptionist' from auth.users
where lower(email) = lower('glowaestheticsbyvinu@gmail.com')
on conflict (id) do update set full_name = excluded.full_name, role = excluded.role;

