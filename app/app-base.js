/* FAABTRACK : état, persistance, navigation par couches, panneaux et outils de rendu. */
'use strict';
const C = window.Core, A = window.Art, BASE = window.STINT_BASE, t = C.t, ic = A.ic;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));

let db = C.empty(), storageOK = true, cat = [], draft = null, isPlan = false, dirty = false;
const S = {
  tab: 'home', sport: 0,
  pick: { q: '', muscles: [], gear: [], sel: [] },
  prof: { metric: 'duration', weeks: 13, shown: 15 },
  ex: { tab: 0, metric: 'heaviest', days: 90 },
  stats: { days: 28 }, cal: null, rec: { day: null },
  cycle: false, impact: 0, open: {}, segMode: false
};
const A_ = {}; // actions

/* ---------- Persistance ---------- */
/* savedJSON : dernier texte écrit ou lu par cet onglet. S’il diffère du stockage, un autre onglet a écrit : on fusionne au lieu d’écraser. */
let savedJSON = '', fromV3 = 0;
const stamps = new Map();
const readLog = raw => { try { const z = JSON.parse(raw); return C.valid(z, BASE.length) ? C.normalize(z) : null; } catch (e) { return null; } };
/* Journal de l’ancienne version (V3), s’il existe à cette adresse. Lecture seule : l’application n’écrit jamais sous ses clés. */
const v3Snapshot = () => { try { const raw = localStorage.getItem(C.V3KEY); return raw ? readLog(raw) : null; } catch (e) { return null; } };
function load() {
  try {
    const raw = localStorage.getItem(C.KEY);
    if (raw) {
      const z = readLog(raw);
      if (z) { db = z; savedJSON = raw; }
      else { localStorage.setItem(C.KEY + '-illisible-' + Date.now(), raw); db = C.empty(); }
    } else if (!localStorage.getItem('faabtrack-4-vide')) {   /* drapeau posé quand la personne a effacé ce téléphone : ne pas recopier l’ancien journal */
      const old = v3Snapshot();
      if (old && (old.items.length || old.plans.length || Object.keys(old.days).length)) { db = old; fromV3 = old.items.length || 1; savedJSON = JSON.stringify(db); localStorage.setItem(C.KEY, savedJSON); }
    }
    const lang = localStorage.getItem(C.LANGKEY) ?? localStorage.getItem(C.V3LANGKEY);
    C.L.en = lang === 'en';
  } catch (e) { storageOK = false; db = C.empty(); }
  cat = BASE.concat(db.extra); Merge.stamp(stamps, db, 0);
}
/* Remplace le journal en mémoire. Une fusion peut changer la position des exercices ajoutés : la saisie en cours suit. */
function adopt(z) {
  if (draft && draft.s === 0) { const was = Merge.extraKeys(db.extra), now = Merge.extraKeys(z.extra); draft.blocks.forEach(b => { const j = b.i >= BASE.length ? now.indexOf(was[b.i - BASE.length]) : -1; if (j >= 0) b.i = BASE.length + j; }); }
  db = z; cat = BASE.concat(db.extra); hay = null;
}
/* Intègre ce qu’un autre onglet a enregistré depuis notre dernière lecture. */
function absorb(raw) {
  if (!raw || raw === savedJSON) return false;
  const z = readLog(raw), base = savedJSON ? readLog(savedJSON) : null; savedJSON = raw; if (!z) return false;
  const m = Merge.merge(base, db, z, BASE.length); if (!C.valid(m.db, BASE.length)) return false;
  adopt(m.db); return m.changedLocal;
}
window.addEventListener('storage', e => { if (e.key === C.KEY && e.newValue && absorb(e.newValue) && !draft) refresh(); });
function persist() {
  try {
    absorb(localStorage.getItem(C.KEY)); cat = BASE.concat(db.extra); Merge.stamp(stamps, db, Date.now());
    const raw = JSON.stringify(db); localStorage.setItem(C.KEY, raw); savedJSON = raw; storageOK = true; return true;
  } catch (e) {
    storageOK = false; if (window.Copies) Copies.save('plein', db).catch(() => {});
    toast(t('Stockage du téléphone plein. Une copie de sécurité a été gardée : exporte tes données, puis libère de la place.', 'Phone storage is full. A safety copy was kept: export your data, then free some space.'), 6000); return false;
  }
}

/* ---------- Petits utilitaires d’affichage ---------- */
const exLabel = i => (i === C.WALK ? t('Marche inclinée (tapis)', 'Incline treadmill walk') : cat[i] ? cat[i][0] : '?');
const exName = i => esc(exLabel(i));
const exGroup = i => (cat[i] ? C.group(cat[i][1][0] || 'other') : '');
const sportIcon = s => ['workout', 'run', 'swim'][s];
const findItem = id => db.items.find(a => a.id === id);
const findPlan = id => db.plans.find(a => a.id === id);
const sessionName = a => esc(a.name || (a.s ? C.KINDS(a.s)[a.kind] : a.prep ? t('Préparation physique', 'Conditioning') : t('Séance de musculation', 'Strength workout')));
const sportName = a => (a.s === 0 && a.prep ? t('Préparation physique', 'Conditioning') : C.SPORTS()[a.s]);
const fmtVol = a => (a.s === 0 ? C.num(C.round(C.volume(a)), 0) + ' kg' : a.s === 1 ? C.num(C.volume(a), 2) + ' km' : C.num(C.volume(a), 0) + ' m');
const fmtDur = C.dur;
const paceLabel = a => (C.volume(a) ? C.pace(C.paceSec(a)) + (a.s === 1 ? ' /km' : ' /100 m') : '—');
/* Marche inclinée : durée · vitesse · pente, puis lest et fréquence cardiaque s’ils sont notés. */
const walkMin = s => (s % 60 ? C.clock(s) : C.num(s / 60, 0) + ' min');
const walkText = x => [walkMin(+x.sec || 0), +x.kmh ? C.num(x.kmh, 1) + ' km/h' : '', x.inc !== '' && x.inc != null ? C.num(x.inc, 1) + ' %' : ''].filter(Boolean).join(' · ');
const walkFacts = w => [w.km ? C.num(w.km, 2) + ' km' : '', w.up ? C.num(w.up, 0) + ' m D+' : '', w.kcal ? '≈ ' + C.num(w.kcal, 0) + ' kcal' : ''].filter(Boolean).join(' · ');
const setLabel = x => (C.isWalkSet(x) ? walkText(x) + (+x.kg ? ' · ' + t('lest', 'vest') + ' ' + C.num(x.kg) + ' kg' : '') + (x.hr ? ' · ' + x.hr + ' bpm' : '') : liftLabel(x));
const liftLabel = x => (x.per && x.per.length ? (C.isVariable(x) ? t('Variable', 'Variable') + ' · ' + C.num(C.setKg(x)) + ' kg' : x.per.length + ' × ' + C.num(x.per[0]) + ' kg') : C.num(x.reps, 0) + ' × ' + C.num(x.kg) + ' kg') + (x.sec ? ' · ' + x.sec + ' s' : '');
const shortSet = x => (C.isWalkSet(x) ? walkText(x) : x.per && x.per.length ? (C.isVariable(x) ? t('Var.', 'Var.') : C.num(x.per[0]) + ' × ' + x.per.length) : C.num(x.kg) + ' × ' + C.num(x.reps, 0));
const navBar = (left, title, right, ruled) => `<div class="nav${ruled ? ' ruled' : ''}">${left || '<span></span>'}<div class="title">${title}</div>${right || '<span></span>'}</div>`;
const backBtn = () => `<button class="pill icon" data-a="back" aria-label="${t('Retour', 'Back')}">${ic('back')}</button>`;
const cancelBtn = (label) => `<button class="pill" data-a="back">${label || t('Annuler', 'Cancel')}</button>`;
const chip = (label, on, a, x) => `<button class="chip" data-a="${a}" data-x="${esc(x)}" aria-pressed="${!!on}"><span>${label}</span></button>`;
const seg = (opts, cur, a) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button data-a="${a}" data-x="${esc(v)}" aria-pressed="${String(v) === String(cur)}">${l}</button>`).join('')}</div>`;
const field = (label, inner) => `<label class="field"><span>${label}</span>${inner}</label>`;
const emptyState = (icon, title, text, btn) => `<div class="empty">${ic(icon, 34)}<b>${title}</b><span>${text || ''}</span>${btn || ''}</div>`;
/* Vignettes : une planche de symboles par muscle, réutilisée par les 897 lignes du catalogue. */
function buildSprite() {
  const box = document.createElement('div'); box.hidden = true;
  box.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg">${Object.keys(C.GROUPS).filter(m => m !== 'other').map(m => `<symbol id="tm-${m.replace(' ', '-')}" viewBox="${A.viewBox(m)}">${A.figure(A.BACK_SET.has(m) ? 'back' : 'front', [m], [])}</symbol>`).join('')}</svg>`;
  document.body.prepend(box);
  const g = document.createElement('div'); g.setAttribute('aria-hidden', 'true'); g.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  g.innerHTML = '<svg width="0" height="0"><defs><linearGradient id="gold-bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6e6c0"/><stop offset="1" stop-color="#b98f4e"/></linearGradient><linearGradient id="gold-ring" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="320" y2="320"><stop offset="0" stop-color="#fbf0d3"/><stop offset="1" stop-color="#c49f5f"/></linearGradient></defs></svg>';
  document.body.prepend(g);
}
const muscleThumb = (m, size) => (!m || m === 'other' ? A.thumb(['other'], [], size) : `<span class="thumb muscle" style="--s:${size || 52}px" aria-hidden="true"><svg><use href="#tm-${m.replace(' ', '-')}"/></svg></span>`);
const thumbFor = (i, size) => (db.photos[i] ? `<span class="thumb" style="--s:${size || 52}px"><img alt="" src="${db.photos[i]}"></span>`
  : useSrc(i) ? `<span class="thumb photo" style="--s:${size || 52}px"><img alt="" loading="lazy" referrerpolicy="no-referrer" src="${srcUrl(cat[i][4][0])}" data-fallback="${esc(muscleThumb(cat[i][1][0] || 'other', size))}"></span>`
  : window.FIG && cat[i] && FIG.forName(cat[i][0]) ? `<span class="thumb fig" style="--s:${size || 52}px">${FIG.svg(FIG.forName(cat[i][0]))}</span>`
  : muscleThumb(cat[i] ? cat[i][1][0] : 'other', size));

/* action : [libellé, fonction], par exemple « Annuler » après une suppression. */
function toast(msg, ms = 2600, action) {
  $$('.toast').forEach(x => x.remove());
  const el = document.createElement('div'); el.className = 'toast' + (action ? ' undo' : ''); el.setAttribute('role', 'status'); el.textContent = msg;
  if (action) { const b = document.createElement('button'); b.textContent = action[0]; b.addEventListener('click', () => { el.remove(); action[1](); }); el.append(b); }
  document.body.appendChild(el); setTimeout(() => el.remove(), ms);
}

/* ---------- Couches plein écran, avec historique du navigateur ---------- */
const layers = [];
const SCREENS = {}, AFTER = {};
let popping = false;
function push(type, p = {}, modal = false) {
  const el = document.createElement('div');
  el.className = 'layer enter' + (modal ? ' modal' : '');
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  document.body.appendChild(el);
  const L = { type, p, el };
  layers.push(L); paint(L); NAV.enter(L, modal);
  el.addEventListener('animationend', () => el.classList.remove('enter'), { once: true });
  history.pushState({ d: layers.length }, '');
  inertness();
  setTimeout(() => { const f = el.querySelector('[autofocus]') || el.querySelector('.nav button, button, input'); f && f.focus({ preventScroll: true }); }, 30);
  return L;
}
function popRaw(native) {
  const L = layers.pop(); if (!L) return;
  L.el.setAttribute('aria-hidden', 'true');
  if (native) L.el.remove(); /* le navigateur a déjà joué sa propre animation */
  else if (!NAV.leave(L)) { L.el.classList.add('leave'); setTimeout(() => L.el.remove(), 210); }
  inertness(); refresh(true);
  const top = layers[layers.length - 1];
  setTimeout(() => { const f = top ? top.el.querySelector('.nav button') : $('#root .dock [aria-current]'); f && f.focus({ preventScroll: true }); }, 30);
}
function paint(L, lazy) {
  if (!SCREENS[L.type]) return;
  /* Au retour, un écran dont rien n’a changé n’est pas redessiné : pas d’image qui clignote ni d’à-coup. */
  const html = SCREENS[L.type](L.p, L), key = html.replace(/(class="livechrono">)[^<]*/, '$1');
  if (lazy === true && !AFTER[L.type] && L.key === key) { hydrateMedia(L.el); return; }
  L.key = key;
  const keep = L.el.scrollTop, act = document.activeElement, f = act && L.el.contains(act) && act.dataset ? (act.dataset.f || act.dataset.in) : null, caret = f && act.selectionStart != null ? act.selectionStart : null;
  L.el.innerHTML = html;
  AFTER[L.type] && AFTER[L.type](L);
  hydrateMedia(L.el);
  L.el.scrollTop = keep;
  if (f) { const n = L.el.querySelector(`[data-f="${f}"], [data-in="${f}"]`); if (n) { n.focus({ preventScroll: true }); if (caret != null && n.setSelectionRange) try { n.setSelectionRange(caret, caret); } catch (e) { } } }
}
function topL() { return layers[layers.length - 1]; }
function inertness() {
  const all = [$('#root'), ...layers.map(l => l.el)], live = sheets.length ? null : all[all.length - 1];
  all.forEach(el => { if (el) el.inert = el !== live; });
}
function refresh(lazy) { renderRoot(); layers.forEach(L => paint(L, lazy === true)); sheets.forEach(paintSheet); }
/* Retour : le navigateur pilote, la garde protège la saisie en cours. */
function back() {
  const L = topL(); if (!L || L.out) return;
  if (!sheets.length && !(L.type === 'editor' && dirty && !L.force)) { L.out = true; NAV.hint(L); }
  history.back();
}
window.addEventListener('popstate', async e => {
  const d = (e.state && e.state.d) || 0;
  if (sheets.length) closeSheet(true);
  if (popping) return;
  while (layers.length > d) {
    const L = topL();
    if (L.type === 'editor' && dirty && !L.force) {
      popping = true; history.pushState({ d: layers.length }, '');
      const ok = await ask(t('Quitter sans enregistrer ?', 'Discard this workout?'), t('Les modifications de cette saisie seront perdues.', 'Your unsaved changes will be lost.'), [[t('Continuer la saisie', 'Keep editing'), ''], [t('Quitter sans enregistrer', 'Discard'), 'danger']]);
      popping = false;
      if (ok !== 1) return;
      L.force = true; discardDraftMedia(); draft = null; dirty = false; history.go(-(layers.length - d)); return;
    }
    if (L.type === 'editor') { if (dirty || !L.saved) discardDraftMedia(); draft = null; dirty = false; }
    popRaw(e.hasUAVisualTransition === true);
  }
});
function closeAll(after) {
  const n = layers.length; if (!n) { after && after(); return; }
  layers.forEach(l => { l.force = true; });
  const h = () => { if (!layers.length) { window.removeEventListener('popstate', h); after && after(); } };
  window.addEventListener('popstate', h);
  history.go(-n);
}

/* ---------- Panneaux inférieurs (filtres, menus, confirmations) ---------- */
const sheets = [];
function openSheet(spec) {
  const scrim = document.createElement('div'); scrim.className = 'scrim';
  const el = document.createElement('div'); el.className = 'sheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  document.body.append(scrim, el);
  const sh = { spec, el, scrim, ret: document.activeElement };
  scrim.addEventListener('click', () => closeSheet(true));
  sheets.push(sh); paintSheet(sh); inertness();
  setTimeout(() => { const f = spec.calm ? el : el.querySelector('[autofocus]') || el.querySelector('.body button, .body input, footer button, .menu button'); if (spec.calm) el.tabIndex = -1; f && f.focus({ preventScroll: true }); }, 40);
  return sh;
}
/* Un panneau inchangé n’est pas redessiné, et ce qui est tapé (champs avec un id) survit à une synchronisation. */
const sheetKey = r => JSON.stringify([r.title, r.body, r.foot, r.footClass]);
function paintSheet(sh) {
  const r = sh.spec.render(), key = sheetKey(r); if (sh.key === key) return hydrateMedia(sh.el); sh.key = key;
  const typed = $$('input[id]:not([type=file]):not([type=checkbox]), textarea[id]', sh.el).map(e => [e.id, e.value]), act = sh.el.contains(document.activeElement) ? document.activeElement.id : '';
  const body = sh.el.querySelector('.body'), keep = body ? body.scrollTop : 0;
  sh.el.setAttribute('aria-label', r.title || '');
  sh.el.innerHTML = `<div class="grab" aria-hidden="true"></div>${r.title ? `<header>${r.title}<button class="x" data-a="sheetX" aria-label="${t('Fermer', 'Close')}">${ic('close', 20)}</button></header>` : ''}<div class="body">${r.body || ''}</div>${r.foot ? `<footer class="${r.footClass || ''}">${r.foot}</footer>` : ''}`;
  const nb = sh.el.querySelector('.body'); if (nb) nb.scrollTop = keep;
  typed.forEach(([id, v]) => { const e = document.getElementById(id); if (e) e.value = v; }); if (act && document.getElementById(act)) document.getElementById(act).focus({ preventScroll: true });
  hydrateMedia(sh.el);
}
function closeSheet(cancelled) {
  const sh = sheets.pop(); if (!sh) return;
  sh.el.classList.add('leave'); sh.scrim.remove();
  setTimeout(() => sh.el.remove(), 200);
  inertness();
  if (cancelled && sh.spec.cancel) sh.spec.cancel();
  if (sh.ret && sh.ret.isConnected) sh.ret.focus({ preventScroll: true });
}
/* Clavier de l’iPhone : la page ne rétrécit pas, seule la partie visible change. Les panneaux restent au-dessus du clavier. */
function fitSheets() {
  const v = window.visualViewport; if (!v || v.scale > 1.01) return; const st = document.documentElement.style;
  st.setProperty('--kb', Math.max(0, Math.round(innerHeight - v.height - v.offsetTop)) + 'px'); st.setProperty('--vvh', Math.round(v.height) + 'px');
}
if (window.visualViewport) { visualViewport.addEventListener('resize', fitSheets); visualViewport.addEventListener('scroll', fitSheets); addEventListener('resize', fitSheets); fitSheets(); }
/* Choix d’une photo. Le champ vit hors des écrans : une synchronisation au retour de l’appareil photo peut redessiner la page
   sans perdre la photo. PICK.at bloque aussi le rechargement automatique pendant ce temps. */
const PICK = { at: 0, el: null, done: null };
const picking = () => Date.now() - PICK.at < 600000;
document.addEventListener('click', e => { if (e.target.matches && e.target.matches('input[type=file]')) PICK.at = Date.now(); }, true);
for (const k of ['change', 'cancel']) document.addEventListener(k, e => { if (e.target.matches && e.target.matches('input[type=file]')) PICK.at = 0; }, true);
function pickPhoto(done) {
  if (!PICK.el) {
    const n = PICK.el = document.createElement('input'); n.type = 'file'; n.accept = 'image/*'; n.id = 'photoPick'; n.tabIndex = -1; n.setAttribute('aria-hidden', 'true');
    n.addEventListener('change', () => { const f = n.files[0], fn = PICK.done; PICK.done = null; if (f && fn) fn(f); n.value = ''; }); document.body.append(n);
  }
  PICK.done = done; PICK.el.click();
}
const topSheet = () => sheets[sheets.length - 1];
/* Confirmation : renvoie l’indice du bouton choisi, ou -1. */
function ask(title, text, buttons) {
  return new Promise(res => {
    openSheet({
      render: () => ({ title, body: `<div class="note ask-body" style="padding:16px 0">${text}</div>`, foot: buttons.map(([l, cls], k) => `<button class="btn ${cls || ''}" data-a="answer" data-x="${k}">${l}</button>`).join(''), footClass: buttons.length !== 2 ? 'stack' : '' }),
      cancel: () => res(-1), resolve: res
    });
  });
}
A_.answer = x => { const sh = topSheet(); const res = sh.spec.resolve; closeSheet(false); res(+x); };
A_.sheetX = () => closeSheet(true);
function menu(title, items) {
  openSheet({ render: () => ({ title, body: `<div class="menu">${items.map(([label, icon, fn, cls, pressed], k) => `<button data-a="menuPick" data-x="${k}" class="${cls || ''}" ${pressed != null ? `aria-pressed="${pressed}"` : ''}>${icon ? ic(icon) : ''}<span>${label}</span></button>`).join('')}</div>` }), items });
}
A_.menuPick = x => { const sh = topSheet(); const it = sh.spec.items[+x]; closeSheet(false); it[2](); };

/* ---------- Graphiques SVG ---------- */
/* Échelle : 4 graduations « rondes » (1, 2, 5 × 10ⁿ). */
function niceMax(v) { if (v <= 0) return 4; const raw = v / 4, p = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 3 ? 3 : n <= 5 ? 5 : 10) * p * 4; }
function chartWidth(share = 1) { const w = Math.min(window.innerWidth, window.innerWidth >= 1024 ? 1180 : 760) - (window.innerWidth < 375 ? 32 : 48); return Math.max(260, Math.round((window.innerWidth >= 1024 && share < 1 ? (w - 40) * share : w))); }
/* opt.tap = { a, keys, cur, none } : chaque barre devient un bouton (action a, valeur keys[k]) ; cur : barre affichée ; none : texte d’une valeur absente. */
function barChart(vals, labels, fmtY, opt = {}) {
  const W = opt.w || chartWidth(opt.share), H = opt.h || 200, L = 44, B = 26, T = 8, max = niceMax(Math.max(...vals, 0)), n = vals.length, step = (W - L - 6) / n, bw = Math.max(3, Math.min(34, step * .62));
  let g = '';
  for (let k = 0; k <= 4; k++) { const y = T + (H - T - B) * (1 - k / 4); g += `<line class="grid" x1="${L}" x2="${W}" y1="${y}" y2="${y}"/><text x="${L - 8}" y="${y + 4}" text-anchor="end">${fmtY(max * k / 4)}</text>`; }
  const every = n <= 7 && opt.tap ? 1 : Math.max(1, Math.ceil(n / Math.floor((W - L) / 58)));
  vals.forEach((v, k) => {
    const x = L + step * k + (step - bw) / 2, h = (H - T - B) * (v / max);
    if (opt.tap) { const say = `${labels[k]} · ${v > 0 ? fmtY(v, true) : opt.tap.none || fmtY(0, true)}`; g += `<g class="wk${opt.tap.cur === opt.tap.keys[k] ? ' cur' : ''}" data-a="${opt.tap.a}" data-x="${esc(opt.tap.keys[k])}" role="button" tabindex="0" aria-label="${esc(say)}"><rect class="wk-hit" x="${(L + step * k).toFixed(1)}" y="${T}" width="${step.toFixed(1)}" height="${H - T}" rx="8"/>`; }
    if (v > 0) g += `<rect class="bar" x="${x.toFixed(1)}" y="${(H - B - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, h).toFixed(1)}" rx="2"><title>${esc(labels[k])} · ${fmtY(v, true)}</title></rect>`;
    if (k % every === 0) g += `<text x="${(x + bw / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle">${esc(labels[k])}</text>`;
    if (opt.tap) g += '</g>';
  });
  g += `<line class="axis" x1="${L}" x2="${L}" y1="${T}" y2="${H - B}"/><line class="axis" x1="${L}" x2="${W}" y1="${H - B}" y2="${H - B}"/>`;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="${opt.tap ? 'group' : 'img'}" aria-label="${esc(opt.label || '')}">${g}</svg>`;
}
function lineChart(pts, fmtY, opt = {}) {
  const W = opt.w || chartWidth(), H = 210, L = 50, B = 26, T = 12, R = 14;
  const ys = pts.map(p => p.y), lo0 = Math.min(...ys), hi0 = Math.max(...ys), pad = (hi0 - lo0) * .15 || Math.max(1, hi0 * .1);
  const span = Math.max(hi0 - lo0 + 2 * pad, 1e-9), p10 = Math.pow(10, Math.floor(Math.log10(span / 3))), r = span / 3 / p10, step = (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * p10;
  const lo = Math.max(0, Math.floor((lo0 - pad / 2) / step) * step), hi = lo + step * Math.max(3, Math.ceil((hi0 + pad / 2 - lo) / step)), n = pts.length;
  const X = k => (n === 1 ? (L + W - R) / 2 : L + (W - L - R) * k / (n - 1)), Y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo || 1));
  let g = '';
  for (let v = lo; v <= hi + step / 2; v += step) { const y = Y(v); g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}"/><text x="${L - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end">${fmtY(v)}</text>`; }
  g += `<line class="axis" x1="${L}" x2="${L}" y1="${T}" y2="${H - B}"/>`;
  if (n > 1) g += `<polyline class="line" points="${pts.map((p, k) => X(k).toFixed(1) + ',' + Y(p.y).toFixed(1)).join(' ')}"/>`;
  const every = Math.max(1, Math.ceil(n / Math.floor((W - L) / 62)));
  pts.forEach((p, k) => {
    const x = X(k).toFixed(1), y = Y(p.y).toFixed(1);
    g += `<circle class="hit" cx="${x}" cy="${y}" r="14" tabindex="0" role="button" data-a="session" data-x="${esc(p.id)}" aria-label="${esc(p.label)} · ${fmtY(p.y, true)}"/><circle class="dot" cx="${x}" cy="${y}" r="${n === 1 ? 6 : 4.5}"/>`;
    if ((n - 1 - k) % every === 0) g += `<text x="${x}" y="${H - 6}" text-anchor="middle">${esc(p.label)}</text>`;
  });
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opt.label || '')}">${g}</svg>`;
}

/* ---------- Grand chiffre ---------- */
/* k : légende, n : chiffre, s : unité (à côté du chiffre si elle est courte), seg : [nombre de parts, fonction « part pleine ? »]. */
function hero(k, n, s, seg, id) {
  const side = String(s || '').length <= 10;
  return `<section class="hero"><div class="hero-l"><strong class="hero-n"${id ? ` id="${id}"` : ''}>${n}</strong>${side && s ? `<span class="hero-u">${s}</span>` : ''}</div><span class="hero-s">${side ? k : k + ' · ' + s}</span>${seg ? `<div class="segs" aria-hidden="true">${Array.from({ length: seg[0] }, (_, j) => `<i class="${seg[1](j) ? 'on' : ''}"></i>`).join('')}</div>` : ''}</section>`;
}
/* Sept jours, du lundi au dimanche. sets : une liste de 7 valeurs par personne. */
/* tap = { a, keys } : toucher un jour ouvre son détail. */
function weekBars(sets, label, today, tap) {
  const names = C.t(['L', 'M', 'M', 'J', 'V', 'S', 'D'], ['M', 'T', 'W', 'T', 'F', 'S', 'S']), now = today ?? (new Date().getDay() + 6) % 7, mx = Math.max(1, ...sets.flat());
  return `<div class="bars7${sets.length > 1 ? ' two' : ''}" role="${tap ? 'group' : 'img'}" aria-label="${esc(label)}">${names.map((d, k) => `<${tap ? `button data-a="${tap.a}" data-x="${tap.keys[k]}" aria-label="${esc(C.fmtDate(tap.keys[k]))}"` : 'div'} class="${k === now ? 'today' : ''}"><span>${sets.map((v, w) => `<i class="${v[k] ? (w ? 'her' : 'me') : ''}" style="height:${Math.max(8, Math.round(v[k] / mx * 128))}px"></i>`).join('')}</span>${d}</${tap ? 'button' : 'div'}>`).join('')}</div>`;
}
const weekDays = w => Array.from({ length: 7 }, (_, k) => C.addDays(w, k));
const weekMinutes = x => { const ws = C.weekStart(C.iso(0)); return Array.from({ length: 7 }, (_, k) => C.sum(x.items.filter(a => a.day === C.addDays(ws, k)), C.duration)); };
/* Volume lisible en grand : 8 240 kg, puis 12,5 tonnes. */
const bigVol = kg => (kg >= 10000 ? [C.num(kg / 1000, 1), t('tonnes', 'tonnes')] : [C.num(C.round(kg), 0), 'kg']);
const facts = rows => `<div class="facts">${rows.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>`;

/* ---------- Ligne de séance (listes) ---------- */
function sessionCard(a) {
  const pic = a.pics && a.pics[0];
  return `<button class="card srow" data-a="session" data-x="${esc(a.id)}">${pic ? `<span class="ph"><img alt="" data-media="${esc(pic)}"></span>` : ic(sportIcon(a.s), 24)}<span class="m"><h3>${sessionName(a)}</h3><small>${esc(C.shortDate(a.day))} · ${fmtDur(C.duration(a))}${a.s ? ' · ' + paceLabel(a) : ' · ' + plural(C.totalSets(a), 'série', 'séries', 'set', 'sets')}</small></span><em>${fmtVol(a)}</em></button>`;
}
const feedOf = items => `<div class="feed rows">${items.map(sessionCard).join('')}</div>`;

/* ---------- Photos de séance : IndexedDB (sur l’appareil uniquement) ---------- */
const Media = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('faabtrack-4-media', 1); r.onupgradeneeded = () => r.result.createObjectStore('pics'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const tx = async (mode, fn) => { const d = await open(); return new Promise((res, rej) => { const t_ = d.transaction('pics', mode), st = t_.objectStore('pics'), out = fn(st); t_.oncomplete = () => res(out && 'result' in out ? out.result : undefined); t_.onerror = () => rej(t_.error); }); };
  const cache = new Map();
  /* Photos de l’ancienne version : lues une par une si besoin, jamais modifiées ni supprimées. La base n’est pas créée si elle n’existe pas. */
  let old = null;
  const legacy = async id => {
    old = old || new Promise(res => { let made = false; const r = indexedDB.open('stint-media'); r.onupgradeneeded = () => { made = true; r.transaction.abort(); }; r.onsuccess = () => res(made ? null : r.result); r.onerror = e => { e.preventDefault(); res(null); }; });
    const d = await old; if (!d || !d.objectStoreNames.contains('pics')) return null;
    return new Promise(res => { const q = d.transaction('pics', 'readonly').objectStore('pics').get(id); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); });
  };
  return {
    close: async () => { const d = dbp && await dbp.catch(() => null), o = old && await old; dbp = old = null; cache.clear(); if (d) d.close(); if (o) o.close(); },
    ids: () => tx('readonly', st => st.getAllKeys()),
    put: (id, data) => { cache.set(id, data); return tx('readwrite', st => st.put(data, id)); },
    get: async id => { if (cache.has(id)) return cache.get(id); let v = await tx('readonly', st => st.get(id)); if (!v && (v = await legacy(id))) await tx('readwrite', st => st.put(v, id)).catch(() => {}); if (v) cache.set(id, v); return v; },
    del: id => { cache.delete(id); return tx('readwrite', st => st.delete(id)); },
    cached: id => cache.get(id)
  };
})();
/* Réduit une photo (1280 px max, JPEG) avant stockage. */
function compressImage(file, max = 1280, q = .8) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', q)); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(Error('image')); };
    img.src = url;
  });
}
const remoteCached = id => (window.CLOUD_PICS && window.CLOUD_PICS.get(id)) || null;
/* Remplit les <img data-media="id"> après rendu. */
function hydrateMedia(root) {
  $$('img[data-media]', root).forEach(async im => { if (im.getAttribute('src')) return; const id = im.dataset.media; let v = Media.cached(id) || remoteCached(id); if (v) { im.src = v; return; } v = await Media.get(id).catch(() => null); if (!v && window.remoteMedia) v = await window.remoteMedia(id).catch(() => null); if (v) { im.src = v; im.closest('.ph')?.classList.remove('missing'); } else im.closest('.ph')?.classList.add('missing'); });
}

/* ---------- Photos source Free Exercise DB (facultatives, chargées depuis GitHub) ---------- */
const SRC = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/';
const srcUrl = path => SRC + path.split('/').map(encodeURIComponent).join('/');
const useSrc = i => db.profile.srcPhotos && cat[i] && cat[i][4] && cat[i][4].length && i < BASE.length;
document.addEventListener('error', e => { const im = e.target; if (im.tagName === 'IMG' && im.dataset.fallback) { const box = document.createElement('span'); box.innerHTML = im.dataset.fallback; (im.closest('.thumb.photo, .visual-photo') || im).replaceWith(box.firstElementChild); } }, true);
