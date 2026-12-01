-- Pizza Boy: categorie, immagini, registro consensi e statistiche accessi.
create table if not exists public.pb_categories (
 id uuid primary key default gen_random_uuid(),
 name text not null unique check(length(trim(name)) between 2 and 40),
 sort_order integer not null default 0,
 created_at timestamptz not null default now()
);
alter table public.pb_categories enable row level security;
drop policy if exists "public read categories" on public.pb_categories;
create policy "public read categories" on public.pb_categories for select to anon,authenticated using(true);
drop policy if exists "admins manage categories" on public.pb_categories;
create policy "admins manage categories" on public.pb_categories for all to authenticated using(public.pb_is_admin()) with check(public.pb_is_admin());
grant select on public.pb_categories to anon,authenticated;
grant insert,update,delete on public.pb_categories to authenticated;

insert into public.pb_categories(name,sort_order) values
 ('classiche',1),('gourmet',2),('sfizi',3),('bevande',4)
on conflict(name) do nothing;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('pb-product-images','pb-product-images',true,5242880,array['image/jpeg','image/png','image/webp','image/avif'])
on conflict(id) do update set public=true,file_size_limit=5242880,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "public view product images" on storage.objects;
create policy "public view product images" on storage.objects for select to anon,authenticated using(bucket_id='pb-product-images');
drop policy if exists "admins upload product images" on storage.objects;
create policy "admins upload product images" on storage.objects for insert to authenticated with check(bucket_id='pb-product-images' and public.pb_is_admin());
drop policy if exists "admins update product images" on storage.objects;
create policy "admins update product images" on storage.objects for update to authenticated using(bucket_id='pb-product-images' and public.pb_is_admin()) with check(bucket_id='pb-product-images' and public.pb_is_admin());
drop policy if exists "admins delete product images" on storage.objects;
create policy "admins delete product images" on storage.objects for delete to authenticated using(bucket_id='pb-product-images' and public.pb_is_admin());

create table if not exists public.pb_consent_logs(
 id uuid primary key default gen_random_uuid(),
 choice text not null check(choice in ('accepted','rejected')),
 policy_version integer not null default 1,
 ip_address text,
 created_at timestamptz not null default now()
);
alter table public.pb_consent_logs add column if not exists ip_address text;
alter table public.pb_consent_logs enable row level security;
drop policy if exists "public record consent" on public.pb_consent_logs;
create policy "public record consent" on public.pb_consent_logs for insert to anon,authenticated with check(choice in ('accepted','rejected'));
drop policy if exists "admins read consent logs" on public.pb_consent_logs;
create policy "admins read consent logs" on public.pb_consent_logs for select to authenticated using(public.pb_is_admin());
grant insert on public.pb_consent_logs to anon,authenticated;
grant select on public.pb_consent_logs to authenticated;

create table if not exists public.pb_access_stats(
 day date primary key,
 views bigint not null default 0 check(views>=0)
);
alter table public.pb_access_stats enable row level security;
create or replace function public.pb_record_access()
returns void language sql security definer set search_path=pg_catalog,public as $$
 insert into public.pb_access_stats(day,views) values((now() at time zone 'Europe/Rome')::date,1)
 on conflict(day) do update set views=public.pb_access_stats.views+1;
$$;
revoke all on function public.pb_record_access() from public;
grant execute on function public.pb_record_access() to anon,authenticated;
drop policy if exists "admins read access stats" on public.pb_access_stats;
create policy "admins read access stats" on public.pb_access_stats for select to authenticated using(public.pb_is_admin());
grant select on public.pb_access_stats to authenticated;


insert into public.pb_products(name,category,description,price,image_url,active,sort_order) values
('Margherita S. Marzano DOP','classiche','Pomodoro San Marzano DOP, fior di latte di Agerola, basilico fresco e olio EVO ligure.',8.50,'https://images.unsplash.com/photo-1604382355076-af4b0eb60143?q=80&w=600',true,1),
('Diavola Piccante','classiche','Spianata calabra piccante, Nduja artisanale di Spilinga, fior di latte e olio al peperoncino.',10.50,'https://images.unsplash.com/photo-1628840042765-356cda07504e?q=80&w=600',true,2),
('Gran Boy Gourmet','gourmet','Fior di latte, stracciatella di bufala, prosciutto di Parma 24 mesi e pesto di pistacchio.',14.50,'https://images.unsplash.com/photo-1513104890138-7c749659a591?q=80&w=600',true,3),
('Tartufo & Porcini','gourmet', 'Salsa di tartufo nero di Norcia, funghi porcini trifolati, provola affumicata d’Agerola.',16.00,'https://images.unsplash.com/photo-1534308983496-4fabb1a015ee?q=80&w=600',true,4),
('Pistacchiosa & Mortadella','gourmet','Fior di latte, mortadella di Bologna IGP, granella di pistacchio e burrata pugliese intera.',15.00,'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?q=80&w=600',true,5),
('Frittatina di Spaghetti','sfizi','Spaghetti di Gragnano, besciamella, carne macinata, piselli e provola impanata e fritta.',4.50,'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?q=80&w=600',true,6),
('Arancino Al Ragu DOP','sfizi','Riso allo zafferano, ragù napoletano cotto 8 ore, piselli e cuore di fior di latte filante.',4.00,'https://images.unsplash.com/photo-1593560708920-61dd98c46a4e?q=80&w=600',true,7),
('Birra Ichnusa Non Filtrata','bevande','Birra artigianale sarda a bassa fermentazione 50cl.',4.50,'https://images.unsplash.com/photo-1608270586620-248524c67de9?q=80&w=600',true,8)
on conflict do nothing;