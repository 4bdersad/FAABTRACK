"""Version publiée (v4/) : service worker, hors ligne, mise à jour, isolement de l'ancienne version, règle de sécurité (CSP).
Sert une copie du dépôt ; l'ancienne version reste à la racine, comme sur GitHub Pages."""
import functools, http.server, os, pathlib, re, shutil, tempfile, threading
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parent.parent; tmp = pathlib.Path(tempfile.mkdtemp()); site = tmp / 'FAABTRACK'
shutil.copytree(root / 'v4', site / 'v4'); [shutil.copy(root / f, site / f) for f in ('index.html', 'manifest.webmanifest', 'icon-192.png', 'apple-touch-icon.png')]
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
    q = ctx.new_page(); q.on('pageerror', lambda e: errs.append(str(e))); q.on('console', lambda m: m.type == 'error' and 'ERR_' not in m.text and errs.append(m.text))
    q.goto(BASE + 'v4/'); until(q, "navigator.serviceWorker.getRegistration().then(r => !!(r && r.active && r.active.state === 'activated'))"); q.wait_for_timeout(500)
    check(q.evaluate("db.items.map(a => a.name).join()") == 'Dans l’ancienne', 'journal de l’ancienne version copié au premier lancement')
    check(q.evaluate("navigator.serviceWorker.ready.then(r => r.scope)") == BASE + 'v4/', 'le mode hors ligne est limité au dossier v4')
    q.evaluate("(() => { const a = { ...C.newDraft(1), name: 'Dans la nouvelle', minutes: 20 }; a.blocks = [{ ...a.blocks[0], n: 1, m: 3000, sec: 1000 }]; db.items.push(a); persist(); })()")
    ctx.set_offline(True); q.goto(BASE + 'v4/index.html'); q.wait_for_timeout(700)
    check(q.evaluate('db.items.length') == 2 and q.locator('.dock').count() == 1, 'sans réseau : l’application s’ouvre avec le journal'); check(q.locator('.offline').count() == 1, 'mention « Hors ligne » affichée')
    q.goto(BASE + 'v4/?source=accueil'); q.wait_for_timeout(500); check(q.evaluate('db.items.length') == 2, 'sans réseau, adresse avec paramètres : elle s’ouvre aussi')
    ctx.set_offline(False); q.reload(); q.wait_for_timeout(500); check(q.locator('.offline').count() == 0, 'mention retirée au retour du réseau')
    old = q.evaluate('FAAB_VERSION')
    # Nouvelle version en ligne pendant une saisie : elle attend, puis s'installe.
    f = site / 'v4/config.js'; f.write_text(f.read_text().replace("'4.0 ·", "'4.1 ·")); w = site / 'v4/sw.js'; w.write_text(re.sub(r"VERSION = '\w+'", "VERSION = 'nouvelle1'", w.read_text()))
    q.evaluate("startDraft(0); draft.name = 'En cours'; dirty = true"); q.evaluate('UPD.reg.update()'); until(q, 'UPD.ready'); q.wait_for_timeout(500)
    check(q.evaluate('FAAB_VERSION') == old and q.evaluate("draft && draft.name") == 'En cours', 'saisie en cours : la mise à jour attend')
    q.evaluate("draft = null; dirty = false; closeAll()"); q.wait_for_timeout(500)
    with q.expect_navigation(timeout=10000): q.evaluate("applyUpdate()")
    q.wait_for_timeout(700); check('4.1' in q.evaluate('FAAB_VERSION') and q.evaluate('db.items.length') == 2, 'puis elle s’installe, journal intact')
    check(q.evaluate("caches.keys()") == ['faabtrack-4-nouvelle1'], 'ancien cache supprimé')
    o.reload(); o.wait_for_timeout(900); check(o.evaluate("localStorage.getItem('stint-v3')") == v3 and o.evaluate('db.items.length') == 1 and o.evaluate("navigator.serviceWorker.controller") is None, 'l’ancienne version n’a rien vu de tout cela')
    m = q.evaluate("fetch('manifest.webmanifest').then(r => r.json())"); check(all(q.evaluate(f"fetch('{i['src']}').then(r => r.ok)") for i in m['icons']) and any(i['purpose'] == 'maskable' for i in m['icons']) and m['id'].endswith('/v4/'), 'manifeste : icônes présentes, identité distincte')
    csp = q.locator('meta[http-equiv="Content-Security-Policy"]').get_attribute('content'); check("script-src 'self';" in csp, 'CSP : aucun script intégré à la page')
    n = b.new_context(viewport={'width': 393, 'height': 852}, locale='fr-FR'); n.add_init_script('window.FAAB_TEST = 1'); n.route(re.compile('supabase'), lambda r: r.abort()); r = n.new_page(); r.on('pageerror', lambda e: errs.append(str(e))); r.goto(BASE + 'v4/'); r.wait_for_timeout(3500)
    check(r.locator('.welcome').count() == 1 and r.evaluate('db.items.length') == 0, 'première visite : écran de bienvenue, aucune donnée d’exemple'); r.locator('#wName').fill('Test'); r.locator('[data-a=welcomeGo]').click(); r.wait_for_timeout(700)
    check(r.locator('.welcome').count() == 0 and r.evaluate('db.profile.name') == 'Test', 'bienvenue : prénom gardé'); r.evaluate("A_.tab('perf')"); r.wait_for_timeout(400); check('première séance' in r.locator('#root').inner_text(), 'Bilan vide : explication, pas de faux chiffre')
    check(not errs, 'aucune erreur ' + str(errs)[:400]); b.close()
srv.shutdown(); shutil.rmtree(tmp)
print(f'{sum(ok)}/{len(ok)} vérifications réussies'); raise SystemExit(0 if all(ok) else 1)
