"""Site publié : passage de l'ancienne page à la nouvelle à la même adresse, service worker, hors ligne, mise à jour, dossiers v3/ et v4/, règle de sécurité (CSP)."""
import functools, http.server, os, pathlib, re, shutil, tempfile, threading, time
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parent.parent; tmp = pathlib.Path(tempfile.mkdtemp()); site = tmp / 'FAABTRACK'
shutil.copytree(root / 'v3', site); [shutil.copytree(root / d, site / d) for d in ('app', 'v3', 'v4')]; trial = site / 'v4/sw.js'; stop = trial.read_text()
trial.write_text("const C = 'faabtrack-4-essai'; self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.put('x', new Response('x'))))); self.addEventListener('fetch', e => { if (e.request.mode === 'navigate') e.respondWith(new Response('<title>essai</title>', { headers: { 'content-type': 'text/html' } })); });")   # comme l'essai déjà installé
def publish(): [shutil.copy(root / f, site / f) for f in ('index.html', 'sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-512-maskable.png', 'apple-touch-icon.png')]; os.utime(site / 'index.html', (time.time() + 5,) * 2); trial.write_text(stop)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=str(tmp))); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_port}/FAABTRACK/'; ok = []
def check(c, l): print(('PASS ' if c else 'FAIL ') + l); ok.append(bool(c))
def until(q, js, s=15):   # sans wait_for_function : la CSP de l'appli interdit eval
    for _ in range(s * 10):
        if q.evaluate(js): return
        q.wait_for_timeout(100)
    raise SystemExit('délai dépassé : ' + js)
with sync_playwright() as p:
    kw = {'executable_path': os.environ['STINT_CHROME']} if os.environ.get('STINT_CHROME') else {}
    b = p.chromium.launch(args=['--no-sandbox'], **kw); ctx = b.new_context(viewport={'width': 393, 'height': 852}, locale='fr-FR'); errs = []
    ctx.route(re.compile('supabase|anthropic'), lambda r: r.abort())
    o = ctx.new_page(); o.goto(BASE); o.wait_for_timeout(1200)
    o.evaluate("(() => { const a = { ...C.newDraft(1), name: 'Dans l’ancienne', minutes: 30, rpe: 5 }; a.blocks = [{ ...a.blocks[0], n: 1, m: 5000, sec: 1800 }]; db.items.push(a); persist(); })()"); v3 = o.evaluate("localStorage.getItem('stint-v3')")
    t = ctx.new_page(); t.goto(BASE + 'v4/'); t.wait_for_timeout(300); t.goto(BASE + 'manifest.webmanifest'); t.evaluate("navigator.serviceWorker.register('/FAABTRACK/v4/sw.js')"); t.wait_for_timeout(700); t.goto(BASE + 'v4/'); check(t.title() == 'essai', 'point de départ : l’essai v4/ est installé hors ligne')
    publish(); q = o; q.on('pageerror', lambda e: errs.append(str(e))); q.on('console', lambda m: m.type == 'error' and 'ERR_' not in m.text and errs.append(m.text))
    q.evaluate("closeAll()"); q.wait_for_timeout(500); auto = False
    try:
        with q.expect_navigation(timeout=6000): q.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        auto = True
    except Exception: q.reload()
    q.wait_for_timeout(1200); print('INFO rechargement automatique depuis l’ancienne page :', auto)
    until(q, "navigator.serviceWorker.getRegistration().then(r => !!(r && r.active && r.active.state === 'activated'))"); q.wait_for_timeout(500)
    check(q.evaluate("C.KEY") == 'faabtrack-4' and q.evaluate("db.items.map(a => a.name).join()") == 'Dans l’ancienne', 'même adresse : nouvelle version, journal repris')
    t.evaluate("navigator.serviceWorker.getRegistration('/FAABTRACK/v4/').then(r => r && r.update())"); t.wait_for_timeout(1200); t.goto(BASE + 'v4/'); t.wait_for_timeout(1000); check(t.url == BASE and 'faabtrack-4-essai' not in t.evaluate('caches.keys()'), 'essai v4/ : mode hors ligne retiré, renvoi à l’adresse habituelle'); t.close()
    check(q.evaluate("navigator.serviceWorker.ready.then(r => r.scope)") == BASE, 'mode hors ligne actif à l’adresse habituelle')
    q.evaluate("(() => { const a = { ...C.newDraft(1), name: 'Dans la nouvelle', minutes: 20 }; a.blocks = [{ ...a.blocks[0], n: 1, m: 3000, sec: 1000 }]; db.items.push(a); persist(); })()")
    ctx.set_offline(True); q.goto(BASE + 'index.html'); q.wait_for_timeout(700)
    check(q.evaluate('db.items.length') == 2 and q.locator('.dock').count() == 1, 'sans réseau : l’application s’ouvre avec le journal'); check(q.locator('.offline').count() == 1, 'mention « Hors ligne » affichée')
    q.goto(BASE + '?source=accueil'); q.wait_for_timeout(500); check(q.evaluate('db.items.length') == 2, 'sans réseau, adresse avec paramètres : elle s’ouvre aussi')
    ctx.set_offline(False); q.reload(); q.wait_for_timeout(500); check(q.locator('.offline').count() == 0, 'mention retirée au retour du réseau')
    old = q.evaluate('FAAB_VERSION')
    # Nouvelle version en ligne pendant une saisie : elle attend, puis s'installe.
    f = site / 'app/config.js'; f.write_text(f.read_text().replace("'4.1 ·", "'4.2 ·")); w = site / 'sw.js'; w.write_text(re.sub(r"VERSION = '\w+'", "VERSION = 'nouvelle1'", w.read_text()))
    q.evaluate("startDraft(0); draft.name = 'En cours'; dirty = true"); q.evaluate('UPD.reg.update()'); until(q, 'UPD.ready'); q.wait_for_timeout(500)
    check(q.evaluate('FAAB_VERSION') == old and q.evaluate("draft && draft.name") == 'En cours', 'saisie en cours : la mise à jour attend')
    q.evaluate("draft = null; dirty = false; closeAll()"); q.wait_for_timeout(500)
    with q.expect_navigation(timeout=10000): q.evaluate("applyUpdate()")
    q.wait_for_timeout(700); check('4.2' in q.evaluate('FAAB_VERSION') and q.evaluate('db.items.length') == 2, 'puis elle s’installe, journal intact')
    check(q.evaluate("caches.keys()") == ['faabtrack-app-nouvelle1'], 'ancien cache supprimé')
    v = ctx.new_page(); v.goto(BASE + 'v3/'); v.wait_for_timeout(900); check(v.evaluate("C.KEY") == 'stint-v3' and v.evaluate('db.items.length') == 1 and v.evaluate("localStorage.getItem('stint-v3')") == v3, 'version d’avant dans v3/ : elle s’ouvre, journal inchangé'); v.close()
    m = q.evaluate("fetch('manifest.webmanifest').then(r => r.json())"); check(all(q.evaluate(f"fetch('{i['src']}').then(r => r.ok)") for i in m['icons']) and any(i['purpose'] == 'maskable' for i in m['icons']) and m['id'] == '/FAABTRACK/', 'manifeste : icônes présentes, même identité')
    csp = q.locator('meta[http-equiv="Content-Security-Policy"]').get_attribute('content'); check("script-src 'self';" in csp, 'CSP : aucun script intégré à la page')
    n = b.new_context(viewport={'width': 393, 'height': 852}, locale='fr-FR'); n.add_init_script('window.FAAB_TEST = 1'); n.route(re.compile('supabase'), lambda r: r.abort()); r = n.new_page(); r.on('pageerror', lambda e: errs.append(str(e))); r.goto(BASE); r.wait_for_timeout(3500)
    check(r.locator('.welcome').count() == 1 and r.evaluate('db.items.length') == 0, 'première visite : écran de bienvenue, aucune donnée d’exemple'); r.locator('#wName').fill('Test'); r.locator('[data-a=welcomeGo]').click(); r.wait_for_timeout(700)
    check(r.locator('.welcome').count() == 0 and r.evaluate('db.profile.name') == 'Test', 'bienvenue : prénom gardé'); r.evaluate("A_.tab('perf')"); r.wait_for_timeout(400); check('première séance' in r.locator('#root').inner_text(), 'Bilan vide : explication, pas de faux chiffre')
    check(not errs, 'aucune erreur ' + str(errs)[:400]); b.close()
srv.shutdown(); shutil.rmtree(tmp)
print(f'{sum(ok)}/{len(ok)} vérifications réussies'); raise SystemExit(0 if all(ok) else 1)
