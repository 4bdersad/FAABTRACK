"""Règles et calculs de supabase/sommeil.sql sur un PostgreSQL 16 local jetable (nuits fictives).
Lancement : python3 tests/sleep_sql.py (utilisateur système « postgres » requis)."""
import datetime as dt, hashlib, json, os, pathlib, subprocess, tempfile
root = pathlib.Path(__file__).resolve().parent.parent
BIN = '/usr/lib/postgresql/16/bin/'
tmp = tempfile.mkdtemp(); os.chmod(tmp, 0o777)
def pg(*a, **k): return subprocess.run(['runuser', '-u', 'postgres', '--', *a], capture_output=True, text=True, cwd='/tmp', **k)
r = pg(BIN + 'initdb', '-D', tmp + '/d', '-E', 'UTF8', '--locale=C.UTF-8'); assert r.returncode == 0, r.stderr
r = subprocess.run(['runuser', '-u', 'postgres', '--', BIN + 'pg_ctl', '-D', tmp + '/d', '-o', f'-k {tmp} -h "" -p 5499', '-l', tmp + '/log', '-w', 'start'], stdout=subprocess.DEVNULL, cwd='/tmp'); assert r.returncode == 0
ok = []
def check(c, l):
    print(('PASS ' if c else 'FAIL ') + l); ok.append(bool(c))
def sql(q, who=None, email=None, role=None):
    pre = ''
    if who: pre = "set role authenticated; select set_config('jwt.sub', '%s', false), set_config('jwt.email', '%s', false);" % (who, email)
    elif role: pre = f'set role {role};'
    r = pg('psql', '-h', tmp, '-p', '5499', '-U', 'postgres', '-qAtX', '-v', 'ON_ERROR_STOP=1', input=pre + '\n\\echo ----\n' + q)
    return (r.stdout.split('----\n', 1)[-1].strip(), r.stderr.strip())
A, B, X = ['0000000%d-0000-4000-8000-000000000000' % k for k in (1, 2, 3)]
try:
    o, e = sql("""create role anon; create role authenticated; create schema auth; create schema storage;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('jwt.sub', true), '')::uuid $$;
      create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('email', current_setting('jwt.email', true)) $$;
      create table storage.buckets (id text primary key, name text, public bool, file_size_limit bigint, allowed_mime_types text[]);
      create table storage.objects (bucket_id text, name text);
      create function storage.foldername(n text) returns text[] language sql as $$ select string_to_array(n, '/') $$;
      grant usage on schema auth, storage, public to anon, authenticated;
      alter default privileges in schema public grant all on tables to anon, authenticated;
      alter default privileges in schema public grant execute on functions to anon, authenticated;
      insert into auth.users values ('%s'), ('%s'), ('%s');""" % (A, B, X)); assert not e, e
    for f in ('setup.sql', 'sommeil.sql', 'sommeil.sql'):
        o, e = sql((root / 'supabase' / f).read_text()); assert 'ERROR' not in e, e
    check(True, 'sommeil.sql s’exécute, et se relance sans erreur')
    KEY = 'a' * 32; h = hashlib.sha256(KEY.encode()).hexdigest()
    o, e = sql(f"insert into sleep_keys(key_hash) values ('{h}')", A, 'a@t.fr'); check(not e, 'Alex enregistre sa clé ' + e)
    o, e = sql(f"insert into sleep_keys(user_id, key_hash) values ('{A}', '{'b' * 64}')", B, 'b@t.fr'); check('row-level' in e or 'duplicate' in e, 'Sam ne peut pas poser une clé au nom d’Alex')
    today = dt.date.today(); D = lambda k, hm: f'{today - dt.timedelta(days=k)}T{hm}:00+01:00'
    fr = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
    def F(k, hm): d = today - dt.timedelta(days=k); return f'{d.day} {fr[d.month - 1]} {d.year} à {hm}'
    def send(rows, key=KEY, lst=False, role='anon'):
        c = [[r[k] for r in rows] for k in range(3)]
        a = [json.dumps(x if lst else '\n'.join(x), ensure_ascii=False).replace("'", "''") for x in c]
        return sql(f"select log_sleep('{key}', '{a[0]}', '{a[1]}', '{a[2]}')", role=role)
    night = lambda k: sql(f"select minutes || case when in_bed then ' lit' else '' end from sleep_nights where user_id = '{A}' and day = '{today - dt.timedelta(days=k)}'")[0]
    # 23:00 → 06:30, éveil 03:00-03:20, phases + le téléphone qui répète la nuit entière moins l'éveil
    N = [(D(1, '22:50'), D(0, '06:40'), 'Au lit'), (D(1, '23:00'), D(0, '01:00'), 'Lent'), (D(0, '01:00'), D(0, '03:00'), 'Profond'), (D(0, '03:00'), D(0, '03:20'), 'Éveil'), (D(0, '03:20'), D(0, '06:30'), 'Paradoxal'), (D(1, '23:30'), D(0, '02:00'), 'Endormi')]
    o, e = send(N, key='z' * 32); check('inconnue' in o and night(0) == '', 'mauvaise clé : rien n’est écrit')
    o, e = send(N); check(night(0) == '430' and '7 h 10' in o, f'nuit de 7 h 10 : éveil exclu, doublon montre + téléphone compté une fois ({night(0)}, {o}{e})')
    o, e = send(N[:3]); check(night(0) == '430', 'renvoi partiel : la nuit complète est gardée')
    o, e = send(N, lst=True); check(night(0) == '430' and not e, 'listes JSON acceptées, renvoi sans doublon')
    o, e = send([(F(2, '23:15'), F(1, '06:45'), 'Asleep')]); check(night(1) == '450', 'dates françaises sans réglage : ' + night(1) + e)
    S = [(D(2, '00:10'), D(2, '07:10'), 'Core'), (D(2, '14:00'), D(2, '14:40'), 'Core')]
    send(S); check(night(2) == '420', 'sieste de l’après-midi non ajoutée à la nuit')
    send([(D(4, '23:00'), D(3, '07:00'), 'In Bed')]); check(night(3) == '480 lit', 'sans montre : temps au lit, signalé comme tel')
    send([(D(4, '23:30'), D(3, '06:30'), 'REM')]); check(night(3) == '420', 'le sommeil mesuré remplace le temps au lit')
    send([(D(9, '23:00'), D(8, '07:00'), 'Core')]); check(night(8) == '', 'nuit trop ancienne ignorée')
    o, e = sql(f"select log_sleep('{KEY}', '\"a\\nb\"', '\"a\"', '\"a\\nb\"')", role='anon'); check('Listes différentes' in o, 'champ mal rempli : message clair')
    o, e = send([('hier', 'ce matin', 'Core')]); check('ISO 8601' in o, 'dates illisibles : message clair')
    o, e = sql(f"select log_sleep('{KEY}', '\"\"', '\"\"', '\"\"')", role='anon'); check('Aucun sommeil' in o, 'aucune donnée : message clair')
    o, e = sql('select * from sleep_nights', role='anon'); check('denied' in e, 'sans compte : aucune lecture des nuits')
    o, e = sql('select * from sleep_keys', role='anon'); check('denied' in e, 'sans compte : aucune lecture des clés')
    cnt = "select count(*) from sleep_nights"
    check(sql(cnt, A, 'a@t.fr')[0] == '4', 'Alex lit ses 4 nuits')
    check(sql(cnt, B, 'b@t.fr')[0] == '0', 'Sam ne voit rien avant d’être en binôme')
    sql(f"insert into pairs values ('{A}', 'a@t.fr', 'b@t.fr'), ('{B}', 'b@t.fr', 'a@t.fr'); insert into shared values ('{A}', 'a@t.fr', '{{\"share\": {{\"sleep\": false}}}}')")
    check(sql(cnt, B, 'b@t.fr')[0] == '0', 'binôme sans partage du sommeil : rien')
    sql("update shared set view = '{\"share\": {\"sleep\": true}}'")
    check(sql(cnt, B, 'b@t.fr')[0] == '4', 'partage activé : Sam voit les nuits d’Alex')
    check(sql(cnt, X, 'x@t.fr')[0] == '0', 'une troisième personne ne voit rien')
    check(sql('select count(*) from sleep_keys', B, 'b@t.fr')[0] == '0', 'Sam ne voit pas la clé d’Alex')
    sql('delete from sleep_nights', B, 'b@t.fr'); check(sql(cnt, A, 'a@t.fr')[0] == '4', 'Sam ne peut pas effacer les nuits d’Alex')
    sql('delete from sleep_keys', A, 'a@t.fr'); check('inconnue' in send(N)[0], 'clé supprimée : le raccourci ne peut plus écrire')
finally:
    pg(BIN + 'pg_ctl', '-D', tmp + '/d', '-m', 'immediate', 'stop')
print(f'{sum(ok)}/{len(ok)} vérifications réussies'); raise SystemExit(0 if all(ok) else 1)
