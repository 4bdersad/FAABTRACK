"""Synchronisation sans perte : deux appareils, course, changement de compte, serveur non préparé, reprise de l'ancienne version,
coupure de réseau, suppression du compte. Faux Supabase, données fictives."""
import json
from playwright.sync_api import sync_playwright
from fakesupabase import *
ok = []
def check(c, l):
    print(('PASS ' if c else 'FAIL ') + l); ok.append(bool(c))
MK = "(n, day) => { const a = { ...C.newDraft(1), id: 'x' + n, name: n, day: C.iso(-(day || 0)), minutes: 30, rpe: 5 }; a.blocks = [{ ...a.blocks[0], n: 1, m: 5000, sec: 1800 }]; db.items.push(a); persist(); }"
with sync_playwright() as p:
    kw = {'executable_path': os.environ['STINT_CHROME']} if os.environ.get('STINT_CHROME') else {}
    b = p.chromium.launch(args=['--no-sandbox'], **kw); errs = []
    def device(before=None):
        ctx = b.new_context(viewport={'width': 393, 'height': 852}, locale='fr-FR', service_workers='block'); wire(ctx)
        if before: ctx.add_init_script(before)
        q = ctx.new_page(); q.on('pageerror', lambda e: errs.append(str(e))); q.goto(URL); q.wait_for_timeout(300); return q
    add = lambda q, n, d=0: q.evaluate(f'({MK})({json.dumps(n)}, {d})')
    names = lambda q: sorted(q.evaluate('db.items.map(a => a.name)'))
    online = lambda e: sorted(a['name'] for a in journals[users[e][0]]['data']['items'])
    def sign(q, mail, mode='in', pw='motdepasse-fictif', ms=900):
        q.evaluate("closeAll()"); q.wait_for_timeout(350); q.evaluate(f"A_.cloud(); A_.cloudMode('{mode}')"); q.wait_for_timeout(300); L = q.locator('.layer').last
        L.locator('#sbEmail').fill(mail); L.locator('#sbPass').fill(pw)
        if L.locator('#sbOk').count(): L.locator('#sbOk').check()
        L.locator(f"[data-a={'cloudUp' if mode == 'up' else 'cloudIn'}]").click(); q.wait_for_timeout(ms)
    def sync(q, ms=500): q.evaluate('cloudSync()'); q.wait_for_timeout(ms)
    answer = lambda q, x=1: (q.locator(f'.sheet [data-a=answer][data-x="{x}"]').click(), q.wait_for_timeout(500))

    A = device(); add(A, 'A1'); sign(A, 'a@test.fr', 'up'); check(online('a@test.fr') == ['A1'], 'premier envoi')
    B = device(); add(B, 'B1'); sign(B, 'a@test.fr'); check('Ajouter le journal' in B.locator('.sheet').last.inner_text() and online('a@test.fr') == ['A1'], 'ce téléphone a déjà des séances : la question est posée'); answer(B, 0); B.wait_for_timeout(700); check(names(B) == ['A1', 'B1'] and online('a@test.fr') == ['A1', 'B1'], 'second téléphone qui a déjà une séance : les deux journaux sont réunis')
    # Deux appareils modifient hors ligne, puis se retrouvent.
    sync(A); OFFLINE[0] = True; add(A, 'A2'); add(B, 'B2'); B.evaluate("db.items.find(a => a.name === 'A1').rpe = 9; persist()"); sync(A); sync(B)
    check(A.evaluate('CLOUD.state') == 'offline' and names(A) == ['A1', 'A2', 'B1'], 'hors ligne : la saisie reste sur le téléphone')
    A.reload(); A.wait_for_timeout(500); check(names(A) == ['A1', 'A2', 'B1'], 'hors ligne, page rechargée : rien de perdu')
    OFFLINE[0] = False; sync(A); sync(B); sync(A); al = ['A1', 'A2', 'B1', 'B2']
    check(names(A) == al == names(B) == online('a@test.fr') and A.evaluate("db.items.find(a => a.name === 'A1').rpe") == 9, 'retour du réseau : tout est réuni, modification comprise')
    r = journals[users['a@test.fr'][0]]['rev']; sync(A); sync(B); sync(A); check(journals[users['a@test.fr'][0]]['rev'] == r, 'sans changement : aucun envoi en boucle')
    # Course : un autre appareil écrit entre la lecture et l'écriture.
    def race(me):
        row = journals[me]; x = json.loads(json.dumps(row['data']['items'][0])); x.update(id='course', name='Course'); row['data'] = {**row['data'], 'items': row['data']['items'] + [x]}; row['rev'] += 1
    before_write.append(race); add(A, 'A3'); A.wait_for_timeout(2300); al = ['A1', 'A2', 'A3', 'B1', 'B2', 'Course']
    check(online('a@test.fr') == al == names(A), 'écriture concurrente : refusée, fusionnée, renvoyée')
    # Suppression : propagée, et récupérable.
    sync(B); B.evaluate("closeAll(); S.id = db.items.find(a => a.name === 'B1').id"); B.wait_for_timeout(300)
    B.evaluate("(async () => { const a = db.items.find(x => x.name === 'B1'); await Trash.add(C.copy(a)); db.items = db.items.filter(x => x !== a); persist(); })()"); B.wait_for_timeout(2300); sync(A)
    check('B1' not in names(A) and 'B1' not in online('a@test.fr'), 'séance supprimée : elle ne revient pas depuis l’autre appareil')
    # Journal en ligne illisible : jamais remplacé.
    me = users['a@test.fr'][0]; good = json.loads(json.dumps(journals[me])); journals[me]['data'] = {'v': 99}; journals[me]['rev'] += 1; add(A, 'A4'); A.wait_for_timeout(2300)
    check(journals[me]['data'] == {'v': 99} and A.evaluate('CLOUD.state') == 'error' and 'A4' in names(A), 'journal en ligne illisible : ni remplacé, ni effacé ici'); journals[me].update(good); journals[me]['rev'] += 2; sync(A); check('A4' in online('a@test.fr'), 'puis la synchronisation reprend')
    # Autre compte sur le même téléphone.
    A.evaluate('closeAll()'); A.wait_for_timeout(350); A.evaluate("A_.cloud()"); A.wait_for_timeout(300); A.locator('.layer').last.locator('[data-a=cloudOut]').click(); A.wait_for_timeout(300); answer(A)
    sign(A, 'c@test.fr', 'up', ms=700); txt = A.locator('.sheet').last.inner_text() if A.locator('.sheet').count() else ''
    print('   question :', txt.replace('\n', ' | ')[:300]); uc = users['c@test.fr'][0]
    check(bool(txt) and uc not in journals, 'autre compte : question posée, rien envoyé avant la réponse')
    answer(A, 0); check(uc not in journals and 'A4' in names(A), 'refus : journal intact, rien dans l’autre compte')
    check(online('a@test.fr').count('A4') == 1, 'le premier compte n’a pas bougé')
    # Serveur non préparé, avec un journal de l'ancienne version en ligne.
    INSTALLED[0] = False; D = device(); sign(D, 'd@test.fr', 'up'); ud = users['d@test.fr'][0]
    check(D.evaluate('CLOUD.state') == 'setup' and 'v4.sql' in D.locator('.layer').last.inner_text(), 'v4.sql pas encore lancé : message clair, pas d’erreur')
    add(D, 'Locale'); D.wait_for_timeout(1900); snap = D.evaluate('db'); old['journals'][ud] = {'data': {**json.loads(json.dumps(snap)), 'items': [{**snap['items'][0], 'id': 'v3a', 'name': 'Ancienne'}]}}; frozen = json.dumps(old['journals'][ud])
    INSTALLED[0] = True; E = device(); sign(E, 'd@test.fr'); check(names(E) == ['Ancienne'], 'compte de l’ancienne version : journal copié à la connexion')
    D.evaluate("A_.fromOld()"); D.wait_for_timeout(900); sync(D); check(names(D) == ['Ancienne', 'Locale'] == online('d@test.fr'), '« Ajouter les nouveautés de l’ancienne version » réunit sans rien retirer')
    check(json.dumps(old['journals'][ud]) == frozen and not old_writes, 'l’ancienne version n’est jamais modifiée ' + str(old_writes))
    # Copie locale de l'ancienne version, puis effacement du téléphone : elle ne revient pas toute seule.
    F = device("if (!localStorage.getItem('t')) { localStorage.setItem('t', '1'); localStorage.setItem('stint-v3', %s); }" % json.dumps(json.dumps(snap)))
    raw = F.evaluate("localStorage.getItem('stint-v3')"); check(names(F) == ['Locale'], 'ancien journal du téléphone copié'); check('nouvelle version' in F.locator('#root').inner_text(), 'message d’accueil après la copie')
    F.evaluate("wipePhone()"); F.wait_for_timeout(1200); F.reload(); F.wait_for_timeout(500); check(names(F) == [] and F.evaluate("localStorage.getItem('stint-v3')") == raw, 'téléphone effacé : l’ancien journal reste chez lui et n’est pas recopié')
    # Suppression du compte.
    E.evaluate("closeAll()"); E.wait_for_timeout(350); E.evaluate("A_.accountDel()"); E.wait_for_timeout(300); E.locator('#delPass').fill('faux'); E.locator('[data-a=accountDelGo]').click(); E.wait_for_timeout(500); check(ud in journals, 'suppression du compte : mot de passe faux, rien ne part')
    E.locator('#delPass').fill('motdepasse-fictif'); E.locator('[data-a=accountDelGo]').click(); E.wait_for_timeout(900)
    check('d@test.fr' not in users and ud not in journals and ud not in old['journals'] and E.evaluate('me()') is None and names(E) == ['Ancienne', 'Locale'][:len(names(E))] and len(names(E)) > 0, 'compte supprimé en ligne, journal gardé sur le téléphone')
    # Mot de passe oublié : le lien reçu ouvre l'écran du nouveau mot de passe.
    G = device(); G.evaluate("A_.cloud()"); G.wait_for_timeout(300); G.locator('#sbEmail').fill('a@test.fr'); G.locator('[data-a=cloudForgot]').click(); G.wait_for_timeout(500); check(outbox == ['a@test.fr'], 'mot de passe oublié : e-mail demandé')
    tok = session(me); G.goto('about:blank'); G.goto(URL + f"#access_token={tok['access_token']}&refresh_token={tok['refresh_token']}&expires_in=3600&type=recovery"); G.wait_for_timeout(900)
    check('access_token' not in G.url and G.locator('#newPass, #sbNew, input[type=password]').count() >= 1, 'lien reçu : écran du nouveau mot de passe, jeton retiré de l’adresse')
    check(not errs, 'aucune erreur JavaScript ' + str(errs)[:300]); b.close()
print(f'{sum(ok)}/{len(ok)} vérifications réussies'); raise SystemExit(0 if all(ok) else 1)
