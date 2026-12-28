/* FAABTRACK — animation d’ouverture. Deux prénoms (réglés dans l’appli, jamais écrits dans le code public)
   ou, à défaut, les quatre mots du slogan : leurs lettres clés s’envolent pour former FAABTRACK,
   puis « Focus · Analyze · Act · Build ». Une fois par ouverture ; touche l’écran pour passer. */
'use strict';
const SLOGAN = ['Focus', 'Analyze', 'Act', 'Build'];
function introSource() {
  const names = (window.FAAB_NAMES || (db.profile.intro || [])).map(x => String(x || '').trim().toUpperCase()).filter(Boolean);
  if (names.length === 2 && (names[0].slice(0, 2) + names[1].slice(0, 2)) === 'FAAB') return { lines: names, keys: [[0, 0], [0, 1], [1, 0], [1, 1]] };
  return { lines: SLOGAN.map(w => w.toUpperCase()), keys: [[0, 0], [1, 0], [2, 0], [3, 0]] };
}
/* Une seule ligne de temps, calculée d’avance et confiée au navigateur (opacité et déplacement uniquement) :
   aucun saut si le téléphone est occupé au démarrage. Les lettres clés gardent leur taille et restent
   les mêmes du prénom au mot final. */
const INTRO = { fade: 950, move: 1250, moveDur: 900, track: 1900, slogan: 2450, end: 4300 };
function playIntro() {
  try { if (navigator.webdriver && !window.FAAB_TEST) return; if (sessionStorage.getItem('faab-intro')) return; sessionStorage.setItem('faab-intro', '1'); } catch (e) { return; }
  document.querySelectorAll('.intro').forEach(x => x.remove());
  const src = introSource(), reduce = reducedMotion();
  const el = document.createElement('div'); el.className = 'intro'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<div class="i-halo"></div><div class="i-src">${src.lines.map((w, l) => `<div class="i-line">${[...w].map((c, k) => `<span data-l="${l}" data-k="${k}">${esc(c)}</span>`).join('')}</div>`).join('')}</div>
    <div class="i-word">${[...'FAABTRACK'].map((c, k) => `<span data-w="${k}">${c}</span>`).join('')}</div><div class="i-rule"></div>
    <div class="i-slogan">${SLOGAN.map(w => `<span><b>${w[0]}</b>${w.slice(1)}</span>`).join('<i>·</i>')}</div>`;
  document.body.appendChild(el);
  let done = false;
  const finish = () => { if (done) return; done = true; el.classList.add('out'); setTimeout(() => el.remove(), 480); };
  el.addEventListener('click', finish);
  if (reduce || !el.animate) { el.classList.add('static'); setTimeout(finish, 1400); return; }
  const $1 = q => el.querySelector(q), word = [...el.querySelectorAll('[data-w]')], letters = [...el.querySelectorAll('[data-l]')];
  const keyEls = src.keys.map(([l, k]) => $1(`[data-l="${l}"][data-k="${k}"]`));
  const out = 'cubic-bezier(.22,.8,.24,1)', run = (n, frames, delay, duration, easing = out) => n.animate(frames, { delay, duration, easing, fill: 'both' });
  const E = INTRO, gold = getComputedStyle(document.documentElement).getPropertyValue('--curve').trim() || '#cdbb8e', smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (6 * x - 15) + 10); };
  /* 1. Les prénoms (ou le slogan) apparaissent. 2. Les autres lettres s’effacent, les lettres clés deviennent dorées. */
  const gap = Math.min(28, 420 / letters.length);
  const rest = keyEls.map((s, n) => { const a = s.getBoundingClientRect(), b = word[n].getBoundingClientRect(); return [b.left - a.left, b.top - a.top]; });
  letters.forEach((s, n) => {
    const t0 = 40 + n * gap, k = keyEls.indexOf(s), rise = 'translate3d(0,12px,0)', zero = 'translate3d(0,0,0)';
    if (k < 0) { const T = E.fade + 330, x = v => Math.min(1, v / T); s.animate([{ opacity: 0, transform: rise, offset: 0, easing: 'linear' }, { opacity: 0, transform: rise, offset: x(t0), easing: out }, { opacity: 1, transform: zero, offset: x(t0 + 460), easing: 'linear' }, { opacity: 1, transform: zero, offset: x(E.fade), easing: 'ease-in-out' }, { opacity: 0, transform: zero, offset: 1 }], { duration: T, fill: 'both' }); return; }
    /* 3. Trajet : la lettre glisse vers sa colonne, puis rejoint la ligne. Départ et arrivée en douceur. */
    const T = E.move + E.moveDur, [dx, dy] = rest[k], F = [{ opacity: 0, transform: rise, offset: 0, easing: 'linear' }, { opacity: 0, transform: rise, offset: t0 / T, easing: out }, { opacity: 1, transform: zero, offset: (t0 + 460) / T, easing: 'linear' }];
    for (let i = 0; i <= 24; i++) { const q = i / 24; F.push({ opacity: 1, transform: `translate3d(${(dx * smooth(q / .8)).toFixed(2)}px,${(dy * smooth((q - .2) / .8)).toFixed(2)}px,0)`, offset: Math.min(1, (E.move + q * E.moveDur) / T), easing: 'linear' }); }
    s.animate(F, { duration: T, fill: 'both' });
    run(s, [{ color: '#fff' }, { color: gold }], E.fade, 380, 'ease-in-out');
  });
  run($1('.i-halo'), [{ opacity: 0 }, { opacity: 1 }], E.fade, 1100, 'ease-in-out');
  /* 4. TRACK complète le mot, le filet s’ouvre, puis le slogan. */
  word.slice(0, 4).forEach(s => { s.style.opacity = 0; });
  word.slice(4).forEach((s, n) => run(s, [{ opacity: 0, transform: 'translate3d(14px,0,0)' }, { opacity: 1, transform: 'translate3d(0,0,0)' }], E.track + n * 55, 440));
  run($1('.i-rule'), [{ transform: 'scaleX(0)', opacity: 0 }, { transform: 'scaleX(1)', opacity: 1 }], E.track + 250, 800);
  const last = run($1('.i-slogan'), [{ opacity: 0, transform: 'translate3d(0,8px,0)' }, { opacity: 1, transform: 'translate3d(0,0,0)' }], E.slogan, E.end - E.slogan, 'cubic-bezier(.1,.9,.1,1)');
  last.onfinish = finish; setTimeout(finish, E.end + 1500);
}
playIntro();   /* tout de suite, avant le premier affichage de l’accueil */

/* Réglage : prénoms de l’animation (gardés dans le journal de l’appareil, jamais dans le code). */
const settingsBeforeIntro = SCREENS.settings;
SCREENS.settings = (p, L) => settingsBeforeIntro(p, L).replace('<p class="note mt">FAABTRACK ', `<h2 class="sec">${t('Ouverture', 'Opening')}</h2><div class="form">${field(t('Prénom 1 (lettres F A…)', 'First name 1 (letters F A…)'), `<input class="inp" id="intro1" maxlength="20" autocomplete="off" value="${esc((db.profile.intro || [])[0] || '')}" placeholder="FA…">`)}${field(t('Prénom 2 (lettres A B…)', 'First name 2 (letters A B…)'), `<input class="inp" id="intro2" maxlength="20" autocomplete="off" value="${esc((db.profile.intro || [])[1] || '')}" placeholder="AB…">`)}<button class="btn" data-a="introSave">${t('Enregistrer et revoir l’animation', 'Save and replay the animation')}</button></div><p class="note">${t('Les deux prénoms fusionnent en FAABTRACK à l’ouverture. Laisse vide pour le slogan seul.', 'The two names merge into FAABTRACK at launch. Leave blank for the slogan only.')}</p><p class="note mt">FAABTRACK `);
A_.introSave = () => {
  const L = topL() ? topL().el : document, a = ($('#intro1', L) || {}).value || '', b = ($('#intro2', L) || {}).value || '';
  db.profile.intro = [a.trim(), b.trim()]; persist();
  try { sessionStorage.removeItem('faab-intro'); } catch (e) { }
  playIntro();
};
