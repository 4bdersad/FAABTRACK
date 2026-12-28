"""Règles de supabase/v4.sql : isolation des comptes, révisions, partage, suppression, quotas. Base locale jetable, données fictives.
Ce test ne dit rien du projet Supabase réel : il vérifie le fichier SQL."""
import json
from pglocal import *
S = lambda f: (root / 'supabase' / f).read_text()
a, b, x = (A, 'a@t.fr'), (B, 'b@t.fr'), (X, 'x@t.fr')
o, e = sql(S('setup.sql')); assert 'ERROR' not in e, e
o, e = sql(S('sommeil.sql')); assert 'ERROR' not in e, e
sql(f"insert into journals(user_id, data) values ('{A}', '{{\"v\":3}}'); insert into pairs values ('{A}','a@t.fr','b@t.fr'),('{B}','b@t.fr','a@t.fr')")
old = "select (select string_agg(user_id||data::text||updated_at,'') from journals)||(select string_agg(from_id||to_email,'' order by from_id) from pairs)||(select string_agg(policyname||coalesce(qual,'')||coalesce(with_check,''),'' order by policyname) from pg_policies where policyname not like 'v4 %')"
before = sql(old)[0]
for k in range(2): o, e = sql(S('v4.sql')); check('ERROR' not in e, f'v4.sql : passage {k + 1} ' + (e if 'ERROR' in e else ''))
check(before == sql(old)[0], 'données et règles de l’ancienne version inchangées')
check(sql('select count(*) from v4_links')[0] == '2', 'liens de binôme repris une fois')
sql('delete from v4_links', *a); sql(S('v4.sql')); check(sql('select count(*) from v4_links')[0] == '1', 'lien coupé : relancer le fichier ne le recrée pas')
J = lambda n: "'" + json.dumps({'v': n}) + "'::jsonb"
check(sql(f'insert into v4_journals(data, rev) values ({J(1)}, 7) returning rev', *a)[0] == '1', 'premier envoi : révision 1 imposée')
check(sql(f'update v4_journals set data = {J(2)}, rev = 2 where rev = 1 returning rev', *a)[0] == '2', 'envoi suivant : révision 2')
check(sql(f'update v4_journals set data = {J(9)}, rev = 2 where rev = 1 returning rev', *a)[0] == '', 'appareil en retard : aucune ligne modifiée')
check('attendue' in sql(f'update v4_journals set data = {J(9)}, rev = 9', *a)[1], 'révision sautée : refusée par le serveur')
check(sql("select updated_at > now() - interval '1 minute' from v4_journals")[0] == 't' and sql("update v4_journals set rev = 3, updated_at = '2001-01-01' returning updated_at > now() - interval '1 minute'", *a)[0] == 't', 'date imposée par le serveur')
for who, l in ((b, 'le binôme'), (x, 'un inconnu')):
    check(sql('select count(*) from v4_journals', *who)[0] == '0', f'{l} ne lit pas le journal')
    check(sql('update v4_journals set rev = rev + 1 returning 1; delete from v4_journals returning 1', *who)[0] == '', f'{l} ne modifie ni n’efface le journal')
check('row-level' in sql(f"insert into v4_journals(user_id, data) values ('{A}', '{{}}')", *b)[1] , 'écrire au nom d’un autre : refusé')
for t in ('v4_journals', 'v4_shared', 'v4_links', 'v4_ai_usage', 'v4_ai_budget', 'v4_setup'):
    check('permission denied' in sql(f'select * from {t}', role='anon')[1], f'sans connexion : {t} fermé')
check('check constraint' in sql("insert into v4_journals(data) values (jsonb_build_object('x', repeat('a', 8000001)))", *b)[1], 'journal de plus de 8 Mo refusé')
V = lambda ph, sl: "'" + json.dumps({'share': {'photos': ph, 'sleep': sl}}) + "'::jsonb"
check('row-level' in sql(f"insert into v4_shared(email, view) values ('b@t.fr', {V(True, True)})", *a)[1], 'partage avec l’e-mail d’un autre : refusé')
sql(f"insert into v4_shared(email, view) values ('a@t.fr', {V(False, False)})", *a)
n = lambda who, t='v4_shared': sql(f'select count(*) from {t}', *who)[0]
check(n(b) == '0', 'lien coupé d’un côté : la vue partagée est fermée')
check('row-level' in sql("insert into v4_links(from_email, to_email) values ('b@t.fr', 'a@t.fr')", *x)[1], 'se faire passer pour un autre e-mail : refusé')
sql("insert into v4_links(from_email, to_email) values ('x@t.fr', 'a@t.fr')", *x); check(n(x) == '0', 'demande sans réponse : rien à voir')
sql("insert into v4_links(from_email, to_email) values ('a@t.fr', 'B@t.fr')", *a); check(n(b) == '1' and n(x) == '0', 'lien réciproque : visible du binôme seul')
sql(f"insert into storage.objects values ('photos-v4','{A}/1.jpg'), ('photos-v4','n-importe/1.jpg')"); sql(f"insert into sleep_nights(user_id, day, minutes) values ('{A}', current_date, 400)")
sql('delete from pairs')   # seul le lien V4 doit compter ici
ph = lambda who: sql("select count(*) from storage.objects where bucket_id = 'photos-v4'", *who)[0]
check(ph(a) == '1' and ph(b) == '0' and n(b, 'sleep_nights') == '0', 'photos et sommeil non partagés : fermés')
sql(f"update v4_shared set view = {V(True, True)}", *a)
check(ph(b) == '1' and ph(x) == '0' and n(b, 'sleep_nights') == '1' and n(x, 'sleep_nights') == '0', 'partagés : ouverts au binôme seul')
check('row-level' in sql(f"insert into storage.objects values ('photos-v4','{A}/x.jpg')", *b)[1], 'déposer dans le dossier d’un autre : refusé')
check(sql(f"delete from storage.objects where bucket_id = 'photos-v4' returning 1", *b)[0] == '', 'le binôme n’efface pas les photos')
sql('delete from v4_links', *a); check(n(b) == '0' and ph(b) == '0' and n(b, 'sleep_nights') == '0', 'partage arrêté : tout se ferme aussitôt')
T = lambda day=3, mn=2, bud=1000, rs=400, r='service_role': sql(f"select v4_ai_take('{A}', {day}, {mn}, {bud}, {rs})", role=r)
check('permission denied' in T(r='authenticated')[1] and 'permission denied' in sql(f"select v4_ai_settle(current_date, 0, 0)", *a)[1], 'compteurs de l’assistant interdits au navigateur')
r = [json.loads(T()[0]) for _ in range(3)]; check([q['ok'] for q in r] == [True, True, False] and r[0]['left'] == 2, 'assistant : limite par minute ' + str(r[2]))
sql("update v4_ai_usage set minute = minute - interval '2 minutes'"); r = json.loads(T()[0]); check(not r['ok'] and r['why'] == 'budget', 'assistant : budget du mois ' + str(r))
m = json.loads(T(mn=9, bud=9999)[0]); sql(f"select v4_ai_settle('{m['month']}', 400, 100)", role='service_role'); check(sql('select micro_usd from v4_ai_budget')[0] == '900', 'coût réel rendu au budget')
check(json.loads(T(mn=9, bud=9999)[0])['why'] == 'day', 'assistant : limite par jour')
check(sql(f"select v4_ai_left('{A}', 5)", role='service_role')[0] == '2', 'nombre d’échanges restants')
check('non connecte' in sql('select v4_delete_account(true)')[1] and 'permission denied' in sql('select v4_delete_account(true)', role='anon')[1], 'supprimer un compte sans être connecté : impossible')
check(sql('select v4_delete_account(false)', *a)[0] == 't' and sql('select count(*) from auth.users')[0] == '3', 'essai à blanc : rien n’est supprimé')
sql(f"insert into v4_journals(data) values ('{{}}')", *b); sql('select v4_delete_account(true)', *a)
left = sql(f"select (select count(*) from auth.users) || '/' || (select count(*) from v4_journals) || '/' || (select count(*) from v4_shared) || '/' || (select count(*) from sleep_nights) || '/' || (select count(*) from journals) || '/' || (select count(*) from v4_ai_usage)")[0]
check(left == '2/1/0/0/0/0', 'compte supprimé avec toutes ses lignes, les autres comptes intacts ' + left)
check(sql("select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and relkind = 'r' and not relrowsecurity")[0] == '0', 'RLS actif sur toutes les tables')
print(f'{sum(ok)}/{len(ok)} vérifications réussies'); raise SystemExit(0 if all(ok) else 1)
