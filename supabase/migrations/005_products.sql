begin;
create table public.products (
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(trim(name)) between 1 and 200),
 price numeric(12,2) not null check(price>=0),
 is_active boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.products enable row level security;
create policy products_staff on public.products for all to authenticated
using ((select public.is_staff())) with check ((select public.is_staff()));
grant select,insert,update on public.products to authenticated;
create trigger products_updated before update on public.products
for each row execute function public.touch_updated_at();
-- Seed the catalog from products already sold; saved visit prices stay unchanged.
insert into public.products(name,price)
select distinct on (lower(trim(item->>'name'))) trim(item->>'name'), (item->>'unit_price')::numeric
from public.appointments a, jsonb_array_elements(a.items) item
where item->>'kind'='product'
order by lower(trim(item->>'name')), a.created_at desc, a.id;
commit;
