-- FAABTRACK version 4 : à coller une fois dans Supabase → SQL Editor → New query → Run.
-- À lancer après setup.sql (et sommeil.sql si le sommeil automatique est utilisé). Peut être relancé sans rien perdre.
-- La version 4 a ses propres tables et son propre dossier de photos : les données et les règles de l'ancienne version ne changent pas.
-- Droits détaillés : docs/SECURITE.md. Vérifié par tests/v4_sql.py sur un PostgreSQL local.

-- 1. Journal complet, privé. « rev » augmente de 1 à chaque écriture : un appareil en retard est refusé au lieu d'écraser.
create table if not exists public.v4_journals (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 8000000),
  rev integer not null default 1,
  updated_at timestamptz not null default now()
);
-- 2. Ce que la personne choisit de montrer à son binôme (vue filtrée, jamais le journal).
create table if not exists public.v4_shared (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  email text not null,
  view jsonb not null check (jsonb_typeof(view) = 'object' and octet_length(view::text) <= 8000000),
  updated_at timestamptz not null default now()
);
-- 3. Lien : actif seulement si chacun a saisi l'e-mail de l'autre. Supprimer sa ligne coupe le partage aussitôt.
create table if not exists public.v4_links (
  from_id uuid primary key default auth.uid() references auth.users on delete cascade,
  from_email text not null,
  to_email text not null check (length(to_email) <= 254)
);
alter table public.v4_journals enable row level security;
alter table public.v4_shared enable row level security;
alter table public.v4_links enable row level security;
revoke all on public.v4_journals, public.v4_shared, public.v4_links from anon, authenticated;
grant select, insert, update, delete on public.v4_journals, public.v4_shared, public.v4_links to authenticated;

-- La date vient du serveur, jamais du téléphone ; une révision sautée ou répétée est refusée.
create or replace function public.v4_journal_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.rev <> old.rev + 1 then
    raise exception 'v4: revision % attendue, % recue', old.rev + 1, new.rev using errcode = '40001';
  end if;
  if tg_op = 'INSERT' then new.rev := 1; end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists v4_journal_guard on public.v4_journals;
create trigger v4_journal_guard before insert or update on public.v4_journals for each row execute function public.v4_journal_guard();

create or replace function public.v4_is_partner(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.v4_links a join public.v4_links b on b.from_id = auth.uid()
    where a.from_id = other and other <> auth.uid()
      and lower(a.to_email) = lower(auth.jwt() ->> 'email')
      and lower(b.to_email) = lower(a.from_email)
  );
$$;
-- Vrai si « other » est mon binôme et partage ce type de données (« photos » ou « sleep »).
create or replace function public.v4_partner_shares(other uuid, what text) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.v4_is_partner(other) and exists (
    select 1 from public.v4_shared s where s.user_id = other and coalesce((s.view -> 'share' ->> what)::boolean, false)
  );
$$;

drop policy if exists "v4 journal: moi seul" on public.v4_journals;
create policy "v4 journal: moi seul" on public.v4_journals for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "v4 partage: le mien" on public.v4_shared;
create policy "v4 partage: le mien" on public.v4_shared for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and lower(email) = lower(auth.jwt() ->> 'email'));
drop policy if exists "v4 partage: mon binôme le lit" on public.v4_shared;
create policy "v4 partage: mon binôme le lit" on public.v4_shared for select to authenticated using (public.v4_is_partner(user_id));
drop policy if exists "v4 lien: le mien" on public.v4_links;
create policy "v4 lien: le mien" on public.v4_links for all to authenticated
  using (from_id = auth.uid()) with check (from_id = auth.uid() and lower(from_email) = lower(auth.jwt() ->> 'email'));

-- Les binômes déjà liés dans l'ancienne version le restent dans la nouvelle. Une seule fois : un lien coupé ensuite n'est pas recréé.
create table if not exists public.v4_setup (step text primary key, done_at timestamptz not null default now());
alter table public.v4_setup enable row level security;
revoke all on public.v4_setup from anon, authenticated;
do $$ begin
  if not exists (select 1 from public.v4_setup where step = 'liens') then
    insert into public.v4_links (from_id, from_email, to_email) select from_id, from_email, to_email from public.pairs on conflict do nothing;
    insert into public.v4_setup (step) values ('liens');
  end if;
end $$;

-- 4. Photos : dossier privé, un sous-dossier par compte.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos-v4', 'photos-v4', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
drop policy if exists "v4 photos: les miennes" on storage.objects;
create policy "v4 photos: les miennes" on storage.objects for all to authenticated
  using (bucket_id = 'photos-v4' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'photos-v4' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "v4 photos: celles de mon binôme" on storage.objects;
create policy "v4 photos: celles de mon binôme" on storage.objects for select to authenticated
  using (bucket_id = 'photos-v4' and case when (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$' then public.v4_partner_shares(((storage.foldername(name))[1])::uuid, 'photos') else false end);

-- 5. Nuits du sommeil automatique : visibles du binôme de la version 4 si la personne partage son sommeil.
do $$ begin
  if to_regclass('public.sleep_nights') is not null then
    execute 'drop policy if exists "v4 nuits: celles de mon binôme" on public.sleep_nights';
    execute 'create policy "v4 nuits: celles de mon binôme" on public.sleep_nights for select to authenticated using (public.v4_partner_shares(user_id, ''sleep''))';
  end if;
end $$;

-- 6. Suppression du compte par la personne elle-même. Les photos sont effacées avant, par l'API de stockage.
--    go = false : vérifie seulement que la fonction est installée. Les autres tables suivent par « on delete cascade ».
create or replace function public.v4_delete_account(go boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'non connecte' using errcode = '42501'; end if;
  if go then delete from auth.users where id = auth.uid(); end if;
  return true;
end $$;

-- 7. Assistant côté serveur : compteurs lus et écrits par la fonction serveur seulement.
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

revoke all on function public.v4_journal_guard(), public.v4_is_partner(uuid), public.v4_partner_shares(uuid, text), public.v4_delete_account(boolean),
  public.v4_ai_take(uuid, integer, integer, bigint, bigint), public.v4_ai_settle(date, bigint, bigint), public.v4_ai_left(uuid, integer) from public, anon, authenticated;
grant execute on function public.v4_is_partner(uuid), public.v4_partner_shares(uuid, text), public.v4_delete_account(boolean) to authenticated;
grant execute on function public.v4_ai_take(uuid, integer, integer, bigint, bigint), public.v4_ai_settle(date, bigint, bigint), public.v4_ai_left(uuid, integer) to service_role;
notify pgrst, 'reload schema';
