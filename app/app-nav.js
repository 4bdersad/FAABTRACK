/* FAABTRACK — navigation : barre flottante qui se compacte et devient menu, recherche en bas, balayage entre onglets,
   tiroir, raccourcis par appui long, titre qui rétrécit, retour par balayage.
   Les écrans eux-mêmes (TABS, SCREENS) ne sont pas modifiés ici. Tout déplacement passe par des ressorts, peints une fois par image. */
'use strict';
const NAV = (() => {
  const ORDER = ['home', 'perf', 'coach', 'workouts', 'profile'];
  const LAST = ORDER.length - 1;
  const LABEL = () => ({ home: ['home', t('Accueil', 'Home')], perf: ['chart', t('Bilan', 'Stats')], coach: ['sparkle', t('Assistant', 'Assistant')], workouts: ['workout', t('Séances', 'Workouts')], profile: ['profile', t('Profil', 'Profile')] });
  const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), idx = k => ORDER.indexOf(k);
  const still = { get matches() { return reducedMotion(); } };
  const el = (cls, html = '', tag = 'div') => { const n = document.createElement(tag); n.className = cls; n.innerHTML = html; return n; };

  /* ---------- Ressorts ---------- */
  const live = new Set(); let raf = 0, prev = 0;
  class Spring {
    constructor(v, k = 320, z = .84) { this.v = this.t = v; this.w = 0; this.k = k; this.c = 2 * z * Math.sqrt(k); }
    to(target, w) { this.t = target; if (w !== undefined) this.w = w; if (still.matches) { this.v = target; this.w = 0; } live.add(this); wake(); }
    set(v) { this.v = this.t = v; this.w = 0; live.delete(this); wake(); }
    kick(w) { if (!still.matches) { this.w += w; live.add(this); wake(); } }
    step(dt) {
      for (let n = Math.ceil(dt * 240), d = dt / n; n--;) { this.w += ((this.t - this.v) * this.k - this.w * this.c) * d; this.v += this.w * d; }
      if (Math.abs(this.t - this.v) < 6e-4 && Math.abs(this.w) < 1e-2) { this.v = this.t; this.w = 0; live.delete(this); }
    }
  }
  const wake = () => { if (!raf) { prev = 0; raf = requestAnimationFrame(frame); } };
  function frame(now) { const dt = prev ? Math.min(.032, (now - prev) / 1000) : 1 / 60; prev = now; [...live].forEach(s => s.step(dt)); draw(); raf = live.size ? requestAnimationFrame(frame) : 0; }
  /* N’écrit un style que s’il a changé : une image où rien ne bouge ne coûte rien au téléphone. */
  const put = (n, o) => { const c = n._css || (n._css = {}); for (const k in o) { const v = String(o[k]); if (c[k] !== v) n.style[k] = c[k] = v; } };
  const pos = new Spring(idx(S.tab), 300, .88), cmp = new Spring(0, 340, .74), men = new Spring(0, 300, .78), sea = new Spring(0, 320, .9), dra = new Spring(0, 280, .84), hol = new Spring(0, 460, .68), bump = new Spring(0, 700, .32), prs = new Spring(0, 500, .6);

  /* ---------- Retour tactile : vibration si le téléphone le permet, et toujours un signe visuel ---------- */
  const pulse = el('nav-pulse'), hapt = el('', '<input type="checkbox" switch tabindex="-1">', 'label');
  hapt.hidden = true; hapt.setAttribute('aria-hidden', 'true');
  function buzz(lv, at) {
    bump.kick([0, .3, .6, 1][lv]);
    try { if (navigator.vibrate) navigator.vibrate([0, 8, 14, 24][lv]); else if (matchMedia('(pointer: coarse)').matches) hapt.click(); } catch (e) { }
    if (at && !still.matches) { const p = `translate(${at[0]}px, ${at[1]}px)`; pulse.getAnimations().forEach(a => a.cancel()); pulse.animate([{ opacity: .6, transform: p + ' scale(.3)' }, { opacity: 0, transform: `${p} scale(${.7 + lv * .3})` }], { duration: 420, easing: 'cubic-bezier(.2,.8,.3,1)' }); }
  }

  /* ---------- Structure : #root contient un volet défilant par onglet visible, puis la barre ---------- */
  const root = $('#root'), drawer = el('drawer', '', 'nav'), E = {};
  const panes = {}, stash = {};   /* volets affichés ; volets rangés, prêts à revenir sans être reconstruits */
  let hop = null;                 /* toucher un onglet éloigné : passage direct, sans traverser les onglets du milieu */
  let VW = innerWidth, menuH = 300, holdKey = 'home', pressKey = '';
  function build() {
    E.shade = el('nav-shade'); E.veil = el('nav-veil'); E.res = el('nav-res', '<div></div>');
    E.dock = el('dock', '<div class="dock-menu"></div><div class="dock-row"><i class="dock-ind"></i><i class="dock-ind gold"></i></div>', 'nav');
    E.menu = E.dock.firstChild; E.row = E.dock.lastChild; [E.ind, E.indG] = E.row.children;
    E.tabs = Object.fromEntries(ORDER.map(k => { const b = el('', `<i class="icb">${ic(LABEL()[k][0], 25)}</i><span></span>`, 'button'); b.dataset.a = 'tab'; b.dataset.x = k; b.querySelector('path').setAttribute('pathLength', '1'); E.row.append(b); return [k, b]; }));
    E.find = el('finder', `<button data-a="findOpen">${ic('search', 22)}</button><input type="search" enterkeyhint="go" autocomplete="off" autocapitalize="off"><button data-a="findClose" class="x">${ic('close', 18)}</button>`);
    E.find.setAttribute('role', 'search'); [E.fOpen, E.q, E.fClose] = E.find.children;
    E.bar = el('nav-bar'); E.bar.append(E.dock, E.find);
    E.hold = el('nav-hold'); E.hold.setAttribute('role', 'menu');
    root.append(E.shade, E.veil, E.res, E.bar, E.hold); document.body.append(drawer, pulse, hapt); drawer.inert = true; drawer.tabIndex = -1;
    E.q.addEventListener('input', results);
    E.q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const b = $$('[data-a]', E.res).pop(); if (b && E.q.value.trim()) b.click(); } });
    E.veil.addEventListener('click', closeAny); E.res.addEventListener('click', e => { if (!e.target.closest('[data-a]')) closeAny(); });
    root.addEventListener('contextmenu', e => { if (e.target.closest('.nav-bar')) e.preventDefault(); });
  }
  function fill(k) {
    const p = panes[k], keep = p.scrollTop, html = TABS[k]();
    if (k !== 'coach' && p.html === html) { hydrateMedia(p); p.ph = 0; title(p); return; }
    p.html = html; p.innerHTML = html;
    const bar = p.querySelector('.bar'), b = el('burger', ic('list', 22), 'button'); b.dataset.a = 'drawer'; b.setAttribute('aria-label', t('Ouvrir le tiroir', 'Open the drawer'));
    if (bar) { bar.prepend(b); p.bar = bar; p.h1 = bar.querySelector('h1'); p.ph = 0; }
    p.scrollTop = keep; hydrateMedia(p); if (k === 'coach' && AFTER.coach) AFTER.coach({ el: p }); title(p);
  }
  function pane(k) {
    if (!panes[k]) { const old = stash[k], p = panes[k] = old || el('pane'); root.prepend(p); if (!old) { p.dataset.tab = k; p.addEventListener('scroll', () => { title(p); if (k === S.tab) compact(p); }, { passive: true }); } fill(k); p.inert = k !== S.tab; }
    return panes[k];
  }
  const drop = k => { stash[k] = panes[k]; panes[k].remove(); delete panes[k]; };
  /* Grand titre : le même h1, agrandi et descendu tant qu’on est en haut. */
  function title(p) {
    if (!p.h1) return; const st = p.scrollTop, k = clamp(st / 56), e = k * k * (3 - 2 * k);
    if (!p.ph) {
      const gut = parseFloat(getComputedStyle(p.bar).paddingLeft), W = p.bar.clientWidth, w = p.h1.offsetWidth || 1, b = p.h1.nextElementSibling, left = gut + 52, right = b ? b.offsetLeft - 8 : W - left;
      p.big = Math.min(1, (W - 2 * gut) / w); p.small = Math.min(17 / 40, Math.max(.2, (right - left) / w)); p.gx = gut; p.cx = clamp((W - w * p.small) / 2, left, Math.max(left, right - w * p.small)); p.ph = 1;
    }
    const z = lerp(p.big, p.small, e);
    p.h1.style.transform = `translate3d(${lerp(p.gx, p.cx, e)}px, ${lerp(60 + 24 * (1 - p.big), 22 - 24 * p.small, k)}px, 0) scale(${z})`;
    p.bar.classList.toggle('flat', st < 24);
  }
  const compact = p => { const st = p.scrollTop; if (st > 48 && !cmp.t) cmp.to(1); else if (st < 12 && cmp.t) cmp.to(0); };

  /* ---------- Une image ---------- */
  const TOP = [240, 217, 168], WHITE = [255, 255, 255], DARK = [42, 23, 8], mix = (a, b, k) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], k)))})`;
  function shift(node, x, extra) { /* déplace un écran ; ses pieds fixes suivent le défilement tant que la transformation est là */
    const on = !!x; put(node, { transform: on ? `translate3d(${x}px, 0, 0)` : '' }); if (node._mv !== on) node.classList.toggle('moving', node._mv = on);
    const f = node.querySelector(':scope > .foot'); if (f) put(f, { transform: on || extra ? `translate3d(0, ${(on ? node.scrollTop : 0) + (extra || 0)}px, 0)` : '' });
  }
  function draw() {
    const m = Math.max(0, men.v), s = clamp(sea.v, 0, 1.03), cv = clamp(cmp.v, -.15, 1.15), c = cv * (1 - clamp(m)) * (1 - clamp(s)), ho = hol.v, at = pos.v, cur = idx(S.tab);
    /* onglets */
    if (hop && !live.has(pos)) hop = null;
    if (hop) { } else if (live.has(pos) || at % 1) [Math.floor(at), Math.ceil(at)].forEach(i => ORDER[i] && pane(ORDER[i]));
    else Object.keys(panes).forEach(k => { if (k !== S.tab && !held) drop(k); });
    const hp = hop && (at - idx(hop.a)) / (idx(hop.b) - idx(hop.a)), dir = hop && Math.sign(idx(hop.b) - idx(hop.a));
    Object.entries(panes).forEach(([k, p]) => { const o = !hop ? idx(k) - at : k === hop.b ? dir * (1 - hp) : k === hop.a ? -dir * hp : 9, vis = Math.abs(o) < 1; put(p, { visibility: vis ? '' : 'hidden' }); shift(p, vis ? o * VW : Math.sign(o) * VW, k === 'coach' ? cv * 20 : 0); });
    /* écrans empilés */
    const all = layers.concat(leaving); let above = 0;
    for (let i = all.length - 1; i >= 0; i--) {
      const L = all[i], x = L.nx ? Math.max(0, L.nx.v) : 0;
      if (leaving.includes(L)) { if (x > .97 || !live.has(L.nx)) { L.el.remove(); leaving.splice(leaving.indexOf(L), 1); wake(); continue; } }
      shift(L.el, (x - above * .24) * VW); above = L.nx ? 1 - clamp(x) : 1;
    }
    /* tiroir, ou parallaxe sous un écran */
    const d = dra.v, dw = Math.min(296, VW - 72);
    put(root, { transform: d ? `translate3d(${d * dw}px, 0, 0) scale(${1 - d * .1})` : live.size && above > 0 && above < 1 || above && dragging ? `translate3d(${-above * .24 * VW}px, 0, 0)` : '', borderRadius: d ? clamp(d * 4) * 40 + 'px' : '' }); put(E.shade, { opacity: above > 0 && above < 1 ? above * .5 : 0 });
    put(drawer, { visibility: d ? 'visible' : 'hidden', opacity: clamp(d), width: dw + 'px', transform: `translate3d(${(1 - clamp(d)) * -48}px, 0, 0) scale(${lerp(.94, 1, clamp(d))})` });
    /* barre */
    const small = VW < 360, HB = small ? 60 : 72, W = Math.min(VW - 32, 400), ox = (VW - W) / 2, H = lerp(HB, 52, c), pad = lerp(small ? 4 : 8, 4, c);
    let pw = lerp(W - 8 - HB, 228, c), px = (W - pw - 8 - H) / 2, sx = px + pw + 8, sw = H;
    const tw = (lerp(pw, W, m) - 2 * pad) / ORDER.length, rh = lerp(H, 56, s);
    pw = lerp(lerp(pw, 56, s), W, m); px = lerp(lerp(px, 0, s), 0, m); sx = lerp(sx, 64, s); sw = lerp(sw, W - 64, s);
    put(E.bar, { transform: `translate3d(${ox}px, 0, 0) scale(${1 + bump.v * .8})`, width: W + 'px' });
    put(E.dock, { width: pw + 'px', height: rh + m * menuH + 'px', borderRadius: lerp(rh / 2, 36, clamp(m)) + 'px', transform: `translate3d(${px}px, 0, 0)` });
    put(E.row, { height: rh + 'px' });
    const iw = tw * (1 + Math.min(.35, Math.abs(pos.w) * .05)), gold = clamp(1 - Math.abs(at - idx('coach')));
    [E.ind, E.indG].forEach((n, i) => put(n, { width: iw + 'px', height: rh - 2 * pad + 'px', transform: `translate3d(${pad + at * tw - (iw - tw) / 2}px, ${-pad}px, 0)`, opacity: (i ? gold : 1 - gold) * (1 - clamp(s * 2)) }));
    ORDER.forEach((k, i) => {
      const b = E.tabs[k], a = clamp(1 - Math.abs(i - at)), sm = Math.max(clamp(c), clamp(s)), [svg, lab] = b.children;
      put(b, { width: tw + 'px', transform: `translate3d(${lerp(pad + i * tw, (56 - tw) / 2 + (i - cur) * 12, clamp(s))}px, 0, 0)`, opacity: i === cur ? 1 : 1 - clamp(s * 2.5), color: mix(WHITE, k === 'coach' && s < .5 ? DARK : TOP, a) });
      put(svg, { transform: `translate3d(0, ${lerp(small ? -7 : -10, 0, sm)}px, 0) scale(${1 - (k === pressKey ? prs.v * .16 : 0) + (k === holdKey ? clamp(ho) * .12 : 0)})` }); put(lab, { opacity: 1 - clamp(sm * 2.2) });
    });
    put(E.menu, { width: W + 'px', bottom: rh + 'px', opacity: clamp((m - .25) / .6), transform: `translate3d(${-px}px, ${(1 - m) * 32}px, 0)` });
    put(E.find, { width: sw + 'px', height: rh + 'px', borderRadius: rh / 2 + 'px', opacity: 1 - clamp(m * 3), visibility: m > .4 ? 'hidden' : '', transform: `translate3d(${sx}px, 0, 0) scale(${1 - clamp(m) * .4})` });
    put(E.fOpen, { width: lerp(rh, 56, clamp(s)) + 'px' }); put(E.q, { opacity: clamp((s - .4) / .6) }); put(E.fClose, { opacity: clamp((s - .4) / .6) });
    put(E.veil, { opacity: Math.max(clamp(m) * .66, clamp(s) * .95, clamp(ho) * .66) });
    put(E.res, { opacity: clamp((s - .3) / .7) }); put(E.res.firstChild, { transform: `translate3d(0, ${(1 - s) * 48}px, 0)` });
    const tx = ox + px + pad + (idx(holdKey) + .5) * tw, hx = clamp(tx - 144, 16, VW - 304);
    put(E.hold, { opacity: clamp(ho * 2), transformOrigin: `${tx - hx}px 100%`, transform: `translate3d(${hx}px, ${-(rh + 16)}px, 0) scale(${lerp(.3, 1, Math.max(0, ho))})` });
  }

  /* ---------- Icônes animées ---------- */
  const SPR = 'cubic-bezier(.3,1.7,.5,1)';
  /* On anime le dessin entier (balise svg), pas ses tracés : Safari place mal l’origine des tracés transformés. */
  function play(k) {
    if (still.matches) return; const svg = E.tabs[k].querySelector('svg'), move = (f, duration, easing) => svg.animate(f, { duration, easing }), trace = d => svg.querySelector('path').animate([{ strokeDasharray: '1 1', strokeDashoffset: 1 }, { strokeDasharray: '1 1', strokeDashoffset: 0 }], { duration: d, easing: 'ease-out' });
    if (k === 'home') { trace(520); move([{ transform: 'translateY(4px) scaleY(.8)' }, { transform: 'none' }], 520, SPR); }
    else if (k === 'perf') move([{ transform: 'scaleY(.5)' }, { transform: 'none' }], 520, SPR);
    else if (k === 'coach') move([{ transform: 'rotate(-90deg) scale(.4)' }, { transform: 'none' }], 600, SPR);
    else if (k === 'workouts') move([{ transform: 'translateY(3px)' }, { transform: 'translateY(-4px) rotate(-18deg)', offset: .35 }, { transform: 'translateY(1px) rotate(6deg)', offset: .7 }, { transform: 'none' }], 620, 'ease-in-out');
    else { trace(560); move([{ transform: 'scale(.8)' }, { transform: 'none' }], 520, SPR); }
  }

  /* ---------- États ---------- */
  const busy = () => !!(men.t || sea.t || hol.t);
  function sync() {
    const L = LABEL(), over = busy();
    E.dock.setAttribute('aria-label', t('Navigation principale', 'Main navigation'));
    ORDER.forEach(k => { const b = E.tabs[k]; b.lastChild.textContent = L[k][1]; k === S.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); b.inert = !!sea.t && k !== S.tab; });
    Object.entries(panes).forEach(([k, p]) => { p.inert = k !== S.tab || over || !!dra.t; });
    E.menu.inert = !men.t; E.hold.inert = !hol.t; E.res.inert = !sea.t; drawer.inert = !dra.t; E.bar.inert = !!dra.t;
    E.veil.classList.toggle('on', over); E.hold.classList.toggle('on', !!hol.t); E.res.classList.toggle('on', !!sea.t); E.find.classList.toggle('on', !!sea.t);
    E.fOpen.setAttribute('aria-label', t('Rechercher', 'Search')); E.fClose.setAttribute('aria-label', t('Fermer la recherche', 'Close search')); E.q.placeholder = t('Exercice, séance, écran', 'Exercise, workout, screen'); E.q.setAttribute('aria-label', E.q.placeholder); E.q.tabIndex = E.fClose.tabIndex = sea.t ? 0 : -1;
  }
  const tile = (a, x, i, l, cls = 'cell') => `<button class="${cls}" data-a="${a}" data-x="${x}">${ic(i, 22)}<span>${l}</span></button>`;
  function menuOpen(on, w) {
    if (on && !men.t) {
      E.menu.innerHTML = tile('open', 'recovery', 'leaf', t('Récupération', 'Recovery')) + tile('open', 'stats', 'chart', t('Statistiques', 'Statistics')) + tile('open', 'calendar', 'calendar', t('Calendrier', 'Calendar')) + tile('open', 'routines', 'clipboard', t('Mes routines', 'My routines')) + tile('catalog', '', 'book', t('Exercices', 'Exercises')) + tile('open', 'nutrition', 'food', t('Nutrition', 'Nutrition'))
        + tile('liveStart', S.sport, 'pulse', t('Commencer une séance', 'Start a workout'), 'btn primary wide') + tile('log', S.sport, 'plus', t('Saisir après coup', 'Log afterwards'), 'btn wide');
      put(E.menu, { width: Math.min(VW - 32, 400) + 'px' }); menuH = E.menu.offsetHeight;
    }
    men.to(on ? 1 : 0, w); sync();
  }
  function drawerOpen(on, w) {
    if (on && !dra.v || on && !drawer.innerHTML) drawerFill();
    dra.to(on ? 1 : 0, w); sync(); if (on) drawer.focus({ preventScroll: true });
  }
  function drawerFill() {
    const name = db.profile.name || '', n = db.items.length, r = (a, x, i, l) => `<button data-a="${a}" data-x="${x}">${ic(i, 22)}<span>${l}</span></button>`;
    drawer.setAttribute('aria-label', t('Tiroir', 'Drawer'));
    drawer.innerHTML = `<div class="who"><span class="avatar">${db.profile.avatar ? `<img alt="" src="${db.profile.avatar}">` : ic('profile', 26)}</span><div><b>${esc(name) || 'FAABTRACK'}</b><small>${n} ${n > 1 ? t('séances', 'workouts') : t('séance', 'workout')}</small></div></div>`
      + r('open', 'program', 'calendar', t('Mon programme', 'My schedule')) + r('open', 'routines', 'clipboard', t('Mes routines', 'My routines')) + r('catalog', '', 'workout', t('Exercices', 'Exercises')) + r('open', 'stats', 'chart', t('Statistiques', 'Statistics')) + r('open', 'calendar', 'calendar', t('Calendrier', 'Calendar')) + r('open', 'weeks', 'clock', t('Historique par semaine', 'Weekly history')) + r('open', 'days', 'moon', t('Jour par jour', 'Day by day')) + r('open', 'recovery', 'leaf', t('Récupération', 'Recovery')) + r('open', 'goals', 'check', t('Mes objectifs', 'My goals'))
      + '<hr>' + r('open', 'data', 'data', t('Mes données', 'My data')) + r('open', 'method', 'book', t('Méthode et sources', 'Method & sources')) + r('open', 'settings', 'gear', t('Préférences', 'Preferences'));
  }
  const HOLD = k => ({
    home: [['open', 'sleep', 'moon', t('Noter ma nuit', 'Log my sleep')], ['open', 'nutrition', 'food', t('Noter mes repas', 'Log my meals')], ['open', 'readiness', 'pulse', t('Noter ma forme', 'Log my readiness')]],
    perf: [['open', 'goals', 'check', t('Mes objectifs', 'My goals')], ['open', 'stats', 'chart', t('Statistiques détaillées', 'Detailed statistics')], ['open', 'weeks', 'clock', t('Historique par semaine', 'Weekly history')]],
    coach: [['askCoach', '3', 'chart', t('Résumer ma semaine', 'Summarise my week')], ['askCoach', '2', 'food', t('Mes protéines par jour', 'My daily protein')], ['open', 'nutrition', 'leaf', t('Mon plan alimentaire', 'My meal plan')]],
    workouts: [['liveStart', '0', 'pulse', t('Commencer une séance', 'Start a workout')], ['log', '1', 'run', t('Saisir une course', 'Log a run')], ['log', '2', 'swim', t('Saisir une natation', 'Log a swim')]],
    profile: [['open', 'stats', 'chart', t('Statistiques', 'Statistics')], ['open', 'calendar', 'calendar', t('Calendrier', 'Calendar')], ['open', 'settings', 'gear', t('Préférences', 'Preferences')]]
  })[k];
  function holdOpen(on, k) { if (on) { holdKey = k; E.hold.innerHTML = HOLD(k).map(([a, x, i, l]) => `<button role="menuitem" data-a="${a}" data-x="${x}"><span>${l}</span>${ic(i, 22)}</button>`).join(''); } hol.to(on ? 1 : 0); sync(); }

  /* ---------- Recherche : exercices, séances, routines, écrans. Le meilleur résultat est le plus proche du pouce. ---------- */
  function pages() { return [['program', 'calendar', t('Mon programme de la semaine', 'My weekly schedule')], ['goals', 'check', t('Mes objectifs', 'My goals')], ['recovery', 'leaf', t('Récupération', 'Recovery')], ['nutrition', 'food', t('Nutrition', 'Nutrition')], ['sleep', 'moon', t('Sommeil', 'Sleep')], ['readiness', 'pulse', t('État de forme', 'Readiness')], ['stats', 'chart', t('Statistiques', 'Statistics')], ['calendar', 'calendar', t('Calendrier', 'Calendar')], ['weeks', 'clock', t('Historique par semaine', 'Weekly history')], ['days', 'moon', t('Jour par jour', 'Day by day')], ['routines', 'clipboard', t('Mes routines', 'My routines')], ['data', 'data', t('Mes données', 'My data')], ['settings', 'gear', t('Préférences', 'Preferences')]]; }
  function results() {
    const words = C.norm(E.q.value).trim().split(/\s+/).filter(Boolean), hit = s => { s = C.norm(s); return words.every(w => s.includes(w)); };
    const line = (a, x, pic, h, s) => `<button data-a="${a}" data-x="${esc(x)}">${pic}<span><b>${h}</b><small>${s}</small></span></button>`, icon = i => `<span class="ico">${ic(i, 20)}</span>`;
    const ses = a => line('session', a.id, icon(sportIcon(a.s)), sessionName(a), esc(C.fmtDate(a.day))), exo = i => line('exInfo', i, thumbFor(i, 40), exName(i), exGroup(i)), scr = p => line('open', p[0], icon(p[1]), p[2], t('Écran', 'Screen'));
    let out;
    if (!words.length) out = [...C.recentExercises(db).slice(0, 2).map(exo), ...C.ordered(db).slice(0, 2).map(ses), scr(pages()[2]), line('catalog', '', icon('book'), t('Tous les exercices', 'All exercises'), String(cat.length))].slice(0, 5);
    else {
      const start = i => { const n = C.norm(cat[i][0]); return (n.startsWith(words[0]) ? 0 : n.includes(words[0]) ? 1 : 2) + n.length / 100; }, known = new Set(C.recentExercises(db));
      out = [...pages().filter(p => hit(p[2])).map(scr), ...pickIds(E.q.value, [], []).sort((a, b) => known.has(b) - known.has(a) || start(a) - start(b)).slice(0, 6).map(exo), ...db.plans.filter(a => hit(a.name || '')).slice(0, 2).map(a => line('routine', a.id, icon('clipboard'), sessionName(a), t('Routine', 'Routine'))), ...C.ordered(db).filter(a => hit((a.name || '') + ' ' + C.fmtDate(a.day) + ' ' + C.SPORTS()[a.s])).slice(0, 3).map(ses)];
    }
    E.res.firstChild.innerHTML = out.length ? out.reverse().join('') : `<p>${t('Aucun résultat. Essaie un autre mot.', 'No results. Try another word.')}</p>`; E.res.scrollTop = 1e6;
  }
  function find(on) { sea.to(on ? 1 : 0); if (on) { E.q.value = ''; results(); } sync(); if (on) E.q.focus({ preventScroll: true }); else E.q.blur(); }
  function closeAny() { if (sea.t) find(false); else if (hol.t) holdOpen(false); else if (men.t) menuOpen(false); else if (dra.t) drawerOpen(false); else return false; buzz(1); return true; }
  function reset() { if (sea.t) find(false); if (hol.t) holdOpen(false); if (men.t) menuOpen(false); if (dra.t) drawerOpen(false); }

  /* ---------- Changer d’onglet ---------- */
  function go(k, w) {
    const ch = k !== S.tab, far = w === undefined && Math.abs(idx(k) - pos.v) > 1.02; hop = ch && far ? { a: S.tab, b: k } : null; pane(k); S.tab = k; pos.to(idx(k), w); if (ch) { panes[k].scrollTop = k === 'coach' && AI.chat.msgs.length ? 1e7 : 0; play(k); }
    cmp.to(panes[k].scrollTop > 48 ? 1 : 0); sync(); return ch;
  }
  function render() {
    document.documentElement.lang = C.L.en ? 'en' : 'fr'; document.title = 'FAABTRACK';
    if (!E.bar) build();
    if (Math.round(pos.t) !== idx(S.tab)) pos.set(idx(S.tab));
    if (panes[S.tab]) fill(S.tab); else pane(S.tab);
    Object.keys(panes).forEach(k => { if (k !== S.tab && !live.has(pos) && !held) drop(k); });
    sync(); draw(); clearTimeout(warm); warm = setTimeout(prepare, 700);
  }
  /* Les autres onglets sont construits à l’avance, au repos : le premier balayage ne marque pas d’arrêt. */
  let warm = 0;
  function prepare() { const k = ORDER.find(x => !panes[x] && !stash[x]); if (!k) return; if (!live.size && !g && !layers.length) { pane(k); drop(k); } warm = setTimeout(prepare, 250); }

  /* ---------- Écrans empilés : entrée, sortie ---------- */
  const leaving = [];
  function enter(L, modal) { reset(); L.nx = new Spring(modal || still.matches ? 0 : 1, 520, 1); if (!modal && !still.matches) { L.el.classList.remove('enter'); L.nx.to(0); draw(); } }
  function leave(L) { if (!L.nx || still.matches || (L.el.classList.contains('modal') && !L.nx.v)) return false; L.el.inert = true; leaving.push(L); if (L.nx.t !== 1) L.nx.to(1, 0); else { live.add(L.nx); wake(); } return true; }

  /* ---------- Gestes : un seul arbitre décide à qui appartient le doigt ---------- */
  let g = null, held = false, dragging = false, mute = 0, touched = 0;
  const rub = (v, a, b) => (v < a ? a - (a - v) * .28 : v > b ? b + (v - b) * .28 : v);
  const speed = k => { const a = g.s[0], b = g.s[g.s.length - 1], d = b[2] - a[2]; return d > 0 ? (b[k] - a[k]) / d * 1000 : 0; };
  /* On laisse leur geste aux listes qui défilent sur le côté, aux champs et aux séries (glisser pour supprimer). */
  const owned = n => { if (n === document.activeElement && n.matches('input, textarea') || n.closest('table.sets, .reorder, select, input[type=range]')) return true; for (; n && n !== document.body && !n.matches('.pane, .layer, .drawer'); n = n.parentElement) if (n.scrollWidth > n.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true; return false; };
  const release = () => { if (pressKey) prs.to(0); if (g) clearTimeout(g.timer); };
  document.addEventListener('pointerdown', e => {
    if (g && e.isPrimary) end({ pointerId: g.id }, true);   /* geste précédent jamais terminé */
    if (!e.isPrimary || e.button || sheets.length || popping) return; const n = e.target.closest('#root, .layer, .drawer'); if (!n || n.inert || !E.bar) return;
    const L = topL(); if (n.matches('.layer') && (!L || L.el !== n)) return;
    const tab = e.target.closest('.dock-row button');
    g = { id: e.pointerId, x: e.clientX, y: e.clientY, s: [[e.clientX, e.clientY, e.timeStamp]], dock: !!e.target.closest('.dock'), mode: '', mouse: e.pointerType === 'mouse', free: !owned(e.target), layer: n.matches('.layer') };
    if (tab && !busy() && !dra.t) { pressKey = tab.dataset.x; prs.to(1); const me = g; me.timer = setTimeout(() => { if (g !== me || me.mode) return; me.mode = 'hold'; prs.to(0); buzz(3, [me.x, me.y]); holdOpen(true, tab.dataset.x); }, 380); }
  });
  function choose(dx) {
    if (g.mouse || !g.free || sea.t || hol.t || men.t) return 'none';
    if (g.layer) return dx > 0 ? 'back' : 'none';
    if (dra.t) return 'drawer';
    return S.tab === 'home' && dx > 0 && pos.v < .02 ? 'drawer' : 'pager';
  }
  document.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return;
    touched = performance.now(); g.s.push([e.clientX, e.clientY, e.timeStamp]); while (g.s.length > 2 && e.timeStamp - g.s[0][2] > 90) g.s.shift();
    let dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.mode) {
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) g.mode = choose(dx);
      else if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) g.mode = g.dock && !sea.t && !hol.t ? 'menu' : 'none';
      if (!g.mode) return;
      release(); g.x = e.clientX; g.y = e.clientY; dx = dy = 0;
      if (g.mode === 'none') return;
      dragging = true; const ae = document.activeElement; if (g.mode !== 'menu' && ae && ae.matches('input, textarea')) ae.blur();
      if (g.mode === 'pager') { if (hop) { hop = null; pos.set(idx(S.tab)); } held = true; g.o = pos.v; }
      else if (g.mode === 'drawer') { if (!dra.v) drawerFill(); g.o = dra.v; }
      else if (g.mode === 'menu') { if (!men.v) { const v = men.v; menuOpen(true); men.set(v); men.t = 1; } g.o = men.v; }
      else { g.L = topL(); g.o = g.L.nx.v; g.ask = g.L.type === 'editor' && dirty && !g.L.force; }
      g.det = Math.round(g.o); try { e.target.setPointerCapture(e.pointerId); } catch (x) { }
    }
    const notch = v => { const r = clamp(Math.round(v), 0, LAST); if (r !== g.det) { g.det = r; buzz(1); } }, cur = idx(S.tab);
    if (g.mode === 'pager') { const v = rub(g.o - dx / VW, Math.max(0, cur - 1), Math.min(LAST, cur + 1)); pos.set(v); notch(v); }
    else if (g.mode === 'drawer') { const v = rub(g.o + dx / Math.min(296, VW - 72), 0, 1), was = dra.t; dra.set(v); dra.t = was; notch(v); }
    else if (g.mode === 'menu') { const v = Math.max(0, rub(g.o - dy / menuH, 0, 1)); men.set(v); men.t = 1; notch(v); }
    else if (g.mode === 'back') { const v = Math.max(0, g.o + dx / VW * (g.ask ? .4 : 1)); g.L.nx.set(v); notch(v); }
    else if (g.mode === 'hold') { const p = document.elementFromPoint(e.clientX, e.clientY), b = p && p.closest('.nav-hold button'); if (b !== g.hot) { g.hot && g.hot.classList.remove('hot'); b && b.classList.add('hot'); g.hot = b; if (b) buzz(1); } }
  });
  function end(e, cancel) {
    if (!g || e.pointerId !== g.id) return; release(); const k = g, vx = cancel ? 0 : speed(0), vy = cancel ? 0 : speed(1); g = null; held = dragging = false;
    if (k.mode && k.mode !== 'none') mute = performance.now() + 60;
    if (k.mode === 'pager') { const w = -vx / VW, c = idx(S.tab), n = clamp(Math.abs(w) > .9 ? c + Math.sign(w) : Math.round(pos.v), Math.max(0, c - 1), Math.min(LAST, c + 1)); if (go(ORDER[n], w) && n !== k.det) buzz(1); }
    else if (k.mode === 'drawer') { const w = vx / 296; drawerOpen(dra.v + w * .16 > .5, w); }
    else if (k.mode === 'menu') { const w = -vy / menuH; menuOpen(men.v + w * .25 > .5, w); }
    else if (k.mode === 'back') {
      const w = vx / VW, ok = topL() === k.L && k.L.nx.v / (k.ask ? .4 : 1) + w * .18 > .42;
      if (!ok || k.ask) k.L.nx.to(0, k.ask ? 0 : w); else k.L.nx.to(1, w);
      if (ok) { buzz(2); back(); }
    }
    else if (k.mode === 'hold' && k.hot) { buzz(2); mute = 0; k.hot.click(); mute = performance.now() + 60; }
  }
  document.addEventListener('pointerup', e => end(e)); document.addEventListener('pointercancel', e => end(e, true));
  /* Safari oublie parfois la fin d’un geste (élément retiré, appel, retour au bureau) : sans ce filet, tout resterait figé. */
  const rescue = () => { const k = g; if (k) setTimeout(() => { if (g === k) end({ pointerId: k.id }, true); }, 60); };
  document.addEventListener('touchend', e => { if (!e.touches.length) rescue(); }, { passive: true }); document.addEventListener('touchcancel', rescue, { passive: true }); addEventListener('blur', rescue); document.addEventListener('visibilitychange', rescue);
  document.addEventListener('click', e => {
    if (performance.now() < mute && e.isTrusted) { e.preventDefault(); e.stopPropagation(); return; }
    if (dra.t && e.target.closest('#root')) { e.preventDefault(); e.stopPropagation(); closeAny(); }
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheets.length && !layers.length && closeAny()) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);

  /* ---------- Actions ---------- */
  A_.tab = (x, b, e) => { if (b && b.closest('.dock')) return dockTab(x, e); if (S.tab === x) { panes[x].scrollTo({ top: 0, behavior: 'smooth' }); return; } if (men.t) menuOpen(false); go(x); };
  function dockTab(x, e) { const at = e.detail ? [e.clientX, e.clientY] : null; if (sea.t) return void closeAny(); if (x === S.tab) { menuOpen(!men.t); if (men.t) play(x); buzz(2, at); } else { A_.tab(x); buzz(1, at); } }
  A_.findOpen = (x, b, e) => { buzz(1, [e.clientX, e.clientY]); find(true); };
  A_.findClose = () => closeAny();
  A_.askCoach = x => { if (S.tab !== 'coach') go('coach'); A_.coachSuggest(x); };
  A_.drawer = () => { buzz(1); drawerOpen(true); };
  /* Une action choisie dans la barre, le tiroir ou la recherche referme ce qui l’a ouverte, même si elle n’ouvre qu’un panneau. */
  document.addEventListener('click', e => { if (e.target.closest('.dock-menu [data-a], .nav-hold [data-a], .nav-res [data-a], .drawer [data-a]')) reset(); });
  addEventListener('resize', () => { VW = innerWidth; Object.values(panes).forEach(p => { p.ph = 0; title(p); }); if (E.bar) draw(); });
  /* Bord de l’écran : Safari y a son propre retour, qui jouerait une deuxième animation par-dessus la nôtre. */
  document.addEventListener('touchstart', e => { const x = e.touches[0].clientX; if (e.touches.length === 1 && e.cancelable && (x < 18 || x > VW - 18) && e.target.closest('#root, .layer') && !e.target.closest('button, a, input, textarea, select, .nav-bar')) e.preventDefault(); }, { passive: false });
  /* Bouton Retour : l’écran part tout de suite, sans attendre que le navigateur confirme. */
  function hint(L) { if (!L.nx || still.matches || L.el.classList.contains('modal')) return; L.el.inert = true; if (L.nx.t !== 1) L.nx.to(1, 0); }
  return { render, enter, leave, hint, moving: () => live.size > 0 || dragging && performance.now() - touched < 700, buzz, toEnd: () => { const p = panes[S.tab]; p.scrollTop = p.scrollHeight; } };
})();
function renderRoot() { NAV.render(); }
