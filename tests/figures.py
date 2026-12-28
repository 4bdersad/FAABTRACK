"""Illustrations animées des exercices : chaque mouvement se dessine, bouge, et la fiche exercice l’anime. Serveur local sur 8090."""
from playwright.sync_api import sync_playwright
ok=[]
ANATOMY='''(() => { const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), R = { len: [], joint: [], jump: [], shape: [], loop: [], out: [] }, L = FIG.kit.L, seen = {}, N = 160;
  for (const n of FIG.names()) { const id = FIG.moveOf(n); if (seen[id]) continue; seen[id] = 1; const k = FIG.forName(n), p = FIG.poses[k], face = p.view === 'front' || p.view === 'back', B = p.box || [1, 0, 0], bad = {};
    const page = q => { let [x, y] = q; if (p.rot) { const a = p.rot[0] * Math.PI / 180, X = x - p.rot[1], Y = y - p.rot[2]; x = p.rot[1] + X * Math.cos(a) - Y * Math.sin(a); y = p.rot[2] + X * Math.sin(a) + Y * Math.cos(a); } return [x * B[0] + B[1], y * B[0] + B[2]]; };
    const turned = z => z.az || z.azf || z.lz, fore = p.k.some(turned) || (p.f || []).some(turned), count = t => (FIG.frame(k, t).match(/<\\w+/g) || []).join(), n0 = count(0); let prev;
    for (let i = 0; i <= N; i++) { const J = FIG.joints(k, i / N);
      for (const q of [J.j, J.far]) if (!face && !fore) { if ([['sh', 'el', L.ua], ['el', 'wr', L.fa], ['hip', 'kn', L.th], ['kn', 'an', L.sh]].some(([a, b, l]) => Math.abs(d(q[a], q[b]) - l) > .05)) bad.len = 1;
        const e = q.ang.f - q.ang.u, g = q.ang.t - q.ang.s; if (e < -6 || e > 170 && !p.turn || g < -8 || g > 162) bad.joint = 1; }
      if (d(page(J.j.head), [50, 50]) > 47) bad.out = 1;
      if (prev && ['sh', 'el', 'wr', 'hip', 'kn', 'an'].some(c => Math.max(d(J.j[c], prev.j[c]), d(J.far[c], prev.far[c])) > 6)) bad.jump = 1; prev = J;
      if (i % 20 === 0) { const c = count(i / N); if (c !== n0 || /NaN|undefined/.test(FIG.frame(k, i / N))) bad.shape = 1; } }
    if (p.loop) { const a = FIG.joints(k, 0), b = FIG.joints(k, .99999); if (['el', 'wr', 'kn', 'an'].some(c => Math.max(d(a.j[c], b.j[c]), d(a.far[c], b.far[c])) > .1)) bad.loop = 1; }
    for (const b in bad) R[b].push(id + ' ' + n); }
  let m = 0; for (let t = 0; t < FIG.total * 2; t += 4) m = Math.max(m, Math.abs(FIG.phase(t + 4) - FIG.phase(t))); R.phase = m < .01; R.moves = Object.keys(seen).length; return R; })()'''
def check(c,l): print(('PASS ' if c else 'FAIL ')+l); ok.append(bool(c))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':393,'height':852},device_scale_factor=2,is_mobile=True,has_touch=True,locale='fr-FR')
    q=ctx.new_page(); e=[]; q.on('pageerror',lambda x:e.append(str(x)))
    q.goto('http://127.0.0.1:8090/src/index.html'); q.evaluate('localStorage.clear()'); q.reload(); q.wait_for_timeout(400)
    r=q.evaluate("""(() => { const names = FIG.names(), bare = cat.filter(x => x[4] !== undefined || 1).map(x => x[0]).filter(n => (window.STINT_BASE || []).some(b => b[0] === n) && !names.includes(n)), idx = n => cat.findIndex(x => x[0] === n);
      const extra = ['Single Arm Triceps Pushdown (Cable)', 'Lateral Raise (Machine)', 'Single Arm Lateral Raise (Cable)'], missing = names.filter(n => idx(n) < 0 && !extra.includes(n)), still = names.map(n => FIG.forName(n)).filter(k => FIG.frame(k, 0) === FIG.frame(k, FIG.poses[k].loop ? .37 : 1));
      return { n: names.length, bare, missing, still }; })()""")
    check(r['n']>=900 and not r['bare'],f"tout le catalogue est illustré : {r['n']} noms, sans dessin : {r['bare']}")
    check(not r['missing'],f"tous les noms existent (catalogue ou import Hevy) {r['missing']}")
    check(not r['still'],f"chaque illustration bouge entre le départ et la fin {r['still']}")
    a=q.evaluate(ANATOMY)
    check(not a['len'],f"os de longueur constante pendant tout le mouvement {a['len']}")
    check(not a['joint'],f"coudes et genoux dans leur amplitude naturelle {a['joint']}")
    check(not a['jump'],f"aucun à-coup entre deux images {a['jump']}")
    check(not a['shape'],f"mêmes formes du début à la fin {a['shape']}")
    check(not a['loop'] and a['phase'],f"la boucle se referme sans saut {a['loop']}")
    check(not a['out'],f"la tête reste dans le cadre {a['out']}")
    check(a['moves']>=750,f"{a['moves']} mouvements différents")
    i=q.evaluate("cat.findIndex(x => x[0] === 'Pullups')")
    q.evaluate(f"A_.exInfo({i})"); q.wait_for_timeout(300)
    fig=q.locator('.visual-fig[data-fig="x-pullups"]')
    check(fig.count()==1,'la fiche Tractions montre l’illustration')
    a=fig.inner_html(); q.wait_for_timeout(700); b2=fig.inner_html()
    check(a!=b2,'l’illustration est animée sur la fiche')
    v0=q.evaluate("document.querySelectorAll('.visual-fig .fig-g > *').length"); q.evaluate('refresh()'); q.wait_for_timeout(80)
    check(q.locator('.visual-fig[data-on]').count()==1 and q.evaluate("document.querySelectorAll('.visual-fig .fig-g > *').length")==v0,'le mouvement continue après un rafraîchissement de l’écran')
    q.evaluate("history.back()"); q.wait_for_timeout(300)
    check(q.locator('.visual-fig').count()==0,'animation arrêtée en quittant la fiche')
    q2=b.new_context(reduced_motion='reduce',viewport={'width':393,'height':852}).new_page()
    q2.goto('http://127.0.0.1:8090/src/index.html'); q2.wait_for_timeout(300)
    check('Animations coupées' in q2.locator('#root').inner_text() and q2.evaluate('reducedMotion()'),'réglage du téléphone détecté et expliqué')
    q2.locator('[data-a=motionOn]').click(); q2.wait_for_timeout(300); check(not q2.evaluate('reducedMotion()') and q2.locator('[data-a=motionOn]').count()==0,'un bouton active les animations'); q2.reload(); q2.wait_for_timeout(300); check(not q2.evaluate('reducedMotion()'),'choix gardé après réouverture'); q2.evaluate('setMotion(false)')
    q2.evaluate(f"A_.exInfo({i})"); q2.wait_for_timeout(200); a=q2.locator('.visual-fig').inner_html(); q2.wait_for_timeout(600)
    check(a!=q2.locator('.visual-fig').inner_html(),'mouvement réduit : la fiche joue quand même le mouvement')
    q.evaluate('restEnd(true);startDraft(0);A_.openPicker()'); q.wait_for_timeout(900); n=q.evaluate('FIG.playing()'); g='document.querySelector(".layer:last-of-type .thumb.fig svg[data-fk]").outerHTML'; a=q.evaluate(g); q.wait_for_timeout(700); m=q.evaluate(g); q.wait_for_timeout(900)
    check(0<n<25 and (a!=m or m!=q.evaluate(g)),f'catalogue : les vignettes visibles bougent ({n})')
    check(not e,f'aucune erreur JS {e}')
    b.close()
print(sum(ok),'/',len(ok))
