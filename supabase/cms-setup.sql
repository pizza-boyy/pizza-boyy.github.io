-- Pizza Boy CMS: contenuti pubblicati/bozze, cronologia versioni e libreria immagini.
-- Eseguire nel SQL Editor del progetto Pizza Boy. Idempotente.
create table if not exists public.pb_site_content (
  page_slug text primary key check (page_slug in ('index','menu','chi-siamo','prenota','privacy-policy','cookie-policy','termini-servizio')),
  draft_content jsonb not null default '{}'::jsonb,
  published_content jsonb,
  updated_at timestamptz not null default now(),
  published_at timestamptz
);
alter table public.pb_site_content enable row level security;
drop policy if exists "public reads published site content" on public.pb_site_content;
create policy "public reads published site content" on public.pb_site_content for select to anon,authenticated using (published_content is not null);
drop policy if exists "admins manage site content" on public.pb_site_content;
create policy "admins manage site content" on public.pb_site_content for all to authenticated using (public.pb_is_admin()) with check (public.pb_is_admin());
grant select on public.pb_site_content to anon,authenticated;
grant insert,update,delete on public.pb_site_content to authenticated;

create table if not exists public.pb_site_content_versions (
  id bigint generated always as identity primary key,
  page_slug text not null check (page_slug in ('index','menu','chi-siamo','prenota','privacy-policy','cookie-policy','termini-servizio')),
  content jsonb not null,
  published_at timestamptz not null default now(),
  note text not null default 'Backup automatico'
);
create index if not exists pb_site_content_versions_page_date_idx on public.pb_site_content_versions(page_slug,published_at desc);
alter table public.pb_site_content_versions enable row level security;
drop policy if exists "admins manage site content versions" on public.pb_site_content_versions;
create policy "admins manage site content versions" on public.pb_site_content_versions for all to authenticated using (public.pb_is_admin()) with check (public.pb_is_admin());
grant select,insert,update,delete on public.pb_site_content_versions to authenticated;
grant usage,select on sequence public.pb_site_content_versions_id_seq to authenticated;

-- Bucket pubblico: i file sono leggibili dal sito, ma solo gli amministratori possono caricare/modificare.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('pb-site-media','pb-site-media',true,8388608,array['image/jpeg','image/png','image/webp','image/gif','image/svg+xml'])
on conflict (id) do update set public=true,file_size_limit=8388608,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Public can view Pizza Boy CMS media" on storage.objects;
create policy "Public can view Pizza Boy CMS media" on storage.objects for select to public using (bucket_id='pb-site-media');
drop policy if exists "Admins upload Pizza Boy CMS media" on storage.objects;
create policy "Admins upload Pizza Boy CMS media" on storage.objects for insert to authenticated with check (bucket_id='pb-site-media' and public.pb_is_admin());
drop policy if exists "Admins update Pizza Boy CMS media" on storage.objects;
create policy "Admins update Pizza Boy CMS media" on storage.objects for update to authenticated using (bucket_id='pb-site-media' and public.pb_is_admin()) with check (bucket_id='pb-site-media' and public.pb_is_admin());
drop policy if exists "Admins delete Pizza Boy CMS media" on storage.objects;
create policy "Admins delete Pizza Boy CMS media" on storage.objects for delete to authenticated using (bucket_id='pb-site-media' and public.pb_is_admin());
