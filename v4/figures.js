/* FAABTRACK — moteur des illustrations animées d’exercices. Dessins originaux, minimalistes : silhouette
   anatomique, muscle principal en doré, muscles secondaires en doré pâle, dans un carré 100×100.
   Le personnage est un squelette aux os de longueur FIXE : on règle des angles, ou un point tenu (main sur la
   barre, pied au sol) dont le coude ou le genou se déduit. Rien ne rétrécit pendant le mouvement.
   Angles en degrés : 0 = vers le bas, 90 = devant, 180 = vers le haut, -90 = derrière.
   Les mouvements eux-mêmes sont dans moves.js. */
'use strict';
/* « Réduire les animations » du téléphone est respecté, sauf si la personne active les animations pour FAABTRACK. */
const MOTIONKEY = 'faab-motion', systemCalm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
let motionOn = false; try { motionOn = localStorage.getItem(MOTIONKEY) === 'on'; } catch (e) { }
const motionForced = () => motionOn, reducedMotion = () => systemCalm() && !motionOn;
const applyMotion = () => document.documentElement.classList.toggle('calm', reducedMotion());
function setMotion(on) { motionOn = on; try { on ? localStorage.setItem(MOTIONKEY, 'on') : localStorage.removeItem(MOTIONKEY); } catch (e) { } applyMotion(); }
if (typeof document !== 'undefined' && document.documentElement) { applyMotion(); try { matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', applyMotion); } catch (e) { } }
window.FIG = (() => {
  const C = { bg: '#151517', ring: 'rgba(205,187,142,.32)', skin: '#e0c8ae', shade: '#c3a486', line: '#a98b6e', far: '#94806c', farLine: '#7f6d5b', hair: '#4b3a2e', wear: '#59606d', wearD: '#474d58', wearFar: '#3d424b', shoe: '#d9d6cf', shoeFar: '#827f79', sole: '#f6f3ec', gold: '#d79a2b', goldHi: '#f0bd58', soft: 'rgba(229,170,66,.52)',
    eq: '#5b5d66', eq2: '#36373d', eqHi: '#7d7f89', steel: '#a9a8a6', cable: '#b9b4a8', band: '#c0705a', rubber: '#43454d', ball: '#7a5a48', wood: '#7b6552', cut: 'rgba(58,42,30,.62)' };
  const L = { to: 29, hd: 12.6, ua: 15, fa: 14, th: 18.5, sh: 18, ft: 8, sw: 10.5, hw: 5 };
  const rad = a => a * Math.PI / 180, deg = a => a * 180 / Math.PI, f1 = n => Math.round(n * 100) / 100;
  const go = (p, a, d) => [p[0] + Math.sin(rad(a)) * d, p[1] + Math.cos(rad(a)) * d];
  const at = (p, dx, dy) => [p[0] + dx, p[1] + dy];
  const mid = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), dirOf = (a, b) => deg(Math.atan2(b[0] - a[0], b[1] - a[1]));

  /* ---------- Formes : [balise, attributs]. Leur nombre et leur ordre ne changent jamais pendant un mouvement :
     l’animation ne met à jour que des attributs (fluide sur iPhone, sans filtre SVG). ---------- */
  const l = (a, b, w = 2.5, c = C.eq, x) => ['line', { x1: f1(a[0]), y1: f1(a[1]), x2: f1(b[0]), y2: f1(b[1]), stroke: c, 'stroke-width': w, 'stroke-linecap': 'round', ...x }];
  const r = (x, y, w, h, c = C.eq, rx = 2) => ['rect', { x: f1(x), y: f1(y), width: f1(w), height: f1(h), rx, fill: c }];
  const o = (p, R, c, st, sw = 1) => ['circle', { cx: f1(p[0]), cy: f1(p[1]), r: R, fill: c, ...(st ? { stroke: st, 'stroke-width': sw } : {}) }];
  const path = (d, a) => ['path', { d, ...a }];
  /* Contour lisse passant par tous les points. */
  function smooth(P, open) {
    const n = P.length, q = i => (open ? P[Math.max(0, Math.min(n - 1, i))] : P[(i + n) % n]); let d = `M${f1(P[0][0])} ${f1(P[0][1])}`;
    for (let i = 0; i < (open ? n - 1 : n); i++) { const a = q(i - 1), b = q(i), c = q(i + 1), e = q(i + 2); d += `C${f1(b[0] + (c[0] - a[0]) / 6)} ${f1(b[1] + (c[1] - a[1]) / 6)} ${f1(c[0] - (e[0] - b[0]) / 6)} ${f1(c[1] - (e[1] - b[1]) / 6)} ${f1(c[0])} ${f1(c[1])}`; }
    return open ? d : d + 'Z';
  }
  /* Repère le long d’un os : t = avancée de 0 à 1, w = écart (positif vers l’avant, ou vers l’extérieur de face), e = dépassement. */
  const along = (a, b, s = 1, ang) => { const d = dist(a, b), A = d > .6 || ang == null ? dirOf(a, b) : ang, u = go([0, 0], A, 1), n = go([0, 0], A + 90, s); return ([t, w, e = 0]) => [a[0] + u[0] * (t * d + e) + n[0] * w, a[1] + u[1] * (t * d + e) + n[1] * w]; };
  const blob = (F, pts, fill, x) => path(smooth(pts.map(F)), { fill, ...x });
  const crease = (F, pts, c = C.line, w = .7) => path(smooth(pts.map(F), true), { fill: 'none', stroke: c, 'stroke-width': w, 'stroke-linecap': 'round' });
  /* Muscle doré, avec un reflet qui lui donne du volume. */
  function gold(F, pts, main) {
    if (!main) return [blob(F, pts, C.soft)];
    const n = pts.length, c = pts.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n, s[2] + (p[2] || 0) / n], [0, 0, 0]);
    return [blob(F, pts, C.gold), blob(F, pts.map(p => [c[0] + (p[0] - c[0]) * .62, c[1] + (p[1] - c[1]) * .42, c[2] + ((p[2] || 0) - c[2]) * .62]), C.goldHi, { opacity: .55 })];
  }

  /* ---------- Contours anatomiques (de profil : + = avant ; de face : + = extérieur) ---------- */
  const S = {
    ua: [[0, .2, -3.9], [.02, 3.4], [.22, 3.7], [.5, 3.6], [.85, 2.7], [1, 0, 2.5], [.88, -2.8], [.55, -3.8], [.22, -4.1], [.02, -3.5]],
    fa: [[0, 0, -2.6], [.05, 2.6], [.26, 3.2], [.6, 2.3], [.92, 1.6], [1, 0, .4], [.92, -1.6], [.6, -2.1], [.25, -2.9], [.05, -2.6]],
    hand: [[0, 0, -2.4], [0, 1.9, -1.4], [0, 2.5, .8], [0, 1.4, 2.7], [0, -.8, 2.9], [0, -2.2, 1.3], [0, -1.9, -1.3]],
    th: [[0, .2, -5.6], [.02, 4.8], [.3, 5.7], [.65, 5], [.92, 3.7], [1, .3, 3.6], [.95, -3.2], [.65, -4.3], [.3, -5.6], [.04, -5.6]],
    sh: [[0, .4, -3.4], [.03, 3.3], [.2, 3], [.6, 2.2], [.95, 1.9], [1, 0, 1.4], [.95, -1.9], [.68, -2.4], [.36, -4.5], [.14, -3.8], [.02, -2.8]],
    shoe: [[-2.6, -1.4], [-3, 1.6], [-2.4, 3.4], [2.6, 3.4], [7.4, 3.4], [8.7, 2.4], [7.3, .7], [4, -.8], [2.2, -2.6], [-1.6, -2.7]],
    ear: 1.35
  };
  const S2 = {
    ua: [[0, 0, -3.4], [.04, 3.8], [.25, 4], [.55, 3], [.88, 2.5], [1, 0, 2.3], [.88, -2.4], [.5, -3.3], [.2, -3.2], [.04, -2.6]],
    th: [[0, .2, -4.8], [.04, 4.8], [.35, 5.4], [.7, 4.4], [.95, 3.4], [1, 0, 3.2], [.95, -3.3], [.7, -3.9], [.35, -4.6], [.06, -4.6]],
    sh: [[0, 0, -3], [.05, 2.9], [.32, 3.8], [.65, 2.6], [.95, 1.8], [1, 0, 1.2], [.95, -1.8], [.6, -2.8], [.3, -3.7], [.05, -2.9]],
    shoe: [[0, -2.1, -1.8], [0, -2.5, 1.4], [0, -2.1, 3.6], [0, 1, 4], [0, 3.4, 3.4], [0, 3, 1.2], [0, 2.1, -1.8]]
  };
  const M = {   /* membres, de profil */
    biceps: ['ua', [[.2, .3], [.22, 3], [.48, 3.7], [.76, 3], [.95, 1.2], [.75, .3], [.45, -.2]]],
    triceps: ['ua', [[.14, -.6], [.18, -3.6], [.5, -3.9], [.8, -2.8], [.95, -1.2], [.72, -.4], [.4, -.1]]],
    shoulders: ['ua', [[0, .2, -3.9], [.04, 3.5], [.24, 3.5], [.44, .5], [.24, -3.7], [.03, -3.6]]],
    forearms: ['fa', [[.04, 0], [.08, 2.5], [.28, 3], [.62, 1.9], [.78, 0], [.6, -1.7], [.25, -2.7], [.08, -2.2]]],
    quadriceps: ['th', [[.1, .8], [.12, 4.8], [.34, 5.5], [.68, 4.7], [.93, 3], [.86, .8], [.5, .2]]],
    hamstrings: ['th', [[.16, -.8], [.17, -5.3], [.4, -5], [.75, -3.7], [.96, -2.6], [.86, -.8], [.5, -.5]]],
    adductors: ['th', [[.06, 0], [.12, 2.4], [.4, 2.6], [.74, 1], [.8, -.6], [.4, -2.2], [.1, -2]]],
    abductors: ['th', [[0, .4, -5.4], [.02, 3.6], [.16, 2.6], [.3, 0], [.12, -3.4], [0, -3.8, -2]]],
    calves: ['sh', [[.04, -.6], [.1, -3.3], [.34, -4.3], [.58, -2.9], [.7, -1.4], [.5, -.1], [.25, .2]]]
  };
  const M2 = {   /* membres, de face ou de dos */
    biceps: ['ua', [[.28, -2.2], [.32, 1.8], [.55, 2.4], [.84, 1.5], [.94, 0], [.82, -1.7], [.5, -2.6]]],
    triceps: ['ua', [[.24, -2.4], [.26, 2.8], [.55, 2.6], [.78, 1.9], [.92, 0], [.78, -1.8], [.5, -2.8]]],
    shoulders: ['ua', [[0, 0, -3.4], [.04, 3.7], [.26, 3.8], [.46, 1.6], [.36, -.8], [.16, -2.6], [.03, -2.6]]],
    forearms: ['fa', [[.05, 0], [.1, 2.4], [.28, 2.9], [.62, 1.8], [.76, 0], [.6, -1.6], [.25, -2.5], [.1, -2.1]]],
    quadriceps: ['th', [[.1, -1.6], [.12, 4.2], [.38, 4.9], [.72, 3.9], [.94, 2], [.94, -1.8], [.72, -2.6], [.4, -2]]],
    hamstrings: ['th', [[.16, -3.8], [.15, 4], [.42, 4.4], [.78, 3.2], [.94, 2.4], [.88, 0], [.94, -2.6], [.74, -3.2], [.42, -3.9]]],
    adductors: ['th', [[.02, -1.4], [.06, -4.6], [.36, -4.5], [.7, -3.6], [.78, -2.6], [.45, -1.3], [.2, .4]]],
    abductors: ['th', [[0, 1.4, -4.6], [.02, 4.6], [.22, 5], [.42, 3.8], [.24, 1.8], [.04, .4]]],
    calves: ['sh', [[.06, 0], [.1, 2.5], [.32, 3.4], [.56, 2.4], [.6, .5], [.56, -2.2], [.3, -3.3], [.1, -2.5]]]
  };
  /* Buste de profil : t le long du dos (0 hanche, 1 épaule), w vers l’avant. */
  const T = [[-.17, .6], [-.13, 4.6], [.04, 5.2], [.25, 4.8], [.5, 5.2], [.76, 6.7], [.94, 5.6], [1.08, 2.6], [1.13, -.4], [1.06, -3.6], [.88, -5.9], [.64, -5.6], [.36, -4.1], [.12, -5.6], [-.06, -6.8], [-.18, -4.6]];
  const MT = {
    chest: [[.96, .6], [.93, 5], [.78, 6.4], [.63, 5.3], [.64, 1.8], [.8, -.2]],
    abdominals: [[.6, 2], [.58, 5.1], [.36, 4.7], [.08, 4.9], [-.04, 3.6], [.1, 1.8], [.36, 1.6]],
    lats: [[.84, -.6], [.8, -5.4], [.6, -5.2], [.34, -3.7], [.28, -1.6], [.5, .8], [.7, 1.4]],
    'middle back': [[.95, -2.2], [.88, -5.6], [.7, -5.4], [.6, -3.6], [.7, -1.4], [.85, -.8]],
    'lower back': [[.46, -1.4], [.43, -4.1], [.22, -4.5], [.03, -5.4], [.05, -2.4], [.25, -1.4]],
    traps: [[1.24, -2.6], [1.08, -3.7], [.9, -5.5], [.78, -5], [.9, -2.4], [1.06, -.6], [1.22, -.6]],
    glutes: [[.13, -1.4], [.11, -5.6], [-.05, -6.7], [-.17, -5.6], [-.2, -2.2], [-.08, 1], [.05, .8]]
  };

  /* ---------- Squelette ---------- */
  /* Point tenu : renvoie [angle du 1er os, angle du 2e]. s = -1 le coude (plie vers l’avant), +1 le genou. */
  function reach(from, to, a, b, s) {
    const dx = to[0] - from[0], dy = to[1] - from[1], d = Math.min(a + b - .02, Math.max(Math.abs(a - b) + .02, Math.hypot(dx, dy)));
    const A = deg(Math.atan2(dx, dy)), al = deg(Math.acos((a * a + d * d - b * b) / (2 * a * d))), be = deg(Math.acos((b * b + d * d - a * a) / (2 * b * d)));
    return [A + s * al, A - s * be];
  }
  function side(z, over) {
    const to = z.to, up = to - (z.cv || 0);
    let hip = z.hip, bend, sh;
    if (hip) { bend = go(hip, to, L.to / 2); sh = go(bend, up, L.to / 2); }
    else { sh = z.sh; bend = go(sh, up + 180, L.to / 2); hip = go(bend, to + 180, L.to / 2); }
    const hd = z.hd == null ? up : z.hd, j = { hip, bend, sh, head: go(sh, hd, L.hd), hd, up, to };
    const limb = (y, dx, dy) => {
      const A = at(sh, dx, dy), H = at(hip, dx, dy), w = y.w && at(y.w, dx, dy), k = y.k && at(y.k, dx, dy);
      const [u, f] = w ? reach(A, w, L.ua, L.fa, -1) : y.a, [t, s] = k ? reach(H, k, L.th, L.sh, 1) : y.l;
      const cz = y.az ? Math.cos(rad(y.az)) : 1, cf = y.azf ? Math.cos(rad(y.azf)) : 1, ct = y.lz ? Math.cos(rad(y.lz)) : 1;
      const px = (p, a, d, c) => { const q = go(p, a, d); return [p[0] + (q[0] - p[0]) * c, q[1]]; };
      const el = px(A, u, L.ua, cz), kn = px(H, t, L.th, ct), an = go(kn, s, L.sh);
      return { sh: A, hip: H, el, wr: px(el, f, L.fa, cf), kn, an, foot: y.ft == null ? (y.k ? 76 : s + 82) : y.ft, ang: { u, f, t, s } };
    };
    const F = { ...z, ...(over || {}) };
    if (over && over.a) delete F.w; if (over && over.l) delete F.k;
    return { j: { ...j, ...limb(z, 0, 0) }, far: limb(F, z.fx == null ? -2.2 : z.fx, z.fy == null ? -.6 : z.fy) };
  }
  /* De face (ou de dos). c = milieu du bassin, ln = inclinaison du buste vers la droite de l’image. Bras a/w et jambes
     l/k pour le côté gauche de l’image, a2/w2 et l2/k2 pour l’autre s’il diffère. Angles positifs = on s’écarte du corps. */
  function front(z, p) {
    const c = z.c || [50, z.y + L.to], ln = z.ln || 0, U = go([0, 0], 180 - ln, 1), R = [-U[1], U[0]];
    const F = (x, t) => [c[0] + U[0] * t * L.to + R[0] * x, c[1] + U[1] * t * L.to + R[1] * x], q = { F, c, ln };
    q.neck = F(0, 1); const hd = z.hd == null ? ln : z.hd; q.head = go(q.neck, 180 - hd, L.hd); q.hd = hd;
    const thl = p.thl || L.th, limb = g => {
      const two = g > 0, S0 = at(F(g * L.sw * (z.sq || 1), 1), 0, -((two && z.up2 != null ? z.up2 : z.up) || 0)), hw = z.hx == null ? L.hw : z.hx, hr = rad(z.hl || 0), H = [c[0] + g * hw * Math.cos(hr), c[1] + g * hw * Math.sin(hr)];
      const out = (P, a, d, cz = 1) => [P[0] + g * Math.sin(rad(a)) * d * cz, P[1] + Math.cos(rad(a)) * d], loc = P => [P[0] * g, P[1]];
      const a = two && z.a2 ? z.a2 : two && z.w2 ? null : z.a, w = two && z.w2 ? z.w2 : two && z.a2 ? null : z.w && (two ? [100 - z.w[0], z.w[1]] : z.w);
      const [u, f] = w ? reach(loc(S0), loc(w), L.ua, L.fa, z.eb == null ? -1 : z.eb) : a || [0, 0];
      const zz = two && z.az2 != null ? z.az2 : z.az, zf = two && z.azf2 != null ? z.azf2 : z.azf != null ? z.azf : zz, cz = zz == null ? 1 : Math.cos(rad(zz)), cf = zf == null ? 1 : Math.cos(rad(zf));
      const el = out(S0, u, L.ua, cz), wr = out(el, f, L.fa, cf);
      const l1 = two && z.l2 ? z.l2 : two && z.k2 ? null : z.l, k = two && z.k2 ? z.k2 : two && z.l2 ? null : z.k && (two ? [100 - z.k[0], z.k[1]] : z.k);
      const [t, s] = k ? reach(loc(H), loc(k), L.th, L.sh, z.kb == null ? 1 : z.kb) : l1 || [2, 0], tl = two && z.tl2 != null ? z.tl2 : z.tl != null ? z.tl : thl, sl = two && z.sl2 != null ? z.sl2 : z.sl == null ? L.sh : z.sl;
      const kn = out(H, t, k ? L.th : tl), an = out(kn, s, k ? L.sh : sl);
      return { g, sh: S0, el, wr, hip: H, kn, an, ang: { u, f, t, s } };
    };
    return { j: { ...q, ...limb(-1) }, far: { ...q, ...limb(1) } };
  }
  /* Avant le premier affichage, les positions clés d’un mouvement sont mises au même format : si un membre est donné tantôt par
     ses angles, tantôt par un point tenu, tout passe en points ; une valeur absente d’une position reprend sa valeur naturelle. */
  function normal(p) {
    const face = p.view === 'front' || p.view === 'back', solve = (z, over) => (face ? front(z, p) : side(z, over));
    const PAIRS = [['a', 'w'], ['l', 'k'], ['a2', 'w2'], ['l2', 'k2']];
    const last = z => { z = { ...z }; for (const [u, v] of PAIRS) if (z[u] && z[v]) { const K = Object.keys(z); delete z[K.indexOf(u) > K.indexOf(v) ? v : u]; } for (const n in z) if (z[n] === undefined) delete z[n]; return z; };
    const K = p.k.map(last), some = (A, n) => A.some(z => z[n] != null);
    const fill = (A, J, pairs, off) => {
      for (const [u, v] of pairs) if (some(A, u) && some(A, v)) A.forEach((z, i) => { if (z[u]) { const q = J(i)[u[1] ? 'far' : off ? 'far' : 'j'], e = u[0] === 'a' ? q.wr : q.an; z[v] = off ? [e[0] - off(i)[0], e[1] - off(i)[1]] : [e[0], e[1]]; delete z[u]; } });
    };
    const rest = K.map(z => solve(z)), foot = K.map((z, i) => rest[i].j.foot);
    fill(K, i => rest[i], face ? PAIRS : PAIRS.slice(0, 2));
    const DEFAULT = { cv: 0, ln: 0, up: 0, up2: 0, hl: 0, az: 0, azf: 0, lz: 0, wa: 0 };
    K.forEach((z, i) => {
      if (some(K, 'hd') && z.hd == null) z.hd = face ? z.ln || 0 : z.to - (z.cv || 0);
      if (!face && (some(K, 'ft') || some(p.k, 'l') && some(p.k, 'k')) && z.ft == null) z.ft = foot[i];
      for (const n in DEFAULT) if (some(K, n) && z[n] == null) z[n] = DEFAULT[n];
    });
    const q = { ...p, k: K };
    if (p.f && !face) {
      let F = p.f.map(last); if (F.length === 1) F = K.map(() => ({ ...F[0] }));
      if (F.length === K.length) {
        const far = F.map((o, i) => side({ ...K[i], ft: o.l || o.k ? null : K[i].ft }, o).far), off = i => [K[i].fx == null ? -2.2 : K[i].fx, K[i].fy == null ? -.6 : K[i].fy];
        for (const [u, v] of PAIRS.slice(0, 2)) if (some(F, u) || some(F, v)) F.forEach((o, i) => { if (!o[u] && !o[v]) { if (K[i][u]) o[u] = K[i][u]; else o[v] = K[i][v]; } });
        const mixed = some(F, 'l') && some(F, 'k'); fill(F, i => ({ far: far[i] }), PAIRS.slice(0, 2), off);
        F.forEach((o, i) => { if ((some(F, 'ft') || mixed || ((o.l || o.k) && some(K, 'ft'))) && o.ft == null) o.ft = far[i].foot; for (const n of ['az', 'azf', 'lz', 'wa']) if (some(F, n) && o[n] == null) o[n] = K[i][n] || 0; });
      }
      q.f = F;
    }
    return q;
  }
  /* Position au temps t (0 = départ, 1 = fin) ; courbe continue quand il y a plus de deux positions clés. Un cycle (loop) se referme. */
  function params(K, t, loop, turn) {
    const N = K.length, n = loop ? N : N - 1; if (!n) return K[0];
    const x = loop ? ((t % 1) + 1) % 1 * n : Math.min(n, Math.max(0, t * n)), k = Math.min(n - 1, Math.floor(x)), u = x - k;
    const v = (a, b, c, d) => { if (n === 1) return b + (c - b) * u; const m0 = (c - a) / 2, m1 = (d - b) / 2, q = u * u, w = q * u; return (2 * w - 3 * q + 1) * b + (w - 2 * q + u) * m0 + (3 * q - 2 * w) * c + (w - q) * m1; };
    const lap = i => { const z = K[((i % N) + N) % N], q = Math.floor(i / N); if (!turn || !q) return z; const w = { ...z }; for (const m in turn) if (z[m]) w[m] = z[m].map(d => d + turn[m] * q); return w; };   /* turn : tours complets d’un bras ou d’une jambe */
    const g = i => (loop ? lap(i) : K[Math.max(0, Math.min(n, i))]), A = g(k - 1), B = g(k), D = g(k + 1), E = g(k + 2), res = {};
    for (const key of Object.keys(B)) res[key] = Array.isArray(B[key]) ? B[key].map((_, i) => v(A[key][i], B[key][i], D[key][i], E[key][i])) : typeof B[key] === 'number' ? v(A[key], B[key], D[key], E[key]) : B[key];
    return res;
  }
  /* half : marche, course, vélo… le membre éloigné refait le même geste avec un demi-cycle de décalage. */
  function limbOnly(z) { const q = {}; for (const k of ['a', 'w', 'l', 'k', 'ft', 'az', 'azf', 'lz']) if (z[k] !== undefined) q[k] = z[k]; return q; }
  function joints(key, t) {
    const p = typeof key === 'string' ? P[key] : key, z = params(p.k, t, p.loop, p.turn);
    const R = p.view === 'front' || p.view === 'back' ? front(z, p) : side(z, p.half ? limbOnly(params(p.k, t + .5, true, p.turn)) : p.f ? params(p.f, t, p.loop) : null);
    z.t = t; R.z = z; R.j.wa = R.far.wa = z.wa || 0; return R;
  }

  /* ---------- Dessin ---------- */
  const shoeFrame = (an, ang) => { const e = go([0, 0], ang + 14, 1), n = go([0, 0], ang - 76, 1); return ([x, y]) => [an[0] + e[0] * x + n[0] * y, an[1] + e[1] * x + n[1] * y]; };
  function legSide(q, far) {
    const T1 = along(q.hip, q.kn, 1, q.ang.t), S1 = along(q.kn, q.an, 1, q.ang.s), F1 = shoeFrame(q.an, q.foot), c = far ? C.far : C.skin;
    const A = [blob(S1, S.sh, c), blob(F1, S.shoe, far ? C.shoeFar : C.shoe), ['path', { d: smooth([[-2.6, 3.1], [2, 3.3], [7.8, 3.1]].map(F1), true), fill: 'none', stroke: far ? '#a19d95' : C.sole, 'stroke-width': 1.1, 'stroke-linecap': 'round' }], blob(T1, S.th, c)];
    if (!far) A.push(blob(S1, [[.06, -.2], [.12, -3.7], [.36, -4.4], [.68, -2.3], [.95, -1.8], [.7, -.6], [.35, -1.2]], C.shade, { opacity: .55 }), blob(T1, [[.5, -.8], [.5, -4.8], [.72, -4], [.95, -3], [.98, -.6], [.75, -1.6]], C.shade, { opacity: .55 }), crease(S1, [[-.02, 2.6], [.06, 1.2], [.13, 2.1]]));
    A.push(blob(T1, [[0, .2, -5.9], [.02, 5.1], [.26, 6.1], [.5, 6], [.53, .4], [.49, -5.6], [.26, -6.1], [.03, -6]], far ? C.wearFar : C.wear));
    if (!far) A.push(crease(T1, [[.51, 5.2], [.535, .2], [.5, -4.8]], C.wearD, 1));
    return A;
  }
  function armSide(q, far) {
    const U1 = along(q.sh, q.el, 1, q.ang.u), F1 = along(q.el, q.wr, 1, q.ang.f), c = far ? C.far : C.skin, flex = Math.max(0, Math.min(1, (q.ang.f - q.ang.u) / 140));
    const ua = S.ua.map((p, i) => (i === 2 || i === 3 ? [p[0], p[1] + flex * .9] : p)), H = along(q.wr, go(q.wr, q.ang.f + (q.wa || 0), 1), 1);
    const hand = S.hand.map(([, w, e]) => [0, w, e]);
    return { ua, U1, F1, cut: far ? [] : [blob(U1, ua, 'none', { stroke: C.cut, 'stroke-width': 1.5 }), blob(F1, S.fa, 'none', { stroke: C.cut, 'stroke-width': 1.5 })],
      body: [blob(U1, ua, c), blob(F1, S.fa, c), blob(H, hand, c), ...(far ? [] : [blob(U1, [[.2, -1.6], [.25, -4], [.55, -3.7], [.88, -2.6], [.96, -.6], [.7, -1.9], [.4, -2.3]], C.shade, { opacity: .55 }), blob(F1, [[.08, -.8], [.12, -2.7], [.3, -2.8], [.65, -2], [.9, -1.5], [.6, -.9]], C.shade, { opacity: .55 }), crease(U1, [[.24, 2.9], [.36, .6], [.27, -2.6]], C.line, .55)])] };
  }
  const flexed = (pts, q) => { const k = Math.max(0, Math.min(1, (q.ang.f - q.ang.u) / 140)); return pts.map(p => (p[1] > 2.4 ? [p[0], p[1] + k * .9, p[2]] : p)); };
  function headSide(j) {
    const e = go([0, 0], j.hd - 90, 1), u = go([0, 0], j.hd, 1), F = ([x, y]) => [j.head[0] + e[0] * x + u[0] * y, j.head[1] + e[1] * x + u[1] * y];
    return [blob(F, [[0, 6.6], [3.4, 5.8], [5.2, 3.4], [5.2, 1.2], [6.8, -1.1], [5.5, -1.9], [5.6, -3.4], [5, -5.6], [3.2, -6.4], [.2, -4.8], [-3.4, -4.4], [-5.6, -1.4], [-5.8, 2.2], [-4, 5.4]], C.skin),
      blob(F, [[5, 3.5], [4.4, 6], [.8, 7.5], [-4, 6.3], [-6.4, 2.4], [-6.2, -1.6], [-4.4, -4], [-2.6, -2.6], [-1.9, .4], [-.2, 1.2], [1.4, 3.4]], C.hair), o(F([-.7, -.7]), S.ear, C.shade)];
  }
  function neckSide(j) { const a = go(j.sh, j.up, 1.5), b = go(j.head, j.hd, -1.5), N = along(a, b); return [blob(N, [[0, -3.6], [.4, -2.7], [1, -2.8], [1, 2.6], [.45, 2.5], [0, 4.2]].map(([t, w]) => [t, -w]), C.skin)]; }
  /* Repère du buste courbé : la colonne suit bassin → courbure → épaules. */
  function spine(j) {
    const B = t => { const u = 1 - t; return [u * u * j.hip[0] + 2 * u * t * j.bend[0] + t * t * j.sh[0], u * u * j.hip[1] + 2 * u * t * j.bend[1] + t * t * j.sh[1]]; };
    return ([t, w, e = 0]) => { const c = Math.max(0, Math.min(1, t)), q = B(c), a = j.to + (j.up - j.to) * c, n = go([0, 0], a - 90, 1), p = go(q, a, (t - c) * L.to + e); return [p[0] + n[0] * w, p[1] + n[1] * w]; };
  }
  const SYN = { shoulders: 'shoulders', delts: 'shoulders', abs: 'abdominals', quads: 'quadriceps', hams: 'hamstrings' }, nm = m => SYN[m] || m;

  function shapes(p, t = 0) {
    const { j, far, z } = joints(p, t), Q = [], add = x => { if (!x) return; if (Array.isArray(x[0])) x.forEach(add); else if (x.length) Q.push(x); }, call = f => { if (f) add(typeof f === 'function' ? f(j, far, z) : f); };
    const hi = (p.hi || []).map(nm), lo = (p.lo || []).map(nm).filter(m => !hi.includes(m)), on = m => (hi.includes(m) ? 2 : lo.includes(m) ? 1 : 0);
    const paint = (set, bone, F, pts0, adj) => { for (const m in set) if (set[m][0] === bone && on(m)) add(gold(F, adj ? adj(set[m][1], m) : set[m][1], on(m) === 2)); };
    call(p.back);
    if (p.view === 'front' || p.view === 'back') {
      const dos = p.view === 'back', sides = [j, far], F = ([x, t]) => j.F(x, t), both = f => [-1, 1].forEach(s => f(q => ([x, t]) => j.F(x * s, t)));
      const half = (pts, c, x) => both(m => add(path(smooth(pts.map(m())), { fill: c, ...x }))), mus = (n, pts) => { if (on(n)) both(m => add(gold(m(), pts, on(n) === 2))); };
      const leg = q => { const T1 = along(q.hip, q.kn, q.g, q.g * q.ang.t), S1 = along(q.kn, q.an, q.g, q.g * q.ang.s), fo = along(q.an, go(q.an, (z.fa == null ? q.g * q.ang.s : z.fa), 1), q.g);
        add([blob(fo, S2.shoe, C.shoe), blob(S1, S2.sh, C.skin), blob(T1, S2.th, C.skin), blob(S1, [[.1, -.8], [.12, -2.8], [.32, -3.6], [.62, -2.6], [.9, -1.7], [.6, -1.2]], C.shade, { opacity: .5 }), dos ? crease(T1, [[.97, -2], [1, 0], [.97, 2]]) : crease(T1, [[.93, -1.8], [1, -.4, 1.4], [.93, 1.8]]),
          blob(T1, [[0, .2, -5.2], [.02, 5.2], [.3, 5.9], [.52, 5.7], [.54, 0], [.52, -5], [.3, -5.1], [.02, -4.9]], C.wear)]);
        for (const m of ['quadriceps', 'adductors', 'abductors', 'hamstrings']) if (on(m) && (dos ? m !== 'quadriceps' : m !== 'hamstrings')) add(gold(T1, M2[m][1], on(m) === 2)); if (on('calves')) add(gold(S1, M2.calves[1], on('calves') === 2)); };
      const arm = q => { const U1 = along(q.sh, q.el, q.g, q.g * q.ang.u), F1 = along(q.el, q.wr, q.g, q.g * q.ang.f), H = along(q.wr, go(q.wr, dist(q.el, q.wr) > 1 ? dirOf(q.el, q.wr) : 0, 1), q.g);
        add([blob(U1, S2.ua, 'none', { stroke: C.cut, 'stroke-width': 1.3 }), blob(F1, S.fa, 'none', { stroke: C.cut, 'stroke-width': 1.3 }), blob(U1, S2.ua, C.skin), blob(F1, S.fa, C.skin), blob(H, S.hand, C.skin), blob(U1, [[.2, -1.6], [.3, -3.1], [.6, -3], [.9, -2.2], [.7, -1.4]], C.shade, { opacity: .5 }), crease(U1, [[.24, 3.2], [.44, 1.2], [.3, -1.6]], C.line, .55)]);
        for (const m of ['biceps', 'triceps', 'shoulders', 'forearms']) if (on(m) && !(m === 'biceps' && dos) && !(m === 'triceps' && !dos && on(m) < 2)) add(gold(M2[m][0] === 'ua' ? U1 : F1, M2[m][1], on(m) === 2)); };
      const only = p.oneArm;   /* bras actif seul mis en valeur */
      if (p.armsBehind) sides.forEach(arm);
      if (!p.legsFront) sides.forEach(leg);
      const nk = [[-3, 1.06], [-2.8, 1.3], [2.8, 1.3], [3, 1.06]]; add(path(smooth([[-6, .99], [-3, 1.1], [-2.7, 1.32], [2.7, 1.32], [3, 1.1], [6, .99]].map(F)), { fill: C.skin }));
      const u1 = -((z.up || 0)) / L.to, half0 = [[4.4, 1.085 - u1 * .5], [9.6, 1.04 - u1], [11.2, .95 - u1 * .8], [10.4, .74], [9.4, .56], [7.4, .32], [7.6, .16], [8.8, 0], [8.4, -.1]];
      add(path(smooth([...half0, [0, -.17], ...half0.slice().reverse().map(([x, t]) => [-x, t]), [0, 1.08]].map(F)), { fill: C.skin }));
      add(path(smooth([[7.7, .15], [9.3, 0], [9.6, -.12], [5, -.2], [0, -.2], [-5, -.2], [-9.6, -.12], [-9.3, 0], [-7.7, .15], [0, .12]].map(F)), { fill: C.wear }));
      if (dos) {
        add(path(smooth([[0, 1.04], [0, .6], [0, .17]].map(F), true), { fill: 'none', stroke: C.line, 'stroke-width': .8, 'stroke-linecap': 'round' }));
        half([[1.6, .84], [6.6, .88], [8.6, .74], [5.4, .56], [2, .64]], C.shade, { opacity: .4 }); half([[7.4, .7], [9, .66], [7.2, .36], [4.6, .3], [5, .5]], C.shade, { opacity: .4 });
      } else {
        half([[1, .9], [5, .93], [9, .86], [9.2, .7], [5.6, .63], [1.2, .67]], C.shade, { opacity: .28 }); half([[7.2, .54], [8.8, .56], [7.2, .3], [6.6, .22], [5.6, .36]], C.shade, { opacity: .45 });
        add(path([smooth([[0, .9], [0, .5], [0, .17]].map(F), true), smooth([[-8.6, .7], [-5, .625], [-1, .67]].map(F), true), smooth([[8.6, .7], [5, .625], [1, .67]].map(F), true), smooth([[-7.4, 1.0], [-1.4, .965]].map(F), true), smooth([[7.4, 1.0], [1.4, .965]].map(F), true), smooth([[-3.8, .5], [0, .48], [3.8, .5]].map(F), true), smooth([[-3.7, .37], [0, .35], [3.7, .37]].map(F), true)].join(''), { fill: 'none', stroke: C.line, 'stroke-width': .7, 'stroke-linecap': 'round' }));
      }
      if (!dos) {
        mus('chest', [[.7, .9], [4.4, .94], [9, .87], [9.4, .74], [6, .635], [1.2, .67], [.6, .78]]);
        if (on('abdominals')) { for (const s of [-1, 1]) for (const [a, b] of [[.62, .51], [.49, .385], [.365, .25]]) add(path(smooth([[s * .5, a], [s * 3.6, a - .01], [s * 3.8, b + .01], [s * .5, b]].map(F)), { fill: on('abdominals') === 2 ? C.gold : C.soft })); mus('abdominals', [[4.6, .54], [8.3, .55], [7, .32], [7, .18], [4.4, .24]]); }
        mus('lats', [[8.8, .72], [9.8, .7], [8.6, .5], [7, .34], [6.4, .4], [7.6, .56]]);
        mus('traps', [[3, 1.2], [3.4, 1.1], [8.4, 1.04 - u1], [6, .99], [2.4, 1]]);
        mus('neck', [[.5, 1.06], [2.8, 1.3], [1.6, 1.36], [.3, 1.18]]);
      } else {
        mus('lats', [[1.4, .56], [6, .72], [9.8, .76], [9.2, .56], [6.8, .34], [3, .2], [.8, .26]]);
        mus('middle back', [[.6, .9], [5.4, .92], [7, .8], [4, .64], [.6, .56]]);
        mus('lower back', [[.5, .46], [2.8, .42], [3.6, .24], [2.8, .13], [.5, .13]]);
        mus('traps', [[.3, 1.3], [2.8, 1.26], [4, 1.1], [9, 1.02 - u1], [6, .92], [2.4, .72], [.3, .56]]);
        mus('neck', [[.3, 1.32], [2.6, 1.3], [2.8, 1.12], [.3, 1.06]]);
        mus('glutes', [[.7, .1], [5.6, .12], [8.8, .02], [8, -.15], [4, -.21], [.8, -.14]]);
      }
      const hF = ([x, y]) => { const u = go([0, 0], 180 - j.hd, 1); return [j.head[0] - u[1] * x + u[0] * y, j.head[1] + u[0] * x + u[1] * y]; };
      add([o(hF([-5, -.6]), 1.2, C.shade), o(hF([5, -.6]), 1.2, C.shade), blob(hF, [[0, 6.8], [3.6, 5.6], [5, 2.2], [4.7, -2], [2.8, -5.6], [0, -6.7], [-2.8, -5.6], [-4.7, -2], [-5, 2.2], [-3.6, 5.6]], C.skin)]);
      add(blob(hF, dos ? [[0, 7.4], [4, 6.2], [5.6, 2.4], [5, -1.6], [3, -4.2], [0, -4.8], [-3, -4.2], [-5, -1.6], [-5.6, 2.4], [-4, 6.2]] : [[0, 7.5], [4, 6.2], [5.6, 2.4], [4.9, 1.2], [4, 3.4], [1, 4.4], [-2.4, 4], [-4.2, 3], [-4.9, 1.2], [-5.6, 2.4], [-4, 6.2]], C.hair));
      if (p.legsFront) sides.forEach(leg);
      call(p.mid); if (!p.armsBehind) sides.forEach(arm);
    } else {
      add(legSide(far, true)); const fa = armSide(far, true); if (!p.farArmFront) add(fa.body); call(p.behind);
      const F = spine(j);
      add(neckSide(j)); add(blob(F, T, C.skin));
      add(blob(F, [[1, -3], [.88, -5.8], [.64, -5.6], [.36, -4.1], [.16, -5.2], [.2, -2.6], [.42, -1.8], [.7, -2.8]], C.shade, { opacity: .5 }));
      add(crease(F, [[.9, 3.4], [.72, 2.6], [.63, 4.6]])); add(crease(F, [[.52, 4.4], [.5, 2.4]], C.line, .55)); add(crease(F, [[.38, 4.2], [.36, 2.2]], C.line, .55));
      add(blob(F, [[.17, 5.1], [.04, 5.5], [-.13, 5], [-.2, 1], [-.2, -4.8], [-.06, -7.1], [.13, -5.8], [.15, 0]], C.wear));
      add(headSide(j));
      if (on('neck')) { const N = along(go(j.sh, j.up, 2.5), go(j.head, j.hd, -3)); add(gold(N, [[0, -3], [.5, -2.4], [1, -2], [1, 1.8], [.5, 2], [0, 2.8]], on('neck') === 2)); }
      for (const m of ['abdominals', 'chest', 'lats', 'middle back', 'lower back', 'traps']) if (on(m)) add(gold(F, MT[m], on(m) === 2));
      add(legSide(j, false)); if (on('glutes')) add(gold(F, MT.glutes, on('glutes') === 2));
      { const T1 = along(j.hip, j.kn, 1, j.ang.t), S1 = along(j.kn, j.an, 1, j.ang.s); paint(M, 'th', T1); paint(M, 'sh', S1); }
      if (p.farArmFront) add(fa.body);
      call(p.mid); const na = armSide(j, false); add(na.cut); add(na.body);
      paint(M, 'ua', na.U1, null, (pts, m) => (m === 'biceps' ? flexed(pts, j) : pts)); paint(M, 'fa', na.F1);
    }
    call(p.front);
    return Q;
  }
  const str = Q => Q.map(([n, a]) => `<${n}${Object.entries(a).map(([k, v]) => ` ${k}="${v}"`).join('')}/>`).join('');
  const tf = p => { const b = p.box || [1, 0, 0], q = p.rot; return `translate(${b[1]} ${b[2]}) scale(${b[0]})${q ? ` rotate(${q[0]} ${q[1]} ${q[2]})` : ''}${p.flip ? ' translate(100 0) scale(-1 1)' : ''}`; };
  const RING = `<circle cx="50" cy="50" r="49.2" fill="none" stroke="${C.ring}" stroke-width="1"/>`;
  const frame = (p, t = 0) => `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" role="img" style="border-radius:50%;-webkit-clip-path:circle(50%);clip-path:circle(50%)"><rect width="100" height="100" fill="${C.bg}"/>${p.base ? `<g transform="${tf({ box: p.box })}">${str(p.base)}</g>` : ''}<g class="fig-g" transform="${tf(p)}">${str(shapes(p, t))}</g>${RING}</svg>`;

  /* ---------- Exercices → mouvement (rempli par moves.js) ----------
     Un mouvement peut servir à plusieurs exercices ; les muscles dorés viennent de la fiche de chaque exercice. */
  const DEF = {}, NAMES = {}, P = new Proxy({}, { get: (_, k) => find(k), ownKeys: () => Object.keys(NAMES), has: (_, k) => !!NAMES[k], getOwnPropertyDescriptor: (_, k) => ({ enumerable: true, configurable: true, value: find(k) }) });
  const BY_NAME = {}, built = {};
  let muscles = null;
  function musclesOf(name) { if (!muscles) { muscles = {}; for (const x of window.STINT_BASE || []) muscles[x[0]] = [x[1], x[2]]; } return muscles[name]; }
  const slug = n => 'x-' + n.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  function find(k) {
    if (built[k]) return built[k]; const e = NAMES[k]; if (!e) return undefined;
    let p = DEF[e.move]; if (typeof p === 'function') p = DEF[e.move] = p(); if (!p) return undefined;
    const m = musclesOf(e.name) || [p.hi || [], []];
    return built[k] = normal({ ...p, ...(e.over || {}), hi: m[0], lo: m[1] });
  }
  const define = (id, p) => { DEF[id] = p; };
  const assign = (move, names, over) => { for (const name of [].concat(names)) { const k = slug(name); NAMES[k] = { name, move, over }; BY_NAME[name] = k; } };

  /* ---------- Animation ---------- */
  const clock = {}, T0 = [450, 1250, 350, 1600], sum = a => a.reduce((x, y) => x + y, 0), ease = x => (1 - Math.cos(Math.PI * x)) / 2;
  /* Pause au départ, aller, pause, retour contrôlé : la boucle repart exactement d’où elle finit. */
  function phase(ms, D = T0) { const all = sum(D); let m = ((ms % all) + all) % all; if (m < D[0]) return 0; m -= D[0]; if (m < D[1]) return ease(m / D[1]); m -= D[1]; if (m < D[2]) return 1; return 1 - ease((m - D[2]) / D[3]); }
  const at0 = (p, ms) => (p.loop ? (ms % p.loop) / p.loop : phase(ms, p.T));
  const still = p => (p.th != null ? p.th : p.loop ? .25 : 1);   /* image fixe la plus parlante, pour les vignettes */
  const calm = () => reducedMotion();
  /* L’animation continue où elle en était si l’écran se redessine, et s’arrête hors écran. */
  function mount(el, key) {
    const p = P[key]; if (!p || !el) return;
    /* Ici le mouvement est l’information demandée : on le joue aussi quand l’iPhone réduit les animations. */
    el.innerHTML = frame(p, 0);
    const nodes = [...el.querySelector('.fig-g').children]; let prev = shapes(p, 0), last = 0;
    const c = clock[key] = clock[key] && performance.now() - clock[key].seen < 600 ? clock[key] : { t0: performance.now(), seen: 0 };
    const step = now => {
      if (!el.isConnected) return;
      requestAnimationFrame(step);
      if (typeof NAV !== 'undefined' && NAV.moving()) { if (c.seen) c.t0 += now - c.seen; c.seen = now; return; }   /* un écran glisse : le dessin attend */
      c.seen = now; const v = at0(p, Math.max(0, now - c.t0)); if (v === last) return; last = v;
      const Q = shapes(p, v);
      for (let i = 0; i < Q.length; i++) { const a = Q[i][1], b = prev[i][1]; for (const k in a) if (a[k] !== b[k]) nodes[i].setAttribute(k, a[k]); }
      prev = Q;
    };
    requestAnimationFrame(step);
  }
  /* Vignettes : dessinées seulement quand elles arrivent à l’écran (le catalogue compte 897 lignes). */
  const cache = {}, thumbHTML = key => cache[key] || (P[key] ? (cache[key] = frame(P[key], still(P[key])).replace('<svg', `<svg data-fk="${key}"`)) : '');
  const seen = typeof IntersectionObserver === 'function' ? new IntersectionObserver(E => { for (const e of E) if (e.isIntersecting) { const el = e.target; seen.unobserve(el); el.outerHTML = thumbHTML(el.dataset.thumb); } }, { rootMargin: '300px' }) : null;
  const svg = key => (!NAMES[key] ? '' : cache[key] || !seen ? thumbHTML(key) : `<svg data-thumb="${key}" viewBox="0 0 100 100"><circle cx="50" cy="50" r="49.2" fill="${C.bg}" stroke="${C.ring}"/></svg>`);
  /* Vignettes animées : seulement celles à l’écran, une vingtaine d’images par seconde, en pause pendant un défilement ou un glissement. */
  const LIVE = new Map(), GAP = 48; let tick = 0, lastT = 0, scrolled = 0, slow = 1;
  const eye = typeof IntersectionObserver === 'function' ? new IntersectionObserver(E => { for (const e of E) { const el = e.target; if (e.isIntersecting) { if (!LIVE.has(el)) LIVE.set(el, null); } else LIVE.delete(el); } if (LIVE.size && !tick) tick = requestAnimationFrame(play); }) : null;
  function play(now) {
    tick = LIVE.size ? requestAnimationFrame(play) : 0;
    if (now - lastT < GAP * slow || now - scrolled < 160 || typeof NAV !== 'undefined' && NAV.moving()) return; lastT = now;
    const t0 = performance.now();
    for (const [el, s0] of LIVE) {
      if (!el.isConnected) { LIVE.delete(el); if (eye) eye.unobserve(el); continue; }
      const p = P[el.dataset.fk], g = el.querySelector('.fig-g'); if (!p || !g || el.closest('[inert]')) continue;
      let s = s0; if (!s) { const D = p.T || T0; s = { t0: now - (p.loop ? still(p) * p.loop : D[0] + D[1]), prev: shapes(p, still(p)), nodes: [...g.children] }; LIVE.set(el, s); }
      const Q = shapes(p, at0(p, now - s.t0));
      for (let i = 0; i < Q.length; i++) { const a = Q[i][1], b = s.prev[i][1]; for (const k in a) if (a[k] !== b[k]) s.nodes[i].setAttribute(k, a[k]); }
      s.prev = Q;
    }
    const cost = performance.now() - t0; slow = cost > 8 ? Math.min(3, slow + .5) : Math.max(1, slow - .1);   /* téléphone lent : moins d’images, jamais de blocage */
  }
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('scroll', () => { scrolled = performance.now(); }, { capture: true, passive: true });
  return {
    poses: P, joints, phase, total: sum(T0), bones: L, still: k => still(P[k]), shapes: (k, t) => shapes(P[k], t),
    frame: (key, t) => (P[key] ? frame(P[key], t) : ''), svg, forName: name => BY_NAME[name] || '', names: () => Object.keys(BY_NAME), moveOf: name => (NAMES[BY_NAME[name]] || {}).move, mount, observe: el => seen && seen.observe(el), watch: el => eye && !calm() && eye.observe(el), playing: () => LIVE.size,
    kit: { C, L, define, assign, l, r, o, path, smooth, go, at, mid, dist, dirOf, along, blob, f1 }
  };
})();
/* Toute illustration de fiche exercice qui apparaît à l’écran se met à bouger toute seule ; les vignettes se dessinent à l’approche. */
(() => {
  const scan = () => {
    document.querySelectorAll('.visual-fig[data-fig]:not([data-on])').forEach(el => { el.dataset.on = '1'; FIG.mount(el, el.dataset.fig); });
    document.querySelectorAll('.thumb.fig svg[data-fk]:not([data-seen])').forEach(el => { el.dataset.seen = '1'; FIG.watch(el); });
    document.querySelectorAll('svg[data-thumb]:not([data-seen])').forEach(el => { el.dataset.seen = '1'; FIG.observe(el); });
  };
  const start = () => { new MutationObserver(scan).observe(document.body, { childList: true, subtree: true }); scan(); };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
