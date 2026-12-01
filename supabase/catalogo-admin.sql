-- Pizza Boy: catalogo e promozioni amministrabili. Eseguire dopo supabase-setup.sql.
create table if not exists public.pb_products (
 id uuid primary key default gen_random_uuid(),
 name text not null check (length(name) between 2 and 100),
 category text not null check (length(category) between 2 and 40),
 description text not null default '' check (length(description) <= 500),
 image_url text not null default '',
 price numeric(10,2) not null check (price >= 0 and price <= 500),
 active boolean not null default true,
 sort_order integer not null default 0,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.pb_discounts (
 id uuid primary key default gen_random_uuid(),
 code text not null unique check (code = upper(code) and length(code) between 3 and 30),
 kind text not null check (kind in ('percent','fixed')),
 amount numeric(10,2) not null check (amount > 0),
 starts_at timestamptz,
 ends_at timestamptz,
 active boolean not null default true,
 created_at timestamptz not null default now(),
 check ((kind <> 'percent' or amount <= 100) and (ends_at is null or starts_at is null or ends_at > starts_at))
);
alter table public.pb_products enable row level security;
alter table public.pb_discounts enable row level security;
drop policy if exists "public read active products" on public.pb_products;
create policy "public read active products" on public.pb_products for select to anon, authenticated using (active or public.pb_is_admin());
drop policy if exists "admins manage products" on public.pb_products;
create policy "admins manage products" on public.pb_products for all to authenticated using (public.pb_is_admin()) with check (public.pb_is_admin());
drop policy if exists "public read active discounts" on public.pb_discounts;
create policy "public read active discounts" on public.pb_discounts for select to anon, authenticated using (active = true or public.pb_is_admin());
drop policy if exists "admins manage discounts" on public.pb_discounts;
create policy "admins manage discounts" on public.pb_discounts for all to authenticated using (public.pb_is_admin()) with check (public.pb_is_admin());
grant select on public.pb_products, public.pb_discounts to anon, authenticated;
grant insert, update, delete on public.pb_products, public.pb_discounts to authenticated;
