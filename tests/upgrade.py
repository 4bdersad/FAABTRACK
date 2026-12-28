"""Passage de l'ancienne version (la vraie, v3/index.html) à la nouvelle, à la même adresse et avec le même compte.
Site complet servi comme sur GitHub Pages, faux Supabase, données fictives."""
import functools, http.server, json, pathlib, re, shutil, tempfile, threading
from playwright.sync_api import sync_playwright
from fakesupabase import *
root = pathlib.Path(__file__).resolve().parent.parent; tmp = pathlib.Path(tempfile.mkdtemp()); site = tmp / 'FAABTRACK'; site.mkdir()
def publish(new):
    for f in ('index.html', 'sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-512-maskable.png', 'apple-touch-icon.png'):
        s = root / f if new else root / 'v3' / f
        if s.exists(): shutil.copy(s, site / f); os.utime(site / f)
    if new: [shutil.copytree(root / d, site / d) for d in ('app', 'v3', 'v4')]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=str(tmp))); threading.Thread(target=srv.serve_forever, daemon=True).start()
U = f'http://127.0.0.1:{srv.server_port}/FAABTRACK/'; ok = []
def check(c, l): print(('PASS ' if c else 'FAIL ') + l); ok.append(bool(c))
MK = "(n, day, o) => { const a = { ...C.newDraft(1), id: 'x' + n, name: n, day: C.iso(-(day || 0)), minutes: 30, rpe: 5, note: 'note ' + n, ...(o || {}) }; a.blocks = [{ ...a.blocks[0], n: 1, m: 5000, sec: 1800 }]; db.items.push(a); persist(); }"
with sync_playwright() as p:
    kw = {'executable_path': os.environ['STINT_CHROME']} if os.environ.get('STINT_CHROME') else {}
    b = p.chromium.launch(args=['--no-sandbox'], **kw); errs = []
    def phone():
        ctx = b.new_context(viewport={'width': 393, 'height': 852}, locale='fr-FR', service_workers='block'); ctx.route(re.compile(r'https://[a-z]+\.supabase\.co/'), handler)
        q = ctx.new_page(); q.on('pageerror', lambda e: errs.append(str(e))); q.goto(U); q.wait_for_timeout(700); return q
    add = lambda q, n, d=0, **o: q.evaluate(f'({MK})({json.dumps(n)}, {d}, {json.dumps(o)})')
    names = lambda q: sorted(q.evaluate('db.items.map(a => a.name)'))
    online = lambda e: sorted(a['name'] for a in journals[users[e][0]]['data']['items'])
    def sign(q, mail, kind):
        q.evaluate("closeAll()"); q.wait_for_timeout(350); q.evaluate("A_.cloud()"); q.wait_for_timeout(350); L = q.locator('.layer').last
        if q.evaluate("typeof A_.cloudMode") == 'function': q.evaluate(f"A_.cloudMode('{'up' if kind == 'cloudUp' else 'in'}')"); q.wait_for_timeout(200)
        L.locator('#sbEmail').fill(mail); L.locator('#sbPass').fill('motdepasse-fictif'); L.locator(f'[data-a={kind}]').click(); q.wait_for_timeout(1100)
    sync = lambda q, ms=600: (q.evaluate('cloudSync()'), q.wait_for_timeout(ms))
    PIX = "(() => { const c = document.createElement('canvas'); c.width = c.height = 20; c.getContext('2d').fillRect(0, 0, 20, 20); return c.toDataURL('image/jpeg'); })()"

    # Avant : deux personnes reliées sur l'ancienne version, photos, nuits par le raccourci, assistant réglé.
    publish(False); NO_SLEEP[0] = False; A = phone(); B = phone()
    check(A.evaluate("C.KEY") == 'stint-v3', 'point de départ : la vraie ancienne version')
    A.evaluate(f"Media.put('pic-a', {PIX})"); add(A, 'A1', 3, pics=['pic-a']); add(A, 'A2', 1); A.evaluate("db.profile.name = 'Alex'; db.days[C.iso(-1)] = { 6: [70, 200, 120, 60], 7: 420, 9: 4 }; persist()")
    sign(A, 'a@test.fr', 'cloudUp'); add(B, 'B1', 2); sign(B, 'b@test.fr', 'cloudUp')
    for q, m in ((A, 'b@test.fr'), (B, 'a@test.fr')): q.locator('.layer').last.locator('#sbPartner').fill(m); q.locator('.layer').last.locator('[data-a=cloudPair]').click(); q.wait_for_timeout(700)
    A.evaluate("closeAll()"); A.wait_for_timeout(700); A.evaluate("push('sleepauto')"); A.wait_for_timeout(700); A.locator('.layer').last.locator('[data-a=sleepOn]').click(); A.wait_for_timeout(1500); key = A.evaluate('sleepKey()'); ua, ub = users['a@test.fr'][0], users['b@test.fr'][0]; hsh = skeys[ua]['key_hash']
    A.evaluate("localStorage.setItem('stint-v3-ai', JSON.stringify({ key: 'cle-perso-fictive', model: 'claude-opus-5-5' }))"); add(A, 'A3'); A.wait_for_timeout(2300); sync(A); sync(B)
    check(online('a@test.fr') == ['A1', 'A2', 'A3'] and (ua, 'pic-a.jpg') in files and B.evaluate('DUO.view.items.length') == 3, 'avant : trois séances en ligne, photo envoyée, binôme relié')
    before = json.loads(json.dumps(journals[ua]['data'])); v3raw = A.evaluate("localStorage.getItem('stint-v3')"); nights[ua] = {A.evaluate('C.iso(0)'): 455}
    # Une séance notée hors ligne juste avant la mise à jour.
    OFFLINE[0] = True; add(B, 'B2 hors ligne'); B.wait_for_timeout(1900); OFFLINE[0] = False

    # Mise à jour : même adresse.
    publish(True); v3_writes.clear(); pushed = len(hits)
    A.goto('about:blank'); A.goto(U); A.wait_for_timeout(2600)
    check(A.evaluate("C.KEY") == 'faabtrack-4' and names(A) == ['A1', 'A2', 'A3'], 'après : nouvelle version à la même adresse, toutes les séances')
    check(A.evaluate("me() && me().email") == 'a@test.fr' and A.evaluate('CLOUD.state') == 'synced', 'toujours connecté, sans rien ressaisir')
    now = journals[ua]['data']; same = lambda x: json.dumps({k: v for k, v in x.items() if k != 'mt'}, sort_keys=True)
    check([same(x) for x in now['items']] == [same(x) for x in before['items']] and all(now['days'][d][k] == v for d, y in before['days'].items() for k, v in y.items()) and now['profile']['name'] == 'Alex', 'journal en ligne : mêmes séances, mêmes journées, même profil')
    check(A.evaluate("localStorage.getItem('stint-v3')") == v3raw, 'journal de l’ancienne version laissé tel quel sur le téléphone'); check(not v3_writes, 'aucun remplacement complet du journal en ligne')
    check(A.evaluate("(async () => JSON.stringify((await KV.get('avant:' + me().id)).data.items.length))()") == '3', 'copie du journal en ligne d’avant gardée')
    check(A.evaluate('sleepKey()') == key and skeys[ua]['key_hash'] == hsh, 'raccourci sommeil : même clé, rien à refaire sur l’iPhone'); check(A.evaluate('db.days[C.iso(0)] && db.days[C.iso(0)][7]') == 455, 'nuit envoyée par le raccourci : elle arrive')
    check(A.evaluate("Media.get('pic-a').then(v => String(v).slice(0, 10))") == 'data:image', 'photos toujours là'); check(not any(m == 'POST' and 'pic-a' in u for m, u in hits[pushed:]), 'photos déjà envoyées : pas renvoyées')
    check(A.evaluate("AI.cfg.key") == 'cle-perso-fictive' and A.evaluate("AI.cfg.model") == 'claude-opus-5-6', 'réglages de l’assistant repris'); check('mis à jour' in A.locator('#root').inner_text(), 'message : l’application a été mise à jour')
    # Binôme encore sur l'ancienne version (page restée ouverte), puis mise à jour.
    add(A, 'A4'); A.evaluate("db.items.find(a => a.name === 'A1').rpe = 9; db.items.find(a => a.name === 'A1').prep = true; db.profile.goals = { sessions: 3 }; persist()"); A.wait_for_timeout(2300); sync(B, 900)
    check(B.evaluate("C.KEY") == 'stint-v3' and B.evaluate('DUO.view.items.length') == 4 and B.evaluate('DUO.view.items[0].note !== undefined'), 'binôme pas encore à jour : il voit la nouvelle séance')
    check(B.evaluate(f"C.valid({json.dumps(journals[ua]['data'])}, BASE.length)") is True, 'le journal de la nouvelle version reste lisible par l’ancienne')
    B.goto('about:blank'); B.goto(U); B.wait_for_timeout(2600); check(names(B) == ['B1', 'B2 hors ligne'] == online('b@test.fr'), 'binôme mis à jour : sa séance notée hors ligne est partie')
    check(B.evaluate('DUO.view.items.length') == 4 and B.evaluate("CLOUD.cfg.partner") == 'a@test.fr', 'partage à deux conservé')
    # Une ancienne page oubliée renvoie son vieux journal complet : rien n'est perdu, rien ne revient en arrière.
    stale = json.loads(json.dumps(before)); stale['items'] = stale['items'][:2]; journals[ua] = {'user_id': ua, 'data': stale, 'updated_at': pgtime(dt.datetime.now(dt.timezone.utc).isoformat())}; sync(A, 900)
    check(names(A) == ['A1', 'A2', 'A3', 'A4'] == online('a@test.fr') and A.evaluate("db.items.find(a => a.name === 'A1').rpe") == 9 and A.evaluate("db.profile.goals.sessions") == 3, 'écrasement par une vieille page : réparé, modification comprise')
    # La copie de l'ancienne version.
    v3_writes.clear(); O = A.context.new_page(); O.on('pageerror', lambda e: errs.append(str(e))); O.goto(U + 'v3/'); O.wait_for_timeout(900)
    check(O.evaluate("C.KEY") == 'stint-v3' and names(O) == ['A1', 'A2', 'A3'] and O.evaluate('me()') is None, 'version d’avant : elle s’ouvre, avec son journal, hors compte')
    add(O, 'Notée dans l’ancienne'); O.wait_for_timeout(1800); check(not v3_writes, 'elle n’écrit rien en ligne'); O.close(); A.reload(); A.wait_for_timeout(2600)
    check('Notée dans l’ancienne' in names(A) and 'Notée dans l’ancienne' in online('a@test.fr') and len(names(A)) == 5, 'séance notée là-bas : reprise dans la nouvelle, une seule fois')
    A.evaluate("(() => { const i = db.items.findIndex(a => a.name === 'A2'); trashItem(db.items[i].id); persist(); })()"); A.wait_for_timeout(2300); A.reload(); A.wait_for_timeout(2600); check('A2' not in names(A) and 'A2' not in online('a@test.fr'), 'séance supprimée ensuite : elle ne revient pas')
    # Quelqu'un avait essayé v4/ : journal copié plus tôt, une séance supprimée et une ajoutée là-bas, d'autres notées dans l'ancienne depuis.
    T = b.new_context(viewport={'width': 393, 'height': 852}, locale='fr-FR', service_workers='block'); T.route(re.compile(r'https://[a-z]+\.supabase\.co/'), handler); q = T.new_page(); q.on('pageerror', lambda e: errs.append(str(e)))
    z = {**before, 'items': before['items'][:2]}; q.goto(U + 'manifest.webmanifest'); q.evaluate("([a, b, c]) => { localStorage.setItem('stint-v3', a); localStorage.setItem('faabtrack-4', b); localStorage.setItem('stint-v3-cloud', c); }", [json.dumps(before), json.dumps({**z, 'items': z['items'][1:] + [{**z['items'][0], 'id': 'essai', 'name': 'Essai'}]}), json.dumps({'session': session(ua), 'at': 1, 'dirty': False})])
    q.evaluate("(z) => new Promise(r => { const o = indexedDB.open('faabtrack-4-store', 1); o.onupgradeneeded = () => o.result.createObjectStore('kv'); o.onsuccess = () => { const x = o.result.transaction('kv', 'readwrite'); x.objectStore('kv').put(z, 'v3-base'); x.oncomplete = () => { o.result.close(); r(); }; }; })", z)
    q.goto(U); q.wait_for_timeout(2800); check(set(names(q)) >= {'A1', 'A3', 'A4', 'Essai'} and set(online('a@test.fr')) >= {'A1', 'A3', 'A4', 'Essai', 'Notée dans l’ancienne'}, 'essai de v4/ avant la mise à jour : tout est réuni ' + str(names(q)))
    r = q.goto(U + 'v4/'); q.wait_for_timeout(900); check(q.url == U, 'l’adresse d’essai v4/ renvoie à l’adresse habituelle')
    check(not errs, 'aucune erreur JavaScript ' + str(errs)[:400]); b.close()
srv.shutdown(); shutil.rmtree(tmp)
print(f'{sum(ok)}/{len(ok)} vérifications réussies'); raise SystemExit(0 if all(ok) else 1)
