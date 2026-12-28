"""Règles du compte (supabase/setup.sql et options.sql) : isolation, écriture conditionnelle, partage, suppression, quotas. Base locale jetable, données fictives.
Ce test ne dit rien du projet Supabase réel : il vérifie les fichiers SQL."""
import json
from pglocal import *
S = lambda f: (root / 'supabase' / f).read_text()
a, b, x = (A, 'a@t.fr'), (B, 'b@t.fr'), (X, 'x@t.fr')
for f in ('setup.sql', 'sommeil.sql'): o, e = sql(S(f)); assert 'ERROR' not in e, e
sql(f"insert into journals(user_id, data) values ('{A}', '{{\"v\":3}}'); insert into pairs values ('{A}','a@t.fr','b@t.fr'),('{B}','b@t.fr','a@t.fr')")
state = "select (select string_agg(user_id||data::text||updated_at,'') from journals)||(select string_agg(from_id||to_email,'' order by from_id) from pairs)||(select string_agg(policyname||coalesce(qual,'')||coalesce(with_check,''),'' order by policyname) from pg_policies)"
before = sql(state)[0]
for k in range(2): o, e = sql(S('options.sql')); check('ERROR' not in e, f'options.sql : passage {k + 1} ' + (e if 'ERROR' in e else ''))
check(before == sql(state)[0], 'options.sql ne change ni les données ni les règles existantes')
# L'écriture faite par l'application : la ligne n'est remplacée que si sa date est encore celle qu'on a lue (texte rendu par l'API : ISO avec fuseau).
read = lambda: sql("select to_json(updated_at)#>>'{}' from journals", *a)[0]
cas = lambda at, n, new: sql(f"update journals set data = '{{\"v\":{n}}}', updated_at = '{new}' where user_id = '{A}' and updated_at = '{at}' returning 1", *a)[0]
t0 = read(); check(cas(t0, 4, '2026-12-28T20:00:00.123Z') == '1', 'écriture avec la date lue (à la microseconde) : acceptée')
check(cas(t0, 9, '2026-12-28T20:00:01Z') == '' and sql("select data->>'v' from journals", *a)[0] == '4', 'appareil en retard : aucune ligne modifiée')
check(cas(read(), 5, '2026-12-28T20:00:02Z') == '1', 'relire puis renvoyer : accepté'); check('duplicate key' in sql("insert into journals(data) values ('{}')", *a)[1], 'deux premiers envois en même temps : le second est refusé')
for who, l in ((b, 'le binôme'), (x, 'un inconnu')):
    check(sql('select count(*) from journals', *who)[0] == '0', f'{l} ne lit pas le journal')
    check(sql('update journals set updated_at = now() returning 1; delete from journals returning 1', *who)[0] == '', f'{l} ne modifie ni n’efface le journal')
check('row-level' in sql(f"insert into journals(user_id, data) values ('{A}', '{{}}')", *b)[1], 'écrire au nom d’un autre : refusé')
for t in ('journals', 'shared', 'pairs'):
    r = sql(f'select count(*) from {t}', role='anon'); check('permission denied' in r[1] or r[0] == '0', f'sans connexion : rien à lire dans {t}')
for t in ('v4_ai_usage', 'v4_ai_budget'): check('permission denied' in sql(f'select * from {t}', role='anon')[1], f'sans connexion : {t} fermé')
V = lambda ph, sl: "'" + json.dumps({'share': {'photos': ph, 'sleep': sl}}) + "'::jsonb"
n = lambda who, t='shared': sql(f'select count(*) from {t}', *who)[0]
ph = lambda who: sql("select count(*) from storage.objects where bucket_id = 'photos'", *who)[0]
check('row-level' in sql(f"insert into shared(email, view) values ('b@t.fr', {V(True, True)})", *a)[1], 'partage avec l’e-mail d’un autre : refusé')
sql(f"insert into shared(email, view) values ('a@t.fr', {V(False, False)})", *a); sql(f"insert into storage.objects values ('photos','{A}/1.jpg')")
check(n(b) == '1' and n(x) == '0' and ph(b) == '0', 'lien réciproque : vue lisible du binôme seul, photos non partagées fermées')
sql(f"update shared set view = {V(True, True)}", *a); check(ph(b) == '1' and ph(x) == '0', 'photos partagées : ouvertes au binôme seul')
check('row-level' in sql("insert into pairs(from_email, to_email) values ('b@t.fr', 'a@t.fr')", *x)[1], 'se faire passer pour un autre e-mail : refusé')
check('row-level' in sql(f"insert into storage.objects values ('photos','{A}/x.jpg')", *b)[1] and sql("delete from storage.objects where bucket_id = 'photos' returning 1", *b)[0] == '', 'le binôme ne dépose ni n’efface de photo')
sql('delete from pairs', *a); check(n(b) == '0' and ph(b) == '0', 'partage arrêté : tout se ferme aussitôt')
T = lambda day=3, mn=2, bud=1000, rs=400, r='service_role': sql(f"select v4_ai_take('{A}', {day}, {mn}, {bud}, {rs})", role=r)
check('permission denied' in T(r='authenticated')[1] and 'permission denied' in sql(f"select v4_ai_settle(current_date, 0, 0)", *a)[1], 'compteurs de l’assistant interdits au navigateur')
r = [json.loads(T()[0]) for _ in range(3)]; check([q['ok'] for q in r] == [True, True, False] and r[0]['left'] == 2, 'assistant : limite par minute ' + str(r[2]))
sql("update v4_ai_usage set minute = minute - interval '2 minutes'"); r = json.loads(T()[0]); check(not r['ok'] and r['why'] == 'budget', 'assistant : budget du mois ' + str(r))
m = json.loads(T(mn=9, bud=9999)[0]); sql(f"select v4_ai_settle('{m['month']}', 400, 100)", role='service_role'); check(sql('select micro_usd from v4_ai_budget')[0] == '900', 'coût réel rendu au budget')
check(json.loads(T(mn=9, bud=9999)[0])['why'] == 'day', 'assistant : limite par jour')
check(sql(f"select v4_ai_left('{A}', 5)", role='service_role')[0] == '2', 'nombre d’échanges restants')
check('non connecte' in sql('select v4_delete_account(true)')[1] and 'permission denied' in sql('select v4_delete_account(true)', role='anon')[1], 'supprimer un compte sans être connecté : impossible')
check(sql('select v4_delete_account(false)', *a)[0] == 't' and sql('select count(*) from auth.users')[0] == '3', 'essai à blanc : rien n’est supprimé')
sql(f"insert into journals(data) values ('{{}}')", *b); sql('select v4_delete_account(true)', *a)
left = sql("select (select count(*) from auth.users) || '/' || (select count(*) from journals) || '/' || (select count(*) from shared) || '/' || (select count(*) from v4_ai_usage)")[0]
check(left == '2/1/0/0', 'compte supprimé avec toutes ses lignes, les autres comptes intacts ' + left)
check(sql("select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and relkind = 'r' and not relrowsecurity")[0] == '0', 'RLS actif sur toutes les tables')
print(f'{sum(ok)}/{len(ok)} vérifications réussies'); raise SystemExit(0 if all(ok) else 1)
