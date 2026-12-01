-- Pizza Boy: impostazioni pubbliche del sito. Eseguire nel Supabase SQL Editor.
create table if not exists public.pb_site_settings (
  id integer primary key default 1 check (id = 1),
  maintenance boolean not null default false,
  maintenance_message text not null default 'Stiamo effettuando un aggiornamento. Torneremo presto.',
  updated_at timestamptz not null default now()
);
insert into public.pb_site_settings(id) values (1) on conflict (id) do nothing;
alter table public.pb_site_settings enable row level security;
drop policy if exists "public can read site settings" on public.pb_site_settings;
create policy "public can read site settings" on public.pb_site_settings for select to anon, authenticated using (true);
drop policy if exists "admins manage site settings" on public.pb_site_settings;
create policy "admins manage site settings" on public.pb_site_settings for all to authenticated using (public.pb_is_admin()) with check (public.pb_is_admin());
grant select on public.pb_site_settings to anon, authenticated;
grant insert, update on public.pb_site_settings to authenticated;
