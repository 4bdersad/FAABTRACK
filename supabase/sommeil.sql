-- FAABTRACK, sommeil automatique : à coller une fois dans Supabase → SQL Editor → New query → Run.
-- À lancer après setup.sql. Peut être relancé sans rien perdre.
-- Le raccourci iPhone n'a pas de mot de passe : il présente une clé personnelle qui permet seulement
-- d'ajouter des nuits à son propre compte. Seule l'empreinte de cette clé est gardée ici.

create table if not exists public.sleep_keys (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  key_hash text not null unique check (key_hash ~ '^[0-9a-f]{64}$'),
  last_at timestamptz
);
create table if not exists public.sleep_nights (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  minutes int not null check (minutes between 1 and 1440),
  in_bed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.sleep_keys enable row level security;
alter table public.sleep_nights enable row level security;
revoke all on public.sleep_keys, public.sleep_nights from anon;
grant select, insert, update, delete on public.sleep_keys to authenticated;
grant select, delete on public.sleep_nights to authenticated;

drop policy if exists "clé sommeil: la mienne" on public.sleep_keys;
create policy "clé sommeil: la mienne" on public.sleep_keys for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Vrai si « other » est mon binôme et partage son sommeil.
create or replace function public.partner_sleep(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_partner(other) and exists (
    select 1 from shared s where s.user_id = other and coalesce((s.view -> 'share' ->> 'sleep')::boolean, false)
  );
$$;
drop policy if exists "nuits: les miennes" on public.sleep_nights;
create policy "nuits: les miennes" on public.sleep_nights for select to authenticated using (user_id = auth.uid());
drop policy if exists "nuits: j'efface les miennes" on public.sleep_nights;
create policy "nuits: j'efface les miennes" on public.sleep_nights for delete to authenticated using (user_id = auth.uid());
drop policy if exists "nuits: celles de mon binôme" on public.sleep_nights;
create policy "nuits: celles de mon binôme" on public.sleep_nights for select to authenticated using (public.partner_sleep(user_id));

-- Une valeur envoyée par Raccourcis : soit une liste, soit un texte avec une valeur par ligne.
create or replace function public.sleep_list(j jsonb) returns text[]
language sql immutable set search_path = public as $$
  select case jsonb_typeof(j)
    when 'array' then array(select btrim(x) from jsonb_array_elements_text(j) with ordinality e(x, n) where btrim(x) <> '' order by n)
    when 'string' then array(select btrim(x) from regexp_split_to_table(j #>> '{}', E'[\r\n]+') with ordinality e(x, n) where btrim(x) <> '' order by n)
    else '{}'::text[] end;
$$;

-- Heure locale du téléphone : « 2026-12-28T07:12:00+01:00 » « 28 déc. 2026 à 07:12 » ou « 28/12/2026 07:12 ».
create or replace function public.sleep_time(s text) returns timestamp
language plpgsql immutable set search_path = public as $$
declare m text[]; k int;
begin
  m := regexp_match(s, '^(\d{4}-\d\d-\d\d)[T ](\d\d:\d\d(:\d\d)?)');
  if m is not null then return (m[1] || ' ' || m[2])::timestamp; end if;
  m := regexp_match(s, '^(\d\d)/(\d\d)/(\d{4})\D+(\d{1,2}):(\d\d)(?!.*[AaPp][Mm])');
  if m is not null then return make_timestamp(m[3]::int, m[2]::int, m[1]::int, m[4]::int, m[5]::int, 0); end if;
  m := regexp_match(lower(s), '^\D*(\d{1,2})(?:er)?\s+([^\s\d.]+)\.?\s+(\d{4})\D+(\d{1,2})[:h](\d\d)');
  if m is null then return null; end if;
  k := case when m[2] ~ '^jan' then 1 when m[2] ~ '^f[ée]v|^feb' then 2 when m[2] ~ '^mar' then 3 when m[2] ~ '^a[vp]r' then 4
    when m[2] ~ '^mai|^may' then 5 when m[2] ~ '^juin|^jun' then 6 when m[2] ~ '^juil|^jul' then 7 when m[2] ~ '^ao|^aug' then 8
    when m[2] ~ '^sep' then 9 when m[2] ~ '^oct' then 10 when m[2] ~ '^nov' then 11 when m[2] ~ '^d[ée]c' then 12 end;
  if k is null then return null; end if;
  return make_timestamp(m[3]::int, k, m[1]::int, m[4]::int, m[5]::int, 0);
exception when others then return null;
end $$;

-- Reçoit les échantillons de l'app Santé (trois listes de même longueur) et garde une durée par nuit.
-- Les phases qui se chevauchent (montre + téléphone) ne sont comptées qu'une fois ; l'éveil n'est pas compté.
create or replace function public.log_sleep(cle text, debuts jsonb, fins jsonb, valeurs jsonb) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare u uuid; a text[]; b text[]; v text[]; n int; bad int; saved int; lst text;
begin
  select user_id into u from sleep_keys where key_hash = encode(sha256(convert_to(btrim(coalesce(cle, '')), 'UTF8')), 'hex');
  if u is null then return 'Clé inconnue : recopie la clé affichée dans FAABTRACK.'; end if;
  if coalesce(length(debuts::text), 0) + coalesce(length(fins::text), 0) + coalesce(length(valeurs::text), 0) > 1000000 then return 'Trop de données : limite la recherche aux 7 derniers jours.'; end if;
  a := sleep_list(debuts); b := sleep_list(fins); v := sleep_list(valeurs); n := cardinality(a);
  if n = 0 then return 'Aucun sommeil trouvé dans l''app Santé sur cette période.'; end if;
  if cardinality(b) <> n or cardinality(v) <> n then
    return format('Listes différentes : %s débuts, %s fins, %s valeurs. Vérifie les trois champs du raccourci.', n, cardinality(b), cardinality(v)); end if;

  create temp table if not exists _s (s timestamp, e timestamp, bed boolean, awake boolean) on commit drop;
  truncate _s;
  insert into _s select sleep_time(x), sleep_time(y), lower(z) ~ '(lit|bed)\y|^0$', lower(z) ~ '^([ée]veil|r[ée]veil|awake|2$)'
    from unnest(a, b, v) q(x, y, z);
  select count(*) into bad from _s where s is null or e is null;
  if bad = n then return 'Dates illisibles : choisis le format ISO 8601 avec l''heure pour les débuts et les fins.'; end if;
  delete from _s where s is null or e is null or e <= s or e - s > interval '24 hours' or awake;

  with runs as (   -- îlots : on fusionne ce qui se touche ou se chevauche, séparément pour « dormi » et « au lit »
    select bed, min(s) s, max(e) e from (
      select *, sum(new) over (partition by bed order by s, e rows unbounded preceding) g from (
        select *, case when s <= max(e) over (partition by bed order by s, e rows between unbounded preceding and 1 preceding) then 0 else 1 end new from _s) x) y
    group by bed, g
  ), nights as (   -- plus de 3 h sans dormir : une autre période (sieste)
    select bed, max(e)::date as d, round(sum(extract(epoch from e - s)) / 60)::int m from (
      select *, sum(new) over (partition by bed order by s rows unbounded preceding) g from (
        select *, case when s - lag(e) over (partition by bed order by s) <= interval '3 hours' then 0 else 1 end new from runs) x) y
    group by bed, g
  ), best as (     -- la plus longue période du jour ; « au lit » seulement s'il n'y a pas de sommeil mesuré
    select distinct on (d) d, least(m, 1440) m, bed from nights
    where m >= 1 and d between (now() at time zone 'utc')::date - 5 and (now() at time zone 'utc')::date + 1   -- la nuit la plus ancienne peut être coupée
    order by d, bed, m desc
  ), up as (
    insert into sleep_nights as t (user_id, day, minutes, in_bed) select u, d, m, bed from best
    on conflict (user_id, day) do update set minutes = excluded.minutes, in_bed = excluded.in_bed, updated_at = now()
      where (t.in_bed and not excluded.in_bed) or (t.in_bed = excluded.in_bed and excluded.minutes > t.minutes)
    returning 1
  ) select (select count(*) from best), (select format('%s h %s', m / 60, lpad((m % 60)::text, 2, '0')) from best order by d desc limit 1) into saved, lst;
  update sleep_keys set last_at = now() where user_id = u;
  if saved = 0 then return 'Aucune nuit récente à enregistrer.'; end if;
  return format('Sommeil envoyé à FAABTRACK : %s (dernière nuit).', lst);
end $$;

revoke all on function public.sleep_list(jsonb), public.sleep_time(text), public.partner_sleep(uuid), public.log_sleep(text, jsonb, jsonb, jsonb) from public;
grant execute on function public.partner_sleep(uuid) to authenticated;
grant execute on function public.log_sleep(text, jsonb, jsonb, jsonb) to anon, authenticated;
notify pgrst, 'reload schema';
