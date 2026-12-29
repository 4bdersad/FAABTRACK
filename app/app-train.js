/* FAABTRACK : séance en cours gardée sur le téléphone, grand pavé de saisie, records de charge, programme de la semaine.
   Chargé juste avant app-start.js : il complète des fonctions définies dans les fichiers précédents. */
'use strict';

/* ================= Séance en cours : gardée à chaque geste, reprise à la réouverture ================= */
const NOWKEY = 'faabtrack-4-encours', LONG_GAP = 3600000;
const KEEP = { mine: false, body: '', at: 0 };   /* mine : la copie gardée est celle de la saisie ouverte ici */
const keepDrop = () => { KEEP.mine = false; KEEP.body = ''; try { localStorage.removeItem(NOWKEY); } catch (e) { } };
function keepDraft(force) {
  if (!draft) { if (KEEP.mine) keepDrop(); return; }
  if (!draft._live && !dirty) return;
  const rest = REST.el && REST.draft === draft ? { end: REST.end, total: REST.total, label: REST.label, b: draft.blocks.indexOf(REST.block) } : null;
  const body = JSON.stringify({ draft, isPlan, rest, extra: Merge.extraKeys(db.extra), known: !!(isPlan ? findPlan(draft.id) : findItem(draft.id)) }), now = Date.now();
  if (body === KEEP.body && force !== true && now - KEEP.at < 30000) return;
  try { localStorage.setItem(NOWKEY, `{"at":${now},"z":${body}}`); KEEP.mine = true; KEEP.body = body; KEEP.at = now; } catch (e) { }
}
/* Copie laissée par une ouverture précédente. null si la saisie est ouverte ici, ou déjà enregistrée. */
function keptDraft() {
  if (KEEP.mine) { if (!draft) keepDrop(); return null; }
  try {
    const raw = localStorage.getItem(NOWKEY); if (!raw) return null;
    const { at, z } = JSON.parse(raw), a = z.draft;
    if (!a || !Array.isArray(a.blocks) || ![0, 1, 2].includes(a.s) || !z.known && (z.isPlan ? findPlan(a.id) : findItem(a.id))) { keepDrop(); return null; }
    return { at, ...z };
  } catch (e) { keepDrop(); return null; }
}
const keepSoon = () => setTimeout(keepDraft, 0);
for (const k of ['input', 'change', 'click', 'touchend']) document.addEventListener(k, keepSoon, { passive: true });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') keepDraft(true); });
addEventListener('pagehide', () => keepDraft(true));
setInterval(keepDraft, 1000);

A_.resumeDraft = () => {
  const p = keptDraft(); if (!p || draft) return;
  /* JSON écrit null à la place d’un nombre mal saisi : le champ redevient vide. */
  const a = JSON.parse(JSON.stringify(p.draft), (k, v) => (v === null ? '' : v)), gap = Date.now() - p.at;
  /* Un exercice créé à la main peut avoir changé de place après une synchronisation. */
  if (!a.s) { const now = Merge.extraKeys(db.extra); a.blocks = a.blocks.filter(b => { if (b.i < BASE.length) return true; const j = now.indexOf((p.extra || [])[b.i - BASE.length]); b.i = BASE.length + j; return j >= 0; }); }
  const away = a._live && gap > LONG_GAP; if (away) a._live.start += gap;
  isPlan = !!p.isPlan; draft = a; dirty = true; S.open = {}; S.segMode = a.s > 0 && a.blocks.length > 1; KEEP.mine = true; KEEP.body = '';
  push('editor', {}, true);
  if (p.rest && p.rest.end > Date.now() + 1000 && a.blocks[p.rest.b]) { restStart(p.rest.total, p.rest.label, a.blocks[p.rest.b]); REST.end = p.rest.end; restPaint(); }
  if (away) toast(t('Le temps où l’application était fermée n’est pas compté.', 'Time while the app was closed is not counted.'), 4200);
  keepDraft(true);
};
function dropKept() { const p = keptDraft(); if (p) (p.draft._new || []).forEach(id => Media.del(id).catch(() => {})); keepDrop(); }
A_.dropDraft = async () => {
  if (await ask(t('Abandonner cette séance ?', 'Discard this workout?'), t('Ce que tu avais saisi sera effacé.', 'What you entered will be erased.'), [[t('Garder', 'Keep'), ''], [t('Abandonner', 'Discard'), 'danger']]) !== 1) return;
  dropKept(); refresh();
};
const keptName = p => (p.isPlan ? t('Routine', 'Routine') + ' · ' : '') + sessionName(p.draft);
function resumeCard() {
  const p = keptDraft(); if (!p) return '';
  const a = p.draft, sets = a.s ? [] : a.blocks.flatMap(b => b.sets), done = sets.filter(x => !x.todo).length, from = new Date(a._live ? a._live.start : p.at), day = C.iso(0) === a.day;
  const when = (a._live ? t('Commencée', 'Started') : t('Saisie', 'Entered')) + (day ? '' : ' ' + esc(C.shortDate(a.day))) + t(' à ', ' at ') + from.toLocaleTimeString(C.L.en ? 'en-GB' : 'fr-FR', { hour: '2-digit', minute: '2-digit' });
  return `<section class="card resume" aria-label="${t('Séance en cours', 'Workout in progress')}"><span class="r-top"><i></i>${a._live ? t('Séance en cours', 'Workout in progress') : t('Saisie non terminée', 'Unfinished entry')}</span><b>${keptName(p)}</b><small>${when}${sets.length ? ' · ' + t(`${done} ${done > 1 ? 'séries validées' : 'série validée'} sur ${sets.length}`, `${done} of ${sets.length} sets done`) : ''}</small><div class="r-act"><button class="btn" data-a="dropDraft">${t('Abandonner', 'Discard')}</button><button class="btn primary" data-a="resumeDraft">${t('Reprendre', 'Resume')}</button></div></section>`;
}
/* Commencer autre chose alors qu’une séance attend : on demande d’abord. */
async function keptFirst(go) {
  const p = keptDraft(), r = await ask(t('Une séance est déjà en cours', 'A workout is already in progress'), `<b>${keptName(p)}</b><br>${t('Reprends-la, ou abandonne-la pour commencer autre chose.', 'Resume it, or discard it to start something else.')}`, [[t('Reprendre', 'Resume'), 'primary'], [t('Abandonner et continuer', 'Discard and continue'), 'danger'], [t('Annuler', 'Cancel'), '']]);
  if (r === 0) A_.resumeDraft(); else if (r === 1) { dropKept(); refresh(); go(); }
}
for (const k of ['liveStart', 'useRoutine', 'log', 'newRoutine', 'editSession', 'toRoutine', 'exStart']) { const f = A_[k]; A_[k] = (...x) => (!draft && keptDraft() ? keptFirst(() => f(...x)) : f(...x)); }
const startDraftNow = startDraft;
startDraft = function (...x) { return !draft && keptDraft() ? void keptFirst(() => startDraftNow(...x)) : startDraftNow(...x); };

/* ================= Grand pavé : poids et répétitions sans le petit clavier du téléphone ================= */
const PADKEY = 'faabtrack-4-pave';
const padOn = () => flagOf(PADKEY) !== '0' && matchMedia('(pointer: coarse)').matches && (!navigator.webdriver || !!window.FAAB_PAD);
function flagOf(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
const editorNoPad = SCREENS.editor;
SCREENS.editor = (p, L) => { const h = editorNoPad(p, L); return padOn() ? h.replace(/<input class="([^"]*)" data-f="([^"]+)" data-t="(num|int|mins)"/g, '<input readonly data-a="pad" class="$1" data-f="$2" data-t="$3"') : h; };
let PAD = null;
const padText = v => (v === '' || v == null || Number.isNaN(v) ? '' : String(v).replace('.', C.L.en ? '.' : ','));
const kgStep = i => (['dumbbell', 'kettlebells'].includes((cat[i] || [])[3]) ? 2 : 2.5);
const ONE = { minutes: [5, 600], rpe: [.5, 10], rir: [1, 20], hr: [1, 240], sec: [5, 36000], kmh: [.5, 25], inc: [1, 40], n: [1, 200], m: [50, 100000], rest: [15, 3600], gain: [10, 9000] };
A_.pad = (x, el) => {
  const f = el.dataset.f, m = f.match(/^blocks\.(\d+)\.sets\.(\d+)\.(kg|reps)$/); el.blur();
  if (m && draft.blocks[+m[1]].i !== C.WALK) return padSet(+m[1], +m[2], m[3] === 'reps' ? 1 : 0);
  const last = f.split('.').pop(), lab = el.closest('label'), name = lab && lab.querySelector('span') ? lab.querySelector('span').textContent : lab ? lab.firstChild.textContent : el.getAttribute('aria-label') || '', min = el.dataset.t === 'mins';
  const [step, max] = min ? [5, 600] : ONE[last] || [f.includes('.per.') || last === 'kg' ? 2.5 : 1, 9999];
  PAD = { cur: 0, fresh: true, one: f, title: esc(name), f: [{ name: '', v: el.value, step, max, int: el.dataset.t === 'int' }] }; padOpen();
};
function padSet(j, k, cur = 0, here) {
  const b = draft.blocks[j], x = b && b.sets[k]; if (!x) return;
  if (x.per && x.per.length) { if (here) padClose(); S.open = { [j + '.' + k]: true }; return paint(topL()); }
  const n = b.sets.slice(0, k + 1).filter(y => y.kind !== 1).length;
  PAD = { j, k, cur, fresh: true, title: `${exName(b.i)}<small>${x.kind === 1 ? t('Échauffement', 'Warm-up') : t('Série ', 'Set ') + n}</small>`, f: [{ name: 'kg', v: padText(x.kg), step: kgStep(b.i), max: 999 }, { name: t('répétitions', 'reps'), v: padText(x.reps), step: 1, max: 200, int: true }] };
  if (here) { paintSheet(topSheet()); padDraw(); const on = topSheet().el.querySelector('.pad-sets .on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' }); } else padOpen();
}
function padOpen() {
  const done = () => { PAD = null; if (draft && topL() && topL().type === 'editor') repaint(); };
  openSheet({
    calm: true, pad: true, cancel: done, done, render: () => {
      const P = PAD, two = P.f.length > 1, x = two && draft.blocks[P.j].sets[P.k], prev = two && !isPlan && C.previousFor(db, draft.blocks[P.j].i, draft), ps = prev && prev.block.sets[Math.min(P.k, prev.block.sets.length - 1)], todo = x && x.todo && !isPlan, more = two && P.k + 1 < draft.blocks[P.j].sets.length;
      const box = (f, q) => `<div class="pad-f" data-q="${q}"><button class="pad-v" data-a="padSel" data-x="${q}" aria-label="${f.name}"><b></b>${f.name ? `<small>${f.name}</small>` : ''}</button><div><button data-a="padStep" data-x="${q}.-1" aria-label="${t('Moins', 'Minus')} ${C.num(f.step)} ${f.name}">−</button><button data-a="padStep" data-x="${q}.1" aria-label="${t('Plus', 'Plus')} ${C.num(f.step)} ${f.name}">+</button></div></div>`;
      return {
        title: P.title, body: `${two ? `${padTabs()}<div class="pad-top">${ps && !C.isWalkSet(ps) ? `<button class="pad-prev" data-a="padPrev">${ic('clock', 16)}${t('Dernière fois', 'Last time')} <b>${esc(shortSet(ps))}</b></button>` : '<span></span>'}<button class="pad-opt" data-a="padMore">${ic('more', 20)}${t('Options', 'Options')}</button></div>` : ''}<div class="pad-fs${two ? ' two' : ''}">${P.f.map(box).join('')}</div>
          <div class="pad-keys">${['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '<'].map(c => `<button data-a="padKey" data-x="${c === '<' ? 'del' : c}"${c === ',' ? ' class="pad-dot"' : ''} aria-label="${c === '<' ? t('Effacer', 'Delete') : c === ',' ? t('Virgule', 'Decimal point') : c}">${c === '<' ? ic('back', 24) : c === ',' && C.L.en ? '.' : c}</button>`).join('')}</div>`,
        footClass: !todo && more ? '' : 'stack', foot: todo ? `<button class="btn primary" data-a="padOk">${ic('check', 22)}${t('Valider la série', 'Confirm set')}</button>` : `${more ? `<button class="btn" data-a="padNext">${t('Série suivante', 'Next set')}</button>` : ''}<button class="btn primary" data-a="padDone">${t('Terminé', 'Done')}</button>`
      };
    }
  });
  padDraw();
}
function padDraw() {
  const sh = topSheet(); if (!PAD || !sh || !sh.spec.pad) return; sh.el.classList.add('padsheet');
  PAD.f.forEach((f, q) => { const e = sh.el.querySelector(`.pad-f[data-q="${q}"]`); e.classList.toggle('on', q === PAD.cur); e.classList.toggle('fresh', q === PAD.cur && PAD.fresh); const b = e.querySelector('b'); b.textContent = f.v === '' ? '—' : f.v; b.classList.toggle('long', f.v.length > 4); });
  sh.el.querySelector('.pad-dot').disabled = !!PAD.f[PAD.cur].int;
}
/* Toutes les séries de l’exercice en haut du pavé : on passe de l’une à l’autre, ou on en ajoute une, sans le fermer. */
function padTabs() {
  let warm = 0; const { j, k } = PAD;
  return `<div class="pad-sets" role="group" aria-label="${t('Séries', 'Sets')}">${draft.blocks[j].sets.map((x, q) => { if (x.kind === 1) warm++; const m = x.kind === 1 ? (C.L.en ? C.SET_MARK_EN : C.SET_MARK)[1] : q + 1 - warm; return `<button data-a="padTab" data-x="${q}" class="${q === k ? 'on' : ''}" aria-pressed="${q === k}" aria-label="${t('Série', 'Set')} ${q + 1}">${m}${!x.todo && !isPlan ? ic('check', 14) : ''}</button>`; }).join('')}<button data-a="padAdd" aria-label="${t('Ajouter une série', 'Add set')}">${ic('plus', 20)}</button></div>`;
}
A_.padTab = q => padSet(PAD.j, +q, 0, true);
A_.padAdd = () => { const { j } = PAD; A_.addSet(String(j)); padSet(j, draft.blocks[j].sets.length - 1, 0, true); };
/* Séries suivantes du même genre : celles qui restent à valider, sinon toutes. */
const padRest = (j, k) => { const l = draft.blocks[j].sets, w = l[k].kind === 1, n = l.slice(k + 1).filter(x => (x.kind === 1) === w), todo = n.filter(x => x.todo); return todo.length ? todo : n; };
A_.padMore = () => {
  const { j, k } = PAD, l = draft.blocks[j].sets, x = l[k], rest = padRest(j, k), again = () => { if (PAD && PAD.j === j && l[PAD.k]) padSet(j, PAD.k, PAD.cur, true); else if (!PAD) repaint(); };
  menu(PAD.title.replace(/<small>/, ' · ').replace('</small>', ''), [
    ...(rest.length ? [[t(`Copier sur ${rest.length > 1 ? `les ${rest.length} séries suivantes` : 'la série suivante'}`, `Copy to the next ${rest.length > 1 ? rest.length + ' sets' : 'set'}`), 'copy', () => {
      const was = rest.map(y => [y.kg, y.reps, y.per]); rest.forEach(y => { y.kg = x.kg; y.reps = x.reps; y.per = []; }); dirty = true; again();
      undoToast(t('Séries suivantes remplies', 'Next sets filled'), () => { rest.forEach((y, q) => { [y.kg, y.reps, y.per] = was[q]; }); dirty = true; again(); });
    }]] : []),
    [x.kind === 1 ? t('En faire une série de travail', 'Make it a working set') : t('En faire un échauffement', 'Make it a warm-up'), 'pulse', () => { x.kind = x.kind === 1 ? 0 : 1; dirty = true; again(); }],
    ...(x.todo || isPlan ? [] : [[t('Remettre à valider', 'Mark as not done'), 'back', () => { x.todo = true; dirty = true; again(); }]]),
    [t('Supprimer la série', 'Delete set'), 'trash', () => { if (l.length > 1) { const to = Math.min(k, l.length - 2); PAD.k = to; delSetUndo(j, k); padSet(j, to, 0, true); } else { padClose(); delSetUndo(j, k); } }, 'danger']]);
};
/* Chaque touche est enregistrée tout de suite : fermer le pavé ne perd rien. */
function padWrite() {
  const P = PAD, q = P.cur, f = P.f[q]; dirty = true;
  if (!P.one) { const x = draft.blocks[P.j].sets[P.k], v = C.parseNum(f.v.replace(/[,.]$/, '')); x[q ? 'reps' : 'kg'] = v; const el = $(`[data-f="blocks.${P.j}.sets.${P.k}.${q ? 'reps' : 'kg'}"]`, topL().el); if (el) el.value = padText(v); updateTotals(); }
  else {
    const el = $(`[data-f="${P.one}"]`, topL().el), m = P.one.match(/^blocks\.(\d+)\.sets\.(\d+)\./), x = m && draft.blocks[+m[1]].sets[+m[2]], was = x && x.todo; if (!el) return;
    el.value = f.v.replace(/[,.]$/, ''); el.dispatchEvent(new Event('input', { bubbles: true })); if (was) x.todo = true;
  }
  padDraw();
}
A_.padSel = q => { PAD.cur = +q; PAD.fresh = true; padDraw(); };
A_.padKey = c => {
  const f = PAD.f[PAD.cur]; let v = PAD.fresh ? '' : f.v; const sep = C.L.en ? '.' : ',';
  if (c === 'del') v = PAD.fresh ? '' : v.slice(0, -1);
  else if (c === ',') { if (f.int || /[,.:]/.test(v)) return; v = (v || '0') + sep; }
  else { v = v === '0' ? c : v + c; if (/[,.]\d{3}/.test(v) || C.parseNum(v) > f.max) return PAD.fresh = false, padDraw(); }
  f.v = v; PAD.fresh = false; padWrite();
};
A_.padStep = x => {
  const [q, d] = x.split('.').map(Number), f = PAD.f[q], v = f.v.includes(':') ? Math.round(C.parseClock(f.v) / 60) : C.parseNum(f.v) || 0;
  PAD.cur = q; PAD.fresh = true; f.v = padText(C.round(Math.min(f.max, Math.max(0, v + d * f.step)))); padWrite();
};
A_.padPrev = () => {
  const P = PAD, b = draft.blocks[P.j], prev = C.previousFor(db, b.i, draft), s = prev.block.sets[Math.min(P.k, prev.block.sets.length - 1)], per = s.per && s.per.length;
  P.f[0].v = padText(per ? C.heaviest(s) : s.kg); P.f[1].v = padText(per || s.reps); const c = P.cur; P.fresh = true; [0, 1].forEach(q => { P.cur = q; padWrite(); }); P.cur = c; padDraw();
};
const padClose = () => { const sh = topSheet(); closeSheet(false); sh.spec.done(); };
A_.padDone = padClose;
A_.padNext = () => padSet(PAD.j, PAD.k + 1, 0, true);
A_.padOk = () => {
  const { j, k } = PAD, x = draft.blocks[j].sets[k];
  if (!+x.reps && !+x.sec) { PAD.cur = 1; PAD.fresh = true; padDraw(); return toast(t('Indique le nombre de répétitions.', 'Enter the number of reps.')); }
  padClose(); A_.okSet(j + '.' + k);
  const next = draft.blocks[j].sets.findIndex((y, q) => q > k && y.todo); if (!draft._live && next >= 0) padSet(j, next);
};
const settingsNoPad = SCREENS.settings;
SCREENS.settings = (p, L) => settingsNoPad(p, L).replace('<p class="note mt">FAABTRACK ', `<h2 class="sec">${t('Saisie', 'Data entry')}</h2><div class="grouped"><div class="row" style="grid-template-columns:minmax(0,1fr) auto"><span><span class="t" style="display:block">${t('Grand pavé de chiffres', 'Large number pad')}</span><span class="s" style="display:block">${t('À la place du clavier du téléphone pendant une séance', 'Instead of the phone keyboard during a workout')}</span></span><label class="switch"><input type="checkbox" data-in="padSwitch" ${flagOf(PADKEY) !== '0' ? 'checked' : ''} aria-label="${t('Grand pavé de chiffres', 'Large number pad')}"><i></i></label></div></div><p class="note mt">FAABTRACK `);
A_.padSwitch = () => {};
A_.padSwitchChange = (v, el) => { try { localStorage.setItem(PADKEY, el.checked ? '1' : '0'); } catch (e) { } refresh(); };

/* ================= Records de charge ================= */
const recordText = r => `${C.num(r.kg)} kg <small>+${C.num(C.round(r.kg - r.was))} kg</small>`;
const recordList = a => { const l = C.sessionRecords(db, a); return l.length ? `<div class="records" role="status"><span>${ic('trophy', 20)}${l.length > 1 ? t(`${l.length} records de poids battus`, `${l.length} weight records broken`) : t('Record de poids battu', 'Weight record broken')}</span>${l.map(r => `<p><span>${exName(r.i)}</span><b>${recordText(r)}</b></p>`).join('')}</div>` : ''; };
/* Sous l’exercice : le record battu pendant cette séance, sinon le record à battre. */
function recordLine(b) {
  if (isPlan) return '';
  const past = Math.max(0, ...db.items.filter(a => a.id !== draft.id && a.day <= draft.day && !a.s).map(a => C.topKg(a.blocks.filter(y => y.i === b.i).flatMap(y => y.sets)))); if (!past) return '';
  const now = C.topKg(draft.blocks.filter(y => y.i === b.i).flatMap(y => y.sets));
  return now > past ? `<p class="recline on">${ic('trophy', 16)}${t('Nouveau record : ', 'New record: ')}<b>${C.num(now)} kg</b></p>` : `<p class="recline">${ic('trophy', 16)}${t('Record à battre : ', 'Record to beat: ')}${C.num(past)} kg</p>`;
}
function recordFlash(r) {
  $$('.recflash').forEach(x => x.remove());
  const el = document.createElement('div'); el.className = 'recflash'; el.setAttribute('role', 'status');
  el.innerHTML = `${ic('trophy', 34)}<div><b>${t('Nouveau record !', 'New record!')}</b><span>${exName(r.i)}</span></div><strong>${recordText(r)}</strong>`;
  el.addEventListener('click', () => el.remove()); document.body.append(el); setTimeout(() => el.remove(), 6000);
  try { navigator.vibrate && navigator.vibrate([40, 60, 40, 60, 120]); } catch (e) { }
}
const okSetNoRecord = A_.okSet; let okAt = 0;
A_.okSet = x => {
  const s = setOf(x), was = !!(s && s.todo), i = draft.blocks[parseKey(x)[0]].i;
  /* Toucher ✓ une deuxième fois remet la série à valider (pas lors d’un double appui). */
  if (s && !was && !isPlan) { if (Date.now() - okAt > 700) { s.todo = true; repaint(); } return; }
  okAt = Date.now(); okSetNoRecord(x);
  if (was && !s.todo && !isPlan) { const r = C.setRecord(db, draft, i, s); if (r) recordFlash(r); }
};

/* Pendant une séance, seul ✓ valide une série : la dupliquer ou changer son type ne la compte pas comme faite. */
for (const k of ['setKind', 'usePrev', 'perRep', 'dupSet']) {
  const f = A_[k]; A_[k] = async x => {
    const [j, q] = parseKey(x), l = draft.blocks[j].sets, s = l[q], was = s.todo, n = l.length; await f(x);
    if (!draft || !draft._live) return;
    if (k === 'dupSet') { if (l.length > n) l[q + 1].todo = true; } else if (was) s.todo = true; else return;
    paint(topL());
  };
}

/* ================= Programme de la semaine ================= */
const DAYS = () => C.t(['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'], ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']);
const dayIn = d => C.t(['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'], DAYS())[d];
const programNow = () => C.weekProgram(db, C.weekStart(C.iso(0)), C.iso(0));
const programSet = () => { const W = db.profile.week || {}; return [0, 1, 2, 3, 4, 5, 6].some(d => Array.isArray(W[d]) && W[d].length); };
const programName = x => (x.plan ? sessionName(x.plan) : x.s && x.e.k != null ? C.KINDS(x.s)[x.e.k] : C.SPORTS()[x.s]);
/* À faire maintenant : la séance du jour, sinon la plus ancienne à rattraper. */
const programNext = () => { const l = programNow(); return l.find(x => x.state === 'today') || l.find(x => x.state === 'late') || null; };
const stateText = x => ({ done: x.item && x.item.day !== x.day ? t('Faite ', 'Done ') + dayIn((C.parseDay(x.item.day).getDay() + 6) % 7) : t('Faite', 'Done'), late: t('À rattraper', 'To catch up'), today: t('Aujourd’hui', 'Today'), next: t('Prévue', 'Planned'), skip: t('Pas cette semaine', 'Not this week') })[x.state];
const goBtn = x => `<button class="pill${x.state === 'today' ? ' solid' : ''}" data-a="programGo" data-x="${esc(x.e.id)}">${x.s ? t('Noter', 'Log') : t('Commencer', 'Start')}</button>`;
const progLine = (x, day) => `<div class="pg-line ${x.state}"><span class="ico">${ic(x.state === 'done' ? 'check' : sportIcon(x.s), 20)}</span><button data-a="programItem" data-x="${esc(x.e.id)}"><b>${programName(x)}</b><small>${stateText(x)}${day && x.state !== 'today' ? ' · ' + dayIn(x.d) : ''}</small></button>${x.state === 'today' || x.state === 'late' ? goBtn(x) : ''}</div>`;
const programRow = () => `<div class="grouped mt"><button class="row tap" data-a="open" data-x="program"><span class="ico">${ic('calendar', 20)}</span><span><span class="t" style="display:block">${t('Programme de la semaine', 'Weekly schedule')}</span><span class="s" style="display:block">${programSet() ? (l => t(`${l.filter(x => x.state === 'done').length} sur ${l.length} faites`, `${l.filter(x => x.state === 'done').length} of ${l.length} done`))(programNow()) : t('Choisis quoi faire chaque jour', 'Choose what to do each day')}</span></span>${ic('right', 18, 'chev')}</button></div>`;
function programCard() {
  if (!programSet()) return programRow();
  const l = programNow(), now = (C.parseDay(C.iso(0)).getDay() + 6) % 7, today = l.filter(x => x.d === now), late = l.filter(x => x.state === 'late'), next = l.find(x => x.state === 'next'), done = l.filter(x => x.state === 'done').length;
  const dot = d => { const e = l.filter(x => x.d === d), c = !e.length ? 'off' : e.every(x => x.state === 'done') ? 'done' : e.some(x => x.state === 'late') ? 'late' : ''; return `<span class="${c}${d === now ? ' now' : ''}"><i>${c === 'done' ? ic('check', 14) : ''}</i>${DAYS()[d][0]}</span>`; };
  return `<section class="card program"><button class="pg-head" data-a="open" data-x="program"><b>${t('Programme de la semaine', 'Weekly schedule')}</b><small>${done} / ${l.length}</small>${ic('right', 18, 'faint')}</button><div class="pg-dots" aria-hidden="true">${[0, 1, 2, 3, 4, 5, 6].map(dot).join('')}</div>
    ${today.map(x => progLine(x)).join('') || `<p class="note">${t('Rien de prévu aujourd’hui.', 'Nothing planned today.')}${next ? ' ' + t('Prochaine séance : ', 'Next workout: ') + programName(next) + ', ' + dayIn(next.d) + '.' : ''}</p>`}${late.map(x => progLine(x, true)).join('')}</section>`;
}
SCREENS.program = () => {
  const l = programNow(), ws = C.weekStart(C.iso(0)), today = C.iso(0), done = l.filter(x => x.state === 'done').length;
  return navBar(backBtn(), t('Mon programme', 'My schedule'), '', true) + `<main class="page">
    ${l.length ? hero(t('Séances faites cette semaine', 'Workouts done this week'), done, t('sur ', 'of ') + l.length, l.length <= 10 ? [l.length, k => k < done] : null) : `<p class="lead mt">${t('Choisis quoi faire chaque jour. L’Accueil te le rappelle, et ce qui n’est pas fait reste à rattraper jusqu’à dimanche.', 'Choose what to do each day. Home reminds you, and anything not done stays on the list until Sunday.')}</p>${db.plans.length ? `<button class="btn primary mt" data-a="programFill">${ic('sparkle', 20)}${t('Répartir mes routines', 'Spread my routines')}</button>` : `<button class="btn mt" data-a="newRoutine" data-x="0">${ic('clipboard', 20)}${t('Créer d’abord une routine', 'Create a routine first')}</button>`}`}
    <div class="pg-days mt">${DAYS().map((n, d) => { const day = C.addDays(ws, d), e = l.filter(x => x.d === d); return `<section class="card pg-day${day === today ? ' now' : ''}"><header><b>${n}</b><small>${day === today ? t('Aujourd’hui', 'Today') : esc(C.shortDate(day))}</small><button class="pill icon" data-a="programAdd" data-x="${d}" aria-label="${t('Ajouter une séance', 'Add a workout')} · ${n}">${ic('plus', 20)}</button></header>${e.map(x => progLine(x)).join('') || `<p class="note">${t('Repos', 'Rest')}</p>`}</section>`; }).join('')}</div>
    <p class="note mt">${t('Le programme se répète chaque semaine. Une séance se coche toute seule quand elle est enregistrée, même un autre jour.', 'The schedule repeats every week. A workout ticks itself once saved, even on another day.')}</p></main>`;
};
function programSave(d, list) {
  const W = { ...(db.profile.week || {}) }; if (!programSet()) W.since = C.iso(0);
  W[d] = list; db.profile.week = W; if (!persist()) return false; refresh(); return true;
}
const dayList = d => ((db.profile.week || {})[d] || []).slice();
const programPut = (d, e) => programSave(d, [...dayList(d), { id: C.uid(), ...e }]);
A_.programAdd = d => {
  d = +d; const kinds = s => () => menu(C.SPORTS()[s], [[t('Sans précision', 'Any type'), sportIcon(s), () => programPut(d, { s })], ...C.KINDS(s).map((k, j) => [k, sportIcon(s), () => programPut(d, { s, k: j })])]);
  menu(DAYS()[d], [...db.plans.map(a => [sessionName(a), sportIcon(a.s), () => programPut(d, { p: a.id })]), [t('Créer une routine pour ce jour', 'Create a routine for this day'), 'plus', () => { A_.newRoutine('0'); if (draft && isPlan) draft._day = d; }], [t('Musculation libre', 'Free strength workout'), 'workout', () => programPut(d, { s: 0 })], [C.SPORTS()[1], 'run', kinds(1)], [C.SPORTS()[2], 'swim', kinds(2)]]);
};
/* Un jour sur deux tant que c’est possible : 3 routines donnent lundi, mercredi, vendredi. */
A_.programFill = () => {
  const l = db.plans.slice(0, 7), at = [[], [0], [0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5], [0, 1, 2, 3, 4, 5, 6]][l.length], W = { since: C.iso(0) };
  l.forEach((a, k) => { W[at[k]] = [{ id: C.uid(), p: a.id }]; }); const was = db.profile.week; db.profile.week = W; if (!persist()) return; refresh();
  toast(t('Programme créé', 'Schedule created'), 6000, [t('Annuler', 'Undo'), () => { if (was) db.profile.week = was; else delete db.profile.week; persist(); refresh(); }]);
};
const programFind = id => programNow().find(x => x.e.id === id);
A_.programGo = id => {
  const x = programFind(id); if (!x) return;
  if (x.plan) return A_.useRoutine(x.plan.id);
  if (!x.s) return A_.liveStart(0);
  const go = () => { A_.log(x.s); if (draft && x.e.k != null) { draft.kind = x.e.k; paint(topL()); } }; if (!draft && keptDraft()) keptFirst(go); else go();
};
A_.programItem = id => {
  const x = programFind(id); if (!x) return; const drop = () => dayList(x.d).filter(e => e.id !== id), ws = C.weekStart(C.iso(0));
  const move = () => menu(t('Déplacer vers', 'Move to'), DAYS().map((n, d) => [n, 'calendar', () => { if (d === x.d) return; const W = { ...db.profile.week, [x.d]: drop() }; W[d] = [...(W[d] || []), x.e]; db.profile.week = W; if (persist()) refresh(); }, '', d === x.d]));
  menu(programName(x) + ' · ' + dayIn(x.d), [
    ...(x.item ? [[t('Voir la séance', 'View workout'), 'info', () => A_.session(x.item.id)]] : x.state === 'skip' ? [] : [[x.s ? t('Noter la séance', 'Log workout') : t('Commencer la séance', 'Start workout'), 'pulse', () => A_.programGo(id)]]),
    ...(x.state === 'late' ? [[t('Ne pas la faire cette semaine', 'Skip it this week'), 'close', () => { const W = db.profile.week; db.profile.week = { ...W, skip: [...(W.skip || []).filter(k => k.startsWith(ws)), ws + '/' + id] }; if (persist()) refresh(); }]] : []),
    [t('Changer de jour', 'Change day'), 'calendar', move], [t('Retirer du programme', 'Remove from schedule'), 'trash', () => programSave(x.d, drop()), 'danger']]);
};

/* Routine créée depuis un jour du programme : une fois enregistrée, elle s’ajoute à ce jour. */
const saveDraftNoDay = saveDraft;
saveDraft = async function () {
  const a = draft, d = a ? a._day : null; if (a) delete a._day;
  await saveDraftNoDay.apply(this, arguments); if (d == null) return;
  if (draft === a) a._day = d; else if (findPlan(a.id)) programPut(d, { p: a.id });
};
A_.saveDraft = () => saveDraft();

/* ---------- Demande du programme : sur l’Accueil, quand rien n’est en cours. Deux fois au plus, à trois jours d’écart. ---------- */
const ASKKEY = 'faabtrack-4-programme', ASK_GAP = 3 * 864e5;
function programAskDue() {
  if (navigator.webdriver && !window.FAAB_ASK || programSet()) return false;
  const [n, at] = (flagOf(ASKKEY) || '0:0').split(':').map(Number); if (n >= 2 || n && Date.now() - at < ASK_GAP) return false;
  return S.tab === 'home' && document.visibilityState === 'visible' && quiet() && !keptDraft() && !$('.intro') && !$('.toast') && !(me() && (CLOUD.busy || CLOUD.state === 'off'));
}
function programAsk() {
  const n = +(flagOf(ASKKEY) || '0').split(':')[0]; try { localStorage.setItem(ASKKEY, n + 1 + ':' + Date.now()); } catch (e) { return; }
  openSheet({ calm: true, render: () => ({
    title: t('Ton programme de la semaine', 'Your weekly schedule'),
    body: `<p class="lead">${t('Quelles séances fais-tu, et quels jours ?', 'Which workouts do you do, and on which days?')}</p><p class="note mt">${t('Entre ton programme une seule fois. Il se répète chaque semaine et l’Accueil te dit quoi faire chaque jour. Tu peux le changer quand tu veux.', 'Enter your schedule once. It repeats every week and Home tells you what to do each day. You can change it any time.')}</p>`,
    foot: `<button class="btn" data-a="sheetX">${t('Plus tard', 'Later')}</button><button class="btn primary" data-a="programEnter">${t('Entrer mon programme', 'Enter my schedule')}</button>` }) });
}
A_.programEnter = () => { closeSheet(false); push('program'); };
setInterval(() => { if (programAskDue()) programAsk(); }, 2000);
