-- Pizza Boy: abilita il salvataggio dell'IP nel registro consensi.
-- Eseguire nel Supabase SQL Editor. L'IP è un dato personale: accesso limitato agli admin.
alter table public.pb_consent_logs add column if not exists ip_address text;
revoke insert on public.pb_consent_logs from anon, authenticated;
grant insert on public.pb_consent_logs to service_role;
