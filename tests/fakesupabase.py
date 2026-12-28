"""Faux Supabase pour les tests : comptes, tables, règles d'accès, stockage. Données fictives, aucun appel réel.
Il imite les règles vérifiées sur un vrai PostgreSQL par tests/sleep_sql.py et supabase/setup.sql ; il ne prouve rien sur le projet Supabase en ligne."""
import datetime as dt, json, os, time, uuid
from urllib.parse import urlparse, parse_qs, unquote
URL = os.environ.get('STINT_URL', 'http://127.0.0.1:8090/src/index.html')
SB = 'https://demo-test.supabase.co'
KEY = 'sb_publishable_' + 'x' * 30
# ---------- Supabase simulé : comptes, tables, règles d'accès, stockage ----------
users, tokens, journals, shared, pairs, files, hits = {}, {}, {}, {}, {}, {}, []
INSTALLED, OFFLINE, before_write = [True], [False], []                                     # setup.sql lancé ; réseau coupé ; crochet pour simuler une course
gone, outbox = set(), []
skeys, nights, NO_SLEEP = {}, {}, [True]   # NO_SLEEP : sommeil.sql pas encore lancé
v3_writes = []
when = lambda t: dt.datetime.fromisoformat(t.replace('Z', '+00:00'))
pgtime = lambda t: when(t).isoformat()   # PostgreSQL rend « +00:00 », pas « Z »
def is_partner(me, other):
    a, b = pairs.get(other), pairs.get(me)
    return bool(a and b and a['to_email'] == users_by_id[me] and b['to_email'] == a['from_email'])
users_by_id = {}
def session(uid):
    tok = 'tok-' + uuid.uuid4().hex; tokens[tok] = uid
    return {'access_token': tok, 'refresh_token': 'r-' + tok, 'expires_in': 3600, 'expires_at': int(time.time()) + 3600, 'user': {'id': uid, 'email': users_by_id[uid]}}
def handler(route):
    if OFFLINE[0]: return route.abort('internetdisconnected')
    req = route.request; u = urlparse(req.url); path = u.path; q = parse_qs(u.query)
    cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
    def out(status, body=None, raw=None, ctype='application/json'):
        return route.fulfill(status=status, headers=cors, content_type=ctype, body=raw if raw is not None else ('' if body is None else json.dumps(body)))
    if req.method == 'OPTIONS': return out(204)
    if not (req.headers.get('apikey') or '').startswith('sb_publishable_'): return out(401, {'message': 'bad apikey'})
    hits.append((req.method, path))
    if path == '/auth/v1/signup':
        b = json.loads(req.post_data); e = b['email']
        if e in users: return out(422, {'msg': 'User already registered'})
        uid = str(uuid.uuid4()); users[e] = (uid, b['password']); users_by_id[uid] = e
        return out(200, session(uid))
    if path == '/auth/v1/token':
        b = json.loads(req.post_data)
        if q['grant_type'][0] == 'password':
            x = users.get(b['email'])
            if not x or x[1] != b['password']: return out(400, {'error': 'invalid_grant', 'error_description': 'Invalid login credentials'})
            return out(200, session(x[0]))
        tok = b['refresh_token'][2:]
        return out(200, session(tokens[tok])) if tok in tokens else out(400, {'error_description': 'bad refresh'})
    if path == '/auth/v1/recover': outbox.append(json.loads(req.post_data)['email']); return out(200, {})
    if path == '/auth/v1/user' and req.method == 'PUT':
        uid = tokens.get(req.headers.get('authorization', '')[7:])
        if not uid: return out(401, {'message': 'JWT expired'})
        users[users_by_id[uid]] = (uid, json.loads(req.post_data)['password']); return out(200, {'id': uid, 'email': users_by_id[uid]})
    if path == '/auth/v1/user': uid = tokens.get(req.headers.get('authorization', '')[7:]); return out(200, {'id': uid, 'email': users_by_id[uid]}) if uid else out(401, {'message': 'JWT expired'})
    if path == '/auth/v1/logout': return out(204)
    auth = req.headers.get('authorization', '')[7:]; me = tokens.get(auth)
    if not me: return out(401, {'message': 'JWT expired'})
    if path.startswith('/rest/v1/'):
        table = path.split('/')[-1]
        if table in ('sleep_keys', 'sleep_nights'):
            if NO_SLEEP[0]: return out(404, {'code': 'PGRST205', 'message': "Could not find the table in the schema cache"})
            if table == 'sleep_keys':
                if req.method == 'POST': b = json.loads(req.post_data); assert b['user_id'] == me; skeys[me] = {'key_hash': b['key_hash'], 'last_at': None}; return out(201)
                if req.method == 'DELETE': skeys.pop(me, None); return out(204)
                return out(200, [{'last_at': skeys[me]['last_at']}] if me in skeys else [])
            uid = q['user_id'][0][3:]
            okd = uid == me or (is_partner(me, uid) and shared.get(uid, {}).get('view', {}).get('share', {}).get('sleep'))
            return out(200, [{'day': d, 'minutes': m, 'in_bed': False} for d, m in nights.get(uid, {}).items()] if okd else [])
        if path.endswith('/rpc/v4_delete_account'):
            if not INSTALLED[0]: return out(404, {'code': 'PGRST202', 'message': 'Could not find the function in the schema cache'})
            if json.loads(req.post_data)['go']:
                for d in (journals, shared, pairs, skeys, nights): d.pop(me, None)
                users.pop(users_by_id[me]); tokens.pop(auth); gone.add(me)
            return out(200, True)
        if not INSTALLED[0]: return out(404, {'code': 'PGRST205', 'message': "Could not find the table in the schema cache"})
        if req.method == 'DELETE': {'journals': journals, 'shared': shared, 'pairs': pairs}[table].pop(me, None); return out(204)
        if table == 'journals' and req.method in ('POST', 'PATCH') and before_write: before_write.pop(0)(me)
        if req.method == 'PATCH':
            b = json.loads(req.post_data); row = journals.get(me)
            if q['user_id'][0] != 'eq.' + me or not row or when(q['updated_at'][0][3:]) != when(row['updated_at']): return out(200, [])
            row.update(b); row['updated_at'] = pgtime(b['updated_at']); return out(200, [{'updated_at': row['updated_at']}])
        if req.method == 'POST':
            b = json.loads(req.post_data)
            if b.get('user_id', b.get('from_id')) != me: return out(403, {'message': 'row-level security'})
            if table == 'journals':
                if 'merge-duplicates' in (req.headers.get('prefer') or ''): v3_writes.append(me)   # l'ancienne version remplace tout
                elif me in journals: return out(409, {'code': '23505', 'message': 'duplicate key'})
                journals[me] = {**b, 'updated_at': pgtime(b['updated_at'])}; return out(201, [{'updated_at': journals[me]['updated_at']}])
            if table == 'shared':
                if b['email'] != users_by_id[me]: return out(403, {'message': 'rls'})
                shared[me] = b
            elif table == 'pairs':
                if b['from_email'] != users_by_id[me]: return out(403, {'message': 'rls'})
                pairs[me] = b
            return out(201)
        if table == 'journals': return out(200, [journals[me]] if q['user_id'][0] == 'eq.' + me and me in journals else [])
        if table == 'pairs': return out(200, [pairs[me]] if me in pairs else [])
        if table == 'shared': return out(200, [r for k, r in shared.items() if k != me and is_partner(me, k)][:1])
    if path.startswith('/storage/v1/object/'):
        parts = [unquote(x) for x in path.split('/')[4:]]
        if parts[0] in ('authenticated', 'list'): kind = parts.pop(0)
        else: kind = ''
        store = files
        if parts[0] != 'photos' or not INSTALLED[0]: return out(400, {'message': 'Bucket not found'})
        if kind == 'list': pre = json.loads(req.post_data)['prefix']; return out(200, [{'name': n} for (o, n) in store if o + '/' == pre and o == me])
        if len(parts) == 1 and req.method == 'DELETE':   # suppression groupée : seulement à la suppression du compte
            l = [tuple(x.split('/', 1)) for x in json.loads(req.post_data)['prefixes']]; assert all(o == me for o, _ in l); return out(200, [{'name': k[1]} for k in l if store.pop(k, None) is not None])
        owner, name = parts[1], parts[2]
        if req.method in ('POST', 'DELETE') and owner != me: return out(403, {'message': 'rls'})
        if req.method == 'POST': files[(owner, name)] = req.post_data_buffer; return out(200, {'Key': name})
        if req.method == 'DELETE': files.pop((owner, name), None); return out(200, {})
        allowed = owner == me or (is_partner(me, owner) and shared.get(owner, {}).get('view', {}).get('share', {}).get('photos'))
        if (owner, name) in store and allowed: return route.fulfill(status=200, headers=cors, content_type='image/jpeg', body=store[(owner, name)])
        return out(400, {'message': 'Object not found'})
    if path.startswith('/functions/'): return out(404, {'message': 'Function not found'})
    return out(404, {'message': 'unknown ' + path})


def wire(ctx):
    """Branche un contexte Playwright sur ce faux serveur, à la place du projet réel."""
    ctx.route(SB + '/**', handler)
    ctx.route('**/config.js', lambda r: r.fulfill(content_type='text/javascript', body=f"window.STINT_CLOUD = {{ url: '{SB}', key: '{KEY}' }};"))
