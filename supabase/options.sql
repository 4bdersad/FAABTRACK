-- FAABTRACK, fonctions facultatives : à coller dans Supabase → SQL Editor → New query → Run, après setup.sql. Peut être relancé.
-- L'application marche sans ce fichier. Il ajoute seulement : la suppression du compte par la personne elle-même, et les compteurs de l'assistant
-- côté serveur. Aucune table, aucune règle et aucune donnée existante n'est modifiée. Vérifié par tests/compte_sql.py sur un PostgreSQL local.

-- 1. Suppression du compte par la personne elle-même. Les photos sont effacées avant, par l'API de stockage.
--    go = false : vérifie seulement que la fonction est installée. Les autres tables suivent par « on delete cascade ».
create or replace function public.v4_delete_account(go boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'non connecte' using errcode = '42501'; end if;
  if go then delete from auth.users where id = auth.uid(); end if;
  return true;
end $$;

-- 2. Assistant côté serveur : compteurs lus et écrits par la fonction serveur seulement.
create table if not exists public.v4_ai_usage (
  user_id uuid not null references auth.users on delete cascade,
  day date not null default (now() at time zone 'utc')::date,
  calls integer not null default 0,
  minute timestamptz not null default date_trunc('minute', now()),
  in_minute integer not null default 0,
  primary key (user_id, day)
);
create table if not exists public.v4_ai_budget (month date primary key, micro_usd bigint not null default 0);
alter table public.v4_ai_usage enable row level security;
alter table public.v4_ai_budget enable row level security;
revoke all on public.v4_ai_usage, public.v4_ai_budget from anon, authenticated;

-- Réserve un appel avant de contacter Claude : 'ok' ou la limite atteinte. Le coût maximal est réservé, puis corrigé par v4_ai_settle.
create or replace function public.v4_ai_take(uid uuid, per_day integer, per_minute integer, budget bigint, reserve bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare d date := (now() at time zone 'utc')::date; m date := date_trunc('month', now() at time zone 'utc')::date; r public.v4_ai_usage; spent bigint;
begin
  insert into public.v4_ai_budget (month) values (m) on conflict do nothing;
  insert into public.v4_ai_usage (user_id, day) values (uid, d) on conflict do nothing;
  select micro_usd into spent from public.v4_ai_budget where month = m for update;
  select * into r from public.v4_ai_usage where user_id = uid and day = d for update;
  if r.minute <> date_trunc('minute', now()) then r.minute := date_trunc('minute', now()); r.in_minute := 0; end if;
  if r.calls >= per_day then return jsonb_build_object('ok', false, 'why', 'day', 'left', 0); end if;
  if r.in_minute >= per_minute then return jsonb_build_object('ok', false, 'why', 'minute', 'left', per_day - r.calls); end if;
  if spent + reserve > budget then return jsonb_build_object('ok', false, 'why', 'budget', 'left', per_day - r.calls); end if;
  update public.v4_ai_usage set calls = r.calls + 1, minute = r.minute, in_minute = r.in_minute + 1 where user_id = uid and day = d;
  update public.v4_ai_budget set micro_usd = micro_usd + reserve where month = m;
  delete from public.v4_ai_usage where user_id = uid and day < d - 31;   -- conservation : 31 jours
  return jsonb_build_object('ok', true, 'left', per_day - r.calls - 1, 'month', m);
end $$;
create or replace function public.v4_ai_settle(in_month date, reserve bigint, actual bigint) returns void
language sql security definer set search_path = '' as $$
  update public.v4_ai_budget set micro_usd = greatest(0, micro_usd - reserve + actual) where month = in_month;
$$;
create or replace function public.v4_ai_left(uid uuid, per_day integer) returns integer
language sql stable security definer set search_path = '' as $$
  select greatest(0, per_day - coalesce((select calls from public.v4_ai_usage where user_id = uid and day = (now() at time zone 'utc')::date), 0));
$$;

revoke all on function public.v4_delete_account(boolean),
  public.v4_ai_take(uuid, integer, integer, bigint, bigint), public.v4_ai_settle(date, bigint, bigint), public.v4_ai_left(uuid, integer) from public, anon, authenticated;
grant execute on function public.v4_delete_account(boolean) to authenticated;
grant execute on function public.v4_ai_take(uuid, integer, integer, bigint, bigint), public.v4_ai_settle(date, bigint, bigint), public.v4_ai_left(uuid, integer) to service_role;
notify pgrst, 'reload schema';
