"""FAABTRACK à deux avec un Supabase simulé (aucun appel réel, données fictives).
Lancement : serveur local sur 8090, puis python3 tests/duo.py (STINT_CHROME pour un Chrome système)."""
import os, json, base64
from playwright.sync_api import sync_playwright
from fakesupabase import *
ok = []
def check(cond, label):
    print(('PASS ' if cond else 'FAIL ') + label); ok.append(bool(cond))
    if not cond: raise SystemExit('Échec : ' + label)

PIXEL = 'data:image/jpeg;base64,' + base64.b64encode(open(os.path.join(os.path.dirname(__file__), '..', 'src', 'icon-192.png'), 'rb').read()).decode()
with sync_playwright() as p:
    kw = {'executable_path': os.environ['STINT_CHROME']} if os.environ.get('STINT_CHROME') else {}
    b = p.chromium.launch(args=['--no-sandbox'], **kw)
    def device():
        ctx = b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='fr-FR')
        wire(ctx)
        q = ctx.new_page(); errs = []
        q.on('pageerror', lambda e: errs.append(str(e)))
        q.goto(URL); q.evaluate('localStorage.clear()'); q.reload(); q.wait_for_timeout(300)
        return q, errs
    def ev(q, js): return q.evaluate(js)
    def layer(q): return q.locator('.layer').last
    def open_cloud(q):
        ev(q, "A_.cloud()"); q.wait_for_timeout(250)
    def signup(q, email, kind='cloudUp'):
        open_cloud(q)
        ev(q, "A_.cloudMode('%s')" % ('up' if kind == 'cloudUp' else 'in')); q.wait_for_timeout(150)
        layer(q).locator('#sbEmail').fill(email); layer(q).locator('#sbPass').fill('motdepasse-fictif')
        if layer(q).locator('#sbOk').count(): layer(q).locator('#sbOk').check()
        layer(q).locator(f'[data-a={kind}]').click(); q.wait_for_timeout(1400)
    def pair(q, email):
        layer(q).locator('#sbPartner').fill(email); layer(q).locator('[data-a=cloudPair]').click(); q.wait_for_timeout(800)

    # Téléphone de Alex : une séance avec photo, du sommeil et un cycle (fictifs).
    A, errA = device()
    ev(A, f"""(async () => {{ await Media.put('pic-test1', {json.dumps(PIXEL)});
      const a = {{ ...C.newDraft(0), name: 'Pecs fictifs', minutes: 50, rpe: 7, blocks: [{{ i: 0, note: '', sets: [{{ ...C.newSet(), kg: 60, reps: 8 }}, {{ ...C.newSet(), kg: 62.5, reps: 6 }}] }}], pics: ['pic-test1'] }};
      db.items.push(a); const d = C.iso(0); db.days[d] = db.days[d] || {{}}; db.days[d][7] = 7.5; db.days[d][8] = 1; persist(); refresh(); }})()""")
    A.wait_for_timeout(300)
    signup(A, 'alex@test.fr')
    uidA = users['alex@test.fr'][0]
    check(uidA in journals and journals[uidA]['data']['items'][0]['name'] == 'Pecs fictifs', 'journal complet envoyé dans le compte d’Alex')
    v = shared[uidA]['view']
    check(len(v['items']) == 1 and v['items'][0]['pics'] == ['pic-test1'], 'vue partagée : séance et photo')
    check(all(('7' not in d and '8' not in d) for d in v['days'].values()), 'sommeil et cycle non partagés par défaut')
    A.wait_for_timeout(500)
    check((uidA, 'pic-test1.jpg') in files, 'photo de séance envoyée dans le dossier d’Alex')
    check('alex@test.fr' in layer(A).inner_text(), 'écran Compte : connecté')
    pair(A, 'sam@test.fr')
    check('En attente' in layer(A).inner_text(), 'binôme en attente tant que l’autre n’a rien saisi')

    # Téléphone de Sam.
    B, errB = device()
    signup(B, 'sam@test.fr')
    check(ev(B, 'DUO.view') is None, 'Sam ne voit rien avant d’avoir saisi l’e-mail d’Alex')
    pair(B, 'alex@test.fr')
    check(ev(B, 'DUO.view && DUO.view.items.length') == 1, 'Sam reçoit la vue partagée d’Alex')
    check('alex@test.fr' in layer(B).inner_text(), 'Sam : partage actif avec Alex')
    if os.environ.get('SHOTS'): B.screenshot(path=os.environ['SHOTS'] + '/22-compte-partage.png')
    B.evaluate('history.back()'); B.wait_for_timeout(400)
    ev(B, "A_.tab('home')"); B.wait_for_timeout(300)
    check(B.locator('#root .duo-card').count() == 1, 'carte du binôme sur l’Accueil de Sam')
    B.locator('#root .duo-card').click(); B.wait_for_timeout(400)
    txt = layer(B).inner_text()
    check('Cette semaine' in txt and 'Pecs fictifs' in txt, 'écran Duo : comparaison et séances d’Alex')
    if os.environ.get('SHOTS'): B.wait_for_timeout(500); B.screenshot(path=os.environ['SHOTS'] + '/21-duo.png')
    layer(B).locator('[data-a=duoSession]').first.click(); B.wait_for_timeout(900)
    L = layer(B)
    check('Pecs fictifs' in L.inner_text() and L.locator('[data-a=sessionMenu]').count() == 0, 'séance d’Alex ouverte en lecture seule')
    B.wait_for_timeout(600); src = L.locator('img[data-media]').first.get_attribute('src') or ''
    if not src: print('debug', ev(B, "remoteMedia('pic-test1').then(v => String(v).slice(0, 30))"), ev(B, 'CLOUD.cfg.partnerId'), [h for h in hits if 'storage' in h[1]][-3:])
    check(src.startswith('data:image'), 'photo d’Alex visible chez Sam')
    check(ev(B, 'db.items.length') == 0, 'le journal de Sam reste le sien')

    # Sam ajoute une séance : Alex la voit.
    ev(B, "(() => { const a = { ...C.newDraft(1), name: 'Footing fictif', minutes: 30 }; a.blocks = [{ ...a.blocks[0], n: 1, m: 5000, sec: 1800 }]; db.items.push(a); persist(); })()")
    B.wait_for_timeout(2300)
    ev(A, 'cloudSync()'); A.wait_for_timeout(800)
    check(ev(A, 'DUO.view && DUO.view.items.map(a => a.name).join()') == 'Footing fictif', 'Alex voit la séance de Sam')

    # Accueil à deux : la séance de l’autre, puis une photo postée hors séance, avec légende.
    B.evaluate("closeAll()"); ev(B, "A_.tab('home')"); B.wait_for_timeout(900)
    txt = B.locator('#root').inner_text()
    check('Dernière séance de' in txt and 'Pecs fictifs' in txt and B.locator('#root .pair button').count() == 2, 'Accueil de Sam : les deux personnes et la séance d’Alex')
    ev(A, "closeAll()"); ev(A, "A_.tab('home')"); A.wait_for_timeout(900)
    jpg = base64.b64decode(ev(A, "(() => { const c = document.createElement('canvas'); c.width = c.height = 40; c.getContext('2d').fillRect(0, 0, 40, 40); return c.toDataURL('image/jpeg'); })()").split(',')[1])
    A.locator('#root [data-in=postPic]').set_input_files({'name': 'x.jpg', 'mimeType': 'image/jpeg', 'buffer': jpg}); A.wait_for_timeout(700)
    A.locator('#postText').fill('Salle <b>fictive</b>'); A.locator('[data-a=postSend]').click(); A.wait_for_timeout(2600)
    pid = ev(A, 'db.profile.posts[0].pic')
    check((uidA, pid + '.jpg') in files and shared[uidA]['view']['posts'][0]['pic'] == pid, 'photo postée : envoyée puis partagée')
    ev(B, 'cloudSync()'); B.wait_for_timeout(1200)
    im = B.locator(f'#root .wall img[data-media="{pid}"]')
    check(im.count() == 1 and (im.get_attribute('src') or '').startswith('data:image') and 'Salle <b>fictive</b>' in B.locator('#root .wall').inner_text(), 'Sam voit la photo et sa légende (texte non interprété)')
    ev(B, f"A_.moment('{pid}')"); B.wait_for_timeout(700)
    check(layer(B).locator('[data-a=postDel]').count() == 0, 'Sam ne peut pas supprimer la photo d’Alex')
    B.locator('.layer [data-a=back]').click(); B.wait_for_timeout(900); check(B.locator('.layer').count() == 0, 'retour à l’Accueil')
    ev(A, f"A_.moment('{pid}')"); A.wait_for_timeout(600); A.locator('[data-a=postDel]').click(); A.wait_for_timeout(300); A.locator('.sheet [data-a=answer][data-x="1"]').click(); A.wait_for_timeout(2800)
    check((uidA, pid + '.jpg') not in files and not shared[uidA]['view']['posts'], 'photo supprimée : retirée aussi en ligne')
    check(ev(B, "C.partnerDb({ avatar: 'x onerror=1', posts: [{ id: 1 }, null], items: [] }, BASE.length).profile.avatar") == '', 'portrait non conforme refusé')

    # Photo restée sur le téléphone (envoi raté avec une ancienne version) : elle part toute seule, et l’autre écran se complète.
    files.pop((uidA, 'pic-test1.jpg')); ev(A, "CLOUD.cfg.up = []; cloudSave()"); ev(B, "CLOUD.pics.clear()")
    ev(B, "$$('#root img[data-media=pic-test1]').forEach(x => x.removeAttribute('src')); hydrateMedia(document)"); B.wait_for_timeout(700)
    check(B.locator('#root .ph.missing').count() >= 1, 'photo absente en ligne : emplacement vide chez Sam')
    ev(A, 'cloudSync()'); A.wait_for_timeout(1200); check((uidA, 'pic-test1.jpg') in files, 'photo en retard envoyée à l’ouverture, sans rien modifier')
    ev(B, 'cloudSync()'); B.wait_for_timeout(1200); check(B.locator('#root .ph.missing').count() == 0, 'elle apparaît chez Sam sans recharger')

    # Sommeil automatique : le raccourci envoie la nuit pendant que l’appli d’Alex est fermée.
    ev(A, "closeAll()"); ev(A, "push('sleepauto')"); A.wait_for_timeout(400); layer(A).locator('[data-a=sleepOn]').click(); A.wait_for_timeout(500)
    check('sommeil.sql' in layer(A).inner_text() and not skeys, 'serveur pas prêt : message clair, le reste fonctionne'); check(ev(A, 'CLOUD.state') == 'synced', 'sans sommeil.sql, la synchronisation marche toujours')
    NO_SLEEP[0] = False; layer(A).locator('[data-a=sleepOn]').click(); A.wait_for_timeout(2600)
    import hashlib
    k = ev(A, 'sleepKey()'); check(len(k) == 32 and skeys[uidA]['key_hash'] == hashlib.sha256(k.encode()).hexdigest(), 'activation : seule l’empreinte de la clé part en ligne')
    check(shared[uidA]['view']['share']['sleep'] is True and k in layer(A).inner_text(), 'partage du sommeil activé, clé affichée dans les étapes')
    check(k not in json.dumps(journals[uidA]), 'la clé n’est pas dans le journal')
    if os.environ.get('SHOTS'): A.screenshot(path=os.environ['SHOTS'] + '/32-sommeil-automatique.png', full_page=False)
    days = ev(A, "Array.from({ length: 6 }, (_, k) => C.iso(-k))")
    ev(A, "(() => { delete db.days[C.iso(0)][7]; persist(); })()"); A.wait_for_timeout(2300)
    nights[uidA] = {d: 400 + 15 * k for k, d in enumerate(days)}; skeys[uidA]['last_at'] = '2026-12-28T06:40:00+00:00'
    ev(B, 'cloudSync()'); B.wait_for_timeout(900)
    check(ev(B, 'partnerData().days[C.iso(0)][7]') == 400 and 'Votre nuit' in B.locator('#root').inner_text() and '6 h 40' in B.locator('#root .sleep2').inner_text(), 'Sam voit la nuit d’Alex sans qu’Alex ouvre l’appli')
    if os.environ.get('SHOTS'): B.locator('#root .sleep2').scroll_into_view_if_needed(); B.wait_for_timeout(400); B.screenshot(path=os.environ['SHOTS'] + '/33-sommeil-accueil.png')
    ev(B, 'A_.duo()'); B.wait_for_timeout(700); check('Son sommeil' in layer(B).inner_text() and '6 / 7' in layer(B).inner_text(), 'écran Duo : cette nuit, moyenne, nuits reçues')
    if os.environ.get('SHOTS'): layer(B).get_by_text('Son sommeil').scroll_into_view_if_needed(); B.wait_for_timeout(400); B.screenshot(path=os.environ['SHOTS'] + '/34-sommeil-binome.png')
    ev(B, 'closeAll()')
    ev(A, 'cloudSync()'); A.wait_for_timeout(2600); check(ev(A, 'db.days[C.iso(0)][7]') == 400 and ev(A, 'C.valid(db, BASE.length)'), 'la nuit entre dans le journal d’Alex sans saisie')
    ev(A, "(() => { db.days[C.iso(-1)][7] = 300; delete db.days[C.iso(-2)][7]; persist(); })()"); nights[uidA][days[0]] = 431; A.wait_for_timeout(2300)
    ev(A, 'cloudSync()'); A.wait_for_timeout(2600); check(ev(A, '[0, -1, -2].map(k => (db.days[C.iso(k)] || {})[7] ?? null)') == [431, 300, None], 'nuit complétée mise à jour ; correction et effacement à la main respectés')
    ev(B, 'cloudSync()'); B.wait_for_timeout(900); check(ev(B, '[0, -1, -2].map(k => (partnerData().days[C.iso(k)] || {})[7] ?? null)') == [431, 300, None], 'Sam voit les mêmes valeurs')
    ev(A, "(() => { db.profile.share = { ...sharePrefs(), sleep: false }; persist(); })()"); A.wait_for_timeout(2300); ev(B, 'cloudSync()'); B.wait_for_timeout(900)
    check(ev(B, 'partnerData().days[C.iso(0)] == null'), 'partage coupé : Sam ne voit plus aucune nuit'); ev(A, "(() => { db.days[C.iso(0)][7] = 7.5; persist(); })()"); A.wait_for_timeout(1800)

    # Alex coupe le partage des photos : Sam ne les voit plus.
    A.evaluate("CLOUD.pics.clear()")
    ev(A, "(() => { db.profile.share = { ...sharePrefs(), photos: false }; persist(); })()"); A.wait_for_timeout(2300)
    ev(B, 'CLOUD.pics.clear(); cloudSync()'); B.wait_for_timeout(800)
    check('pics' not in ev(B, 'DUO.view.items[0]'), 'photos retirées de la vue partagée')
    check(ev(B, "remoteMedia('pic-test1')") is None, 'stockage : Sam ne peut plus lire la photo')

    # Nouveau téléphone d’Alex : connexion, journal et photo récupérés.
    C2, errC = device()
    signup(C2, 'alex@test.fr', 'cloudIn')
    check(ev(C2, 'db.items.length') == 1 and ev(C2, 'db.days[C.iso(0)][7]') == 7.5, 'nouveau téléphone : journal complet récupéré (sommeil compris)')
    check((ev(C2, "remoteMedia('pic-test1')") or '').startswith('data:image'), 'nouveau téléphone : photo récupérée')
    check(ev(C2, 'DUO.view && DUO.view.items.length') == 1, 'nouveau téléphone : partage avec Sam retrouvé')

    # Mauvais mot de passe, déconnexion.
    D, errD = device()
    open_cloud(D); 
    layer(D).locator('#sbEmail').fill('alex@test.fr'); layer(D).locator('#sbPass').fill('mauvais-mot'); layer(D).locator('[data-a=cloudIn]').click(); D.wait_for_timeout(800)
    check('incorrect' in layer(D).inner_text(), 'mot de passe faux : message clair')
    layer(C2).locator('[data-a=cloudOut]').click(); C2.wait_for_timeout(300); C2.locator('.sheet [data-a=answer][data-x="1"]').click(); C2.wait_for_timeout(300)
    check(ev(C2, 'me()') is None and ev(C2, 'db.items.length') == 1, 'déconnexion : journal gardé sur le téléphone')
    check(ev(A, "CLOUD.cfg.session.access_token") not in json.dumps(ev(A, 'db')), 'le jeton n’est jamais dans le journal ni les sauvegardes')
    check(not (errA or errB or errC or errD), 'aucune erreur JavaScript ' + json.dumps(errA + errB + errC + errD)[:300])
    check(not old_writes, 'rien n’a été écrit dans les tables de l’ancienne version ' + str(old_writes))
    b.close()
print(f'{sum(ok)}/{len(ok)} vérifications réussies')
