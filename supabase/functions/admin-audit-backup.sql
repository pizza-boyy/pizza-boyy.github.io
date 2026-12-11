-- PIZZA BOY — Registro automatico attività amministratore
-- Eseguire UNA VOLTA nel Supabase SQL Editor. Non modifica ordini o dati esistenti.
create table if not exists public.pb_admin_activity (
  id bigint generated always as identity primary key,
  table_name text not null,
  record_id text,
  action text not null check (action in ('INSERT','UPDATE','DELETE')),
  old_data jsonb,
  new_data jsonb,
  actor_id uuid,
  actor_email text,
  created_at timestamptz not null default now()
);
-- Consente anche di registrare gli aggiornamenti pubblicati su GitHub Pages.
alter table public.pb_admin_activity drop constraint if exists pb_admin_activity_action_check;
alter table public.pb_admin_activity add constraint pb_admin_activity_action_check
  check (action in ('INSERT','UPDATE','DELETE','DEPLOY'));

alter table public.pb_admin_activity enable row level security;
drop policy if exists "admins read activity log" on public.pb_admin_activity;
create policy "admins read activity log" on public.pb_admin_activity
  for select to authenticated using (public.pb_is_admin());
revoke all on public.pb_admin_activity from anon, authenticated;
grant select on public.pb_admin_activity to authenticated;

create or replace function public.pb_log_admin_activity()
returns trigger language plpgsql security definer
set search_path = pg_catalog, public, auth
as $$
declare old_json jsonb; new_json jsonb; rid text; act text;
begin
  if tg_op = 'INSERT' then new_json := to_jsonb(new); rid := coalesce(new_json->>'id',''); act := 'INSERT';
  elsif tg_op = 'UPDATE' then old_json := to_jsonb(old); new_json := to_jsonb(new); rid := coalesce(new_json->>'id',old_json->>'id',''); act := 'UPDATE';
  else old_json := to_jsonb(old); rid := coalesce(old_json->>'id',''); act := 'DELETE';
  end if;
  if auth.uid() is not null then
    insert into public.pb_admin_activity(table_name,record_id,action,old_data,new_data,actor_id,actor_email)
    values (tg_table_name,rid,act,old_json,new_json,auth.uid(),auth.jwt()->>'email');
  end if;
  if tg_op = 'DELETE' then return old; else return new; end if;
end; $$;
revoke all on function public.pb_log_admin_activity() from public;

do $$
declare t text;
begin
  foreach t in array array['pb_orders','pb_bookings','pb_products','pb_categories','pb_discounts','pb_site_settings'] loop
    if to_regclass('public.'||t) is not null then
      execute format('drop trigger if exists pb_admin_activity_trigger on public.%I',t);
      execute format('create trigger pb_admin_activity_trigger after insert or update or delete on public.%I for each row execute function public.pb_log_admin_activity()',t);
    end if;
  end loop;
end $$;
