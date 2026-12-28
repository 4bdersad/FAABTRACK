"""Import d'un export Hevy (CSV) par l'écran Mes données. Fichier fictif par défaut ; HEVY_CSV=chemin pour un autre fichier."""
import os, tempfile, pathlib
from playwright.sync_api import sync_playwright
URL = os.environ.get('STINT_URL', 'http://127.0.0.1:8090/src/index.html')
ok = []
def check(cond, label):
    print(('PASS ' if cond else 'FAIL ') + label); ok.append(bool(cond))
    if not cond: raise SystemExit('Échec : ' + label)
src = os.environ.get('HEVY_CSV')
if src: csv = pathlib.Path(src)
else:
    csv = pathlib.Path(tempfile.mkdtemp()) / 'workout_data.csv'
    head = '"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"\n'
    rows = []
    for d, n in [(2, 'Push'), (4, 'Pull'), (6, 'Push')]:
        for ex, kg in [('Chest Press (Machine)', 60), ('Lateral Raise (Machine)', 30), ('Lat Pulldown (Cable)', 55)]:
            for k in range(3): rows.append(f'"{n}","{d} Dec 2026, 18:00","{d} Dec 2026, 19:00","","{ex}",,"",{k},"normal",{kg},10,,,')
    rows.append('"Footing","7 Dec 2026, 07:00","7 Dec 2026, 07:30","","Running",,"",0,"normal",,,6,1800,')
    csv.write_text(head + '\n'.join(rows) + '\n')
with sync_playwright() as p:
    kw = {'executable_path': os.environ['STINT_CHROME']} if os.environ.get('STINT_CHROME') else {}
    b = p.chromium.launch(args=['--no-sandbox'], **kw)
    q = b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='fr-FR').new_page()
    errors = []; q.on('pageerror', lambda e: errors.append(str(e))); ev = q.evaluate
    q.goto(URL); ev('localStorage.clear()'); q.reload(); q.wait_for_timeout(300)
    ev("A_.tab('profile')"); ev("push('data')"); q.wait_for_timeout(300)
    q.locator('input[data-in=hevyCsv]').set_input_files(str(csv)); q.wait_for_timeout(500)
    sheet = q.locator('.sheet').last.inner_text(); print(sheet.replace('\n', ' | ')[:400])
    check('Importer depuis Hevy' in sheet and 'Exercices reliés au catalogue' in sheet, 'aperçu avant import')
    q.locator('.sheet [data-a=answer][data-x="1"]').click(); q.wait_for_timeout(500)
    n = ev('db.items.length'); check(n > 0 and ev('C.valid(db, BASE.length)') and ev("!!localStorage.getItem('faabtrack-4-previous')"), f'{n} séances importées, journal valide, copie gardée')
    q.locator('input[data-in=hevyCsv]').set_input_files(str(csv)); q.wait_for_timeout(500)
    check(ev('db.items.length') == n and q.locator('.sheet').count() == 0, 'réimport : aucun doublon')
    ev('closeAll()'); q.wait_for_timeout(300)
    for tab in ['home', 'workouts', 'profile']:
        ev(f"A_.tab('{tab}')"); q.wait_for_timeout(200); txt = q.locator('#root').inner_text()
        check('NaN' not in txt and 'undefined' not in txt, f'onglet {tab} sans NaN')
    ev("push('stats')"); q.wait_for_timeout(300); txt = q.locator('.layer').last.inner_text()
    check('NaN' not in txt and 'undefined' not in txt, 'statistiques sans NaN')
    check(not errors, 'aucune erreur JavaScript : ' + '; '.join(errors))
    b.close()
print(f'{sum(ok)}/{len(ok)} vérifications réussies')
