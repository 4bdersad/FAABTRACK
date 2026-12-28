"""Brouillon de l'espace coach (docs/coach/coach-brouillon.sql) : deux organisations, rôles et accords. Base locale jetable."""
from pglocal import *
o, e = sql((root / 'docs/coach/coach-brouillon.sql').read_text()); assert 'ERROR' not in e, e
Y = '00000004-0000-4000-8000-000000000000'; sql(f"insert into auth.users values ('{Y}')")
own, coach, ath, other = (A, 'a@t.fr'), (B, 'b@t.fr'), (X, 'x@t.fr'), (Y, 'y@t.fr')
o1 = sql("select create_org('Studio', 'studio')", *own)[0]; o2 = sql("select create_org('Autre', 'independent')", *other)[0]
check(len(o1) == 36 and len(o2) == 36, 'deux organisations créées')
sql(f"insert into org_members values ('{o1}', '{B}', 'coach'), ('{o1}', '{X}', 'athlete')")   # invitation faite par le serveur
c = lambda who, t: sql(f'select count(*) from {t}', *who)[0]
check(c(other, 'orgs') == '1' and c(other, 'org_members') == '1', 'une organisation ne voit pas l’autre')
check('denied' in sql(f"insert into org_members values ('{o1}', '{Y}', 'owner')", *other)[1], 's’ajouter soi-même à une organisation : refusé')
check('denied' in sql(f"update org_members set role = 'owner'", *ath)[1], 'changer son rôle : refusé')
W = f"insert into athlete_weeks(athlete_id, org_id, week, scope, data) values ('{X}', '{o1}', current_date, 'workouts', '{{}}')"
check('row-level' in sql(W, *ath)[1], 'publier sans accord : refusé')
check('row-level' in sql(f"insert into athlete_consents values ('{o1}', '{X}', 'workouts')", *coach)[1], 'le coach ne peut pas donner l’accord à la place de l’athlète')
sql(f"insert into athlete_consents values ('{o1}', '{X}', 'workouts')", *ath); check(not sql(W, *ath)[1], 'avec accord : l’athlète publie sa semaine')
check(c(coach, 'athlete_weeks') == '0', 'coach sans attribution : rien')
check('row-level' in sql(f"insert into coach_athletes values ('{o1}', '{B}', '{X}')", *coach)[1], 'un coach ne s’attribue pas un athlète')
sql(f"insert into coach_athletes values ('{o1}', '{B}', '{X}')", *own); check(c(coach, 'athlete_weeks') == '1', 'attribué et autorisé : le coach lit')
check(c(own, 'athlete_weeks') == '0' and c(other, 'athlete_weeks') == '0', 'le propriétaire sans suivi et l’autre organisation ne lisent pas')
p = sql(f"insert into programs(org_id, name, plan) values ('{o1}', 'Force', '{{}}') returning id", *coach)[0]; p2 = sql(f"insert into programs(org_id, name, plan) values ('{o2}', 'Autre', '{{}}') returning id", *other)[0]
check(c(ath, 'programs') == '0', 'programme non attribué : invisible pour l’athlète')
G = lambda pr: f"insert into program_assignments(org_id, program_id, athlete_id, starts_on) values ('{o1}', '{pr}', '{X}', current_date)"
check('row-level' in sql(G(p2), *coach)[1], 'attribuer le programme d’une autre organisation : refusé')
check(not sql(G(p), *coach)[1] and c(ath, 'programs') == '1', 'programme attribué : visible')
check(sql("update programs set name = 'x' returning 1", *ath)[0] == '', 'l’athlète ne modifie pas le programme')
check(not sql(f"insert into coach_goals(org_id, athlete_id, kind, target) values ('{o1}', '{X}', 'sessions', 3)", *coach)[1] and c(ath, 'coach_goals') == '1', 'objectif posé par le coach')
sql('delete from athlete_consents', *ath); check(c(coach, 'athlete_weeks') == '0', 'accord retiré : lecture coupée aussitôt')
sql(f"delete from org_members where user_id = '{X}'", *ath); check(sql('select (select count(*) from coach_athletes) + (select count(*) from program_assignments) + (select count(*) from coach_goals)')[0] == '0', 'l’athlète quitte : ses liens disparaissent')
print(f'{sum(ok)}/{len(ok)} vérifications réussies'); raise SystemExit(0 if all(ok) else 1)
