"""PostgreSQL 16 local et jetable, avec une imitation minimale des schémas auth et storage de Supabase."""
import atexit, os, pathlib, subprocess, tempfile
root = pathlib.Path(__file__).resolve().parent.parent
BIN = '/usr/lib/postgresql/16/bin/'
tmp = tempfile.mkdtemp(); os.chmod(tmp, 0o777)
def pg(*a, **k): return subprocess.run(['runuser', '-u', 'postgres', '--', *a], capture_output=True, text=True, cwd='/tmp', **k)
r = pg(BIN + 'initdb', '-D', tmp + '/d', '-E', 'UTF8', '--locale=C.UTF-8'); assert r.returncode == 0, r.stderr
r = subprocess.run(['runuser', '-u', 'postgres', '--', BIN + 'pg_ctl', '-D', tmp + '/d', '-o', f'-k {tmp} -h "" -p 5499', '-l', tmp + '/log', '-w', 'start'], stdout=subprocess.DEVNULL, cwd='/tmp'); assert r.returncode == 0
ok = []
atexit.register(lambda: pg(BIN + 'pg_ctl', '-D', tmp + '/d', '-m', 'immediate', 'stop'))
def check(c, l):
    print(('PASS ' if c else 'FAIL ') + l); ok.append(bool(c))
def sql(q, who=None, email=None, role=None):
    pre = ''
    if who: pre = "set role authenticated; select set_config('jwt.sub', '%s', false), set_config('jwt.email', '%s', false);" % (who, email)
    elif role: pre = f'set role {role};'
    r = pg('psql', '-h', tmp, '-p', '5499', '-U', 'postgres', '-qAtX', '-v', 'ON_ERROR_STOP=1', input=pre + '\n\\echo ----\n' + q)
    return (r.stdout.split('----\n', 1)[-1].strip(), r.stderr.strip())
A, B, X = ['0000000%d-0000-4000-8000-000000000000' % k for k in (1, 2, 3)]
o, e = sql("""create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create schema storage;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('jwt.sub', true), '')::uuid $$;
      create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('email', current_setting('jwt.email', true)) $$;
      create table storage.buckets (id text primary key, name text, public bool, file_size_limit bigint, allowed_mime_types text[]);
      create table storage.objects (bucket_id text, name text); alter table storage.objects enable row level security; grant select, insert, update, delete on storage.objects to authenticated;
      create function storage.foldername(n text) returns text[] language sql as $$ select string_to_array(n, '/') $$;
      grant usage on schema auth, storage, public to anon, authenticated, service_role;
      alter default privileges in schema public grant all on tables to anon, authenticated;
      alter default privileges in schema public grant execute on functions to anon, authenticated;
      insert into auth.users values ('%s'), ('%s'), ('%s');""" % (A, B, X)); assert not e, e
