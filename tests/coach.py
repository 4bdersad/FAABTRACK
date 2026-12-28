"""Assistant IA de STINT avec une API simulée (aucun appel réel, aucune vraie clé).
Lancement : serveur local sur 8090, puis python3 tests/coach.py (STINT_CHROME pour un Chrome système)."""
import os, json
from playwright.sync_api import sync_playwright
URL = os.environ.get('STINT_URL', 'http://127.0.0.1:8090/src/index.html')
FAKE = 'sk-ant-test-' + 'x' * 30
ok = []
def check(cond, label):
    print(('PASS ' if cond else 'FAIL ') + label); ok.append(bool(cond))
    if not cond: raise SystemExit('Échec : ' + label)

seen = []
def reply(content, stop):
    return {'id': 'msg_test', 'type': 'message', 'role': 'assistant', 'model': 'claude-opus-5-6', 'content': content, 'stop_reason': stop, 'usage': {'input_tokens': 1, 'output_tokens': 1}}
def handler(route):
    req = route.request
    cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS'}
    if req.method == 'OPTIONS': return route.fulfill(status=204, headers=cors)
    body = json.loads(req.post_data); seen.append({'headers': req.headers, 'body': body})
    msgs = body['messages']; last = msgs[-1]['content']
    if last[0].get('text', '').startswith('[App note'): last = last[1:]   # date, langue et réglage du cycle voyagent avec le message
    first_text = msgs[-1]['role'] == 'user' and last[0]['type'] == 'text'
    if first_text and 'erreur' in last[0]['text']:
        return route.fulfill(status=401, headers=cors, content_type='application/json', body=json.dumps({'type': 'error', 'error': {'type': 'authentication_error', 'message': 'invalid x-api-key'}}))
    texts = [c['text'] for c in last if c['type'] == 'text']
    if msgs[-1]['role'] == 'user' and any('photo du repas' in x for x in texts):
        imgs = [c for c in last if c['type'] == 'image']
        ok_img = len(imgs) == 1 and imgs[0]['source']['media_type'] == 'image/jpeg' and len(imgs[0]['source']['data']) > 100
        out = reply([{'type': 'text', 'text': 'Image reçue' if ok_img else 'Pas d’image'}, {'type': 'tool_use', 'id': 'tu_x', 'name': 'show_exercises', 'input': {'indexes': [0, 1]}}], 'tool_use')
    elif msgs[-1]['role'] == 'user' and any(x.startswith('regarde ') for x in texts):
        out = reply([{'type': 'tool_use', 'id': 'tu_p', 'name': 'get_workout_photos', 'input': {'id': texts[0].split(' ')[1]}}], 'tool_use')
    elif last[0].get('tool_use_id') == 'tu_p':
        c = last[0]['content']
        good = isinstance(c, list) and c[0]['type'] == 'text' and c[1]['type'] == 'image' and len(c[1]['source']['data']) > 100
        out = reply([{'type': 'text', 'text': 'Photos de séance vues' if good else 'Photos absentes'}], 'end_turn')
    elif last[0].get('tool_use_id') == 'tu_x':
        out = reply([{'type': 'text', 'text': 'Voici deux exercices.'}], 'end_turn')
    elif first_text and 'régime' in last[0]['text']:
        out = reply([{'type': 'tool_use', 'id': 'tu_d', 'name': 'save_diet_plan', 'input': {'title': 'Sèche douce', 'plan': '## Cibles\n- **2 200 kcal**\n- 150 g de protéines', 'kcal': 2200, 'protein_g': 150}}], 'tool_use')
    elif first_text:
        out = reply([{'type': 'text', 'text': 'Je cherche le squat.'}, {'type': 'tool_use', 'id': 'tu_1', 'name': 'search_exercises', 'input': {'query': 'barbell squat'}}], 'tool_use')
    elif last[0].get('tool_use_id') == 'tu_1':
        idx = json.loads(last[0]['content'])[0]['index']
        y = next(c['text'] for m in msgs for c in m['content'] if c.get('text', '').startswith('[App note')).split('today is ')[1][:10]
        out = reply([{'type': 'tool_use', 'id': 'tu_2', 'name': 'log_strength_workout', 'input': {'date': y, 'name': 'Jambes', 'minutes': 50, 'rpe': 8, 'exercises': [{'exercise_index': idx, 'sets': [{'kg': 100, 'reps': 8}] * 4}]}},
                     {'type': 'tool_use', 'id': 'tu_3', 'name': 'log_day', 'input': {'date': y, 'sleep_minutes': 450, 'energy': 4}},
                     {'type': 'tool_use', 'id': 'tu_4', 'name': 'log_day', 'input': {'date': '2999-01-01', 'energy': 4}}], 'tool_use')
    else:
        out = reply([{'type': 'text', 'text': "C'est noté : **squat 4×8 à 100 kg** ajouté.\n- Sommeil 7 h 30\n- Énergie 4/5"}], 'end_turn')
    route.fulfill(status=200, headers=cors, content_type='application/json', body=json.dumps(out))

with sync_playwright() as p:
    kw = {'executable_path': os.environ['STINT_CHROME']} if os.environ.get('STINT_CHROME') else {}
    b = p.chromium.launch(args=['--no-sandbox'], **kw)
    ctx = b.new_context(bypass_csp=True, viewport={'width': 393, 'height': 852}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='fr-FR', accept_downloads=True)
    ctx.route('https://api.anthropic.com/**', handler)
    ctx.add_init_script('''window.__spoken = [];
      window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { setTimeout(() => { this.onresult && this.onresult({ results: [[{ transcript: 'combien de protéines' }]] }); this.onend && this.onend(); }, 50); } stop() { this.onend && this.onend(); } };
      window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
      Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, getVoices() { return []; }, speak(u) { window.__spoken.push(u.text); } } });''')
    q = ctx.new_page(); q.set_default_timeout(5000)
    errors = []; q.on('pageerror', lambda e: errors.append(str(e)))
    ev = q.evaluate
    q.goto(URL); ev('localStorage.clear()'); q.reload(); q.wait_for_timeout(300)
    ev("A_.tab('home')"); q.wait_for_timeout(200)
    check(q.locator('.dock button').count() == 5 and q.locator('.dock button').nth(2).get_attribute('data-x') == 'coach', 'Assistant au centre de la barre du bas')
    q.locator('.dock [data-x=coach]').click(); q.wait_for_timeout(300)
    check(ev('S.tab') == 'coach' and 'Connecter ma clé API' in q.locator('#root').inner_text() and q.locator('#root .composer').count() == 1, 'onglet Assistant ouvert')
    cb = ev("document.querySelector('#root .composer').getBoundingClientRect().bottom"); dt = ev("document.querySelector('.dock').getBoundingClientRect().top")
    check(cb <= dt, 'zone de saisie au-dessus de la barre du bas')
    ev("push('coach')"); q.wait_for_timeout(300)
    check('Connecter ma clé API' in q.locator('.layer').last.inner_text(), 'sans clé : invitation à connecter une clé, aucun appel')
    check(len(seen) == 0, 'aucun appel réseau sans clé')
    q.locator('.layer').last.locator('[data-a=coachKey]').click(); q.wait_for_timeout(300)
    q.locator('#aiKey').fill('pas-une-cle'); q.locator('[data-a=coachKeySave]').click(); q.wait_for_timeout(200)
    check(ev("!AI.cfg.key"), 'clé mal formée refusée')
    q.locator('#aiKey').fill(FAKE); q.locator('[data-a=coachKeySave]').click(); q.wait_for_timeout(400)
    check(ev("AI.cfg.key") == FAKE and ev("!(localStorage.getItem('faabtrack-4') || '').includes('sk-ant')") is True, 'clé gardée à part du journal')
    check(q.locator('.layer').last.locator('.suggest button').count() >= 4, 'suggestions affichées')
    ta = q.locator('.layer').last.locator('textarea[data-in=coachText]')
    ta.fill("J'ai oublié ma séance d'hier : squat 4x8 à 100 kg, et j'ai dormi 7h30")
    q.locator('.layer').last.locator('[data-a=coachSend]').click(); q.wait_for_function('!AI.busy', timeout=8000); q.wait_for_timeout(300)
    h = seen[0]['headers']
    check(h.get('x-api-key') == FAKE and h.get('anthropic-dangerous-direct-browser-access') == 'true' and h.get('anthropic-version') == '2026-10-21', 'en-têtes de l’API Messages')
    bd = seen[0]['body']
    check(bd['model'] == 'claude-opus-5-6' and bd.get('fallbacks') == 'default' and bd['thinking'] == {'type': 'adaptive', 'block_binding': {'prefix_mismatch_behavior': 'drop_block'}} and len(bd['tools']) == 14, 'modèle, repli serveur et 14 outils')
    check(all(x['body']['system'] == bd['system'] and x['body']['messages'][:len(bd['messages'])] == bd['messages'] for x in seen[:3]) and ev('C.iso(0)') not in bd['system'], 'consignes et historique identiques d’un appel à l’autre')
    check('not shared' in bd['messages'][0]['content'][0]['text'] and '[App note' not in q.locator('.layer').last.inner_text(), 'cycle non partagé par défaut, note technique invisible')
    a = ev("db.items.find(x => x.name === 'Jambes')")
    check(a is not None and len(a['blocks'][0]['sets']) == 4 and a['blocks'][0]['sets'][0]['kg'] == 100 and a['day'] == ev('C.iso(0)'), 'séance enregistrée par l’assistant (4×8 à 100 kg)')
    check(ev("db.days[C.iso(0)][7]") == 450 and ev("db.days[C.iso(0)][9]") == 4, 'sommeil et énergie enregistrés')
    check(ev("!db.days['2999-01-01']"), 'date future refusée')
    res = [c for m in seen[2]['body']['messages'] if m['role'] == 'user' for c in m['content'] if c.get('tool_use_id') == 'tu_4']
    check(res and res[0].get('is_error') is True, 'erreur renvoyée à l’assistant avec is_error')
    txt = q.locator('.layer').last.inner_text()
    check('Séance de musculation ajoutée' in txt and 'Action refusée' in txt and 'squat 4×8 à 100 kg' in txt, 'actions et réponse affichées')
    lay = q.locator('.layer').last; check(lay.locator('.bub.ai b').count() >= 1 and lay.locator('.bub.ai li').count() == 2, 'mise en forme gras et liste')
    ev("db.items.push({ ...C.newDraft(1), name: 'Notée entre-temps' }); persist()")
    q.locator('.layer').last.locator('[data-a=coachUndo]').click(); q.wait_for_timeout(300); q.locator('.sheet [data-a=answer][data-x="1"]').click(); q.wait_for_timeout(400)
    check(ev("db.items.some(x => x.name === 'Notée entre-temps')"), 'annuler garde ce que la personne a noté entre-temps'); ev("db.items = db.items.filter(x => x.name !== 'Notée entre-temps'); persist()")
    check(ev("!db.items.some(x => x.name === 'Jambes')") and ev("!(db.days[C.iso(0)] || {})[7]"), 'annulation des changements de l’assistant')
    ta.fill('Fais-moi un régime'); q.locator('.layer').last.locator('[data-a=coachSend]').click(); q.wait_for_function('!AI.busy', timeout=8000); q.wait_for_timeout(300)
    check(ev("db.profile.diet && db.profile.diet.kcal") == 2200, 'plan alimentaire enregistré')
    n = len(seen); ta.fill('provoque une erreur'); q.locator('.layer').last.locator('[data-a=coachSend]').click(); q.wait_for_function('!AI.busy', timeout=8000); q.wait_for_timeout(200)
    check('Clé API refusée' in q.locator('.layer').last.inner_text() and ev('AI.text') == 'provoque une erreur', 'erreur 401 expliquée, message conservé')
    q.reload(); q.wait_for_timeout(300); ev("push('nutrition')"); q.wait_for_timeout(300)
    lt = q.locator('.layer').last
    check('Sèche douce' in lt.inner_text(), 'plan visible dans Nutrition')
    lt.locator('.diet summary').click(); q.wait_for_timeout(200)
    check(lt.locator('.diet h4').count() == 1, 'plan lisible une fois ouvert')
    ev("history.back()"); q.wait_for_timeout(300); ev("push('coach')"); q.wait_for_timeout(300)
    check(q.locator('.layer').last.locator('.bub.me').count() >= 2, 'conversation conservée après rechargement')
    ev("A_.lang('en')"); q.wait_for_timeout(200)
    check('Message your coach' in q.locator('.layer').last.locator('textarea[data-in=coachText]').get_attribute('placeholder'), 'assistant en anglais')
    for w in [320, 393, 1024]:
        q.set_viewport_size({'width': w, 'height': 800}); q.wait_for_timeout(150)
        check(ev("layers[layers.length-1].el.scrollWidth <= layers[layers.length-1].el.clientWidth + 1"), f'aucun débordement à {w}px')
    ev('closeAll()'); q.wait_for_timeout(300); ev("A_.lang('fr')"); ev("A_.tab('coach')"); q.wait_for_timeout(300)
    # Voix : dictée simulée puis lecture à voix haute
    q.locator('#root [data-a=coachMic]').click(); q.wait_for_timeout(300)
    check(ev('AI.text') == 'combien de protéines' and q.locator('#root textarea[data-in=coachText]').input_value() == 'combien de protéines', 'dictée vocale remplit le message')
    q.locator('#root .bub.ai .say').first.click(); q.wait_for_timeout(100)
    check(ev('window.__spoken.length') == 1 and '**' not in ev('window.__spoken[0]'), 'réponse lue à voix haute, sans Markdown')
    ev("AI.text = ''; coachPaint()")
    # Photo envoyée à l’assistant
    import base64, tempfile, pathlib
    png = pathlib.Path(tempfile.mkdtemp()) / 'repas.png'
    png.write_bytes(base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVQI12P4z8DAwMDAxMDAwMDAAAANBAEBmh1nfgAAAABJRU5ErkJggg=='))
    q.locator('#root input[data-in=coachPics]').set_input_files(str(png)); q.wait_for_timeout(700)
    check(ev('AI.pics.length') == 1 and q.locator('#root .pending img').count() == 1, 'photo jointe avant envoi')
    q.locator('#root textarea[data-in=coachText]').fill('Analyse la photo du repas'); q.locator('#root [data-a=coachSend]').click(); q.wait_for_function('!AI.busy', timeout=8000); q.wait_for_timeout(400)
    check('Image reçue' in q.locator('#root').inner_text(), 'image envoyée à l’API en base64')
    check(q.locator('#root .bub-pic img').count() >= 1 and 'base64' not in (pathlib.Path and ev("localStorage.getItem('faabtrack-4-chat')")), 'photo affichée, conversation sans image dans localStorage')
    check(q.locator('#root .excard').count() == 2, 'cartes d’exercices affichées')
    # Photos d’une séance regardées par l’assistant
    pid = ev("(async () => { const d = await compressImage(new Blob([Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVQI12P4z8DAwMDAxMDAwMDAAAANBAEBmh1nfgAAAABJRU5ErkJggg=='), c => c.charCodeAt(0))], {type: 'image/png'})); await Media.put('pic-t', d); const a = C.newDraft(0); a.blocks = [{ i: 0, sets: [C.newSet()], note: '' }]; a.pics = ['pic-t']; db.items.push(a); persist(); return a.id; })()")
    q.locator('#root textarea[data-in=coachText]').fill('regarde ' + pid); q.locator('#root [data-a=coachSend]').click(); q.wait_for_function('!AI.busy', timeout=8000); q.wait_for_timeout(300)
    check('Photos de séance vues' in q.locator('#root').inner_text(), 'photos de séance transmises à l’assistant')
    check(q.locator('#root .bub.me').count() >= 2, 'conversation visible dans l’onglet')
    for w in [320, 393]:
        q.set_viewport_size({'width': w, 'height': 800}); q.wait_for_timeout(150)
        check(ev('document.documentElement.scrollWidth <= innerWidth'), f'onglet sans débordement à {w}px')
    check(not errors, 'aucune erreur JavaScript : ' + '; '.join(errors))
    b.close()
print(f'{sum(ok)}/{len(ok)} vérifications réussies')
