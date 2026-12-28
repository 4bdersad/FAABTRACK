-- STINT à deux : à coller une fois dans Supabase → SQL Editor → New query → Run.
-- Chaque compte : son journal complet est privé (journals). Une vue filtrée (shared) n'est lisible
-- que par son binôme, c'est-à-dire la personne dont il a saisi l'e-mail ET qui a saisi le sien.

create table if not exists public.journals (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create table if not exists public.shared (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  email text not null,
  view jsonb not null,
  updated_at timestamptz not null default now()
);
create table if not exists public.pairs (
  from_id uuid primary key default auth.uid() references auth.users on delete cascade,
  from_email text not null,
  to_email text not null
);
alter table public.journals enable row level security;
alter table public.shared enable row level security;
alter table public.pairs enable row level security;

-- Vrai si « other » et moi nous sommes désignés mutuellement.
create or replace function public.is_partner(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from pairs a join pairs b on b.from_id = auth.uid()
    where a.from_id = other
      and lower(a.to_email) = lower(auth.jwt() ->> 'email')
      and lower(b.to_email) = lower(a.from_email)
  );
$$;
-- Vrai si « other » est mon binôme et partage ses photos.
create or replace function public.partner_photos(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_partner(other) and exists (
    select 1 from shared s where s.user_id = other and coalesce((s.view -> 'share' ->> 'photos')::boolean, false)
  );
$$;

drop policy if exists "journal: moi seul" on public.journals;
create policy "journal: moi seul" on public.journals for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "partage: j'écris le mien" on public.shared;
create policy "partage: j'écris le mien" on public.shared for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and lower(email) = lower(auth.jwt() ->> 'email'));
drop policy if exists "partage: mon binôme le lit" on public.shared;
create policy "partage: mon binôme le lit" on public.shared for select to authenticated
  using (public.is_partner(user_id));

drop policy if exists "binôme: ma demande" on public.pairs;
create policy "binôme: ma demande" on public.pairs for all to authenticated
  using (from_id = auth.uid()) with check (from_id = auth.uid() and lower(from_email) = lower(auth.jwt() ->> 'email'));

-- Photos : stockage privé, un dossier par compte.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "photos: les miennes" on storage.objects;
create policy "photos: les miennes" on storage.objects for all to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "photos: celles de mon binôme" on storage.objects;
create policy "photos: celles de mon binôme" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and public.partner_photos(((storage.foldername(name))[1])::uuid));
