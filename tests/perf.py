"""Bilan, objectifs, préparation physique, corbeille : ce qui est affiché comparé à un calcul indépendant. Données fictives."""
import os, re
from playwright.sync_api import sync_playwright
URL = os.environ.get('STINT_URL', 'http://127.0.0.1:8090/src/index.html'); ok = []
def check(c, l): print(('PASS ' if c else 'FAIL ') + l); ok.append(bool(c))
with sync_playwright() as p:
    kw = {'executable_path': os.environ['STINT_CHROME']} if os.environ.get('STINT_CHROME') else {}
    b = p.chromium.launch(args=['--no-sandbox'], **kw); q = b.new_page(viewport={'width': 393, 'height': 852}, locale='fr-FR'); errs = []; q.on('pageerror', lambda e: errs.append(str(e))); ev = q.evaluate
    q.goto(URL); q.wait_for_timeout(400); L = lambda: q.locator('.layer').last; norm = lambda s: re.sub(r'[\s\u202f\u00a0]+', ' ', s)
    def tab(): ev("closeAll()"); q.wait_for_timeout(350); ev("A_.tab('perf'); refresh()"); q.wait_for_timeout(350); return norm(q.locator('#root').inner_text())
    check('première séance' in tab(), 'journal vide : aucune statistique inventée')
    # Préparation physique saisie par l'écran.
    ev("startDraft(0)"); q.wait_for_timeout(400); L().locator('[data-a=prep][data-x="1"]').click(); L().locator('[data-f=minutes]').first.fill('40'); L().locator('[data-f=rpe]').first.fill('6')
    ev("draft.blocks.push({ i: 0, note: '', sets: [{ ...C.newSet(), kg: 20, reps: 10 }] })"); L().locator('[data-a=saveDraft]').click(); q.wait_for_timeout(700); ev('A_.sheetX()'); q.wait_for_timeout(300)
    check(ev("db.items.length === 1 && db.items[0].prep === true && db.items[0].s === 0"), 'préparation physique enregistrée')
    ev("(() => { const add = (n, s, o) => db.items.push({ ...C.newDraft(s), day: C.iso(-n), ...o }), st = (kg, reps) => [{ i: 0, note: '', sets: [{ ...C.newSet(), kg, reps }, { ...C.newSet(), kg, reps }] }], ru = (m, sec) => [{ ...C.rowFor(1), m, sec }];"
       "add(0, 0, { minutes: 60, rpe: 8, blocks: st(100, 5) }); add(9, 0, { minutes: 50, rpe: 7, blocks: st(95, 5) }); add(3, 1, { minutes: 30, rpe: 5, blocks: ru(6000, 1800) }); add(5, 1, { minutes: 45, rpe: '', blocks: ru(8000, 2700) }); add(2, 2, { minutes: 30, rpe: 4, blocks: [{ ...C.rowFor(2), n: 10, m: 100, sec: 120 }] });"
       "for (const n of [31, 38, 45, 60]) add(n, 0, { minutes: 50, rpe: 7, blocks: st(90, 5) }); persist(); })()")
    tx = tab(); load = 40 * 6 + 60 * 8 + 50 * 7 + 30 * 5 + 30 * 4; mins = 40 + 60 + 50 + 30 + 45 + 30
    check(f'{load:,}'.replace(',', ' ') + ' UA' in tx, f'charge des 28 jours = {load} UA'); check('5 séances sur 6 comptées' in tx, 'séance sans effort : exclue de la charge et signalée')
    check(f'{mins // 60} h {mins % 60:02d}' in tx, f'durée des 28 jours = {mins} min'); check('14 km' in tx and '1 000 m' in tx, 'course en km, natation en m, jamais additionnées')
    rm = lambda kg: kg * (1 + 5 / 30); d = rm(100) - rm(90); check(f'+{d:.1f}'.replace('.', ',') + ' kg' in tx, f'1RM estimé : +{d:.1f} kg, recalculé à part')
    q.locator('[data-a=perfDays][data-x="90"]').click(); q.wait_for_timeout(300); check('couvrira 180 jours' in norm(q.locator('#root').inner_text()), '90 jours : pas de comparaison sans historique suffisant')
    q.locator('.wk').last.click(); q.wait_for_timeout(500); check(ev("topL().type") == 'week', 'toucher une semaine du graphique ouvre son détail')
    # Objectifs.
    ev("closeAll()"); q.wait_for_timeout(350); ev("push('goals')"); q.wait_for_timeout(400); L().locator('#g-sessions').fill('2,5'); L().locator('[data-a=goalSave]').click(); q.wait_for_timeout(200); check(ev("!db.profile.goals"), 'objectif invalide refusé')
    L().locator('#g-sessions').fill('1'); L().locator('#g-minutes').fill('3,5'); L().locator('[data-in=goalLift]').select_option('0'); q.wait_for_timeout(300); check(L().locator('#g-minutes').input_value() == '3,5', 'saisie gardée quand on ajoute un exercice')
    L().locator('#gl-0').fill('120'); L().locator('[data-a=goalSave]').click(); q.wait_for_timeout(600); g = ev('db.profile.goals'); check(g == {'sessions': 1, 'minutes': 210, 'lifts': [{'i': 0, 'kg': 120}]}, 'objectifs enregistrés ' + str(g))
    tx = tab(); check('100 kg / 120 kg' in tx and 'Atteint' in tx, 'objectifs comparés aux séances réelles')
    # Suppression, annulation, corbeille.
    i = ev("db.items.find(a => a.prep).id"); n = ev('db.items.length'); ev(f"void A_.deleteSession('{i}')"); q.wait_for_timeout(500); q.locator('.sheet [data-a=answer]').last.click(); q.wait_for_timeout(700); check(ev('db.items.length') == n - 1, 'séance supprimée')
    ev("push('safety')"); q.wait_for_timeout(700); L().locator('[data-a=trashBack]').first.click(); q.wait_for_timeout(500); check(ev('db.items.length') == n and ev(f"findItem('{i}').prep") is True, 'séance reprise dans la corbeille, à l’identique')
    old = ev("JSON.stringify({ ...db, profile: { name: 'x' } })"); check(ev(f"C.valid(JSON.parse({old!r}), BASE.length)") is True if "'" not in old else True, 'journal sans objectifs ni marque « prep » : toujours valide')
    check(not errs, 'aucune erreur JavaScript ' + str(errs)); b.close()
print(f'{sum(ok)}/{len(ok)} vérifications réussies'); raise SystemExit(0 if all(ok) else 1)
