"""Parcours bout en bout FAABTRACK V4 sur base temporaire (profil fictif).
Lancement : python3 -m http.server 8090 --bind 127.0.0.1 (depuis la racine du dépôt), puis python3 tests/e2e.py
Variable STINT_CHROME : chemin d'un Chrome/Chromium si Playwright n'a pas le sien."""
import os, json, tempfile, pathlib
from playwright.sync_api import sync_playwright
URL = os.environ.get('STINT_URL', 'http://127.0.0.1:8090/src/index.html')
ok = []
def check(cond, label):
    print(('PASS ' if cond else 'FAIL ') + label); ok.append(bool(cond))
    if not cond: raise SystemExit('Échec : ' + label)

with sync_playwright() as p:
    kw = {'executable_path': os.environ['STINT_CHROME']} if os.environ.get('STINT_CHROME') else {}
    b = p.chromium.launch(args=['--no-sandbox'], **kw)
    ctx = b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='fr-FR', accept_downloads=True)
    q = ctx.new_page(); q.set_default_timeout(4000)
    errors = []; q.on('pageerror', lambda e: errors.append(str(e)))
    ev = q.evaluate
    def click(sel):
        loc = q.locator('.sheet').last.locator(sel) if sel.startswith('.sheet ') is False and q.locator('.sheet').count() and q.locator('.sheet').last.locator(sel).count() else None
        if loc is None and ev('layers.length') and not sel.startswith('.sheet') and q.locator('.layer').last.locator(sel).count(): loc = q.locator('.layer').last.locator(sel)
        (loc or q.locator(sel)).first.click(); q.wait_for_timeout(260)
    def fill(sel, v): q.locator(sel).first.fill(str(v)); q.wait_for_timeout(60)
    def noprompt():
        if q.locator('.sheet .post').count(): ev('A_.sheetX()'); q.wait_for_timeout(300)
    q.goto(URL); ev('localStorage.clear()'); q.reload(); q.wait_for_timeout(300)

    check(q.locator('.bar h1').inner_text() == 'Accueil' and 'Ajoute ton binôme' in q.locator('.page').inner_text(), 'écran initial = Accueil, invitation à relier le binôme')
    ev("A_.tab('workouts')"); q.wait_for_timeout(1000)
    check(q.locator('.page').inner_text().count('Dernières séances') == 0, 'aucune séance fictive affichée par défaut')
    # Séances → Musculation → Ajouter → Épaules → Fiche → Retour → Sélection → Séries → Enregistrer
    click('[data-a=sport][data-x="0"]'); click('[data-a=log]'); click('[data-a=openPicker]')
    fill('.search input', 'zzzzqx'); check('Aucun exercice trouvé' in q.locator('#pickRes').inner_text(), 'recherche vide → état vide')
    fill('.search input', '')
    click('[data-a=filter][data-x=muscles]'); click('.cell[data-x=shoulders]')
    expected = ev("pickIds('', ['shoulders'], []).length")
    check(f'Voir les {expected} résultats' in q.locator('.sheet footer').inner_text() and expected == 130, f'compteur recalculé ({expected})')
    click('.cell[data-x=chest]'); n2 = ev("pickIds('', ['shoulders','chest'], []).length")
    check(f'{n2} résultats' in q.locator('.sheet footer').inner_text() and n2 == 215, 'union dans une catégorie')
    click('[data-a=sheetX]'); check(ev('S.pick.muscles.length') == 0, 'fermer le panneau rétablit les filtres')
    click('[data-a=filter][data-x=muscles]'); click('.cell[data-x=shoulders]'); click('[data-a=fApply]')
    click('[data-a=filter][data-x=gear]'); click('.cell[data-x=dumbbell]')
    n3 = ev("pickIds('', ['shoulders'], ['dumbbell']).length"); check(f'{n3} résultats' in q.locator('.sheet footer').inner_text(), f'intersection muscle × matériel ({n3})')
    click('[data-a=fClear]'); click('[data-a=fApply]')
    first = q.locator('.ex .pick').nth(3).get_attribute('data-x')
    click('.ex >> nth=3 >> .pick')
    ev("layers[layers.length-1].el.scrollTop = 900"); q.wait_for_timeout(100)
    q.locator('.ex .info').nth(12).click(); q.wait_for_timeout(300)
    before = ev("layers[layers.length-2].el.scrollTop")
    check(ev("layers[layers.length-1].type") == 'exercise', 'fiche ouverte via le bouton i')
    click('[data-a=exTab][data-x="2"]'); check(q.locator('.layer').last.locator('.steps li').count() > 0, 'onglet Technique : consignes documentées')
    q.locator('.layer').last.locator('[data-a=back]').click(); q.wait_for_timeout(300)
    check(abs(ev("layers[layers.length-1].el.scrollTop") - before) < 4 and before > 500 and ev('S.pick.sel.length') == 1 and ev('S.pick.muscles[0]') == 'shoulders', 'retour : sélection, filtres et défilement conservés')
    click('.ex >> nth=4 >> .pick'); check('Ajouter (2)' in q.locator('#pickFoot').inner_text(), 'sélection multiple « Ajouter (2) »')
    click('[data-a=pickAdd]'); q.wait_for_timeout(300)
    check(ev('draft.blocks.length') == 2 and ev('draft.blocks[0].i') == int(first), 'deux exercices ajoutés à la séance')
    fill('[data-f=minutes]', 50); fill('[data-f=rpe]', '6')
    fill('[data-f="blocks.0.sets.0.kg"]', '60'); fill('[data-f="blocks.0.sets.0.reps"]', 8)
    click('[data-a=setOpen][data-x="0.0"]'); click('[data-a=perRep][data-x="0.0"]')
    fill('[data-f="blocks.0.sets.0.per.7"]', '55')
    check(ev('C.setKg(draft.blocks[0].sets[0])') == 475 and 'Variable' in q.locator('#var-0-0').inner_text(), '7 × 60 + 55 = 475 kg, affiché « Variable »')
    click('[data-a=addSet][data-x="0"]'); fill('[data-f="blocks.0.sets.1.kg"]', '60'); fill('[data-f="blocks.0.sets.1.reps"]', 8)
    check(ev('C.sumKg(draft.blocks[0])') == 955, 'deuxième série 8 × 60 → 955 kg')
    fill('[data-f="blocks.1.sets.0.kg"]', '12,5'); check(ev('draft.blocks[1].sets[0].kg') == 12.5, 'saisie à virgule (12,5)')
    click('[data-a=saveDraft]'); q.wait_for_timeout(500); noprompt()
    check(ev('db.items.length') == 1 and ev('C.sumKg(db.items[0].blocks[0])') == 955 and not ev('layers.length'), 'séance enregistrée')
    click('[data-a=tab][data-x=profile]'); q.wait_for_timeout(700); check(q.locator('.card').count() == 1, 'Profil → Historique contient la séance')
    click('.card'); check('Variable' in q.locator('.layer main').inner_text() and '475' in q.locator('.layer main').inner_text(), 'détail : charges par répétition')
    # Routine reprise : valeurs proposées
    click('[data-a=toRoutine]'); fill('.title-input', 'Routine test'); click('[data-a=saveDraft]'); q.wait_for_timeout(500); noprompt()
    check(ev('db.plans.length') == 1 and ev('db.items.length') == 1, 'routine créée sans créer de résultat')
    click('[data-a=tab][data-x=workouts]'); click('[data-a=useRoutine]')
    check(ev('draft.blocks[0].sets.length') == 2 and ev('draft.blocks[0].sets.every(s=>s.todo)'), 'routine réutilisée : séries « à confirmer »')
    fill('[data-f=minutes]', 45); fill('[data-f=rpe]', 7); click('[data-a=okSet][data-x="0.0"]'); q.wait_for_timeout(200); click('.restfull [data-r=skip]') if q.locator('.restfull').count() else None
    click('[data-a=saveDraft]'); check('non confirmées' in q.locator('.sheet').inner_text(), 'garde : valeurs proposées non confirmées')
    click('.sheet [data-a=answer][data-x="1"]'); q.wait_for_timeout(500); noprompt()
    check(ev('db.items.length') == 2 and ev('C.ordered(db)[0].blocks.length') == 1 and ev('C.ordered(db)[0].blocks[0].sets.length') == 1, 'enregistrement sans les séries non confirmées')
    # Fermeture sans perte
    click('[data-a=log]'); click('[data-a=openPicker]'); click('.ex >> nth=0 >> .pick'); click('[data-a=pickAdd]'); q.wait_for_timeout(300)
    click('.nav [data-a=back]'); q.wait_for_timeout(300); check('Quitter sans enregistrer' in q.locator('.sheet').inner_text(), 'quitter : confirmation demandée')
    click('.sheet [data-a=answer][data-x="0"]'); q.wait_for_timeout(300); check(ev('draft && draft.blocks.length') == 1 and ev('layers.length') == 1, 'continuer la saisie : rien perdu')
    q.keyboard.press('Escape'); q.wait_for_timeout(300); click('.sheet [data-a=answer][data-x="1"]'); q.wait_for_timeout(500)
    check(ev('draft') is None and ev('layers.length') == 0 and ev('db.items.length') == 2, 'abandon confirmé')
    # Course 12 km en 66 min
    click('[data-a=sport][data-x="1"]'); click('[data-a=log]'); fill('[data-f="blocks.0.m"]', '12'); fill('[data-part=h]', 1); fill('[data-part=m]', 6); fill('[data-part=s]', 0); fill('[data-f=rpe]', 5)
    check('5:30 /km' in q.locator('#totals').inner_text(), 'course 12 km en 66 min → 5:30 /km')
    click('[data-a=saveDraft]'); q.wait_for_timeout(500); noprompt()
    # Natation 8 × 100 m
    click('[data-a=sport][data-x="2"]'); click('[data-a=log]'); fill('[data-f="blocks.0.n"]', 8); fill('[data-f="blocks.0.rest"]', 20); fill('[data-f=rpe]', 6)
    tot = q.locator('#totals').inner_text()
    check('800 m' in tot and '14:40' in tot and '17:00' in tot and '1:50 /100 m' in tot, 'natation 8 × 100 m : 800 m, 14:40 actives, 17:00 total')
    click('[data-a=toggleTimes][data-x="0"]'); fill('[data-f="blocks.0.times.0"]', '1:45'); check(ev('C.moving(draft)') == 875, 'chronos individuels pris en compte')
    click('[data-a=saveDraft]'); q.wait_for_timeout(500); noprompt()
    check(ev('db.items.length') == 4, 'quatre séances au total')
    q.reload(); q.wait_for_timeout(300); check(ev('db.items.length') == 4 and ev('db.plans.length') == 1, 'données persistantes après rechargement')
    # Récupération
    click('[data-a=open][data-x=nutrition]'); fill('#nW', '70,5'); fill('#nC', 250); fill('#nP', 140); fill('#nF', 70)
    click('[data-a=saveFood]'); check(ev("C.kcal(db.days[C.iso(0)][6])") == 2190, 'nutrition : 4×250 + 4×140 + 9×70 = 2 190 kcal'); click('[data-a=back]')
    click('[data-a=open][data-x=sleep]'); fill('#sH', 7); fill('#sM', 30); click('[data-a=saveSleep]'); check(ev("db.days[C.iso(0)][7]") == 450, 'sommeil 7 h 30'); click('[data-a=back]')
    click('[data-a=open][data-x=cycle]'); check(ev('db.cycle.on') is False, 'cycle désactivé par défaut'); click('.switch input'); click('[data-a=periodStart]'); click('[data-a=impact][data-x="2"]')
    check(ev('db.cycle.periods.length') == 1 and ev("db.days[C.iso(0)][8]") == 2 and 'Mes règles sont terminées' in q.locator('.layer main').inner_text(), 'cycle : début des règles et gêne enregistrés')
    click('[data-a=periodEnd]'); check(ev('db.cycle.periods[0].end') == ev('C.iso(0)'), 'cycle : fin des règles'); click('[data-a=back]')
    # Photos de séance : ajout, vignette, plein écran
    import base64
    png = pathlib.Path(tempfile.mkdtemp()) / 'seance.png'
    png.write_bytes(base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVQI12P4z8DAwMDAxMDAwMDAAAANBAEBmh1nfgAAAABJRU5ErkJggg=='))
    ev("A_.editSession(db.items[0].id)"); q.wait_for_timeout(300)
    q.locator('input[data-in=addPics]').set_input_files(str(png)); q.wait_for_timeout(700)
    check(ev('draft.pics.length') == 1 and q.locator('.layer').last.locator('.gallery img').count() >= 1, 'photo ajoutée dans la saisie')
    click('[data-a=saveDraft]'); q.wait_for_timeout(400); noprompt()
    if q.locator('.sheet [data-a=answer]').count(): click('.sheet [data-a=answer][data-x="0"]')
    pid = ev('db.items[0].pics && db.items[0].pics[0]')
    check(bool(pid) and ev(f"Media.get('{pid}').then(v => !!v && v.startsWith('data:image/jpeg'))"), 'photo enregistrée dans le stockage local')
    ev("A_.tab('home')"); q.wait_for_timeout(300)
    check(q.locator('.post .shot img').count() >= 1, 'photo plein cadre dans le fil')
    ev(f"push('session', {{id: db.items[0].id}}, true)"); q.wait_for_timeout(300)
    ev(f"A_.viewPic('{pid}')"); q.wait_for_timeout(300)
    check(q.locator('.viewer img').count() == 1, 'photo en plein écran')
    ev('closeAll()'); q.wait_for_timeout(300)
    # Photos source facultatives
    check(ev('!useSrc(0)') is True, 'photos source désactivées par défaut (aucun appel réseau)')
    ev("db.profile.srcPhotos = true"); check(ev('!!useSrc(0)') is True and 'raw.githubusercontent.com' in ev("thumbFor(0)"), 'photos source activables dans les réglages')
    ev("db.profile.srcPhotos = false; persist()")
    ev("A_.exInfo(5)"); q.wait_for_timeout(700); check(q.locator('.layer').last.locator('.visual-fig').count() == 1 and q.locator('.layer').last.locator('[data-a=showPhotos]').count() == 1, 'fiche : dessin animé d’abord, photos à la demande')
    check(ev("cat.slice(0, BASE.length).filter((x, i) => !(x[4] && x[4].length) && !FIG.forName(x[0])).length") == 0, 'chaque exercice a une photo ou une animation'); ev('back()'); q.wait_for_timeout(700)
    # Sauvegarde, restauration avec aperçu, annulation
    tmp = pathlib.Path(tempfile.mkdtemp())
    ev("layers.length || 0"); click('[data-a=tab][data-x=profile]'); click('[data-a=open][data-x=data]')
    with q.expect_download() as dl: click('[data-a=backup]')
    f = tmp / 'backup.json'; dl.value.save_as(str(f)); saved = json.loads(f.read_text())
    check(saved['version'] == 2 and len(saved['items']) == 4, 'sauvegarde JSON compatible V2')
    check(pid in saved.get('media', {}), 'la sauvegarde contient les photos')
    ev("db.items.pop(); persist(); refresh()")
    q.locator('input[data-in=restoreFile]').set_input_files(str(f)); q.wait_for_timeout(400)
    check('4 séances' in q.locator('.sheet').inner_text(), 'aperçu avant restauration'); click('.sheet [data-a=answer][data-x="1"]')
    check(ev('db.items.length') == 4 and ev("!!localStorage.getItem('faabtrack-4-previous')"), 'restauration + copie de l’ancien journal')
    # Import Hevy deux fois
    hv = tmp / 'hevy.json'; hv.write_text(json.dumps({'format': 'stint-hevy-1', 'rows': [{'id': 'abc', 'name': 'Sample Lift', 'muscle': 'chest', 'equipment': 'barbell'}]}))
    for _ in range(2): q.locator('input[data-in=hevyFile]').set_input_files(str(hv)); q.wait_for_timeout(300)
    check(ev('db.extra.length') == 1 and ev('cat.length') == 898 and ev('cat[0][0]') == 'Barbell Bench Press - Medium Grip', 'import Hevy deux fois : un seul ajout, indices 0–896 intacts')
    click('[data-a=back]')
    # Premier lancement à côté de l'ancienne version : son journal est copié, jamais modifié.
    ev("localStorage.setItem('stint-v3', localStorage.getItem('faabtrack-4')); localStorage.removeItem('faabtrack-4'); localStorage.removeItem('faabtrack-4-accueil')")
    v3 = ev("localStorage.getItem('stint-v3')"); q.reload(); q.wait_for_timeout(500)
    check(ev('db.items.length') == 4 and ev("localStorage.getItem('stint-v3')") == v3, 'journal de l’ancienne version copié, original intact')
    ev("db.items.pop(); persist()"); q.reload(); q.wait_for_timeout(300)
    check(ev('db.items.length') == 3 and ev("localStorage.getItem('stint-v3')") == v3, 'ensuite les deux versions vivent séparément')
    # Bilingue, débordements, NaN, barre basse
    ev("localStorage.setItem('faabtrack-4', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('faabtrack-4')))))")
    screens = ['recovery', 'nutrition', 'sleep', 'readiness', 'cycle', 'stats', 'calendar', 'routines', 'data', 'method', 'settings', 'goals', 'privacy', 'safety', 'cloud', 'welcome']
    for lang in ['fr', 'en']:
        ev(f"A_.lang('{lang}')")
        for w in [320, 390, 402, 768, 1360]:
            q.set_viewport_size({'width': w, 'height': 820})
            for tab in ['home', 'perf', 'coach', 'workouts', 'profile']:
                ev(f"A_.tab('{tab}')"); q.wait_for_timeout(60)
                txt = q.locator('#root').inner_text()
                check(ev('document.documentElement.scrollWidth <= innerWidth') and 'NaN' not in txt and 'undefined' not in txt, f'{lang} {w}px onglet {tab}')
            for s in screens:
                ev(f"push('{s}')"); q.wait_for_timeout(40)
                el = "layers[layers.length-1].el"
                txt = q.locator('.layer').last.inner_text()
                check(ev(f'{el}.scrollWidth <= {el}.clientWidth + 1') and 'NaN' not in txt and 'undefined' not in txt, f'{lang} {w}px écran {s}')
                ev('history.back()'); q.wait_for_timeout(260)
    ev("A_.lang('fr')"); check('Workouts' not in q.locator('#root').inner_text(), 'retour en français')
    q.set_viewport_size({'width': 390, 'height': 700}); ev("S.tab='profile'; renderRoot()"); ev('NAV.toEnd()'); q.wait_for_timeout(200)
    dock = ev("document.querySelector('.dock').getBoundingClientRect().top"); last = ev("[...document.querySelectorAll('#root main button')].pop().getBoundingClientRect().bottom")
    check(last <= dock, 'aucun bouton masqué par la barre basse')
    check(not errors, 'aucune erreur JavaScript : ' + '; '.join(errors))
    b.close()
print(f'{sum(ok)}/{len(ok)} vérifications réussies')
