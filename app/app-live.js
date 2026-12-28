/* FAABTRACK — séance en direct : chrono dès qu’on commence, repos réglable, suppression d’une série d’un geste,
   réorganisation des exercices. La saisie après coup reste possible (« Saisir après coup »). */
'use strict';
const mmss = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? h + ':' + String(m).padStart(2, '0') + ':' + x : m + ':' + x; };
const REST_CHOICES = [0, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300];
const restFor = i => { const by = db.profile.restBy || {}; return by[i] != null ? by[i] : i === C.WALK ? 0 : db.profile.rest != null ? db.profile.rest : 90; };

/* ---------- Démarrer ---------- */
A_.liveStart = x => { startDraft(x === undefined || x === '' ? S.sport : +x, false, null, true); if (draft) draft._live = { start: Date.now() }; paint(topL()); };
const useRoutineBase = A_.useRoutine;
A_.useRoutine = x => { useRoutineBase(x); if (draft && !isPlan) { draft._live = { start: Date.now() }; paint(topL()); } };
A_.liveStop = async () => {
  if (!draft || !draft._live) return;
  if (await ask(t('Arrêter le chrono ?', 'Stop the timer?'), t('La durée reste celle déjà écoulée. Tu peux la modifier avant d’enregistrer.', 'The duration stays at the time elapsed so far. You can edit it before saving.'), [[t('Continuer', 'Keep going'), ''], [t('Arrêter', 'Stop'), 'danger']]) !== 1) return;
  const min = Math.round((Date.now() - draft._live.start) / 60000); if (draft.minutes === '' && min >= 1) draft.minutes = min;
  delete draft._live; restEnd(true); repaint();
};

/* ---------- Écran de saisie : barre du chrono, repos par exercice, réorganiser ---------- */
const okCount = () => { const all = draft.blocks.flatMap(b => b.sets); return [all.filter(x => !x.todo).length, all.length]; };
const totalsBase = updateTotals;
updateTotals = function () { totalsBase(); const n = draft && !draft.s && $('#okn'); if (n) n.textContent = okCount()[0]; };
const editorBase = SCREENS.editor;
SCREENS.editor = (p, L) => {
  let html = editorBase(p, L); if (!draft) return html;
  if (draft._live) html = html.replace('<main class="page">', `<main class="page"><div class="livebar"><span class="dot"></span><span class="lt">${t('Séance en cours', 'Workout in progress')}</span><b class="livechrono">${mmss((Date.now() - draft._live.start) / 1000)}</b><button class="pill small" data-a="liveStop">${t('Arrêter', 'Stop')}</button></div>${draft.s === 0 ? hero(t('séries validées', 'sets done'), okCount()[0], t('sur', 'of') + ' ' + okCount()[1], null, 'okn') : ''}`);
  if (draft._live) html = html.replace(/<p class="note" style="margin-top:8px">Saisie après la séance\.[^<]*<\/p>|<p class="note" style="margin-top:8px">Logged after training\.[^<]*<\/p>/, '');
  if (draft.s === 0 && draft.blocks.length > 1) html = html.replace(`<button class="btn mt" data-a="openPicker">`, `<button class="btn mt ghost" data-a="reorder">${ic('list', 18)}${t('Réorganiser les exercices', 'Reorder exercises')}</button><button class="btn mt" data-a="openPicker">`);
  if (draft.s === 0) html = html.replace(/(<div class="block-head"><button data-a="exInfo" data-x="(\d+)"[\s\S]*?<\/div>)\s*<p class="prevline">/g, (m, head, i) => `${head}<button class="restchip" data-a="restMenu" data-x="${i}">${ic('pulse', 14)}${t('Repos', 'Rest')} ${restFor(+i) ? mmss(restFor(+i)) : t('désactivé', 'off')}</button><p class="prevline">`);
  if (draft.s === 0 && draft.blocks.some(b => b.sets.length)) html = html.replace(`<button class="btn mt" data-a="openPicker">`, `<p class="note swipe-hint">${t('Glisse une série vers la gauche pour la supprimer.', 'Swipe a set left to delete it.')}</p><button class="btn mt" data-a="openPicker">`);
  return html;
};
/* Les nouvelles séries d’une séance en direct sont à cocher : cocher lance le repos. */
const addSetBase = A_.addSet;
A_.addSet = x => { addSetBase(x); if (draft._live) { const arr = draft.blocks[+x].sets; arr[arr.length - 1].todo = true; paint(topL()); } };
const addToDraftBase = addToDraft;
addToDraft = ids => { const n = draft.blocks.length; addToDraftBase(ids); if (draft._live) { draft.blocks.slice(n).forEach(b => b.sets.forEach(s => { s.todo = true; })); paint(topL()); } };
const okSetBase = A_.okSet;
A_.okSet = x => {
  const [j] = String(x).split('.').map(Number), s = setOf(x), was = !!(s && s.todo);
  if (was && !isPlan && draft.blocks[j].i === C.WALK && !s.sec) return toast(t('Indique d’abord la durée en minutes.', 'Enter the time in minutes first.'));
  okSetBase(x);
  if (draft && draft._live && was && draft.blocks[j]) restStart(restFor(draft.blocks[j].i), exName(draft.blocks[j].i), draft.blocks[j]);
};
const saveDraftBase = saveDraft;
saveDraft = async function () {
  if (draft && draft._live) { const min = Math.round((Date.now() - draft._live.start) / 60000); if (draft.minutes === '' && min >= 5) draft.minutes = min; delete draft._live; restEnd(true); }
  return saveDraftBase.apply(this, arguments);
};
A_.saveDraft = () => saveDraft();
setInterval(() => { if (draft && draft._live) $$('.livechrono').forEach(el => { el.textContent = mmss((Date.now() - draft._live.start) / 1000); }); }, 1000);

/* ---------- Temps de repos ---------- */
A_.restMenu = x => {
  const i = +x, cur = restFor(i);
  menu(t('Repos après chaque série', 'Rest after each set') + ' · ' + exName(i), [
    ...REST_CHOICES.map(v => [(v === cur ? '✓ ' : '') + (v ? mmss(v) : t('Pas de repos', 'No rest')), 'pulse', () => { db.profile.restBy = { ...(db.profile.restBy || {}), [i]: v }; persist(); if (draft) paint(topL()); }]),
    [t('Utiliser ', 'Use ') + (cur ? mmss(cur) : '0:00') + t(' pour tous les exercices', ' for every exercise'), 'check', () => { db.profile.rest = cur; db.profile.restBy = {}; persist(); if (draft) paint(topL()); toast(t('Repos par défaut : ', 'Default rest: ') + mmss(cur)); }],
    ...(draft && !draft._live ? [] : [[t('Lancer le repos maintenant', 'Start rest now'), 'pulse', () => restStart(cur || 90, exName(i))]])
  ]);
};
const REST = { end: 0, total: 0, h: 0, el: null, label: '', full: false, draft: null, block: null };
/* Son de fin de repos. Sur iPhone, Safari ne permet pas la vibration et ne joue un son que si l’audio
   a été « déverrouillé » par un geste : on le prépare au moment où la série est cochée. */
let restAudio = null;
function audioUnlock() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    restAudio = restAudio || new (window.AudioContext || window.webkitAudioContext)();
    if (restAudio.state === 'suspended') restAudio.resume();
    const b = restAudio.createBuffer(1, 1, 22050), src = restAudio.createBufferSource(); src.buffer = b; src.connect(restAudio.destination); src.start(0);
  } catch (e) { }
}
function beep() {
  const ac = restAudio; if (!ac) return;
  try { if (ac.state === 'suspended') ac.resume(); [0, .22, .44].forEach((d, k) => { const o = ac.createOscillator(), g = ac.createGain(), t0 = ac.currentTime + d; o.frequency.value = k === 2 ? 1175 : 880; g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(.35, t0 + .02); g.gain.exponentialRampToValueAtTime(.0001, t0 + .18); o.connect(g).connect(ac.destination); o.start(t0); o.stop(t0 + .2); }); } catch (e) { }
}
const RING = 2 * Math.PI * 152;
function restStart(sec, label, block) {
  if (!sec) return;
  audioUnlock();
  Object.assign(REST, { total: sec, end: Date.now() + sec * 1000, label: label || '', block: block || null, draft: block ? draft : null, full: true });
  clearInterval(REST.h); REST.h = setInterval(restTick, 250); restPaint();
}
/* Ce qui vient après le repos : la prochaine série à cocher de l’exercice, sinon celle de l’exercice suivant. */
const restSet = x => (C.isWalkSet(x) ? walkText(x) : x.per && x.per.length ? (C.isVariable(x) ? t('Charge variable', 'Variable load') : C.num(x.per[0]) + ' kg × ' + x.per.length) : +x.kg ? C.num(x.kg) + ' kg × ' + C.num(x.reps, 0) : C.num(x.reps, 0) + ' ' + t('répétitions', 'reps'));
function restInfo() {
  const a = REST.draft, b0 = REST.block; if (!a || !b0) return null;
  const todo = b => b.sets.findIndex(x => x.todo), at = a.blocks.indexOf(b0);
  let b = b0, k = todo(b0);
  if (k < 0) { const nx = [...a.blocks.slice(at + 1), ...a.blocks.slice(0, Math.max(0, at))].find(z => todo(z) >= 0); if (nx) { b = nx; k = todo(nx); } }
  const other = b !== b0, n = b.sets.length, done = b.sets.filter(x => !x.todo).length, prev = C.previousFor(db, b.i, a), ps = prev ? prev.block.sets : [];
  const no = k < 0 ? n + 1 : k + 1, last = ps[Math.min(no, ps.length) - 1];
  return {
    head: other ? t('Reprise dans', 'Back in') : t('Série ', 'Set ') + no + t(' dans', ' in'), name: exName(b.i),
    next: k < 0 ? t('Série ', 'Set ') + no : restSet(b.sets[k]), done, n,
    count: done + ' ' + (done > 1 ? t('séries', 'sets') : t('série', 'set')) + t(' sur ', ' of ') + n,
    last: last ? restSet(last) : t('Aucune', 'None yet'),
    vol: C.num(a.blocks.reduce((v, z) => v + C.sumKg({ sets: z.sets.filter(x => !x.todo) }), 0), 0) + ' kg'
  };
}
const restTime = () => Math.max(0, Math.ceil((REST.end - Date.now()) / 1000));
const restLive = () => t('Séance en cours, ', 'Workout in progress, ') + Math.floor((Date.now() - REST.draft._live.start) / 60000) + ' min';
/* Deux présentations : plein écran (anneau) ou barre réduite. Le contenu est posé une fois, restTick ne change que les chiffres. */
function restPaint() {
  if (!REST.el) {
    REST.el = document.createElement('div'); document.body.appendChild(REST.el);
    REST.el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const k = b.dataset.r;
      if (k === 'skip') restEnd(true); else if (k === 'min' || k === 'max') restSize(k === 'max');
      else { REST.end += +k * 1000; REST.total = Math.max(REST.total + +k, 1); restTick(); }
    });
  }
  const less = t('Moins 15 secondes', 'Minus 15 seconds'), more = t('Plus 15 secondes', 'Plus 15 seconds'), el = REST.el;
  el.className = REST.full ? 'restfull' : 'restbar';
  if (!REST.full) {
    el.removeAttribute('aria-modal'); el.removeAttribute('tabindex'); el.blur(); el.setAttribute('role', 'group'); el.setAttribute('aria-label', t('Repos', 'Rest'));
    el.innerHTML = `<i></i><button data-r="max" class="rl" aria-label="${t('Agrandir le repos', 'Expand rest')}"><small>${t('Repos', 'Rest')}${REST.label ? ' · ' + REST.label : ''}</small><b data-t></b></button><button data-r="-15" aria-label="${less}">−15</button><button data-r="15" aria-label="${more}">+15</button><button data-r="skip" class="solid">${t('Passer', 'Skip')}</button>`;
  } else {
    const n = restInfo();
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', t('Repos', 'Rest'));
    el.innerHTML = `<div class="rf-in">
      <div class="rf-top"><button class="rf-glass rf-min" data-r="min" aria-label="${t('Réduire le repos', 'Minimise rest')}">${ic('down', 24)}</button>${REST.draft && REST.draft._live ? `<span class="rf-glass rf-live"><i></i><span data-live></span></span>` : ''}</div>
      <div class="rf-mid"><div class="rf-ring" role="timer">
        <svg viewBox="0 0 320 320" fill="none" aria-hidden="true"><defs><linearGradient id="rf-or" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbf0d3"/><stop offset="1" stop-color="#c49f5f"/></linearGradient></defs>
          <circle cx="160" cy="160" r="132" stroke="rgba(255,255,255,.22)" stroke-width="8" stroke-dasharray="1 ${(2 * Math.PI * 132 / 60 - 1).toFixed(4)}" transform="rotate(-90 160 160)"/>
          <circle cx="160" cy="160" r="152" stroke="rgba(255,255,255,.1)" stroke-width="8"/>
          <circle data-arc cx="160" cy="160" r="152" stroke="url(#rf-or)" stroke-width="8" stroke-linecap="round" transform="rotate(-90 160 160)"/><circle data-dot cx="160" cy="8" r="8" fill="#fff"/></svg>
        <span class="rf-h">${n ? n.head : t('Repos', 'Rest')}</span><b data-t></b><span class="rf-of" data-of></span></div></div>
      ${n ? `<div class="rf-glass rf-next"><div class="rf-what"><span class="rf-name">${n.name}</span><div class="rf-row"><strong>${n.next}</strong><small>${n.count}</small></div></div>
        <div class="rf-segs${n.n > 8 ? ' many' : ''}" aria-hidden="true">${Array.from({ length: n.n }, (_, q) => `<i class="${q < n.done ? 'on' : ''}"></i>`).join('')}</div></div>
      <div class="rf-pair"><div class="rf-glass"><small>${t('Dernière fois', 'Last time')}</small><strong>${n.last}</strong></div><div class="rf-glass"><small>${t('Volume soulevé', 'Volume lifted')}</small><strong>${n.vol}</strong></div></div>` : ''}
      <div class="rf-glass rf-foot"><button data-r="-15" aria-label="${less}">−15 s</button><button data-r="skip" class="solid">${t('Reprendre', 'Resume')}</button><button data-r="15" aria-label="${more}">+15 s</button></div></div>`;
  }
  inertness(); if (REST.full) { const under = topL(); if (under && under.el) under.el.inert = true; el.tabIndex = -1; el.focus({ preventScroll: true }); }
  restTick();
}
function restSize(full) { if (!REST.el || REST.full === full) return; REST.full = full; restPaint(); }
function restTick() {
  if (!REST.el) return;
  const left = (REST.end - Date.now()) / 1000, el = REST.el, put = (q, v) => { const n = el.querySelector(q); if (n && n.textContent !== v) n.textContent = v; };
  if (left <= 0) { restEnd(false); return; }
  /* Une question ou un autre écran s’ouvre dessous (retour, fermeture) : on laisse la place. */
  if (REST.full && (sheets.length || (REST.draft && REST.draft !== draft))) { restSize(false); return; }
  put('[data-t]', mmss(restTime()));
  if (!REST.full) { el.querySelector('i').style.setProperty('--p', Math.min(1, 1 - left / REST.total)); return; }
  const p = Math.min(1, left / REST.total);
  el.classList.toggle('long', restTime() >= 600);
  put('[data-of]', t('sur ', 'of ') + mmss(REST.total) + t(' de repos', ' rest'));
  if (REST.draft && REST.draft._live) put('[data-live]', restLive());
  el.querySelector('[data-arc]').setAttribute('stroke-dasharray', (RING * p).toFixed(2) + ' ' + RING.toFixed(2));
  el.querySelector('[data-dot]').setAttribute('transform', `rotate(${(360 * p).toFixed(2)} 160 160)`);
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && REST.el && REST.full) { e.preventDefault(); e.stopImmediatePropagation(); restSize(false); } }, true);
function restEnd(quiet) {
  clearInterval(REST.h); REST.h = 0; if (REST.el) { REST.el.remove(); REST.el = null; REST.draft = REST.block = null; inertness(); }
  if (quiet) return;
  try { navigator.vibrate && navigator.vibrate([180, 90, 180]); } catch (e) { }
  beep();
  const fl = document.createElement('div'); fl.className = 'restflash'; fl.innerHTML = `<b>${t('Repos terminé', 'Rest over')}</b><span>${t('À toi !', 'Your turn!')}</span>`;
  fl.addEventListener('click', () => fl.remove()); document.body.appendChild(fl); setTimeout(() => fl.remove(), 2600);
  toast(t('Repos terminé, à toi !', 'Rest over, your turn!'));
}

/* ---------- Supprimer une série d’un geste ---------- */
let swipe = null;
document.addEventListener('touchstart', e => { const tr = e.target.closest && e.target.closest('table.sets tr[id^="row-"]'); if (!tr || e.target.closest('input')) return; const p = e.touches[0]; swipe = { tr, x: p.clientX, y: p.clientY, dx: 0, lock: '' }; }, { passive: true });
document.addEventListener('touchmove', e => {
  if (!swipe) return; const p = e.touches[0], dx = p.clientX - swipe.x, dy = p.clientY - swipe.y;
  if (!swipe.lock) swipe.lock = Math.abs(dx) > Math.abs(dy) + 6 ? 'x' : Math.abs(dy) > 8 ? 'y' : '';
  if (swipe.lock !== 'x') return;
  swipe.dx = Math.min(0, dx); swipe.tr.style.transform = `translateX(${swipe.dx}px)`; swipe.tr.classList.toggle('swiping', swipe.dx < -70);
}, { passive: true });
document.addEventListener('touchend', () => {
  if (!swipe) return; const s = swipe; swipe = null;
  if (s.dx < -70) { const [, j, k] = s.tr.id.split('-').map(Number); delSetUndo(j, k); }
  else { s.tr.style.transform = ''; s.tr.classList.remove('swiping'); }
});
function delSetUndo(j, k) {
  if (!draft || !draft.blocks[j]) return;
  const removed = draft.blocks[j].sets.splice(k, 1)[0]; S.open = {}; repaint();
  undoToast(t('Série supprimée', 'Set deleted'), () => { if (draft && draft.blocks[j]) { draft.blocks[j].sets.splice(k, 0, removed); repaint(); } });
}
function undoToast(msg, undo) {
  $$('.toast').forEach(x => x.remove());
  const el = document.createElement('div'); el.className = 'toast undo'; el.setAttribute('role', 'status');
  el.innerHTML = `<span>${esc(msg)}</span><button>${t('Annuler', 'Undo')}</button>`;
  el.querySelector('button').onclick = () => { el.remove(); undo(); };
  document.body.appendChild(el); setTimeout(() => el.remove(), 4500);
}
const delSetBase = A_.delSet;
A_.delSet = x => { const [j, k] = String(x).split('.').map(Number); delSetUndo(j, k); };

/* ---------- Réorganiser les exercices ---------- */
A_.reorder = () => openSheet({ render: () => ({ title: t('Ordre des exercices', 'Exercise order'), body: `<ol class="reorder">${draft.blocks.map((b, j) => `<li>${thumbFor(b.i, 40)}<span>${exName(b.i)}</span><button data-a="mvBlock" data-x="${j}.-1" ${j ? '' : 'disabled'} aria-label="${t('Monter', 'Move up')}">${ic('up', 18)}</button><button data-a="mvBlock" data-x="${j}.1" ${j < draft.blocks.length - 1 ? '' : 'disabled'} aria-label="${t('Descendre', 'Move down')}">${ic('down', 18)}</button></li>`).join('')}</ol>`, foot: `<button class="btn primary" data-a="sheetX">${t('Terminé', 'Done')}</button>` }) });
A_.mvBlock = x => { const [j, d] = x.split('.').map(Number), arr = draft.blocks; if (!arr[j + d]) return; [arr[j], arr[j + d]] = [arr[j + d], arr[j]]; S.open = {}; dirty = true; paint(topL()); const sh = topSheet(); sh && paintSheet(sh); };

/* ---------- Séances : commencer maintenant (chrono) ou saisir après coup ---------- */
const workoutsBase = TABS.workouts;
TABS.workouts = () => workoutsBase().replace(/<button class="btn start mt" data-a="log" data-x="(\d)">[\s\S]*?<\/button>/, (m, s) => `<div class="startpair mt"><button class="btn start primary" data-a="liveStart" data-x="${s}">${ic('pulse')}<span>${t('Commencer une séance', 'Start a workout')}</span></button><button class="btn start" data-a="log" data-x="${s}">${ic('plus')}<span>${t('Saisir après coup', 'Log afterwards')}</span></button></div>`);

/* ---------- Mes photos d’exercice : réduites avant stockage ---------- */
pickImage = function (done) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = async () => { const f = inp.files[0]; if (!f) return; try { done(await compressImage(f, 480, .72)); } catch (e) { toast(t('Photo illisible.', 'Unreadable photo.')); } };
  inp.click();
};

/* Le premier affichage a lieu avant le chargement de ce fichier : on redessine une fois tout prêt. */
document.addEventListener('DOMContentLoaded', () => renderRoot());
