-- FAABTRACK, espace coach : BROUILLON d'architecture. NE PAS LANCER en production.
-- Aucun écran de l'application ne l'utilise encore. Conception et étapes : docs/ESPACE-COACH.md. Vérifié par tests/coach_sql.py (local).
-- Principe : l'athlète reste propriétaire de son journal. L'organisation ne voit que ce qu'il a autorisé, et il peut couper à tout moment.

create type public.org_role as enum ('owner', 'admin', 'coach', 'athlete');
create type public.org_kind as enum ('independent', 'studio', 'center', 'academy');

create table public.orgs (id uuid primary key default gen_random_uuid(), name text not null check (length(name) between 1 and 80), kind public.org_kind not null, created_by uuid not null default auth.uid() references auth.users, created_at timestamptz not null default now());
create table public.org_members (org_id uuid not null references public.orgs on delete cascade, user_id uuid not null references auth.users on delete cascade, role public.org_role not null, joined_at timestamptz not null default now(), primary key (org_id, user_id));
-- Un coach ne suit que les athlètes qui lui sont confiés.
create table public.coach_athletes (org_id uuid not null, coach_id uuid not null, athlete_id uuid not null, primary key (org_id, coach_id, athlete_id),
  foreign key (org_id, coach_id) references public.org_members on delete cascade, foreign key (org_id, athlete_id) references public.org_members on delete cascade);
-- Accord explicite de l'athlète, catégorie par catégorie. Le cycle menstruel n'est pas une catégorie proposée.
create table public.athlete_consents (org_id uuid not null, athlete_id uuid not null, scope text not null check (scope in ('workouts', 'goals', 'sleep', 'nutrition', 'body', 'notes')), granted_at timestamptz not null default now(), primary key (org_id, athlete_id, scope),
  foreign key (org_id, athlete_id) references public.org_members on delete cascade);
-- Résumés publiés par l'appareil de l'athlète, un par semaine et par catégorie : jamais le journal complet.
create table public.athlete_weeks (athlete_id uuid not null references auth.users on delete cascade, org_id uuid not null references public.orgs on delete cascade, week date not null, scope text not null, data jsonb not null check (octet_length(data::text) <= 100000), updated_at timestamptz not null default now(), primary key (org_id, athlete_id, week, scope));
create table public.programs (id uuid primary key default gen_random_uuid(), org_id uuid not null references public.orgs on delete cascade, author_id uuid not null default auth.uid() references auth.users, name text not null, plan jsonb not null, updated_at timestamptz not null default now());
create table public.program_assignments (org_id uuid not null, program_id uuid not null references public.programs on delete cascade, athlete_id uuid not null, starts_on date not null, assigned_by uuid not null default auth.uid(), primary key (program_id, athlete_id, starts_on),
  foreign key (org_id, athlete_id) references public.org_members on delete cascade);
create table public.coach_goals (id uuid primary key default gen_random_uuid(), org_id uuid not null, athlete_id uuid not null, set_by uuid not null default auth.uid(), kind text not null, target numeric not null check (target > 0), due_on date,
  foreign key (org_id, athlete_id) references public.org_members on delete cascade);
create table public.audit_log (id bigint generated always as identity primary key, org_id uuid not null references public.orgs on delete cascade, actor_id uuid, action text not null, at timestamptz not null default now());

create function public.org_role_of(o uuid) returns public.org_role language sql stable security definer set search_path = '' as $$
  select role from public.org_members where org_id = o and user_id = auth.uid(); $$;
create function public.org_staff(o uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.org_role_of(o) in ('owner', 'admin'), false); $$;
-- Suivi réel : confié à moi dans cette organisation. Un propriétaire gère les comptes, mais n'a pas d'accès automatique aux données de santé.
create function public.coaches(o uuid, a uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.coach_athletes c join public.org_members m on m.org_id = c.org_id and m.user_id = c.coach_id where c.org_id = o and c.coach_id = auth.uid() and c.athlete_id = a and m.role in ('owner', 'admin', 'coach')); $$;
create function public.consented(o uuid, a uuid, s text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.athlete_consents where org_id = o and athlete_id = a and scope = s); $$;
create function public.program_in_org(p uuid, o uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.programs where id = p and org_id = o); $$;
-- Programme attribué à moi (security definer : évite que les deux règles se rappellent en boucle).
create function public.program_mine(p uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.program_assignments where program_id = p and athlete_id = auth.uid()); $$;
-- Création d'une organisation : le créateur en devient propriétaire dans la même transaction.
create function public.create_org(n text, k public.org_kind) returns uuid language plpgsql security definer set search_path = '' as $$
declare o uuid; begin
  if auth.uid() is null then raise exception 'non connecte' using errcode = '42501'; end if;
  insert into public.orgs (name, kind, created_by) values (n, k, auth.uid()) returning id into o;
  insert into public.org_members values (o, auth.uid(), 'owner'); insert into public.audit_log (org_id, actor_id, action) values (o, auth.uid(), 'org.create'); return o; end $$;

do $$ declare x text; begin foreach x in array array['orgs','org_members','coach_athletes','athlete_consents','athlete_weeks','programs','program_assignments','coach_goals','audit_log'] loop
  execute format('alter table public.%I enable row level security', x); execute format('revoke all on public.%I from anon, authenticated', x); execute format('grant select on public.%I to authenticated', x); end loop; end $$;
grant update (name) on public.orgs to authenticated; grant delete on public.org_members to authenticated;
grant insert, delete on public.coach_athletes, public.athlete_consents, public.program_assignments, public.coach_goals to authenticated;
grant insert, update, delete on public.athlete_weeks, public.programs to authenticated;

create policy "org: membres" on public.orgs for select to authenticated using (public.org_role_of(id) is not null);
create policy "org: gestion" on public.orgs for update to authenticated using (public.org_staff(id)) with check (public.org_staff(id));
create policy "membres: moi, la gestion, mes athlètes" on public.org_members for select to authenticated using (user_id = auth.uid() or public.org_staff(org_id) or public.coaches(org_id, user_id));
create policy "membres: partir ou retirer" on public.org_members for delete to authenticated using (role <> 'owner' and (user_id = auth.uid() or public.org_staff(org_id)));
create policy "suivi: lecture" on public.coach_athletes for select to authenticated using (coach_id = auth.uid() or athlete_id = auth.uid() or public.org_staff(org_id));
create policy "suivi: la gestion confie" on public.coach_athletes for insert to authenticated with check (public.org_staff(org_id));
create policy "suivi: la gestion retire" on public.coach_athletes for delete to authenticated using (public.org_staff(org_id) or athlete_id = auth.uid());
create policy "accord: lecture" on public.athlete_consents for select to authenticated using (athlete_id = auth.uid() or public.coaches(org_id, athlete_id));
create policy "accord: donné par l'athlète seul" on public.athlete_consents for insert to authenticated with check (athlete_id = auth.uid());
create policy "accord: retiré par l'athlète seul" on public.athlete_consents for delete to authenticated using (athlete_id = auth.uid());
create policy "semaines: l'athlète" on public.athlete_weeks for all to authenticated using (athlete_id = auth.uid()) with check (athlete_id = auth.uid() and public.consented(org_id, athlete_id, scope));
create policy "semaines: son coach, avec accord" on public.athlete_weeks for select to authenticated using (public.coaches(org_id, athlete_id) and public.consented(org_id, athlete_id, scope));
create policy "programmes: encadrement" on public.programs for select to authenticated using (public.org_role_of(org_id) in ('owner', 'admin', 'coach') or public.program_mine(id));
create policy "programmes: création" on public.programs for insert to authenticated with check (author_id = auth.uid() and public.org_role_of(org_id) in ('owner', 'admin', 'coach'));
create policy "programmes: auteur ou gestion" on public.programs for update to authenticated using (public.org_role_of(org_id) in ('owner', 'admin', 'coach') and (author_id = auth.uid() or public.org_staff(org_id))) with check (public.org_role_of(org_id) in ('owner', 'admin', 'coach'));
create policy "programmes: suppression" on public.programs for delete to authenticated using (public.org_role_of(org_id) in ('owner', 'admin', 'coach') and (author_id = auth.uid() or public.org_staff(org_id)));
create policy "attribution: lecture" on public.program_assignments for select to authenticated using (athlete_id = auth.uid() or public.coaches(org_id, athlete_id));
create policy "attribution: son coach" on public.program_assignments for insert to authenticated with check (assigned_by = auth.uid() and public.coaches(org_id, athlete_id) and public.program_in_org(program_id, org_id));
create policy "attribution: retrait" on public.program_assignments for delete to authenticated using (public.coaches(org_id, athlete_id));
create policy "objectifs: lecture" on public.coach_goals for select to authenticated using (athlete_id = auth.uid() or public.coaches(org_id, athlete_id));
create policy "objectifs: son coach" on public.coach_goals for insert to authenticated with check (set_by = auth.uid() and public.coaches(org_id, athlete_id));
create policy "objectifs: retrait" on public.coach_goals for delete to authenticated using (public.coaches(org_id, athlete_id));
create policy "traces: gestion" on public.audit_log for select to authenticated using (public.org_staff(org_id));
-- Les invitations (jeton à usage unique, expiration) passeront par une fonction serveur : elles restent à concevoir avec les écrans.
revoke execute on all functions in schema public from public, anon;
grant execute on function public.org_role_of(uuid), public.org_staff(uuid), public.coaches(uuid, uuid), public.consented(uuid, uuid, text), public.program_in_org(uuid, uuid), public.program_mine(uuid), public.create_org(text, public.org_kind) to authenticated;
