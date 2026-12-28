/* FAABTRACK — les mouvements des 897 exercices du catalogue, joués par le moteur de figures.js.
   Chaque ligne X([...]) décrit un mouvement et les fiches (indices du catalogue) qu’il illustre.
   k : positions clés (départ … fin). De profil : hip ou sh = point d’ancrage, to = inclinaison du buste, cv = enroulement,
   hd = tête, a = [bras, avant-bras] ou w = main tenue, l = [cuisse, jambe] ou k = cheville tenue, ft = pied ; az, azf, lz =
   rotation du bras, de l’avant-bras ou de la cuisse vers le spectateur. De face ou de dos : c = bassin, ln = inclinaison,
   a/w/l/k pour le côté gauche de l’image, a2/w2/l2/k2 pour l’autre. f : membre éloigné quand il ne suit pas l’autre. */
'use strict';
(() => {
  const { C, L, define, assign, l, r, o, path, smooth, go, at, mid, dist, f1 } = FIG.kit;
  const NAME = (window.STINT_BASE || []).map(x => x[0]);
  /* Assemble positions clés, décor et matériel. */
  const LAYERS = ['back', 'behind', 'mid', 'front'], val = (f, a) => (typeof f === 'function' ? f(...a) : f || []);
  function mk(k, ...parts) { const p = { k }; for (const q of parts.flat()) if (q) for (const n in q) p[n] = LAYERS.includes(n) && p[n] ? (a => (b => (...x) => [val(a, x), val(b, x)])(q[n]))(p[n]) : q[n]; return p; }
  function X(ids, k, ...parts) { const id = 'm' + ids[0]; define(id, mk(k, ...parts)); assign(id, ids.map(i => NAME[i])); }
  const two = (a, b, ...m) => [a, ...m, b].map(z => ({ ...a, ...z }));

  const dirTo = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI;                /* angle du segment a → b */

  /* ---------- Décor ---------- */
  const FL = 95.6, ground = l([-30, FL], [130, FL], 1.4, C.eq2), floor = { back: ground };
  const post = x => r(x, -30, 6, 160, C.eq2), pulley = p => [o(p, 3.4, C.eq, C.eqHi, .8), o(p, 1.1, C.bg)];
  const bk = x => ({ back: x });
  const slab = (a, b, w = 5.5) => [l(a, b, w, C.eq), l(at(a, 0, -w * .28), at(b, 0, -w * .28), .9, C.eqHi)];
  const chair = bk([r(23.4, 37, 4.6, 40, C.eq, 2.3), ...slab([28, 83], [48, 83]), l([38, 85], [38, FL], 3, C.eq2), l([31, FL], [45, FL], 2.4, C.eq2), ground]);
  const stool = bk([...slab([28, 83], [48, 83]), l([38, 85], [38, FL], 3, C.eq2), l([31, FL], [45, FL], 2.4, C.eq2), ground]);
  const fchair = bk([r(43, 32, 14, 36, C.eq2, 3), r(35, 70, 30, 5.5, C.eq, 2.7), l([50, 75], [50, FL], 3, C.eq2), ground]);
  const fstool = bk([r(35, 70, 30, 5.5, C.eq, 2.7), l([50, 75], [50, FL], 3, C.eq2), ground]);
  const flat = (dx = 0, y = 70.6) => bk([...slab([19 + dx, y], [67 + dx, y]), l([27 + dx, y + 2], [27 + dx, FL], 3, C.eq2), l([60 + dx, y + 2], [60 + dx, FL], 3, C.eq2), ground]);
  const incl = (hip = [58, 73], to = 230, len = 41, d = 9.8) => { const a = go(hip, to + 90, d); return bk([l(go(a, to, -2), go(a, to, len), 5.5, C.eq), l(go(a, to, len * .55), [go(a, to, len * .55)[0], FL], 3, C.eq2), ...slab(at(hip, -2, 10.4), at(hip, 11, 10.4)), l(at(hip, 5, 12), [hip[0] + 5, FL], 3, C.eq2), ground]); };
  const box = (x, y, w) => [r(x, y, w, FL - y, C.eq2, 1.5), l([x + 1, y + .6], [x + w - 1, y + .6], 1.2, C.eqHi)];

  /* ---------- Matériel tenu ---------- */
  const disc = (p, R = 7) => [o(p, R, C.eq, C.eqHi), o(p, R * .62, 'none', C.eq2, .9), o(p, 1.5, C.steel)];
  const bar = (R = 7) => ({ mid: j => disc(j.wr, R) }), ez = bar(5);
  const bell = (p, a) => { const u = go(p, a, 5), v = go(p, a + 180, 5); return [l(u, v, 2, C.steel), l(go(u, a + 90, 2.4), go(u, a - 90, 2.4), 3.8, C.eqHi), l(go(v, a + 90, 2.4), go(v, a - 90, 2.4), 3.8, C.eqHi)]; };
  const nub = p => [o(p, 4.6, C.eq, C.eqHi), o(p, 1.3, C.steel)];                        /* haltère vu de bout */
  const dbE = { behind: (j, f) => nub(f.wr), front: j => nub(j.wr) }, dbE1 = { front: j => nub(j.wr) };
  const dbS = (a = 90, rel = true) => ({ behind: (j, f) => bell(f.wr, (rel ? f.ang.f : 0) + a), front: j => bell(j.wr, (rel ? j.ang.f : 0) + a) });
  const dbS1 = (a = 90, rel = true) => ({ front: j => bell(j.wr, (rel ? j.ang.f : 0) + a) });
  const kettle = (p, a = 0) => { const c = go(p, a, 6.4); return [path(smooth([go(go(p, a, 3.6), a + 90, 2.8), go(p, a + 90, 2.6), go(p, a + 180, 1.3), go(p, a - 90, 2.6), go(go(p, a, 3.6), a - 90, 2.8)], true), { fill: 'none', stroke: C.eqHi, 'stroke-width': 1.7 }), o(c, 4.7, C.eq, C.eqHi), o(at(c, -1.3, -1.4), 1.1, C.eqHi)]; };
  const kb = (a = 0) => ({ behind: (j, f) => kettle(f.wr, a), front: j => kettle(j.wr, a) }), kb1 = (a = 0) => ({ front: j => kettle(j.wr, a) });
  /* Kettlebell « en rack » : la boule repose sur l’avant-bras. */
  const kbR = { behind: (j, f) => kettle(f.wr, f.ang.f + 215), front: j => kettle(j.wr, j.ang.f + 215) }, kbR1 = { front: j => kettle(j.wr, j.ang.f + 215) };
  const grip = (p, a = 0) => l(go(p, a, 3.6), go(p, a + 180, 3.6), 2.4, C.steel);
  const rope = p => [l(p, at(p, -1.7, 5), 1.7, C.steel), l(p, at(p, 1.7, 5), 1.7, C.steel)];
  /* Câble depuis une poulie. att : 'rope', 'bar' ou 'grip' ; side : côté du montant. */
  const cab = (A, att = 'grip', s = 1, who = 1) => ({ back: [post(A[0] + (s > 0 ? 2 : -8)), pulley(A)], mid: j => l(A, j.wr, 1.2, C.cable), front: j => (att === 'rope' ? rope(j.wr) : att === 'bar' ? grip(j.wr, j.ang.f + 90) : att === 'none' ? [] : grip(j.wr, j.ang.f)) });
  const bands = A => ({ behind: (j, f) => l(A, f.wr, 1.6, '#8a5142'), mid: j => l(A, j.wr, 2, C.band) }), band1 = A => ({ mid: j => l(A, j.wr, 2, C.band) });
  const barBand = A => ({ mid: j => l(A, j.wr, 2, C.band) });
  const chain = { mid: j => l(j.wr, [j.wr[0], FL], 2.2, C.steel, { 'stroke-dasharray': '1.2 2.6' }) };
  const smith = x => ({ back: l([x, -20], [x, FL], 3, C.eq2) });
  const ball = (R = 5.2, dx = 2, dy = 0) => ({ mid: (j, f, z) => { const p = z.b || at(j.wr, dx, dy); return [o(p, R, C.ball, '#9a7862'), path(smooth([at(p, -R * .9, -.6), at(p, 0, R * .35), at(p, R * .9, -.6)], true), { fill: 'none', stroke: '#9a7862', 'stroke-width': .8 })]; } });
  const swiss = (p, R = 17) => bk([o(p, R, C.rubber, C.eqHi, .8), path(smooth([at(p, -R * .7, -R * .45), at(p, -R * .3, -R * .75), at(p, R * .1, -R * .85)], true), { fill: 'none', stroke: C.eqHi, 'stroke-width': 1.1, opacity: .7 })]);
  const roll = (p, R = 5) => [o(p, R, C.rubber, C.eqHi), o(p, R * .45, C.eq2)];
  const lone = (rest = [-4, 8]) => ({ f: [{ a: rest }] });                                /* l’autre bras au repos */
  /* De face. */
  const F2 = fn => ({ front: (j, f, z) => [fn(j.wr, j, z), fn(f.wr, f, z)] }), F1 = fn => ({ front: (j, f, z) => fn(j.wr, j, z) });
  const fdb = (a = 90) => F2(p => bell(p, a)), fnub = F2(p => nub(p)), fdb1 = (a = 90) => F1(p => bell(p, a)), fkb = F2(p => kettle(p)), fkb1 = F1(p => kettle(p));
  const fbar = (ex = 12, R = 8, z = 'front') => ({ [z]: (j, f) => { const a = j.wr, b = f.wr, u = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, A = go(a, 90 - u, -ex), B = go(b, 90 - u, ex); return [l(A, B, 2.2, C.steel), l(go(A, -u, R), go(A, -u, -R), 4.2, C.eq), l(go(B, -u, R), go(B, -u, -R), 4.2, C.eq), l(go(A, -u, R - .5), go(A, -u, -R + .5), .8, C.eqHi), l(go(B, -u, R - .5), go(B, -u, -R + .5), .8, C.eqHi)]; } });
  const fcab = (A, B) => ({ back: [post(A[0] < 50 ? A[0] - 8 : A[0] + 2), pulley(A), B ? [post(B[0] + 2), pulley(B)] : []], mid: (j, f) => [l(A, j.wr, 1.2, C.cable), B ? l(B, f.wr, 1.2, C.cable) : []], front: (j, f) => [grip(j.wr), B ? grip(f.wr) : []] });

  /* ---------- Postures de base ---------- */
  const ST = { hip: [44, 55.7], to: 178, k: [44, 92] }, SEAT = { hip: [36, 73], to: 181, k: [56, 91] };
  const FS = { y: 27, l: [4, 1] }, FSEAT = { y: 35, l: [34, 2], tl: 11 };
  const TOP = { y: 32, l: [16, 2], sl: 7 }, topBench = bk(r(42, 8, 16, 62, C.eq2, 4));    /* allongé, vu du dessus */
  const DIP = { ...ST, hip: [43, 58.5] };
  const SLOW = { T: [500, 1700, 900, 1700] }, HOLD = { T: [300, 1900, 300, 1900], th: 0 }, QUICK = { T: [500, 750, 350, 1400] }, LIFT = { T: [500, 2100, 700, 1900] };

  /* ---------- Marche, course : un cycle de pas ; le sol défile à la même vitesse que le pied d’appui ---------- */
  const track = (P, dir = 1, y = FL + 1.6) => ({ back: (j, f, z) => { const Q = [ground]; for (let x = -P * 2; x < 150; x += P / 2) Q.push(l([x - (z.t % 1) * P * dir + P, y], [x - (z.t % 1) * P * dir + P + 5, y], 1.2, C.eq)); return Q; } });
  /* Marche : h = bassin, s = demi-pas, z = réglages communs (buste, bras…), arms = balancement des bras. */
  const gait = (h, s, z = {}, o = {}) => [[s, 92, 86, .9], [0, 92, 76, 0], [-s, 89.4, 50, .9], [-s * .1, 92 - (o.lift || 7), 62, 0]].map(([x, y, ft, dy], i) => ({ to: 176, hip: [h[0], h[1] + dy], k: [h[0] + (o.dx || 0) + x, y + (o.dy || 0)], ft, ...(o.arms ? { a: [[-24, -14], [2, 12], [24, 40], [2, 12]][i] } : {}), ...z }));
  const stride = (ids, k, loop, ...q) => X(ids, k, { half: true, loop, th: 0 }, ...q);
  /* Course : contact, appui, poussée, talon-fesse, montée du genou, reprise. */
  const run = (o = {}) => { const m = o.m || 1, h = o.h || 46; return [[[28, 6], [-50, 34], 57, 84], [[8, -14], [-20, 62], 57.6, 76], [[-24, -36], [18, 106], 55.4, 38], [[-8, -94], [38, 128], 57, -10], [[36, -70], [14, 102], 57.6, 10], [[56, -8], [-34, 52], 55.4, 74]].map(([q, a, y, ft]) => ({ hip: [h, y + (o.dy || 0)], to: o.to || 168, hd: (o.to || 168) + 5, l: [q[0] * m, q[1] * m], ft: ft * (q[1] < -40 ? m : 1) + (q[1] < -40 ? 0 : 0), a: o.a || a })); };

  /* ================= PECTORAUX ================= */
  const BP = { hip: [63, 61], to: 270, k: [75, 91], fx: 1.6, fy: -1.6 }, bench = (a, b, ...q) => [two({ ...BP, w: a }, { w: b }), flat(), ...q];
  X([0, 82, 879, 83], ...bench([42, 49.5], [37, 32.6], bar()));
  X([594], ...bench([42, 49.5], [37, 32.6], bar(), { mid: j => l([37, -10], j.wr, 2, C.band) }));
  X([84], ...bench([42, 49.5], [37, 32.6], chain, bar()));
  X([60, 494], ...bench([34, 48.6], [34, 32.6], bar()));
  X([99], ...bench([41, 45.5], [37, 32.6], { mid: r(37, 49.5, 14, 3.4, C.wood, 1) }, bar()));
  X([554], ...bench([41, 42], [37, 32.6], bk([l([50, 44.6], [58, 44.6], 2.4, C.steel), l([55, 30], [55, FL], 3, C.eq2)]), { back: l([33, 49.8], [55, 49.8], 2.4, C.steel) }, bar()));
  X([159], ...bench([43, 50], [36, 32.8], chain, { front: j => grip(j.wr) }));
  X([717, 473], ...bench([39.5, 49.5], [39.5, 33.6], smith(39.5), bar()));
  X([182, 610, 185], ...bench([45, 50], [37, 32.6], bar()));
  X([720], ...bench([41, 49.8], [41, 34], smith(41), bar()));
  X([377], ...bench([31, 45], [36, 32.6], bar()));
  X([5, 232], ...bench([42, 49.5], [36.5, 32.6], dbE));
  X([183], ...bench([45, 50], [36.5, 32.6], dbS()));
  X([525], ...bench([42, 49.5], [36.5, 32.6], dbE1, { f: [{ a: [80, 95] }] }));
  /* au sol */
  const FP = { hip: [62, 88], to: 270, k: [84, 91.6], fx: 1.6, fy: -1.2 }, up = { box: [.96, 0, -10] }, fpress = (...q) => [two({ ...FP, w: [46, 74.6] }, { w: [35.5, 59.8] }), floor, up, ...q];
  X([286], ...fpress(bar())); X([287], ...fpress(chain, bar())); X([235], ...fpress(dbE)); X([527], ...fpress(bar(5), { f: [{ a: [92, 92] }] }));
  X([506, 272, 426], ...fpress(kbR1, { f: [{ a: [92, 92], k: [92, 90] }] }));
  X([27], two({ ...FP, w: [46, 74.6] }, { w: [35.5, 59.8] }), floor, up, kbR, { f: [{ w: [35.5, 59.8] }, { w: [46, 74.6] }] });
  /* incliné */
  const INC = { hip: [58, 73], to: 230, k: [77, 91] }, inc = (a, b, ...q) => [two({ ...INC, w: a }, { w: b }), incl(), ...q];
  X([63], ...inc([46, 45], [42, 26.6], bar())); X([724], ...inc([45, 46], [45, 28], smith(45), bar()));
  X([435], ...inc([46, 45], [52, 30], { back: l([88, 80], [70, 14], 3, C.eq2), mid: j => l(j.wr, [70, 16], 2.6, C.eq), front: j => grip(j.wr) }));
  X([357], ...inc([45, 46], [41, 26.5], dbE)); X([320, 353], ...inc([46, 46], [41, 26.5], dbS()));
  X([351], ...inc([46, 46], [42, 26.6], cab([12, 88], 'grip', -1)));
  /* décliné */
  const DEC = { hip: [62, 52], to: 285, l: [98, 12], ft: 80 }, dbench = bk([l([66, 61.6], [23, 73.2], 5.5, C.eq), l([60, 64], [60, FL], 3, C.eq2), l([33, 72], [33, FL], 3, C.eq2), l([66, 62], [76, 66], 3, C.eq2), roll([77.5, 61], 3.6), ground]), dec = (a, b, ...q) => [two({ ...DEC, w: a }, { w: b }), dbench, ...q];
  X([206, 880], ...dec([43.5, 48], [36, 31.6], bar())); X([216, 721], ...dec([40, 48.5], [40, 32.4], smith(40), bar())); X([209], ...dec([43.5, 48], [35.5, 31.6], dbE));
  X([433], two({ ...SEAT, w: [43, 58] }, { w: [59, 66] }), chair, { back: [post(80)], mid: j => l(j.wr, [83, 44], 2.6), front: j => grip(j.wr) });
  X([431], two({ ...SEAT, w: [43, 53] }, { w: [63, 50] }), chair, { back: [post(80)], mid: j => l(at(j.wr, 1, 0), [83, 36], 2.6), front: j => grip(j.wr) });
  X([121], two({ ...SEAT, w: [44, 52] }, { w: [63, 47] }), chair, cab([10, 46], 'grip', -1));
  X([768], two({ hip: [42, 56], to: 170, k: [54, 92], w: [55, 38] }, { w: [75, 34] }), floor, cab([10, 34], 'grip', -1), { f: [{ k: [31, 90], ft: 50 }] });
  /* écartés, vus du dessus */
  const fly = { ...TOP, a: [88, 98], az: 8 }, flyK = two(fly, { az: 103 });
  X([236], flyK, { view: 'front' }, topBench, fnub); X([210], flyK, { view: 'front' }, topBench, bk(r(36, 80, 28, 5, C.eq, 2.5)), fnub);
  X([501], two({ ...fly, a2: [30, 10], az2: 0 }, { az: 103 }), { view: 'front' }, topBench, F1(p => nub(p)));
  X([281], flyK, { view: 'front' }, topBench, fcab([6, 32], [94, 32]));
  const flyS = two({ ...FSEAT, a: [80, 88], az: 6 }, { a: [96, 118], az: 103 });
  X([355], flyS, { view: 'front' }, fchair, fnub); X([356], flyS, { view: 'front' }, fchair, F2((p, q, z) => bell(p, 90 - Math.max(0, z.az) * .86))); X([352], flyS, { view: 'front' }, fchair, fcab([6, 88], [94, 88]));
  X([39], [{ ...TOP, a: [16, 16] }, { ...TOP, a: [88, 88] }, { ...TOP, a: [158, 164] }], { view: 'front', T: [400, 1700, 300, 1700], box: [.88, 6, 9] }, topBench, fnub);
  X([102], two({ y: 30, l: [4, 1], a: [30, 0] }, { a: [84, 92] }), { view: 'back', armsBehind: true }, F2(p => [l(at(p, 0, -5), at(p, 0, 5), 2.2, C.steel), o(at(p, 0, 0), 2.6, C.eq, C.eqHi)]));
  X([120], two({ ...FSEAT, a: [94, 180], az: 0 }, { az: 98 }), { view: 'front' }, fchair, { front: (j, f) => [j, f].map(q => l(at(q.el, 0, -3), at(q.wr, 0, 3), 5)) });
  const cross = (a, b, A, ...q) => X(q[0], two({ ...FS, a, az: 0 }, { a: b, az: 122 }), { view: 'front' }, floor, fcab([8, A], [92, A]));
  cross([92, 108], [40, 34], 8, [122]); cross([34, 22], [84, 112], 88, [445]);
  X([692], two({ ...FS, a: [92, 108], az: 0, a2: [22, -42], az2: 0 }, { a: [40, 34], az: 122 }), { view: 'front' }, floor, fcab([8, 8]));
  X([195], two({ ...FS, a: [90, 92], az: 0 }, { a: [80, 80], az: 112 }), { view: 'front' }, floor, { mid: (j, f) => [l([-4, 30], j.wr, 2, C.band), l([104, 30], f.wr, 2, C.band)] });
  X([130], two({ ...FS, a: [90, 92] }, { a: [18, 14] }), { view: 'front' }, floor, fcab([8, 8], [92, 8]));
  X([373], two({ ...FS, w: [47, 39] }, { w: [47.6, 37.8] }), { view: 'front', ...HOLD }, floor);
  X([830], two({ ...ST, w: [55, 37] }, { w: [73, 32] }), floor, { mid: j => [o(j.wr, 7.5, C.eq, C.eqHi), o(j.wr, 2, C.bg)] });
  /* pompes : corps droit, mains et pieds fixes */
  const PU0 = { sh: [69, 64.6], to: 111.5, hd: 108, w: [71, 92.6], k: [8.6, 89], ft: 24 }, PU1 = { ...PU0, sh: [73.4, 83], to: 95, hd: 94 }, pub = { box: [.88, 8, 1] };
  X([9, 583], [PU0, PU1], floor, pub); X([576], [{ ...PU0, sh: [68, 66.4], to: 110 }, PU1], floor, pub); X([577, 101], [PU0, { ...PU1, w: [67, 92.6] }].map(z => ({ ...z, w: [67.5, 92.6] })), floor, pub);
  X([188], [PU0, PU1].map(z => ({ ...z, sh: at(z.sh, 0, -3.6), w: [69, 88.6], to: z.to + 3 })), floor, pub, { front: j => bell(at(j.wr, 0, 1), 0) });
  X([694], [PU0, PU1], floor, pub, { f: [{ a: [-92, -70] }] });
  X([561], [PU1, PU0, { ...PU0, sh: [68, 55], to: 116, w: [72, 80] }], floor, pub, QUICK); X([560], [PU1, PU0, { ...PU0, sh: [68, 52], to: 118, w: [72, 78] }], floor, pub, QUICK, { back: [kettle([71, 90], 0)] });
  X([181], [{ y: 26, l: [5, 1], w: [28, 22], c: [44, 55] }, { y: 26, l: [5, 1], w: [28, 22], c: [56, 55] }].map((z, i) => ({ ...z, w: [i ? 40 : 26, 20], w2: [i ? 74 : 60, 20], hd: i ? -8 : 8 })), { view: 'back', armsBehind: true, T: [300, 700, 300, 700] });
  X([376], [{ l: [4, 1], c: [43, 56], w: [24, 24], w2: [76, 24] }, { l: [4, 1], c: [57, 56], w: [24, 24], w2: [76, 24] }], { view: 'back', armsBehind: true, T: [200, 1300, 200, 1300] });
  X([826], [PU0, PU1].map(z => ({ ...z, sh: at(z.sh, 0, -8), to: z.to + 6.5, w: [73, 82] })), floor, pub, { back: l([73, -20], [73, 80], 1.6, C.band), front: j => grip(j.wr, 90) });
  const IP = [{ sh: [62, 45], to: 131, hd: 128, w: [70, 72.6], k: [14.6, 87.8], ft: 34 }, { sh: [69.5, 59], to: 119, hd: 116, w: [70, 72.6], k: [14.6, 87.8], ft: 34 }], ipb = bk([...box(60, 75, 34), ground]);
  X([360, 363, 365], IP, ipb); X([361, 364], IP.map((z, i) => ({ ...z, w: [66, 72.6], sh: i ? [67, 58] : z.sh, to: i ? 120 : 131 })), ipb);
  X([362], [{ ...IP[1] }, { ...IP[0] }, { ...IP[0], sh: [58, 36], to: 138, w: [67, 60] }], ipb, QUICK);
  const DP = [{ sh: [69, 63.8], to: 85, hd: 88, w: [70, 92.6], k: [4.6, 57], ft: 20 }, { sh: [71, 82], to: 68, hd: 74, w: [70, 92.6], k: [5, 57], ft: 20 }];
  X([214, 578], DP, pub, bk([...box(-6, 61, 20), ground])); X([579], DP, pub, bk([o([6, 78.4], 17, C.rubber, C.eqHi, .8), ground]));
  X([230], [{ ...PU0, sh: [69, 54], to: 117, w: [70, 82] }, { ...PU1, sh: [73, 83] }, PU0], floor, pub, QUICK, bk([...box(74, 86, 16)]));
  X([582], [PU1, PU0, { ...PU0, w: [71, 92.6] }], floor, pub, { f: [{ w: [71, 92.6] }, { w: [71, 92.6] }, { a: [178, 182] }].map((z, i) => (i < 2 ? { a: i ? [2, 6] : [-92, 12] } : z)) });
  /* pull-overs */
  const PO = { hip: [74, 61], to: 270, k: [86, 91], fx: 1.6, fy: -1.6 };
  X([87], two({ ...PO, a: [176, 214] }, { a: [250, 300] }), flat(11), { front: j => bell(j.wr, j.ang.f) }); X([813], two({ ...PO, a: [178, 186] }, { a: [262, 270] }), flat(11), { front: j => bell(j.wr, j.ang.f) });
  X([86], two({ ...PO, a: [168, 232] }, { a: [250, 306] }), flat(11), bar()); X([304], two({ ...PO, a: [104, 110] }, { a: [262, 270] }), flat(11), bar(), { T: [400, 1900, 300, 1900] });
  X([881], two({ ...DEC, hip: [70, 52], a: [165, 172] }, { a: [242, 252] }), { back: val => [] }, bk([l([74, 61.6], [31, 73.2], 5.5, C.eq), l([68, 64], [68, FL], 3, C.eq2), l([41, 72], [41, FL], 3, C.eq2), roll([85.5, 61], 3.6), ground]), bar());
  /* dips pectoraux : buste penché */
  const bars = bk([l([20, 60], [68, 60], 3.2, C.steel), l([64, 61], [64, FL], 3, C.eq2), l([24, 61], [24, FL], 3, C.eq2), ground]);
  X([220], [{ sh: [51, 30.6], to: 160, w: [49, 58], l: [6, -66] }, { sh: [57, 46], to: 140, w: [49, 58], l: [0, -80] }], bars);

  /* ================= ÉPAULES : développés ================= */
  const mil = [{ ...ST, w: [55, 28.5] }, { ...ST, w: [54, 11] }, { ...ST, w: [47, -1.6] }], ovh = { box: [.86, 7, 12.6] };
  X([791], mil, floor, ovh, bar());
  X([762], [{ ...ST, to: 176, hd: 172, w: [39, 24.5] }, { ...ST, w: [40, 10] }, { ...ST, w: [44, -1.6] }], floor, ovh, bar());
  X([767, 115], [{ ...ST, w: [55, 28.5] }, { ...ST, w: [48, 7] }, { ...ST, hd: 174, w: [38.5, 23] }].map(z => ({ hd: 178, ...z })), floor, ovh, bar(), { T: [300, 1700, 300, 1700] });
  X([637, 69], two({ ...SEAT, w: [46, 43] }, { w: [38, 15.8] }, { w: [47, 26] }), chair, bar()); X([727], two({ ...SEAT, w: [47, 43] }, { w: [47, 17.6] }), chair, smith(47), bar());
  X([437, 476], two({ ...SEAT, w: [47, 41] }, { w: [42, 16.2] }), chair, { back: l([14, 90], [22, 16], 3, C.eq2), mid: j => l([18, 50], j.wr, 2.4), front: j => grip(j.wr, 90) });
  X([142, 644], two({ ...SEAT, w: [47, 41] }, { w: [40, 16] }), chair, cab([64, 90]));
  const fp = (base, q, ids) => X(ids, two({ ...base, w: [24.5, base.y - 5] }, { w: [35, base.y - 27.2] }), { view: 'front' }, ...q);
  fp(FSEAT, [fchair, fdb()], [253, 652]); fp(FS, [floor, fdb(), { box: [.9, 5, 9] }], [774]); fp(FSEAT, [fchair, fkb], [397]); fp(FS, [floor, fkb, { box: [.86, 7, 12] }], [856]);
  X([676], two({ ...FS, w: [24.5, 22] }, { w: [35, -.2] }), { view: 'front', box: [.9, 5, 9] }, floor, { mid: (j, f) => [l([44, 94], j.wr, 2, C.band), l([56, 94], f.wr, 2, C.band)] });
  const alt = (base, ...q) => two({ ...base, w: [24.5, base.y - 5], w2: [65, base.y - 27.2] }, { w: [35, base.y - 27.2], w2: [75.5, base.y - 5] }), fov = { view: 'front', box: [.88, 6, 11], T: [250, 1300, 250, 1300] };
  X([760], alt(FS), fov, floor, fdb()); X([672], alt(FS).map((z, i) => ({ ...z, ln: i ? 7 : -7 })), fov, floor, fdb()); X([398, 29], alt(FS), fov, floor, fkb); X([25], alt(FS), fov, floor, fcab([8, 88], [92, 88]));
  X([244], two({ ...FSEAT, w: [24.5, 30], a2: [30, -40] }, { w: [35, 7.8] }), { view: 'front' }, fchair, fdb1());
  X([508], two({ ...FS, w: [24.5, 22], a2: [26, 8] }, { w: [33, .2] }), { view: 'front', box: [.88, 6, 11] }, floor, fkb1); X([509], two({ ...FS, w: [26, 21], a2: [70, 80] }, { w: [30, 0], ln: 4 }), { view: 'front', box: [.88, 6, 11] }, floor, fkb1);
  X([38, 386], two({ ...FSEAT, a: [14, 168], az: 70 }, { a: [166, 172], az: 0 }, { a: [84, 176], az: 0 }), { view: 'front' }, fchair, fdb(), { T: [400, 1700, 300, 1700] });
  X([797], two({ ...ST, w: [54, 25] }, { w: [47, -1.6] }), floor, ovh, dbS1(), lone([12, 30])); X([798], two({ ...ST, w: [54, 25] }, { w: [47, -1.6] }), floor, ovh, dbS());
  X([201], [{ ...FS, a: [10, 4] }, { ...FS, a: [84, 6] }, { ...FS, a: [90, 176] }, { ...FS, a: [160, 174] }], { view: 'front', box: [.88, 6, 11], ...LIFT }, floor, fdb());
  X([35], two({ hip: [40, 74], to: 132, hd: 140, l: [-10, -88], ft: 20, w: [69, 62] }, { w: [84, 34] }), bk([l([34, 86], [68, 56], 5.5, C.eq), l([54, 70], [54, FL], 3, C.eq2), ground]), bar(5));
  /* poussé avec les jambes */
  const RACK = [55, 28.5], pp = [{ ...ST, w: RACK }, { ...DIP, to: 178, w: [55, 31.3] }, { ...ST, w: [53, 9] }, { ...ST, w: [46.5, -1.8] }];
  X([580, 581, 565], pp, floor, ovh, bar(), LIFT); X([382], [{ ...ST, w: RACK }, { ...ST, hip: [40, 63], to: 174, w: [53, 35.6] }], floor, bar());
  X([510], pp, floor, ovh, kbR1, lone([14, 30]), LIFT); X([224], pp, floor, ovh, kbR, LIFT);
  const jerk = [{ ...ST, w: RACK }, { ...DIP, w: [55, 31.3] }, { ...ST, hip: [43, 60], w: [47, 2.8] }, { ...ST, w: [46.5, -1.8] }];
  X([223, 855], jerk, floor, ovh, kbR, LIFT); X([507], jerk, floor, ovh, kbR1, lone([14, 30]), LIFT);

  /* ================= ÉPAULES : élévations ================= */
  const lat = (base, a, b, ids, ...q) => X(ids, two({ ...base, a }, { a: b }), { view: 'front' }, ...q);
  lat(FS, [9, 13], [86, 94], [10], floor, fnub); lat(FSEAT, [10, 12], [86, 92], [669], fstool, fnub); lat(FS, [9, 13], [48, 52], [566], floor, fnub);
  lat({ ...FS, a2: [24, -44] }, [9, 13], [86, 94], [521], floor, F1(p => nub(p))); lat(FS, [14, 16], [88, 90], [424], floor, { mid: (j, f) => [l([45, 94], j.wr, 2, C.band), l([55, 94], f.wr, 2, C.band)] });
  X([250], two({ ...FS, a: [9, 9], az: 30 }, { a: [98, 98] }), { view: 'front' }, floor, fdb(0)); X([371], two({ ...FS, a: [88, 90], az: 88 }, { az: 0 }), { view: 'front' }, floor, fnub);
  X([684], [{ ...FS, a: [9, 12], az: 0 }, { ...FS, a: [88, 90], az: 0 }, { ...FS, a: [88, 90], az: 84 }, { ...FS, a: [9, 12], az: 84 }], { view: 'front', loop: 5200, th: .25 }, floor, fnub);
  X([26], [{ a: [4, 8], az: 0 }, { a: [88, 90], az: 86 }, { a: [4, 8], az: 0 }, { a: [88, 90], az: 0 }].map(z => ({ ...FS, ...z })), { view: 'front', loop: 5600, th: .75 }, floor, fnub);
  X([141], two({ ...FSEAT, a: [6, -24] }, { a: [86, 88] }), { view: 'front' }, fstool, { back: [post(90), post(4), pulley([88, 90]), pulley([12, 90])], mid: (j, f) => [l([87, 89], j.wr, 1.2, C.cable), l([13, 89], f.wr, 1.2, C.cable)], front: (j, f) => [grip(j.wr, 90), grip(f.wr, 90)] });
  X([789], two({ ...FS, a: [3, -30], a2: [30, -46] }, { a: [86, 88] }), { view: 'front' }, floor, { back: [post(90), pulley([88, 89])], mid: j => l([87, 88], j.wr, 1.2, C.cable), front: j => grip(j.wr, 90) });
  const lyside = { y: 24, l: [3, 0], l2: [3, 0] }, rotL = { view: 'front', rot: [90, 50, 50], base: null };
  X([503], two({ ...FS, c: [50, 55], ln: 0, a: [10, 14], a2: [20, 150] }, { a: [84, 88] }), { view: 'front', rot: [38, 50, 50], base: [l([86, 100], [28, 20], 5.5, C.eq), ground] }, F1(p => nub(p)));
  /* élévations frontales */
  const FR = { ...ST, a: [4, 10] }, fr = (ids, b, ...q) => X(ids, two(FR, { a: b }), floor, ...q);
  fr([307], [88, 93], dbE); fr([303], [92, 100], { front: j => [o(go(j.wr, j.ang.f, 4), 8, C.eq, C.eqHi), o(go(j.wr, j.ang.f, 4), 2, C.bg)] }); fr([780], [170, 176], bar(), ovh); fr([776], [170, 176], dbE, ovh); fr([701], [92, 98], { front: j => bell(j.wr, j.ang.f + 90) });
  X([300], two({ ...FR, a: [4, 10] }, { a: [88, 93] }), floor, dbE, { f: [{ a: [88, 93] }, { a: [4, 10] }] });
  X([298], two({ ...FR, a: [-6, 0] }, { a: [90, 94] }), floor, cab([12, 90], 'grip', -1), lone());
  X([301], two({ ...INC, a: [18, 24] }, { a: [140, 146] }), incl(), dbE);
  X([238], two({ ...INC, a: [172, 176] }, { a: [172, 176], hip: [59.5, 71] }).map((z, i) => ({ ...z, w: i ? [43, 23] : [41.6, 26], a: undefined })), incl(), dbE);
  X([64], two({ ...INC, w: [41.6, 26] }, { hip: [59.5, 71], w: [43, 23] }), incl(), bar()); X([715], two({ ...INC, w: [43, 26.2] }, { hip: [59.5, 71], w: [43, 23] }), incl(), smith(43), bar());
  const PRI = { hip: [36, 72], to: 130, hd: 134, k: [22, 91], ft: 60 }, prib = bk([l([32, 84], [70, 52], 5.5, C.eq), l([56, 66], [56, FL], 3, C.eq2), l([34, 86], [34, FL], 3, C.eq2), ground]);
  X([816], two({ ...PRI, a: [2, 6] }, { a: [110, 114] }), prib, bar(5));
  X([154], [[37, 48], [43, 39], [37, 48], [43, 57]].map(([x, y]) => ({ ...FS, w: [x, y], w2: [100 - x, 96 - y] })), { view: 'front', loop: 3600 }, floor, { front: (j, f, z) => { const a = Math.atan2(j.wr[1] - 48, j.wr[0] - 50), S = [0, 1, 2].map(i => { const q = [50 + 7 * Math.cos(a + i * 2.09), 48 + 7 * Math.sin(a + i * 2.09)]; return o(q, 1.7, C.bg); }); return [o([50, 48], 12.6, C.eq, C.eqHi), ...S, o([50, 48], 2.2, C.bg, C.eqHi, 1)]; } });
  /* arrière d’épaule, vu de dos */
  const RB = { y: 30, l: [6, 2], tl: 10, sl: 10 }, rear = (ids, b, ...q) => X(ids, two({ ...b, a: [92, 92], az: 97 }, { az: 4 }), { view: 'back', armsBehind: true }, ...q);
  rear([242, 603, 469], { y: 28, l: [4, 1], sl: 12 }, bk(r(42, 10, 16, 60, C.eq2, 4)), fnub); rear([604], { y: 28, l: [4, 1], sl: 12 }, bk(r(42, 10, 16, 60, C.eq2, 4)), F2((p, q, z) => bell(p, Math.min(90, Math.max(0, z.az)))));
  rear([640, 90], RB, fnub); rear([608], { ...FSEAT }, bk([r(36, 70, 28, 5.5, C.eq, 2.7), l([50, 75], [50, FL], 3, C.eq2), ground]), F2(p => grip(p)));
  X([135], two({ ...FS, a: [92, 92], az: 118 }, { a: [90, 92], az: 0 }), { view: 'back', armsBehind: true }, floor, { back: [post(-2), post(96), pulley([6, 24]), pulley([94, 24])], mid: (j, f) => [l([94, 24], j.wr, 1.2, C.cable), l([6, 24], f.wr, 1.2, C.cable)] });
  X([91], two({ ...RB, a: [92, 92], az: 118, a2: [18, -10], az2: 0 }, { az: 4 }), { view: 'back', armsBehind: true }, { back: [post(92), pulley([90, 60])], mid: j => l([90, 60], j.wr, 1.2, C.cable), front: j => grip(j.wr) });
  X([240], two({ y: 28, l: [4, 1], sl: 12, a: [92, 92], az: 97, a2: [30, -10], az2: 40 }, { az: 4 }), { view: 'back', armsBehind: true }, bk(r(42, 10, 16, 60, C.eq2, 4)), F1(p => nub(p)));
  X([467], two({ y: 28, l: [4, 1], sl: 12, a: [30, 34], az: 20, a2: [30, -10], az2: 40 }, { a: [92, 94], az: 0 }), { view: 'back', armsBehind: true }, bk(r(42, 10, 16, 60, C.eq2, 4)), F1(p => nub(p)));
  X([44, 53], two({ ...FS, a: [90, 90], az: 74 }, { az: 2 }), { view: 'front' }, floor, { front: (j, f) => l(j.wr, f.wr, 2.2, C.band) });
  X([712], two({ ...FS, a: [80, 84], az: 104 }, { az: 4 }), { view: 'back', armsBehind: true }, floor, { mid: (j, f) => [l([44, 100], j.wr, 1.6, C.band), l([56, 100], f.wr, 1.6, C.band)] });
  /* tirages menton et vers le visage */
  X([861], two({ ...FS, w: [42, 54] }, { w: [42, 29], eb: 1 }).map(z => ({ ...z, eb: 1 })), { view: 'front' }, floor, fbar()); X([778], two({ ...FS, w: [40, 54], eb: 1 }, { w: [39, 30] }), { view: 'front' }, floor, fdb()); X([248], two({ ...FS, w: [38, 54], eb: 1 }, { w: [37, 34] }), { view: 'front' }, floor, fdb());
  X([246], two({ ...FS, w: [40, 54], eb: 1, a2: [26, -44] }, { w: [39, 30] }), { view: 'front' }, floor, fdb1()); X([732], two({ ...FS, w: [42, 54], eb: 1 }, { w: [42, 30] }), { view: 'front' }, floor, bk([l([14, -20], [14, FL], 3, C.eq2), l([86, -20], [86, FL], 3, C.eq2)]), fbar(26, 6)); X([726], two({ ...FS, w: [40, 54], eb: 1, a2: [26, -44] }, { w: [40, 30] }), { view: 'front' }, floor, bk([l([10, -20], [10, FL], 3, C.eq2), l([90, -20], [90, FL], 3, C.eq2)]), { front: j => [l([10, j.wr[1]], [90, j.wr[1]], 2.2, C.steel)] });
  X([862], two({ ...FS, w: [44, 54], eb: 1 }, { w: [44, 30] }), { view: 'front' }, floor, { back: pulley([50, 90]), front: (j, f) => [l([50, 89], [50, j.wr[1]], 1.2, C.cable), l(at(j.wr, -5, 0), at(f.wr, 5, 0), 2.6, C.steel)] }); X([863], two({ ...FS, w: [44, 54], eb: 1 }, { w: [43, 30] }), { view: 'front' }, floor, { front: (j, f) => [l([46, 94], j.wr, 2, C.band), l([54, 94], f.wr, 2, C.band)] });
  X([276], two({ ...ST, hip: [40, 55.7], a: [92, 95], az: 0 }, { a: [94, 112], az: 108 }), floor, cab([81, 20], 'rope')); X([447], two({ ...SEAT, hip: [32, 78], to: 178, k: [64, 84], ft: 150, a: [84, 84], az: 0 }, { a: [94, 104], az: 106 }), bk([...slab([20, 87], [50, 87]), ground]), cab([86, 62], 'rope'));
  X([138], two({ ...SEAT, hip: [32, 74], k: [62, 84], ft: 140, a: [88, 90], az: 0 }, { a: [90, 96], az: 112 }), bk([...slab([20, 83], [48, 83]), l([32, 85], [32, FL], 3, C.eq2), ground]), cab([86, 44], 'rope'));
  X([66], two({ hip: [31, 58.5], to: 115, k: [42, 92], a: [4, 4], az: 0 }, { a: [-62, 6], az: 40 }), floor, bar());
  /* rotations de l’épaule */
  const ROT = (ids, a, b, ...q) => X(ids, two({ ...FS, a: [4, 90], az: 0, azf: a, a2: [24, -44], azf2: 0 }, { azf: b }), { view: 'front' }, floor, ...q);
  ROT([274], 138, 12, { mid: j => l([104, 42], j.wr, 2, C.band) }); ROT([275], 138, 12, { back: [post(92), pulley([90, 42])], mid: j => l([90, 42], j.wr, 1.2, C.cable), front: j => grip(j.wr) });
  ROT([129], 12, 138, { back: [post(2), pulley([10, 42])], mid: j => l([10, 42], j.wr, 1.2, C.cable), front: j => grip(j.wr) }); ROT([368], 12, 138, { mid: j => l([-4, 42], j.wr, 2, C.band) });
  X([273], two({ c: [50, 56], l: [3, 0], a: [4, 90], az: 0, azf: 130, a2: [150, 175], azf2: 0 }, { azf: 6 }), { view: 'front', rot: [90, 50, 50], base: [l([-20, 70], [120, 70], 1.4, C.eq2)] }, F1(p => nub(p)));
  /* divers épaules */
  X([77], [{ hip: [38, 60], to: 164, k: [44, 92], w: [66, 52], b: 4 }, { hip: [38, 60], to: 164, k: [44, 92], w: [66, 34], b: -4 }], floor, { half: true, loop: 700, th: 0, mid: (j, f) => [path(smooth([f.wr, [78, 62 - (f.wr[1] - 43) * .9], [90, 84 + (f.wr[1] - 43) * .4], [108, 93]], true), { fill: 'none', stroke: '#6d5a48', 'stroke-width': 3 }), path(smooth([j.wr, [78, 62 - (j.wr[1] - 43) * .9], [90, 84 + (j.wr[1] - 43) * .4], [108, 94]], true), { fill: 'none', stroke: C.wood, 'stroke-width': 3.2 })] });
  const HS = { sh: [50, 66.5], to: 2, hd: 0, w: [52, 93], l: [180, 184], ft: 170 };
  X([323], [HS, { ...HS, sh: [50, 79], hd: 8 }], bk([r(66, -20, 40, 140, C.eq2, 0), ground]), { box: [.86, 6, 13] });
  X([389], [{ w: [45, 27] }, { w: [30, 12] }, { w: [55, 5] }, { w: [60, 18] }].map(z => ({ ...FS, eb: 1, w2: [z.w[0] + 6, z.w[1]], ...z })), { view: 'front', loop: 3200, box: [.94, 3, 6] }, floor, { front: (j, f) => kettle(mid(j.wr, f.wr, .5), 180) });
  X([390], [{ ...ST, w: [55, 30] }, { ...ST, w: [50, 4] }, { ...ST, w: [36, 14] }, { ...ST, w: [46, -1] }], floor, ovh, kb1(180), LIFT);
  X([395], two({ ...FS, w: [47, 54], w2: [53, 54] }, { w: [22, 24], w2: [28, 24], ln: -6 }).concat([{ ...FS, ln: 0, w: [47, 54], w2: [53, 54] }, { ...FS, ln: 6, w: [72, 24], w2: [78, 24] }]).map(z => ({ ln: 0, ...z })), { view: 'front', loop: 3000 }, floor, { front: (j, f) => kettle(mid(j.wr, f.wr, .5)) });
  X([420], two({ ...ST, hip: [42, 56], to: 172, w: [55, 34] }, { w: [68, 16] }), floor, { mid: j => l(j.wr, [96, 94], 2.4, C.steel), front: j => disc(at(j.wr, 2, -1), 6) }); X([693], two({ ...ST, hip: [42, 56], to: 172, w: [55, 34] }, { w: [68, 16] }), floor, lone(), { mid: j => l(j.wr, [96, 94], 2.4, C.steel), front: j => disc(at(j.wr, 2, -1), 6) });

  /* ================= TRICEPS ================= */
  const two2 = (base, a, b) => two({ ...base, a }, { a: b });
  /* Haltère tenu à deux mains, à la verticale sous les paumes. */
  const dbV = { front: j => bell(go(j.wr, j.ang.f, 4.5), j.ang.f) }, dbV1 = { front: j => bell(j.wr, j.ang.f + 90) };
  const SK = [186, 285], SKe = [186, 189], skull = (ids, a, b, ...q) => X(ids, two2(BP, a, b), flat(), ...q);
  skull([263], SK, SKe, ez); skull([472], SK, SKe, bar(5)); skull([457], [180, 268], [180, 184], bar(5)); skull([456], [200, 306], [196, 200], bar(5));
  skull([54], SK, SKe, bands([12, 92])); skull([459], [182, 284], [182, 185], dbS(90)); skull([259], SK, SKe, dbE); skull([529], SK, SKe, dbE1, lone([-70, -60])); skull([530], [182, 280], [182, 185], dbE1, lone([-70, -60]));
  skull([132], SK, SKe, cab([8, 84], 'bar', -1)); skull([446], SK, SKe, cab([8, 84], 'rope', -1)); skull([158], SK, SKe, { mid: j => l(j.wr, [j.wr[0], FL], 2.2, C.steel, { 'stroke-dasharray': '1.2 2.6' }), front: j => grip(j.wr) });
  const dsk = (ids, ...q) => X(ids, two2(DEC, [186, 290], [186, 189]), dbench, ...q); dsk([211], dbS(90)); dsk([212], ez);
  X([207], [{ ...DEC, w: [44, 49] }, { ...DEC, w: [35, 31] }, { ...DEC, w: [28, 48] }], dbench, ez, { T: [400, 2000, 300, 2000] });
  X([349], two2(INC, [172, 278], [168, 171]), incl(), ez); X([128], two2(INC, [172, 278], [160, 163]), incl(), cab([8, 84], 'bar', -1));
  /* au-dessus de la tête */
  const OV = [176, 306], OVe = [174, 177], over = (ids, base, ...q) => X(ids, two2(base, OV, OVe), base === SEAT ? chair : [floor, ovh], ...q);
  over([777], ST, dbV); over([670], SEAT, dbV); over([796], ST, ez); over([393], ST, { front: j => kettle(go(j.wr, j.ang.f, 1), j.ang.f) }); over([795], ST, dbV1, lone([12, 26])); over([245], SEAT, dbV1, lone([14, 60]));
  over([740], ST, { mid: j => l([36, 94], j.wr, 2, C.band) }); over([804], ST, { mid: j => l(j.wr, go(j.wr, 0, 22), 2.4, '#d8d2c6') }); over([790], ST, cab([12, 90], 'grip', -1), lone([12, 26]));
  const LUN = { hip: [46, 60], to: 160, k: [62, 92], a: [0, 0] }, lunB = { f: [{ k: [24, 90], ft: 48 }] };
  const cov = (ids, ...q) => X(ids, two2(LUN, [138, 262], [128, 131]), floor, lunB, ...q); cov([137, 847], cab([12, 22], 'rope', -1)); cov([710], { mid: j => l(j.wr, [-6, 92], 1.6, C.band), front: j => rope(j.wr) });
  X([412], two({ hip: [36, 70], to: 128, hd: 124, l: [6, -88], ft: 20, a: [84, 196] }, { a: [84, 90] }), bk([...slab([60, 63], [78, 63]), l([69, 65], [69, FL], 3, C.eq2), ground]), cab([12, 10], 'bar', -1));
  /* poulie haute */
  const PD = { ...ST, hip: [42, 56], to: 172 }, push = (ids, ...q) => X(ids, two2(PD, [6, 112], [4, 8]), floor, ...q);
  push([848], cab([72, 6], 'bar')); push([849], cab([72, 6], 'rope')); push([850], cab([72, 6], 'bar'), { front: j => l(at(j.wr, -1.6, -2.6), at(j.wr, 1.6, 2.6), 2.6, C.steel) }); push([606], cab([72, 6], 'grip')); push([133], cab([72, 6], 'grip'), lone());
  define('one-pushdown', mk(two2(PD, [6, 112], [4, 8]), floor, cab([72, 6], 'grip'), lone(), { hi: ['triceps'] })); assign('one-pushdown', 'Single Arm Triceps Pushdown (Cable)');
  define('machine-lateral', mk(two({ ...FSEAT, a: [12, 88] }, { a: [86, 96] }), { view: 'front', hi: ['shoulders'] }, fchair, { front: (j, f) => [j, f].map(q => l(at(q.el, 0, -.4), mid(q.el, q.wr, .5), 4.6)) })); assign('machine-lateral', 'Lateral Raise (Machine)');
  define('one-cable-lateral', mk(two({ ...FS, a: [3, -30], a2: [30, -46] }, { a: [86, 88] }), { view: 'front', hi: ['shoulders'] }, floor, { back: [post(90), pulley([88, 89])], mid: j => l([87, 88], j.wr, 1.2, C.cable), front: j => grip(j.wr, 90) })); assign('one-cable-lateral', 'Single Arm Lateral Raise (Cable)');
  X([477], two2({ ...SEAT, to: 170 }, [62, 158], [62, 66]), chair, { back: [l([45, 62], [62, 54], 5, C.eq), l([54, 60], [54, FL], 3, C.eq2), l([68, 30], [68, FL], 4, C.eq2)], mid: j => l(j.el, j.wr, 2.4), front: j => grip(j.wr, j.ang.f + 90) });
  X([219], two({ ...SEAT, w: [44, 52] }, { w: [47, 69] }), chair, { back: l([80, 20], [80, FL], 5, C.eq2), mid: j => l(at(j.wr, -3, 0), [80, 46], 2.8), front: j => grip(j.wr, 90) });
  /* dips */
  const dip = [{ sh: [47, 30.5], to: 174, w: [49, 58], l: [4, -72] }, { sh: [50, 45.5], to: 164, w: [49, 58], l: [8, -76] }];
  X([4, 549], dip, bars); X([614], dip, { back: [l([49, -20], [49, 50], 1.6, C.cable), ground], front: j => o(j.wr, 5, 'none', C.wood, 2.2) });
  const bdip = [{ hip: [39.5, 64.6], to: 182, w: [32, 63.4], k: [80, 91], ft: 145 }, { hip: [41, 82], to: 180, w: [32, 63.4], k: [80, 91], ft: 145 }], bdb = bk([...slab([12, 68], [31, 68]), l([20, 70], [20, FL], 3, C.eq2), ground]);
  X([80], bdip, bdb); X([872], bdip, bdb, { front: j => { const p = at(mid(j.hip, j.kn, .45), 0, -7); return [r(p[0] - 8, p[1] - 1.5, 16, 3, C.eq, 1.4), r(p[0] - 7, p[1] - 4.5, 14, 2.6, C.eqHi, 1.3)]; } });
  X([100], [{ sh: [66, 76.5], to: 101, hd: 100, a: [4, 88], k: [8, 90], ft: 20 }, { sh: [68, 65], to: 111.5, hd: 108, a: [-4, 10], k: [8.6, 89], ft: 24 }], floor, pub);
  /* buste penché : extension vers l’arrière */
  const BO = { hip: [32, 58], to: 112, hd: 118, k: [40, 92] }, kick = (ids, base, ...q) => X(ids, two2(base, [-76, 8], [-78, -74]), ...q);
  kick([764], BO, floor, dbS()); kick([763], BO, floor, dbS1(), lone([14, 20])); const SBO = { hip: [33, 73], to: 124, hd: 130, k: [54, 91] }; kick([641], SBO, stool, dbS()); kick([639], SBO, stool, dbS1(), lone([30, 30]));
  const KNB = { hip: [36, 50], to: 97, hd: 104, k: [40, 91], fx: 0, fy: 0 }, knb = bk([...slab([16, 73], [74, 73]), l([25, 75], [25, FL], 3, C.eq2), l([65, 75], [65, FL], 3, C.eq2), ground]), knf = { f: [{ a: [2, 3], l: [4, -88], ft: 20 }] };
  kick([845], KNB, knb, dbS1(), knf);
  X([836], two({ ...TOP, a: [80, -74], az: 58, azf: 10 }, { az: 80, azf: 82 }), { view: 'front' }, topBench, F2((p, q, z) => bell(p, 90)));

  /* ================= BICEPS ================= */
  const CU = [0, 6], CUe = [8, 146], curl = (ids, base, a, b, ...q) => X(ids, two2(base, a, b), ...q);
  curl([1, 189, 884], ST, CU, CUe, floor, bar()); curl([262, 186], ST, CU, CUe, floor, ez); curl([184], ST, CU, CUe, floor, { mid: j => l([46, 94], j.wr, 2, C.band) }, ez); curl([229], ST, [0, 6], [-46, 116], floor, bar());
  curl([233], ST, CU, CUe, floor, dbE); curl([319], ST, CU, CUe, floor, dbS()); curl([599], ST, CU, [6, 132], floor, bar(5)); curl([775], ST, CU, [6, 132], floor, dbE); curl([609], ST, [4, 16], [8, 130], floor, { front: j => [o(go(j.wr, j.ang.f, 3), 8, C.eq, C.eqHi), o(go(j.wr, j.ang.f, 3), 2, C.bg)] });
  const alt2 = { f: [{ a: CUe }, { a: CU }], T: [250, 1400, 250, 1400] }; curl([231], ST, CU, CUe, floor, dbE, alt2); curl([21], ST, CU, CUe, floor, dbS(), alt2);
  X([895], [{ ...ST, a: CU }, { ...ST, a: CUe }, { ...ST, a: [6, 134] }], floor, dbE, { T: [400, 1500, 300, 1900] });
  const CC = { ...ST, hip: [38, 55.7] }; curl([765], CC, CU, CUe, floor, cab([84, 90], 'bar')); curl([125], CC, CU, CUe, floor, cab([84, 90], 'rope')); curl([601], CC, CU, [6, 132], floor, cab([84, 90], 'bar')); curl([793], CC, CU, CUe, floor, cab([84, 90], 'grip'), lone());
  X([194], two({ ...FS, a: [8, 6], a2: [8, 6] }, { a: [10, -146], az: 10 }), { view: 'front' }, floor, F2((p, q) => bell(p, q === undefined ? 0 : 0)));
  X([785], two({ ...FS, a: [10, 14] }, { a: [12, 158] }), { view: 'front' }, floor, fdb()); X([649], two({ ...FSEAT, a: [14, 26] }, { a: [16, 158] }), { view: 'front' }, fchair, fdb());
  X([333, 537], two({ ...FS, a: [92, 98] }, { a: [94, 226] }), { view: 'front' }, floor, fcab([4, 18], [96, 18]));
  curl([648], SEAT, [0, 5], CUe, chair, dbE);
  curl([354], INC, [-4, 2], [2, 138], incl(), dbE); curl([284], INC, [-4, 2], [2, 138], incl(), dbE); curl([358], INC, [-4, 2], [2, 138], incl(), dbS()); curl([23], INC, [-4, 2], [2, 138], incl(), dbE, { f: [{ a: [2, 138] }, { a: [-4, 2] }], T: [250, 1400, 250, 1400] });
  X([359], two({ ...FSEAT, a: [24, 34] }, { a: [26, 168] }), { view: 'front' }, fchair, fdb());
  curl([57, 745], PRI, [4, 8], [8, 138], prib, bar(5)); curl([247], PRI, [4, 8], [8, 138], prib, dbE);
  X([464], two2({ hip: [24, 47], to: 92, hd: 98, l: [-92, -88], ft: 0 }, [4, 8], [6, 138]), bk([...slab([4, 57], [56, 57]), l([12, 59], [12, FL], 3, C.eq2), l([48, 59], [48, FL], 3, C.eq2), ground]), bar(5));
  X([470], two2(BP, [-28, -22], [-24, 112]), flat(), dbE);
  X([453], two2({ hip: [48, 88], to: 270, l: [90, 90], ft: 170 }, [84, 90], [86, 222]), floor, { box: [.86, 12, 0] }, cab([88, 84], 'bar'));
  X([455], two2(BP, [172, 178], [172, 296]), flat(), cab([37, -6], 'bar', -1));
  /* pupitre */
  const PCH = { hip: [32, 73], to: 162, hd: 168, k: [52, 91] }, pch = bk([...slab([24, 83], [44, 83]), l([34, 85], [34, FL], 3, C.eq2), l([46, 56], [61, 70], 6, C.eq), l([55, 66], [55, FL], 3, C.eq2), ground]), PC = [46, 54], PCe = [46, 168], prea = (ids, ...q) => curl(ids, PCH, PC, PCe, pch, ...q);
  prea([570], ez); prea([600], bar(5)); prea([853], dbE); prea([896], dbE); prea([571], dbS()); prea([526], dbE1, lone([30, 40])); prea([134], cab([86, 90], 'bar')); prea([475], { back: l([64, 78], [80, 78], 3, C.eq2), mid: j => l([50.5, 58], j.wr, 2.6), front: j => grip(j.wr, j.ang.f + 90) });
  prea([474], { mid: j => l([50.5, 58], j.wr, 2.6), front: j => grip(j.wr, j.ang.f) });
  X([794], two2({ ...ST, hip: [40, 56], to: 168 }, [40, 48], [40, 160]), lone(), bk([l([48, 38], [74, 76], 5.5, C.eq), l([66, 66], [66, FL], 3, C.eq2), ground]), dbE1);
  const CON = { hip: [32, 73], to: 134, hd: 124, k: [50, 91] }; curl([192], CON, [2, 6], [2, 138], stool, dbE1, lone([24, 60])); curl([647], CON, [2, 6], [2, 138], stool, bar(5)); curl([772], { hip: [32, 58], to: 116, hd: 108, k: [40, 92] }, [2, 6], [2, 138], floor, dbE1, lone([10, 30]));

  /* ================= AVANT-BRAS ================= */
  const WS = { hip: [34, 73], to: 153, hd: 146, k: [54, 91], a: [-10, 84] }, WK = { hip: [34, 70], to: 150, hd: 142, l: [4, -88], ft: 20, a: [10, 88] }, zoom = { box: [1.25, -14, -17] };
  const hand = (j, d = 3.4) => go(j.wr, j.ang.f + (j.wa || 0), d), hbar = { mid: j => disc(hand(j), 5.5) }, hdb = { behind: (j, f) => nub(hand(f)), front: j => nub(hand(j)) }, hdb1 = { front: j => nub(hand(j)) };
  const wbench = bk([...slab([52, 66.4], [64, 66.4]), l([58, 68], [58, FL], 3, C.eq2), ground]), wcurl = (ids, base, a, b, ...q) => X(ids, two({ ...base, wa: a }, { wa: b }), base === WS ? stool : wbench, zoom, ...q);
  wcurl([547], WK, -46, 44, hbar); wcurl([546], WK, -44, 34, hbar); wcurl([548], WK, -46, 44, hdb); wcurl([545], WK, -44, 34, hdb);
  wcurl([667], WS, -46, 44, hbar); wcurl([668], WS, -44, 34, hbar); wcurl([651], WS, -46, 44, hdb); wcurl([650], WS, -44, 34, hdb); wcurl([664], WS, -46, 44, hdb1, lone([20, 60])); wcurl([663], WS, -44, 34, hdb1, lone([20, 60]));
  wcurl([671, 144], WS, -46, 44, { back: [post(88), pulley([86, 86])], mid: j => l([86, 86], hand(j), 1.2, C.cable), front: j => grip(hand(j), 90) }); wcurl([280], WS, -40, 24, hbar);
  X([799], two({ ...ST, a: [-14, -10], wa: 0 }, { a: [-14, -10], wa: -58 }), floor, hbar);
  X([792], two({ ...ST, a: [3, 8], g: 0 }, { g: 1 }), floor, lone(), { front: (j, f, z) => [o(go(j.wr, j.ang.f, 9 - z.g * 2.4), 7, C.eq, C.eqHi), o(go(j.wr, j.ang.f, 9 - z.g * 2.4), 1.8, C.bg)] });
  X([556], two({ ...FS, a: [12, 6] }, { a: [13, 7], y: 26.4 }), HOLD, { view: 'front' }, floor, F2(p => [r(p[0] - 2.6, p[1] + 1, 2.4, 15, C.eq, 1.1), r(p[0] + .2, p[1] + 1, 2.4, 15, C.eqHi, 1.1)]));
  X([891], [{ ...ST, a: [84, 88], wa: -24, d: 38 }, { ...ST, a: [84, 88], wa: 24, d: 26 }, { ...ST, a: [84, 88], wa: -24, d: 14 }], floor, { f: [{ wa: 24 }, { wa: -24 }, { wa: 24 }], T: [300, 2400, 300, 2400], mid: (j, f, z) => { const p = hand(j, 2); return [l(p, at(p, 0, z.d), 1.3, C.cable), r(p[0] - 5, p[1] + z.d, 10, 6, C.eq, 1.6), o(p, 2.2, C.wood)]; } });
  X([892], two({ ...FS, w: [40, 46], w2: [60, 46], q: -34 }, { q: 34 }), { view: 'front' }, floor, { front: (j, f, z) => [l([26, 46 + z.q * .12], [74, 46 - z.q * .12], 2.4, C.steel)] });
  const lyR = { ...TOP, a: [86, 6], az: 0, a2: [18, 10], az2: 0 }; X([241], two({ ...lyR, q: 0 }, { q: 86 }), { view: 'front' }, topBench, bk(r(20, 26, 22, 22, C.eq2, 3)), F1((p, j, z) => bell(p, z.q))); X([243], two({ ...lyR, q: 86 }, { q: 0 }), { view: 'front' }, topBench, bk(r(20, 26, 22, 22, C.eq2, 3)), F1((p, j, z) => bell(p, -z.q)));
  X([107], [{ ...ST, hip: [38, 58], to: 160, a: [2, 4] }, { ...ST, a: [-20, 60] }, { ...ST, a: [30, 158] }], floor, lone(), { front: j => kettle(j.wr, j.ang.f) });

  /* ================= DOS : tirages verticaux ================= */
  const hbar2 = (y, a = 16, b = 84) => bk([l([a, y], [b, y], 3, C.steel), l([a, -20], [a, y], 3, C.eq2), l([b, -20], [b, y], 3, C.eq2)]);
  const LP = { y: 41, l: [30, 2], tl: 10, sl: 14 }, lpst = bk([r(35, 76, 30, 5.5, C.eq, 2.7), l([50, 80], [50, FL], 3, C.eq2), ground]);
  const lbar = (ex, z = 'front') => ({ [z]: (j, f) => { const a = j.wr, b = f.wr, y = (a[1] + b[1]) / 2; return [l([50, -10], [50, y], 1.2, C.cable), path(smooth([[a[0] - ex, y + 4], [a[0] - ex * .4, y], [50, y], [b[0] + ex * .4, y], [b[0] + ex, y + 4]], true), { fill: 'none', stroke: C.steel, 'stroke-width': 2.4, 'stroke-linecap': 'round' })]; } });
  const pdn = (ids, a, b, ...q) => X(ids, two({ ...LP, w: a }, { w: b }), { view: 'back' }, lpst, ...q);
  pdn([11, 308], [28, 17.5], [29, 41], { armsBehind: true }, lbar(6, 'back')); pdn([882], [28, 17.5], [28, 40], lbar(6));
  /* de profil, face à la machine */
  const LS = { hip: [38, 73], to: 188, k: [58, 91] }, lsd = [stool, bk([...slab([48, 64], [58, 64])])], pds = (ids, a, b, ...q) => X(ids, two({ ...LS, w: a }, { to: 196, w: b }), ...lsd, ...q);
  pds([187, 858], [47, 19], [44, 47], cab([50, -8], 'bar')); pds([865], [47, 19], [44, 47], cab([50, -8], 'grip')); pds([528], [47, 19], [42, 48], cab([50, -8], 'grip'), lone([20, 50]));
  pds([617], [47, 19], [44, 45], cab([50, -8], 'bar'));
  /* tractions : la barre est fixe, le corps monte */
  const PUb = { l: [3, -3], sl: 17 }, pull = (ids, w, a, b, ...q) => X(ids, two({ ...PUb, y: a, w }, { y: b }), { view: 'back', box: [.92, 4, 6] }, hbar2(12), ...q);
  pull([8], [28, 12], 38.5, 19, { armsBehind: true }); pull([883], [28, 12], 38.5, 21); pull([875], [28, 12], 38.5, 19, { armsBehind: true }, { front: j => [l(j.hip, at(j.hip, 10, 14), 1.4, C.steel), o(at(j.hip, 10, 18), 7, C.eq, C.eqHi), o(at(j.hip, 10, 18), 2, C.bg)] });
  pull([49], [28, 12], 38.5, 19, { armsBehind: true }, { front: j => l([50, 12], at(j.hip, 10.5, 36), 2.2, C.band) }); pull([483], [36, 12], 40, 19, { armsBehind: true });
  X([633], two({ ...PUb, y: 38.5, up: 4, w: [28, 12] }, { y: 34.6, up: 0 }), { view: 'back', box: [.92, 4, 6], armsBehind: true }, hbar2(12));
  X([689], [{ y: 38.5, c: [50, 67.5] }, { y: 21, c: [40, 50] }, { y: 38.5, c: [50, 67.5] }, { y: 21, c: [60, 50] }].map(z => ({ ...PUb, w: [31, 12], w2: [69, 12], ...z })), { view: 'back', box: [.92, 4, 6], armsBehind: true, loop: 5200, th: .5 }, hbar2(12));
  const CH = { sh: [48, 41], to: 184, l: [4, -62], w: [55, 13] }, chn = (ids, b, ...q) => X(ids, two(CH, b), bk([l([55, 12], [120, 12], 3, C.eq2), o([55, 12], 3.4, C.steel, C.eqHi)]), { box: [.92, 4, 6] }, ...q);
  chn([171], { sh: [47, 21], to: 186 }); chn([866], { sh: [46, 23], to: 194 }, { mid: l([50, 12], [60, 12], 2.4, C.steel) }); chn([309], { sh: [44, 24], to: 226, hd: 220 }); chn([524], { sh: [47, 21], to: 186 }, lone([10, 80]));
  chn([315], { sh: [47, 21], to: 176, l: [112, 20] });
  X([405, 488], [{ sh: [50, 45], to: 176, l: [2, -20], w: [56, 17] }, { sh: [42, 28], to: 200, l: [30, 6], w: [56, 17] }, { sh: [52, 7], to: 164, l: [-4, -26], w: [56, 17] }, { sh: [51, -9.6], to: 174, l: [2, -16], w: [56, 17] }], bk([l([56, 17], [130, 17], 3, C.eq2), o([56, 17], 3.4, C.steel, C.eqHi)]), { box: [.7, 15, 27] }, LIFT);
  /* corde lisse */
  const rp = bk([path(smooth([[56, -20], [55.4, 20], [56.6, 60], [56, 110]], true), { fill: 'none', stroke: C.wood, 'stroke-width': 2.6 })]);
  X([620], [{ sh: [47, 38], to: 176, w: [56, 11], l: [60, -30] }, { sh: [47, 29], to: 182, w: [56, 11], l: [24, -10] }, { sh: [47, 29], to: 182, w: [56, 24], l: [70, -34] }, { sh: [47, 38], to: 176, w: [56, 24], l: [60, -30] }], rp, { f: [{ w: [56, 24] }, { w: [56, 24] }, { w: [56, 11] }, { w: [56, 11] }], loop: 4200, th: 0 });
  X([443], [{ hip: [42, 70], to: 186, k: [58, 91], w: [56, 14] }, { hip: [42, 58], to: 180, k: [50, 91], w: [56, 14] }, { hip: [42, 58], to: 180, k: [50, 91], w: [56, 24] }, { hip: [42, 70], to: 186, k: [58, 91], w: [56, 24] }], floor, rp, { f: [{ w: [56, 24] }, { w: [56, 24] }, { w: [56, 13] }, { w: [56, 24] }], loop: 4400, th: .25 });
  /* bras tendus */
  const SA = { ...ST, hip: [36, 57], to: 160, k: [40, 92] }, sa = (ids, ...q) => X(ids, two2(SA, [118, 122], [2, 6]), floor, ...q); sa([814], cab([78, 4], 'bar')); sa([623], cab([78, 4], 'rope'));
  X([127], two2({ ...INC }, [210, 214], [30, 34]), incl(), cab([10, 6], 'bar', -1));

  /* ================= DOS : tirages horizontaux ================= */
  const BR = { hip: [30, 57], to: 117, hd: 124, k: [40, 92] }, row = (ids, a, b, ...q) => X(ids, two2(BR, a, b), floor, ...q);
  row([89], [3, 6], [-64, 18], bar()); row([605], [3, 6], [-66, 16], bar()); row([718], [2, 3], [-60, 26], smith(57), bar()); row([94], [3, 6], [-62, 12], dbE); row([95], [3, 6], [-62, 12], dbS()); row([857], [3, 6], [-62, 12], kb());
  row([30], [3, 6], [-62, 12], kb(), { f: [{ a: [-62, 12] }, { a: [3, 6] }], T: [250, 1300, 250, 1300] });
  const tbar = { back: l([-6, 94], [30, 88], 2.6, C.steel), mid: j => [l([-6, 94], go(j.wr, dirTo([-6, 94], j.wr), 10), 2.6, C.steel), disc(go(j.wr, dirTo([-6, 94], j.wr), 8), 6)] };
  row([93, 835], [3, 6], [-60, 14], tbar); row([92, 516], [3, 6], [-62, 12], tbar, lone([20, 40]));
  X([815], two2({ ...BR, hip: [30, 45], k: [40, 80] }, [3, 6], [-64, 18]), bk([...slab([14, 84.4], [66, 84.4]), l([22, 86], [22, FL], 3, C.eq2), l([58, 86], [58, FL], 3, C.eq2), ground]), bar());
  X([500], two2(KNB, [2, 5], [-72, 6]), knb, dbS1(), knf); X([511], two2(KNB, [2, 5], [-72, 6]), knb, kb1(), knf);
  X([237], two2(PRI, [4, 6], [-58, 20]), prib, dbS()); X([350], two2(PRI, [4, 6], [-58, 20]), prib, bar()); X([471], two2(PRI, [4, 6], [-58, 20]), prib, { back: l([40, 100], [58, 80], 2.4, C.steel), mid: j => [l([30, 104], j.wr, 2.4, C.steel), disc(go(j.wr, dirTo([30, 104], j.wr), 6), 6)] });
  X([481], two({ ...PRI, to: 128, a: [4, 6] }, { hip: [35, 71.4], to: 133, hd: 138, a: [-2, 2] }), prib, dbS());
  X([454], two2({ hip: [24, 47], to: 92, hd: 98, l: [-92, -88], ft: 0 }, [3, 6], [-64, 14]), bk([...slab([4, 57], [56, 57]), l([12, 59], [12, FL], 3, C.eq2), l([48, 59], [48, FL], 3, C.eq2), ground]), bar(5));
  /* tirage inversé : talons au sol, corps gainé, la poitrine monte à la barre */
  const iv = [{ hip: [58, 71], to: 253, hd: 256, w: [32, 33], k: [91, 90], ft: 165 }, { hip: [57, 60], to: 236, hd: 240, w: [32, 33], k: [91, 90], ft: 165 }], ivb = bk([o([32, 32], 2.6, C.steel, C.eqHi), l([32, 33], [32, FL], 2, C.eq2), ground]);
  X([369, 103], [{ ...iv[0], hip: [59.5, 73.5], to: 252, w: [32, 36] }, { ...iv[1], hip: [58, 66], to: 240, w: [32, 36] }], bk([o([32, 35], 3.6, C.steel, C.eqHi), l([32, 37], [32, FL], 2, C.eq2), ground]));
  X([370, 828], [{ ...iv[0], hip: [59.5, 73.5], to: 252, w: [32, 36.4] }, { ...iv[1], hip: [57, 65], to: 236, w: [38, 44] }], floor, { back: j => l([32, -20], j.wr, 1.6, C.band), front: j => grip(j.wr, 90) });
  /* assis à la poulie */
  const SR = { hip: [32, 76], to: 172, k: [64, 80], ft: 158 }, srb = bk([...slab([18, 85.4], [46, 85.4]), l([32, 87], [32, FL], 3, C.eq2), l([68, 70], [68, FL], 4, C.eq2), ground]), srow = (ids, a, ...q) => X(ids, two({ ...SR, to: 160, w: a }, { to: 182, w: [42, 62] }), srb, ...q);
  srow([643], [67, 60], cab([90, 66])); srow([665], [67, 60], cab([90, 66]), lone([30, 30])); srow([268], [67, 50], cab([90, 30]));
  X([436], two({ ...SEAT, hip: [34, 73], to: 176, w: [62, 50] }, { w: [43, 56] }), stool, { back: [l([50, 46], [50, 66], 4.6, C.eq), l([50, 66], [50, FL], 3, C.eq2), l([82, 20], [82, FL], 5, C.eq2)], mid: j => l(at(j.wr, 0, 0), [82, 40], 2.6), front: j => grip(j.wr) });
  X([434], two({ ...SEAT, hip: [34, 73], to: 172, w: [56, 27] }, { to: 178, w: [44, 50] }), stool, { back: [l([51, 46], [51, 66], 4.6, C.eq), l([51, 66], [51, FL], 3, C.eq2), l([82, 0], [82, FL], 5, C.eq2)], mid: j => l(j.wr, [82, 10], 2.6), front: j => grip(j.wr) });
  const KN = { hip: [38, 74], to: 170, l: [0, -88], ft: 20 }; X([414], two({ ...KN, w: [59, 26] }, { to: 178, w: [48, 56] }), floor, cab([80, 4], 'rope')); X([417], two({ ...KN, w: [59, 26] }, { to: 178, w: [45, 58] }), floor, cab([80, 4]), lone([4, 20]));
  X([674], two({ hip: [38, 62], to: 162, k: [54, 92], w: [70, 48] }, { to: 170, w: [44, 50] }), floor, cab([92, 46]), { f: [{ k: [24, 90], ft: 48, a: [-6, 30] }] });
  X([713], two({ hip: [36, 64], to: 152, k: [52, 92], w: [73, 56] }, { hip: [34, 62], to: 168, w: [42, 56] }), floor, { f: [{ k: [44, 92] }], mid: j => l(j.wr, [98, 86], 1.8, C.band), back: [r(92, 84, 30, 10, C.eq, 2)], front: j => grip(j.wr) });
  X([31], two({ ...PU0, sh: [69, 60.6], to: 113.5, w: [71, 88.6] }, { w: [54, 70] }), floor, pub, { f: [{ w: [71, 88.6] }], behind: (j, f) => bell(at(f.wr, 0, 2), 90), front: j => kettle(at(j.wr, 0, -1), 0) });

  /* ================= BAS DU DOS, TRAPÈZES, COU ================= */
  const HX = { hip: [47, 57], k: [22, 83], ft: 40 }, hxb = bk([l([40, 71], [56, 62], 7, C.eq), l([48, 68], [48, FL], 4, C.eq2), l([14, 88], [48, 84], 3, C.eq2), roll([17, 78], 3.6), ground]), hyx = (a, b) => [{ ...HX, to: a, hd: a + 4, a: [a - 158, a - 20] }, { ...HX, to: b, hd: b, a: [b - 158, b - 20] }];
  X([344], hyx(58, 136), hxb); X([870], hyx(58, 136), hxb, { front: j => [o(go(j.wr, j.to - 90, 3), 6, C.ball, '#9a7862')] });
  X([345], [{ hip: [48, 62], to: 40, hd: 50, a: [-110, 30], l: [-92, -88], ft: 0 }, { hip: [48, 62], to: 92, hd: 94, a: [-66, 72], l: [-92, -88], ft: 0 }], bk([...slab([10, 71.4], [48, 71.4]), l([18, 73], [18, FL], 3, C.eq2), l([42, 73], [42, FL], 3, C.eq2), ground]), { box: [.86, 4, 8] });
  const GM = (ids, k, ...q) => X(ids, k, floor, ...q), gm0 = { ...ST, to: 176, a: [-32, 154], az: 40 }, gmb = (R = 7) => ({ behind: j => disc(go(go(j.sh, j.up, 1), j.up + 90, 5.2), R) });
  GM([811, 313], [gm0, { ...gm0, hip: [32, 57], to: 100, hd: 110, a: [-108, 78], k: [41, 92] }], gmb()); GM([314], [{ ...gm0, hip: [32, 57], to: 100, hd: 110, a: [-108, 78], k: [41, 92] }, gm0], gmb(), bk([l([44, 48], [66, 48], 2.4, C.steel), l([80, 10], [80, FL], 4, C.eq2), l([66, 48], [80, 48], 2.4, C.steel)])); GM([328], [gm0, { ...gm0, hip: [32, 57], to: 100, hd: 110, a: [-108, 78], k: [41, 92] }], gmb(), { back: j => l([j.sh[0] - 3, -20], go(j.sh, j.up + 90, 5), 1.4, C.steel, { 'stroke-dasharray': '1.2 2.4' }) });
  GM([50], [gm0, { ...gm0, hip: [32, 57], to: 100, hd: 110, a: [-108, 78], k: [41, 92] }], { behind: j => l([44, 94], go(go(j.sh, j.up, 1), j.up + 90, 4), 2.2, C.band) });
  X([657], [{ ...SEAT, to: 178, a: [-32, 154], az: 40 }, { ...SEAT, to: 122, hd: 130, a: [-88, 98], az: 40 }], stool, gmb());
  X([51], two({ hip: [30, 58], to: 104, hd: 112, k: [40, 92], a: [-30, -18] }, { ...ST, hip: [46, 55.8], to: 180, a: [4, 4] }), floor, { mid: j => l([-4, 88], j.wr, 2.2, C.band) });
  X([575], two({ hip: [30, 58], to: 104, hd: 112, k: [40, 92], a: [-30, -18] }, { ...ST, hip: [46, 55.8], to: 180, a: [4, 4] }), floor, cab([4, 88], 'rope', -1));
  const shr = (ids, base, a, ...q) => X(ids, two({ ...base, a, up: 0 }, { up: 4.6 }), { view: 'front' }, ...q);
  shr([70], FS, [8, 4], floor, fbar()); shr([71], FS, [8, 4], floor, { back: (j, f) => [l(at(j.wr, -12, 0), at(f.wr, 12, 0), 2.2, C.steel), l(at(j.wr, -12, -8), at(j.wr, -12, 8), 4.2, C.eq), l(at(f.wr, 12, -8), at(f.wr, 12, 8), 4.2, C.eq)], armsBehind: true });
  shr([716], FS, [8, 4], floor, { armsBehind: true, back: (j, f) => [l([12, -20], [12, FL], 3, C.eq2), l([88, -20], [88, FL], 3, C.eq2), l([12, j.wr[1]], [88, f.wr[1]], 2.2, C.steel)] }); shr([254], FS, [10, 5], floor, fnub); shr([143], FS, [4, -8], floor, { back: pulley([50, 90]), front: (j, f) => [l([50, 89], [50, j.wr[1]], 1.2, C.cable), l(at(j.wr, -5, 0), at(f.wr, 5, 0), 2.6, C.steel)] });
  shr([438], FS, [12, 6], floor, { front: (j, f) => [l(at(j.wr, -1, 0), [6, 84], 2.6), l(at(f.wr, 1, 0), [94, 84], 2.6), grip(j.wr, 90), grip(f.wr, 90)] }); shr([145], FS, [14, -10], floor, { back: [l([20, -10], [20, FL], 4, C.eq2), l([80, -10], [80, FL], 4, C.eq2)], front: (j, f) => [j, f].map(q => { const p = go(q.sh, 0, 7); return [l([q.g > 0 ? 80 : 20, p[1]], p, 3, C.eq2), l(at(p, -4.5, 0), at(p, 4.5, 0), 5)]; }) });
  X([399], [{ hip: [32, 68], to: 146, hd: 150, k: [42, 92], a: [-4, 0] }, { ...ST, a: [2, 4] }, { ...ST, a: [66, 100] }], floor, LIFT, { front: j => kettle(j.wr, j.ang.f > 60 ? 0 : 0) });
  /* cou */
  X([374], two({ ...ST, hd: 172, w: [52.4, 16] }, { hd: 180 }), floor, HOLD); X([375], two({ ...FS, w: [42.6, 15], a2: [18, 6], hd: 0 }, { hd: 5 }), { view: 'front' }, floor, HOLD);
  X([460], two({ hip: [28, 63], to: 92, hd: 50, l: [-90, -88], ft: 0, a: [70, 150] }, { hd: 122 }), bk([...slab([4, 72.4], [56, 72.4]), l([12, 74], [12, FL], 3, C.eq2), l([46, 74], [46, FL], 3, C.eq2), ground]), { front: j => [l(go(go(j.head, j.hd + 90, 7), j.hd, -7), go(go(j.head, j.hd + 90, 7), j.hd, 7), 3, C.eq), l(go(go(j.head, j.hd + 90, 7), j.hd, -7), go(go(j.head, j.hd + 90, 7), j.hd, 7), .8, C.eqHi)] });
  X([461], two({ ...BP, hip: [66, 61], hd: 306, a: [190, 246] }, { hd: 238 }), bk([...slab([38, 70.6], [74, 70.6]), l([44, 72], [44, FL], 3, C.eq2), l([64, 72], [64, FL], 3, C.eq2), ground]), { front: j => [l(go(go(j.head, j.hd - 90, 8.4), j.hd, -7), go(go(j.head, j.hd - 90, 8.4), j.hd, 7), 3, C.eq), l(go(go(j.head, j.hd - 90, 8.4), j.hd, -7), go(go(j.head, j.hd - 90, 8.4), j.hd, 7), .8, C.eqHi)] });
  X([660], two({ ...SEAT, to: 142, hd: 88, a: [-16, 60] }, { hd: 158 }), stool, { front: j => { const h = go(j.head, j.hd, 5.6), c = go(j.head, j.hd - 90, 5.2); return [l(go(c, j.hd, 3), go(j.head, j.hd + 90, 6), 1.8, C.eqHi), l(h, h, .1), l(c, [c[0] + 1, c[1] + 20], 1.1, C.steel, { 'stroke-dasharray': '1.2 1.8' }), r(c[0] - 5, c[1] + 20, 12, 3, C.eq, 1.4)]; } });

  /* ================= JAMBES : squats ================= */
  const onBack = to => ({ a: [to - 210, to - 24], az: 40 }), SQb = { hip: [30, 75], to: 147, hd: 162, k: [44, 92] }, S0 = { ...ST, hip: [43, 55.7], to: 176 };
  const SB = [{ ...S0, ...onBack(176) }, { ...SQb, ...onBack(147) }], sq = (ids, k, ...q) => X(ids, k, floor, ...q);
  sq([3, 58, 885, 491, 878, 497], SB, gmb()); sq([742], SB, gmb(), QUICK); sq([756], SB, gmb(), { back: j => l([j.sh[0] - 4, j.sh[1] + 2], [j.sh[0] - 4, FL], 2.2, C.steel, { 'stroke-dasharray': '1.2 2.6' }) }); sq([758, 755], SB, gmb(), { back: j => l([42, 94], [j.sh[0] - 4, j.sh[1] + 2], 2, C.band) });
  sq([757], SB, { behind: j => disc(go(go(j.sh, j.up, 1), j.up + 90, 5.2), 7) });
  const boxB = (y = 82, x = 8, w = 30) => bk(box(x, y, w)), SBx = [SB[0], { ...SQb, hip: [26, 73], to: 140, hd: 156, ...onBack(140) }];
  sq([74, 111], SBx, boxB(), gmb()); sq([741], SBx, boxB(), gmb(), QUICK); sq([113], SBx, boxB(), gmb(), { back: j => l([j.sh[0] - 4, j.sh[1] + 2], [j.sh[0] - 4, FL], 2.2, C.steel, { 'stroke-dasharray': '1.2 2.6' }) }); sq([112], SBx, boxB(), gmb(), { back: j => l([42, 94], [j.sh[0] - 4, j.sh[1] + 2], 2, C.band) });
  const rband = { back: j => l([40, -20], [j.sh[0] - 4, j.sh[1] + 2], 2, C.band) }; sq([595], SBx, boxB(), gmb(), rband); sq([597], SB, gmb(), rband);
  const SMK = [{ hip: [44, 56], to: 180, k: [52, 91.6], ...onBack(180) }, { hip: [38, 75], to: 170, hd: 176, k: [52, 91.6], ...onBack(170) }]; sq([730], SMK, smith(40), gmb(5)); sq([162], SMK.map((z, i) => ({ ...z, k: [58, 91.6], hip: i ? [38, 73.4] : [44, 58] })), smith(40), gmb(5));
  const arm0 = [6, 12], SF = [{ ...S0, w: [55, 28.5] }, { hip: [32, 76], to: 158, hd: 168, k: [44, 92], w: [55, 51] }];
  sq([295, 305], SF, bar()); sq([296], [SF[0], { ...SF[1], hip: [29, 74], to: 152, w: [54, 50] }], boxB(), bar()); sq([306], SF, kbR); sq([312], SF.map((z, i) => ({ ...z, w: i ? [55, 58] : [54, 36] })), { front: j => kettle(j.wr, 180) });
  sq([894], SF.map((z, i) => ({ ...z, w: undefined, a: i ? [10, 128] : [6, 124] })), { mid: j => disc(at(j.el, 2.4, -3), 7) });
  sq([104], [{ ...S0, a: arm0 }, { ...SQb, hip: [30, 76], to: 152, a: [82, 88] }]); sq([256], [{ ...S0, a: [2, 5] }, { ...SQb, a: [0, 3] }], dbS()); sq([257], [{ ...S0, a: [2, 5] }, { ...SQb, hip: [26, 73], to: 140, hd: 156, a: [0, 3] }], boxB(), dbS());
  const jmp = (z, a, b, ids, ...q) => X(ids, [{ ...S0, a: z }, { ...SQb, hip: [32, 70], a }, { ...S0, hip: [44, 40], to: 180, k: [43, 77], ft: 34, a: b }, { ...SQb, hip: [36, 63], to: 158, a }], floor, { T: [350, 1500, 0, 0], loop: 2300, th: .5, box: [.9, 5, 9] }, ...q);
  jmp([-30, 118], [-54, 92], [-30, 118], [292]); jmp([2, 5], [0, 3], [2, 5], [874], dbS());
  X([559], two({ ...FS, k: [34, 91.4], w: [47.6, 55], w2: [52.4, 55] }, { y: 43, k: [34, 91.4], w: [47.6, 71], w2: [52.4, 71] }), { view: 'front' }, floor, { front: (j, f) => bell(at(mid(j.wr, f.wr, .5), 0, 4), 0) });
  X([876], [{ ...S0, a: [40, 60] }, { hip: [46, 72], to: 214, hd: 206, k: [40, 87.4], ft: 42, a: [46, 90] }], floor, lone([80, 88]), { back: [post(74)], front: j => [o(go(j.wr, j.ang.f, 2), 6.5, C.eq, C.eqHi)] });
  X([754], [{ ...ST, w: RACK }, { ...DIP, w: [55, 31.3] }, { hip: [36, 74], to: 160, hd: 170, k: [44, 92], w: [47, 18.4] }, { ...ST, w: [46.5, -1.8] }], floor, ovh, bar(), LIFT);
  X([519], [{ ...S0, w: [47, -1.6] }, { hip: [32, 75], to: 158, hd: 168, k: [44, 92], w: [46, 19.4] }], floor, ovh, { front: j => kettle(j.wr, j.ang.f + 200) }, { f: [{ a: [20, 40] }, { a: [70, 86] }] });
  const pis = [{ ...S0, a: [60, 66] }, { hip: [32, 77], to: 146, hd: 158, k: [44, 92], a: [80, 84] }], pif = { f: [{ k: undefined, l: [24, 20], a: [60, 66] }, { k: undefined, l: [92, 90], a: [80, 84] }] };
  const leg1 = (a, b) => ({ f: [{ l: a }, { l: b }] }); X([396], pis, floor, { front: j => kettle(j.wr, 90) }, leg1([24, 20], [92, 90])); X([728], [SMK[0], SMK[1]].map(z => ({ ...z })), floor, smith(40), gmb(5), leg1([24, 20], [92, 90]));
  X([696], [{ hip: [44, 48], to: 176, k: [44, 84.4], a: [20, 26] }, { hip: [32, 69], to: 146, hd: 158, k: [44, 84.4], a: [80, 84] }], bk([...box(28, 88, 26), ground]), leg1([4, 0], [62, 48]));
  /* fentes */
  const LG = (z, ids, k, f, ...q) => X(ids, k.map((n, i) => ({ to: 176, ...z(176), ...n })), floor, { f: f.map((n, i) => ({ ...z(176), ...n })) }, ...q);
  const hang = () => ({ a: [1, 4] }), hips = () => ({ a: [-34, 78] }), F0 = { k: [30, 92] }, Fb = { k: [30, 88.6], ft: 44 };
  const lunK = [{ hip: [32, 55.7], k: [32, 92] }, { hip: [37, 57], k: [48, 86] }, { hip: [46, 73.5], k: [62, 92] }], lunF = [F0, F0, Fb];
  LG(hang, [239], lunK, lunF, dbS()); LG(onBack, [65], lunK, lunF, gmb());
  LG(hang, [249], [{ hip: [58, 55.7], k: [58, 92] }, { hip: [54, 57], k: [60, 92] }, { hip: [46, 73.5], k: [62, 92] }], [{ k: [58, 92] }, { k: [44, 87], ft: 60 }, Fb], dbS());
  const spl = [{ hip: [44, 58], k: [60, 92] }, { hip: [44, 74], k: [60, 92] }], splF = [{ k: [28, 89], ft: 46 }, { k: [28, 88], ft: 42 }];
  LG(hang, [751], spl, splF, dbS()); LG(onBack, [733], spl.map(z => ({ ...z, hip: [42, z.hip[1]] })), splF, smith(38), gmb(5));
  const bul = [{ k: [21, 71], ft: 6 }, { k: [21, 72.6], ft: 6 }], bulb = bk([...slab([8, 77], [27, 77]), l([17, 79], [17, FL], 3, C.eq2)]); LG(onBack, [534, 267], spl.map((z, i) => ({ ...z, k: [58, 92], hip: [44, i ? 74 : 58] })), bul, bulb, gmb());
  LG(hips, [829], spl.map((z, i) => ({ ...z, k: [58, 92], hip: [44, i ? 74 : 58] })), bul, { behind: (j, f) => [l([16, -20], f.an, 1.6, C.band), o(f.an, 2.6, 'none', C.band, 1.8)] });
  LG(hang, [450], spl, splF, { front: (j, f) => kettle(j.wr, 0) }, SLOW);
  const walk = [{ hip: [44, 73.5], k: [60, 92], ft: 76 }, { hip: [44, 57.4], k: [44, 92], ft: 76 }, { hip: [44, 73.5], k: [27, 88.6], ft: 44 }, { hip: [44, 57.4], k: [46, 82], ft: 66 }], wk = (z, ids, ...q) => X(ids, walk.map(n => ({ to: 176, ...z(176), ...n })), floor, { half: true, loop: 4200, th: 0 }, ...q);
  wk(onBack, [76], gmb()); wk(hips, [105]);
  X([73], two({ y: 28, c: [50, 57], k: [30, 91.4], k2: [70, 91.4], w: [34, 27], w2: [66, 27] }, { c: [38, 71], y: 42, w: [22, 41], w2: [54, 41] }), { view: 'front', armsBehind: true }, floor, fbar(14, 8, 'back'));
  X([451], [{ hip: [46, 74], to: 160, k: [62, 92], a: [-60, 30] }, { hip: [47, 57], to: 164, k: [44, 80], ft: 60, a: [0, 60] }, { hip: [46, 74], to: 160, k: [28, 88.6], ft: 44, a: [50, 130] }, { hip: [47, 57], to: 164, k: [54, 78], ft: 80, a: [0, 60] }], floor, { half: true, loop: 1700, th: 0 });
  const stp = [{ hip: [40, 57], k: [58, 74.4], to: 166 }, { hip: [48, 50], k: [58, 74.4], to: 158 }, { hip: [57, 38.4], k: [58, 74.4], to: 176 }], stf = [{ k: [38, 92] }, { k: [42, 84], ft: 60 }, { k: [56, 74.4] }], stb = bk([...box(48, 78, 30), ground]), low = { box: [.88, 5, 11] };
  LG(hang, [258], stp, stf, stb, low, dbS()); LG(onBack, [75], stp, stf, stb, low, gmb()); LG(() => ({ a: [-10, 60] }), [807], stp, [stf[0], stf[1], { l: [92, 6] }], stb, low);

  /* ================= JAMBES : machines ================= */
  const LPm = [{ hip: [42, 77], to: 226, hd: 214, k: [56, 62], ft: 208, a: [14, 44] }, { hip: [42, 77], to: 226, hd: 214, k: [66, 51], ft: 208, a: [14, 44] }], pad = (h, to, d = 9.6, n = 40) => { const a = go(h, to + 90, d); return l(go(a, to, -4), go(a, to, n), 5.5, C.eq); };
  const lpb = bk([l([18, FL], [18, 66], 3, C.eq2), l([48, 92], [94, 46], 3, C.eq2), pad([42, 77], 226), l([38, 88], [38, FL], 3, C.eq2), ground]), sled = { mid: (j, f) => { const p = go(j.an, 135, 5), u = go(p, 45, 11), v = go(p, 225, 13); return [l(u, v, 4, C.eq), o(go(p, 135, 7), 7, C.eq, C.eqHi), o(go(p, 135, 7), 1.8, C.steel)]; } };
  X([6, 490], [LPm[1], LPm[0]], lpb, sled); X([147], two({ ...LPm[1], ft: 236 }, { ft: 180, hip: [42, 77], k: [65, 52] }), lpb, sled);
  X([725], [{ hip: [44, 84], to: 270, k: [43, 49], ft: 172, a: [70, 70] }, { hip: [44, 84], to: 270, k: [43, 66], ft: 172, a: [70, 70] }].map(z => ({ ...z, hip: [44, 88], k: at(z.k, 0, 4) })), floor, { box: [.88, 16, -2] }, smith(43), { mid: j => disc(at(j.an, 0, -6), 6) });
  const hk = (d, to = 205) => { const h = go([64, 86], to, d); return { hip: h, to, hd: to - 8, k: [64, 86], ft: 101 }; }, hackb = { back: j => [l([14, 6], [60, FL], 3.4, C.eq2), l([54, 96], [80, 85], 4, C.eq2), pad(j.hip, 205, 8.4, 36), l(go(j.sh, 115, 3), go(j.sh, 295, 7), 4, C.eqHi), ground] };
  X([318, 489], [{ ...hk(35.6), a: [40, 150] }, { ...hk(21), a: [40, 150] }], hackb);
  X([466], [{ hip: [44, 79], to: 248, hd: 240, k: [79, 72], ft: 170, a: [34, 60] }, { hip: [58, 73.4], to: 248, hd: 240, k: [79, 72], ft: 170, a: [34, 60] }], { back: j => [l([18, 92], [74, 88], 3, C.eq2), pad(j.hip, 248, 8.6, 36), l([84.6, 60], [84.6, 92], 4, C.eq2), ground] });
  X([61], [{ hip: [32, 75], to: 146, hd: 158, k: [44, 92], a: [-26, -20] }, { ...ST, a: [-20, -16] }], floor, { behind: j => disc(j.wr, 7.5) });
  const LX = { hip: [34, 68], to: 188, a: [6, 10] }, lxb = bk([l([20, 40], [25, 70], 5, C.eq), ...slab([24, 78], [50, 78]), l([34, 80], [34, FL], 3, C.eq2), l([50, 80], [50, FL], 3, C.eq2), ground]), arm = (d = 5, R = 3.6) => ({ front: j => [l(at(j.kn, 0, 0), go(j.an, j.ang.s + 90, d), 2, C.eq2), roll(go(go(j.an, j.ang.s + 90, d), j.ang.s, -2), R)] });
  X([428], two({ ...LX, l: [84, -8] }, { l: [88, 84] }), lxb, arm()); X([699], two({ ...LX, l: [84, -8] }, { l: [88, 84] }), lxb, arm(), leg1([80, -8], [80, -8])); X([661], two({ ...LX, l: [88, 78] }, { l: [84, -14] }), lxb, arm(-5));
  X([636], two({ ...LX, l: [88, 60] }, { l: [84, -14] }), lxb, { mid: j => l([110, 70], j.an, 2, C.band) });
  const LC = { hip: [40, 62], to: 94, hd: 100, l: [-88, -90], a: [30, 100] }, lcb = bk([...slab([24, 71], [74, 71]), l([32, 73], [32, FL], 3, C.eq2), l([66, 73], [66, FL], 3, C.eq2), ground]); X([465], two(LC, { l: [-88, -178] }), lcb, arm(-5)); X([573], two(LC, { l: [-88, -170] }), lcb, { front: j => l(go(j.an, j.ang.s - 90, 4), go(j.an, j.ang.s - 90, 18), 5.5, C.shade) });
  X([787], two({ ...ST, hip: [46, 56], to: 170, l: [-2, -4], w: [66, 42] }, { l: [2, -96] }), floor, bk([l([54, 60], [54, 76], 5, C.eq), l([58, 44], [68, 44], 2.6, C.steel), l([62, 44], [62, FL], 4, C.eq2)]), arm(-5, 3.4), leg1([-2, -4], [-2, -4]));
  X([607], two({ hip: [56, 60], to: 96, hd: 100, l: [2, -2], a: [20, 84] }, { l: [-84, -88] }), bk([...slab([50, 69], [92, 69]), l([56, 71], [56, FL], 3, C.eq2), l([86, 71], [86, FL], 3, C.eq2), ground]), { box: [.84, 0, 8] });
  X([48], [{ hip: [47, 74], to: 288, hd: 280, k: [78, 71], ft: 150, a: [80, 92], b: [80, 82] }, { hip: [49, 72], to: 292, hd: 280, k: [64, 71], ft: 118, a: [80, 92], b: [66, 82] }], floor, { box: [.88, 14, 0] }, { back: (j, f, z) => [o(z.b, 13, C.rubber, C.eqHi, .8), l(go(z.b, 220 - z.b[0] * 4, 8), go(z.b, 260 - z.b[0] * 4, 8), 1.1, C.eqHi)] });
  X([558], [{ hip: [50, 80], to: 286, hd: 278, k: [82, 90.6], ft: 160, a: [80, 90] }, { hip: [51, 76], to: 294, hd: 280, k: [66, 90.6], ft: 100, a: [80, 90] }], floor, { box: [.88, 14, 0] }, { mid: j => r(j.an[0] - 5, 93.4, 14, 2.2, C.eqHi, 1) });
  const GH = { hip: [50, 60], l: [-90, -90], ft: 0, a: [-20, 120] }, ghb = bk([roll([54, 67], 6), l([54, 73], [54, FL], 4, C.eq2), l([16, 66], [16, FL], 3, C.eq2), l([10, 44], [10, 78], 4, C.eq), roll([19, 66], 3.4), ground]);
  X([310], [{ hip: [48, 59], to: 92, hd: 96, l: [-88, -88], ft: 180, a: [-64, 74] }, { hip: [38, 44], to: 172, hd: 176, l: [-14, -88], ft: 180, a: [16, 152] }], ghb, { box: [.88, 8, 12] });
  X([492, 285], [{ hip: [42, 73.6], to: 176, hd: 178, l: [-4, -88], ft: 0, a: [20, 150] }, { hip: [55.6, 83], to: 112, hd: 116, l: [-62, -88], ft: 0, w: [84, 93] }], floor, { box: [.88, 4, 11] }, bk([roll([19, 86], 3.6), l([12, 86], [12, FL], 3, C.eq2)]));

  /* ================= SOULEVÉS DE TERRE ================= */
  const D0 = { hip: [30, 70], to: 122, hd: 134, k: [44, 92], a: [-8, -8] }, D1 = { hip: [33, 60], to: 130, hd: 142, k: [44, 92], a: [-9, -9] }, D2 = { ...ST, hip: [45, 55.8], to: 181, a: [2, 3] }, DL = [D0, D1, D2], dl = (ids, ...q) => X(ids, DL, floor, ...q);
  dl([2], bar(8.4)); dl([205], chain, bar(8.4)); dl([204], barBand([46, 94]), bar(8.4)); dl([596], { back: j => l([50, -20], j.wr, 2, C.band) }, bar(8.4)); dl([43], { mid: j => [...disc(j.wr, 8.4), o(j.wr, 3, C.steel, C.eq2)] });
  const SUk = { hip: [33, 73], to: 138, hd: 150, k: [44, 92], a: [0, 0] }, SU = [SUk, { hip: [36, 62], to: 148, hd: 156, k: [44, 92], a: [-3, -3] }, D2], su = (ids, ...q) => X(ids, SU, floor, ...q);
  su([818], bar(8.4)); su([819], barBand([46, 94]), bar(8.4)); su([820], chain, bar(8.4)); su([598], { back: j => l([50, -20], j.wr, 2, C.band) }, bar(8.4));
  const RK = [{ hip: [32, 60], to: 128, hd: 140, k: [44, 92], a: [-8, -8] }, D2], rkb = bk([l([40, 76], [66, 76], 2.4, C.steel), l([68, 20], [68, FL], 4, C.eq2)]); X([590], RK, floor, rkb, bar(8)); X([589], RK, floor, rkb, barBand([46, 94]), bar(8));
  X([217], DL.map(z => ({ ...z, hip: at(z.hip, 0, z === D0 ? -2 : -6), k: [44, 86], a: z === D0 ? [-8, -8] : z.a, to: z === D0 ? 112 : z.to })), floor, bk(box(32, 90, 26)), bar(8.4));
  X([844], SU, floor, { behind: (j, f) => [l(at(j.wr, -11, 0), at(j.wr, 11, 0), 2.6, C.steel)], front: j => [disc(at(j.wr, -1, 0), 7.6), l(at(j.wr, -11, 0), at(j.wr, 11, 0), 1.6, C.steel)] });
  X([432], SU, floor, { back: post(4), mid: j => l([4, 78], j.wr, 2.8), front: j => grip(j.wr, 90) }); X([124], SU, floor, cab([86, 90], 'bar')); X([520], SU, floor, bar(7.6), { f: [{ a: [10, 40] }, { a: [10, 40] }, { a: [10, 30] }] });
  X([380], two({ y: 41, k: [36, 91.4], w: [46, 69], w2: [54, 69] }, { y: 27, w: [46, 55], w2: [54, 55] }), { view: 'front' }, floor, { front: (j, f) => { const y = j.wr[1]; return [l([50, y - 5], [50, y + 5], 2.4, C.steel), o([50, y + 9], 7.4, C.eq, C.eqHi), o([50, y + 9], 2, C.steel)]; } });
  /* jambes presque tendues */
  const RD = [{ ...D2, a: [2, 3] }, { hip: [31, 57], to: 108, hd: 118, k: [43, 92], a: [-5, -5] }], rd = (ids, ...q) => X(ids, RD, floor, ...q);
  rd([618, 809, 886], bar(7.4)); rd([810], dbE); rd([731], smith(51), bar(6)); X([619], RD.map(z => ({ ...z, hip: at(z.hip, 0, -6), k: at(z.k, 0, -6) })), floor, bk(box(32, 90, 26)), bar(7.4), { box: [.94, 3, 5] });
  X([392], two({ ...ST, a: [2, 3] }, { hip: [42, 57], to: 98, hd: 106, k: [44, 92], a: [0, 0] }), floor, leg1([-2, -4], [-80, -84]), kb());

  /* ================= FESSIERS ================= */
  const BG = [{ sh: [26, 88], to: 270, k: [70, 91.6], a: [90, 90] }, { sh: [26, 88], to: 294, hd: 276, k: [70, 91.6], a: [76, 92] }], brg = (ids, ...q) => X(ids, BG, floor, up, ...q);
  brg([119]); X([703], BG, floor, up, leg1([128, 118], [112, 108])); X([59], BG.map((z, i) => ({ ...z, a: undefined, w: i ? [50, 72] : [54, 80.4] })), floor, up, { mid: j => disc(at(j.hip, 0, -8), 7) }); brg([340], { mid: j => [l([44, 94], at(j.hip, 0, -7), 2, C.band), l([58, 94], at(j.hip, 0, -7), 2, C.band)] });
  X([62], [{ sh: [27, 66], to: 224, hd: 214, k: [68, 91.6], w: [44, 78] }, { sh: [27, 66], to: 270, hd: 250, k: [68, 91.6], w: [53, 60] }], bk([...slab([10, 74], [30, 74]), l([20, 76], [20, FL], 3, C.eq2), ground]), { mid: j => disc(go(j.hip, j.to - 90, 8.6), 7) });
  X([553], [{ sh: [30, 88], to: 270, k: [73, 70], ft: 110, a: [90, 90] }, { sh: [30, 88], to: 306, hd: 282, k: [73, 70], ft: 110, a: [66, 92] }], floor, up, bk([o([74, 85], 11, C.rubber, C.eqHi, .8)]));
  const QD = { hip: [36, 72], to: 97, hd: 104, a: [2, 3], l: [-2, -88], ft: 0 }; X([311], two(QD, { l: [-96, -170] }), floor, { f: [{ l: [-2, -88], ft: 0 }] });
  X([522], two({ ...ST, hip: [46, 56], to: 160, l: [10, 2], w: [70, 40] }, { to: 150, l: [-46, -50] }), floor, leg1([-4, -4], [-4, -4]), { back: [post(84), pulley([82, 90])], mid: j => l([82, 90], j.an, 1.2, C.cable) });
  X([338], two({ ...ST, hip: [46, 56], to: 172, l: [6, 4], w: [66, 40] }, { to: 160, l: [-40, -44] }), floor, leg1([-2, -4], [-2, -4]), { back: post(70), mid: j => l([72, 90], j.an, 2, C.band) }); X([429], two({ ...ST, hip: [46, 56], to: 172, l: [2, 0], w: [66, 40] }, { to: 158, l: [-44, -48] }), floor, leg1([-2, -4], [-2, -4]), { back: post(70) });
  X([339], two({ ...ST, l: [-8, -14], a: [-34, 78] }, { l: [70, 60] }), floor, leg1([0, 0], [0, 0]), { mid: j => l([4, 90], j.an, 2, C.band) });
  X([418], [{ hip: [26, 79], to: 146, hd: 158, l: [50, -88], ft: 20, ...onBack(146) }, { hip: [38, 73.6], to: 176, l: [0, -88], ft: 20, ...onBack(176) }], floor, gmb());
  X([288], [{ hip: [44, 64], to: 92, hd: 96, l: [-74, -78], a: [30, 100] }, { hip: [44, 64], to: 92, hd: 96, l: [-102, -104], a: [30, 100] }], bk([...slab([38, 73], [82, 73]), l([44, 75], [44, FL], 3, C.eq2), l([76, 75], [76, FL], 3, C.eq2), ground]), { half: true, loop: 900, th: 0 });
  X([228], two({ hip: [40, 74], to: 88, hd: 96, w: [66, 92], l: [-80, -86] }, { l: [-104, -106], hd: 116 }), floor, bk([o([42, 90], 0.1, C.bg), o([44, 88.4], 7.4, C.rubber, C.eqHi, .8)]), HOLD);

  /* ================= MOLLETS, ADDUCTEURS ================= */
  const an = (T, ft) => go(T, ft + 180, 8), calf = (base, T, a, b, up2 = 36.3) => [a, b].map(ft => ({ ...base, ft, k: an(T, ft), hip: at(an(T, ft), 0, -up2) })), CT = [51.8, 88.4], blk = bk([r(46, 91, 16, 5, C.eq2, 1.2), ground]), cf = (ids, z, ...q) => X(ids, calf({ to: 178, ...z }, CT, 102, 40), blk, low, ...q), lowT = [51.8, 93.6];
  cf([771], { a: [40, 150] }, { front: j => [l(at(j.sh, -4, -4.4), at(j.sh, 6, -4.4), 5), l(at(j.sh, 6, -4.4), [80, j.sh[1] - 12], 2.8, C.eq2)], back: post(78) }); cf([719], onBack(178), smith(41), gmb(5)); cf([773, 148], { a: [2, 4] }, dbS()); cf([149], { a: [2, 20] }, { mid: j => l([50, 90], j.wr, 2, C.band) });
  X([761], calf({ to: 178, ...onBack(178) }, lowT, 76, 38), floor, gmb()); X([616], [{ ...calf({ to: 178, ...onBack(178) }, lowT, 76, 38)[1] }, { hip: [42, 56], to: 172, k: [44, 92], ft: 76, ...onBack(172) }, { hip: [41, 56.4], to: 168, k: [44, 91], ft: 112, ...onBack(168) }], floor, gmb()); X([729], [{ ...ST, ...onBack(178), ft: 70 }, { ...ST, ...onBack(178), ft: 112, k: [44, 91.6] }], floor, smith(41), gmb(5));
  const sc = (ids, z, ...q) => X(ids, [102, 46].map(ft => ({ ...SEAT, ...z, ft, k: an([63, 88.4], ft) })), stool, bk(r(57, 91, 16, 5, C.eq2, 1.2)), ...q), onK = (p, j) => at(mid(j.hip, j.kn, .78), 0, -7.4);
  sc([645], { w: [58, 60] }, { back: l([84, 40], [84, FL], 4, C.eq2), front: j => [l(onK(0, j), [84, 62], 2.6, C.eq2), l(at(onK(0, j), -4, 0), at(onK(0, j), 5, 0), 5)] }); sc([68], { w: [50, 62] }, { mid: j => disc(onK(0, j), 7) }); sc([252], { w: [50, 62] }, { front: j => bell(onK(0, j), 0) }, { f: [{ k: [48, 91], ft: 76 }] });
  X([146], [108, 48].map(ft => ({ hip: [30, 73], to: 188, a: [10, 14], ft: ft + 74, k: at(an([75, 63.6], ft + 74), 0, 0) })), stool, bk([r(76, 48, 5, 40, C.eq2, 2)]));
  X([221], [102, 42].map(ft => ({ hip: at(an(CT, ft), -4, -36), to: 104, hd: 110, ft, k: an(CT, ft), w: [76, 68] })), blk, bk([l([70, 71], [84, 71], 4, C.eq), l([77, 72], [77, FL], 3, C.eq2)]));
  X([47], [{ hip: [43, 48.6], to: 172, k: [44, 84.8], ft: 64, a: [40, 60], q: -7 }, { hip: [43, 48.6], to: 182, k: [44, 84.8], ft: 88, a: [54, 80], q: 7 }], floor, low, { loop: 3000, back: (j, f, z) => { const c = [49, 89.4], u = go(c, 90 + z.q, 17), v = go(c, 270 + z.q, 17); return [l(u, v, 2.6, C.wood), path(smooth([go(c, 90, 6), at(c, 0, 5.8), go(c, 270, 6)], true), { fill: C.eq })]; } });
  const adm = (a, b, ids, z) => X(ids, two({ ...FSEAT, y: 36, a: [16, -6], l: a[0], tl: a[1], sl: 17 }, { l: b[0], tl: b[1] }), { view: 'front' }, fchair, { front: (j, f) => [j, f].map(q => { const p = go(q.kn, z * q.g * 90, 5.4); return l(at(p, 0, -4), at(p, 0, 4), 4.4); }) });
  adm([[10, 2], 11], [[60, 14], 16], [838], 1); adm([[60, 14], 16], [[10, 2], 11], [839], -1);
  X([484], [{ y: 31, k: [42, 92], k2: [58, 92] }, { y: 31, c: [45, 60], k: [30, 90], k2: [58, 92] }, { y: 31, c: [41, 60], k: [30, 92], k2: [46, 92] }, { y: 31, c: [50, 60], k: [42, 92], k2: [70, 90] }].map(z => ({ c: [50, 60], a: [20, -120], ...z })), { view: 'front', loop: 3600, th: .25 }, floor, { front: (j, f) => l(at(j.an, 0, -5), at(f.an, 0, -5), 2.4, C.band) });
  const hadd = (ids, ...q) => X(ids, two({ ...FS, l: [26, 24], l2: [2, 0], a: [22, -46], a2: [60, 40] }, { l: [-14, -10] }), { view: 'front', legsFront: false }, floor, bk([r(76, 30, 4, 70, C.eq2)]), ...q);
  hadd([126], { back: [post(2), pulley([10, 90])], mid: j => l([10, 90], j.an, 1.2, C.cable) }); hadd([52], { mid: j => l([4, 90], j.an, 2, C.band) });

  /* ================= ABDOMINAUX ================= */
  const HH = to => ({ a: [to - 72, to + 74], az: 25 }), FLo = { hip: [58, 88], k: [79, 91.6] }, sup = { box: [.96, 0, -12] };
  /* Relevé de buste : to = inclinaison du bas du dos, cv = enroulement. */
  const CRk = (to, cv, z = FLo) => { const u = to - cv; return { ...z, to, cv, hd: u - 6, ...HH(u) }; }, C0 = CRk(270, 0), C1 = CRk(262, 32), crun = (ids, z, ...q) => X(ids, [{ ...C0, ...z }, { ...C1, ...z }], floor, sup, ...q);
  crun([200, 495, 496], {}); crun([199], { k: [78, 62], ft: 160 }, bk([o([80, 78.6], 17, C.rubber, C.eqHi, .8)])); crun([379], {}, { mid: j => l([104, 84], j.an, 2, C.band) });
  X([198], [{ ...C0, a: [270, 272] }, { ...C1, a: [230, 232] }].map(z => ({ ...z, az: 0 })), floor, sup, { box: [.86, 14, -4] }); X([873], [{ ...C0, a: [186, 260] }, { ...C1, a: [150, 224] }].map(z => ({ ...z, az: 0 })), floor, sup, { mid: j => [o(go(j.wr, j.ang.f - 60, 4), 6.5, C.eq, C.eqHi), o(go(j.wr, j.ang.f - 60, 4), 1.8, C.bg)] });
  X([193], [C0, { ...C1, l: [128, 40] }], floor, sup, { f: [{ k: [79, 91.6] }, { k: [79, 91.6] }] }); X([265], [C0, { ...C1, l: [128, 40] }].map(z => ({ ...z, k: undefined, l: z.l || [138, 60] })), floor, sup, { f: [{ l: [138, 60] }, { l: [138, 60] }] });
  const S1 = CRk(196, 12), SM = CRk(238, 24); X([705, 536], [C0, SM, S1], floor, { box: [.96, 0, -6] }); X([12], [{ ...C1 }, SM, S1], floor, { box: [.96, 0, -6] }); X([294], [CRk(270, 0, { hip: [54, 88], l: [128, 30], ft: 130 }), CRk(222, 26, { hip: [54, 88], l: [128, 30], ft: 130 })], floor, sup);
  X([877], [C0, SM, S1], floor, { box: [.96, 0, -6] }, { mid: j => l([2, 86], go(j.sh, j.up, 1), 2, C.band) }); X([572], [{ ...C0, w: [34, 70] }, { ...SM, w: [48, 46] }, { ...S1, w: [47, 28] }].map(z => ({ ...z, az: 0 })), floor, { box: [.9, 4, 4] }, bar(5));
  /* banc décliné */
  const DEb = { hip: [62, 52], l: [98, 12], ft: 80 }; X([208, 213], [CRk(285, 0, DEb), CRk(276, 34, DEb)], dbench);
  X([215], [{ hip: [58, 64], to: 255, hd: 250, a: [232, 262], l: [84, 50] }, { hip: [57, 61], to: 262, cv: -16, hd: 246, a: [232, 262], l: [176, 110] }], bk([l([66, 74], [20, 60], 5.5, C.eq), l([60, 74], [60, FL], 3, C.eq2), l([28, 64], [28, FL], 3, C.eq2), l([14, 56], [22, 52], 3, C.eq2), ground]));
  X([557, 631], [{ hip: [40, 86], to: 206, hd: 196, l: [128, 40], w: [44, 74], ln: 0 }, { hip: [40, 86], to: 206, hd: 196, l: [128, 40], w: [56, 66] }, { hip: [40, 86], to: 206, hd: 196, l: [128, 40], w: [47, 76] }], floor, { T: [200, 1300, 200, 1300], front: j => [o(at(j.wr, 1, 0), 6, C.eq, C.eqHi), o(at(j.wr, 1, 0), 1.8, C.bg)] });
  /* jambes */
  const SUP = { hip: [52, 88], to: 270, hd: 266, a: [84, 90] }; X([88, 602], [{ ...SUP, l: [120, 40] }, { ...SUP, hip: [50, 84], to: 278, cv: 26, hd: 262, l: [206, 130], a: [84, 90] }], floor, sup);
  X([108], [{ ...SUP, l: [186, 100] }, { ...SUP, hip: [48, 78], to: 292, cv: 36, hd: 262, l: [184, 182], a: [66, 88] }], floor, { box: [.88, 6, 2] }); X([841], [{ ...SUP, l: [178, 176], a: [178, 180] }, { ...SUP, cv: 34, hd: 230, l: [178, 176], a: [164, 166], to: 262 }], floor, { box: [.88, 6, 2] });
  X([283], [{ hip: [58, 61], to: 270, a: [60, 100], l: [92, 90] }, { hip: [58, 61], to: 270, a: [60, 100], l: [176, 174] }], flat()); X([282], [{ hip: [58, 61], to: 270, a: [60, 100], l: [92, 90] }, { hip: [58, 61], to: 270, a: [60, 100], l: [168, 80] }], flat());
  X([117], [{ hip: [50, 70], to: 91, hd: 96, a: [4, 88], k: [16, 90], ft: 20, sh: undefined }, { hip: [50, 62], to: 112, hd: 116, a: [-6, 88], k: [18, 90], ft: 28 }].map((z, i) => ({ sh: [70, 76.6], to: i ? 62 : 96, hd: i ? 74 : 98, a: [0, 88], l: i ? [-50, -54] : [-80, -82], ft: 14 })), floor, pub);
  X([7], [{ sh: [70, 76.6], to: 101.4, hd: 100, a: [2, 88], l: [-78.6, -78.6], ft: 20 }, { sh: [70, 76.9], to: 101, hd: 100, a: [2, 88], l: [-78.8, -78.8], ft: 20 }], floor, HOLD, pub);
  X([190], [{ hip: [52, 88], to: 270, a: [268, 270], l: [92, 90] }, { hip: [48, 87], to: 222, cv: 24, hd: 190, a: [92, 94], l: [150, 40] }], floor, { box: [.86, 10, -2] }); X([852, 430], [{ hip: [44, 88], to: 226, cv: 8, hd: 212, a: [-6, 40], l: [100, 96] }, { hip: [44, 88], to: 214, cv: 20, hd: 194, a: [0, 40], l: [148, 40] }], floor);
  X([378], [{ hip: [52, 88], to: 270, a: [268, 270], l: [92, 90] }, { hip: [50, 88], to: 226, cv: 16, hd: 204, a: [122, 124], l: [128, 126] }], floor, { box: [.86, 10, 2] });
  const SE = { hip: [38, 63], to: 208, hd: 196, a: [-30, 6] }; X([653, 662], [{ ...SE, l: [104, 96] }, { ...SE, to: 200, l: [146, 40] }], bk([...slab([22, 72.4], [58, 72.4]), l([30, 74], [30, FL], 3, C.eq2), l([50, 74], [50, FL], 3, C.eq2), ground]));
  X([203], [{ ...SUP, a: [178, 178], l: [178, 90] }, { ...SUP, a: [264, 266], l: [96, 94] }], floor, sup, { f: [{ a: [178, 178], l: [178, 90] }, { a: [178, 178], l: [178, 90] }] });
  X([19], [{ hip: [54, 88], to: 262, cv: 28, hd: 226, ...HH(234), l: [150, 50] }, { hip: [54, 88], to: 262, cv: 28, hd: 226, ...HH(234), l: [122, 84] }, { hip: [54, 88], to: 262, cv: 28, hd: 226, ...HH(234), l: [104, 98] }, { hip: [54, 88], to: 262, cv: 28, hd: 226, ...HH(234), l: [128, 92] }], floor, sup, { half: true, loop: 1700, th: 0 });
  /* suspendu ou en appui */
  const HG = { sh: [48, 41], to: 180, w: [55, 13] }, hgb = [bk([l([55, 12], [120, 12], 3, C.eq2), o([55, 12], 3.4, C.steel, C.eqHi)]), { box: [.92, 4, 6] }];
  X([329], [{ ...HG, l: [2, -4] }, { ...HG, to: 176, l: [96, 92] }], ...hgb); X([330], [{ ...HG, l: [2, -4] }, { ...HG, to: 164, l: [142, 140] }], ...hgb); X([887], [{ ...HG, l: [118, 10] }, { ...HG, l: [2, -6] }], ...hgb, { f: [{ l: [2, -6] }, { l: [118, 10] }], T: [300, 1200, 300, 1200] });
  X([408], [{ sh: [42, 28], to: 180, a: [6, 88], l: [2, -4] }, { sh: [42, 28], to: 178, a: [6, 88], l: [104, 14] }], bk([l([36, 45], [60, 45], 4.6, C.eq), l([34, 20], [34, 60], 5, C.eq), l([31, 10], [31, FL], 4, C.eq2), ground]));
  /* appareils et poulies */
  X([14], [{ ...SEAT, to: 178, hd: 176, a: [100, 200] }, { ...SEAT, to: 164, cv: 28, hd: 130, a: [58, 158] }], chair, { mid: j => l(j.wr, go(j.sh, j.up + 90, 7), 3, C.eq), front: j => grip(j.wr, j.up) });
  const KC = { hip: [38, 74], l: [0, -88], ft: 20 }, kcr = [{ ...KC, to: 164, hd: 160, a: [96, 206] }, { ...KC, to: 122, cv: 34, hd: 74, a: [44, 150] }]; X([123, 411, 621], kcr, floor, cab([76, 4], 'rope'), { box: [.94, 3, 5] }); X([140], [{ ...SEAT, to: 178, hd: 174, a: [100, 206] }, { ...SEAT, to: 150, cv: 32, hd: 104, a: [66, 172] }], stool, cab([72, 2], 'rope'));
  X([801], [{ ...ST, to: 176, hd: 172, a: [96, 206] }, { ...ST, hip: [40, 56], to: 150, cv: 36, hd: 100, a: [58, 168] }], floor, cab([76, 2], 'rope')); X([136], [{ ...SUP, hip: [44, 88], l: [92, 60] }, { ...SUP, hip: [43, 85], to: 276, cv: 22, l: [196, 110] }], floor, { mid: j => l([98, 88], j.an, 1.2, C.cable), back: pulley([98, 88]), box: [.84, 17, 6] });
  X([270], [{ hip: [48, 62], to: 262, cv: -22, hd: 288, k: [62, 92], ...HH(284) }, { hip: [48, 62], to: 256, cv: 26, hd: 218, k: [62, 92], ...HH(230) }], floor, swiss([42, 79.6], 16)); X([106], [{ hip: [46, 74], to: 256, cv: -10, hd: 270, k: [64, 92], a: [206, 300] }, { hip: [46, 74], to: 240, cv: 26, hd: 206, k: [64, 92], a: [150, 244] }], floor, { box: [.86, 13, 8] }, bk([path('M22 95 A15 13 0 0 1 56 95Z', { fill: C.rubber, stroke: C.eqHi, 'stroke-width': .8 })]), { back: [post(-2), pulley([8, 88])], mid: j => l([8, 88], j.wr, 1.2, C.cable) });
  /* roues et barres au sol */
  const RO = [{ hip: [32, 74], to: 118, hd: 122, l: [6, -88], ft: 20, w: [60, 85] }, { hip: [42, 78], to: 100, hd: 104, l: [-30, -88], ft: 20, w: [97, 87] }], wheel = { mid: j => [o(at(j.wr, 0, 1), 7, C.eq, C.eqHi), o(at(j.wr, 0, 1), 2, C.steel)] };
  X([15, 56], RO, floor, { box: [.88, 1, 11] }, wheel); X([55], [{ hip: [36, 52], to: 112, hd: 116, k: [28, 89], ft: 50, w: [62, 86] }, { hip: [39, 76], to: 98, hd: 102, k: [5, 88], ft: 26, w: [95, 87] }], floor, { box: [.88, 3, 11] }, wheel);
  X([67], [{ hip: [32, 60], to: 112, hd: 116, l: [4, -88], ft: 20, w: [60, 76] }, { hip: [40, 63], to: 96, hd: 100, l: [-26, -88], ft: 20, w: [91, 83] }], bk([...slab([10, 79.4], [46, 79.4]), l([18, 81], [18, FL], 3, C.eq2), l([40, 81], [40, FL], 3, C.eq2), ground]), { box: [.88, 3, 8] }, { mid: j => disc(at(j.wr, 0, 2), 9) });
  X([825], [{ sh: [58, 52], to: 130, hd: 128, a: [40, 42], k: [14.6, 87.8], ft: 34 }, { sh: [64, 63], to: 118, hd: 118, a: [104, 106], k: [14.6, 87.8], ft: 28 }], floor, { back: j => l([72, -20], j.wr, 1.6, C.band), front: j => grip(j.wr) });
  const PLK = { sh: [70, 64.6], to: 92, hd: 98, a: [0, 0], ft: 14 }; X([271], [{ ...PLK, l: [-88, -88] }, { ...PLK, to: 78, l: [34, -86] }], floor, { back: j => [ground, o([Math.min(j.an[0] + 6, j.kn[0]), 82], 13, C.rubber, C.eqHi, .8)] }); X([827], [{ ...PLK, l: [-88, -88] }, { ...PLK, to: 74, l: [40, -80] }], floor, { mid: j => [l([18, -20], j.an, 1.6, C.band), o(j.an, 2.6, 'none', C.band, 1.8)] });
  /* flexions latérales et rotations, de face */
  const FV = { view: 'front' }, sb = (ids, k, ...q) => X(ids, k, FV, floor, ...q);
  sb([255], two({ ...FS, c: [50, 56], ln: 24, a: [30, -40], a2: [-22, -18] }, { ln: -14, a2: [16, 14] }), { front: (j, f) => bell(f.wr, 90) }); sb([871], two({ ...FS, c: [50, 56], ln: 24, w: [44, 0], w2: [56, 0] }, { ln: -24 }).map((z, i) => ({ ...z, w: undefined, w2: undefined, a: [174, 194] })), { box: [.86, 7, 13], front: (j, f) => o(mid(j.wr, f.wr, .5), 6, C.ball, '#9a7862') });
  sb([72], two({ ...FS, c: [50, 56], ln: 22, w: [34, 27], w2: [66, 27] }, { ln: -22 }).map((z, i) => ({ ...z, w: undefined, w2: undefined, a: [70, 196] })), { armsBehind: true }, fbar(14, 7, 'back'));
  sb([502], two({ ...FS, c: [50, 56], ln: -4, a: [104, 200], a2: [30, -40] }, { ln: -26, a: [70, 170] }), { back: [post(-4), pulley([6, 6])], mid: j => l([6, 6], j.wr, 1.2, C.cable), front: j => grip(j.wr) });
  X([638], [{ ...FSEAT, w: [30, 34], w2: [70, 34], q: -1 }, { ...FSEAT, w: [30, 34], w2: [70, 34], q: 1 }].map(z => ({ ...z, w: [z.q < 0 ? 32 : 26, 30], w2: [z.q < 0 ? 74 : 68, 30], hd: z.q * 5 })), { ...FV, armsBehind: true, T: [200, 1300, 200, 1300] }, fstool, { back: (j, f, z) => { const a = at(j.wr, -12 - z.q * 5, 0), b = at(f.wr, 12 - z.q * 5, 0), R = 7; return [l(a, b, 2.2, C.steel), l(at(a, 0, -R), at(a, 0, R), 4.2, C.eq), l(at(b, 0, -R), at(b, 0, R), 4.2, C.eq)]; } });
  sb([419], [{ ...FS, w: [70, 58], w2: [76, 58], hd: 8 }, { ...FS, w: [47, 41], w2: [53, 41], hd: 0 }, { ...FS, w: [24, 58], w2: [30, 58], hd: -8 }], { T: [200, 1700, 200, 1700], front: (j, f) => { const p = mid(j.wr, f.wr, .5); return [l([50, 98], p, 2.6, C.steel), disc(at(p, 0, -3), 6)]; } });
  sb([543], two({ ...FS, a: [30, -106], az: 0, azf: 0 }, { a: [-60, -57], az: 78, azf: 53 }), { back: [post(94), pulley([92, 40])], mid: j => l([92, 40], [50, j.wr[1]], 1.2, C.cable), front: (j, f) => grip(mid(j.wr, f.wr, .5)) });
  sb([544, 139], [{ ...FS, w: [72, 38], w2: [78, 37], hd: 8 }, { ...FS, w: [47, 40], w2: [53, 40], hd: 0 }, { ...FS, w: [22, 37], w2: [28, 38], hd: -8 }], { back: [post(94), pulley([92, 38])], mid: j => l([92, 38], j.wr, 1.2, C.cable), front: (j, f) => grip(mid(j.wr, f.wr, .5)) });
  sb([770], [{ ...FS, w: [68, 9], w2: [72, 11], hd: 10 }, { ...FS, w: [47, 30], w2: [53, 32], hd: 0 }, { ...FS, w: [22, 54], w2: [28, 57], hd: -10, ln: -6 }].map(z => ({ ln: 0, ...z })), { back: [post(94), pulley([92, 2])], mid: j => l([92, 2], j.wr, 1.2, C.cable), front: (j, f) => grip(mid(j.wr, f.wr, .5)) });
  sb([769], [{ ...FS, w: [72, 57], w2: [78, 54], hd: 10, ln: 6 }, { ...FS, w: [47, 42], w2: [53, 40], hd: 0 }, { ...FS, w: [22, 13], w2: [40, 2], hd: -10 }].map(z => ({ ln: 0, ...z })), { back: [post(94), pulley([92, 90])], mid: j => l([92, 90], j.wr, 1.2, C.cable), front: (j, f) => grip(j.wr) });
  sb([131], [{ ...FS, w: [66, 14], w2: [70, 18], hd: 8, ln: 0 }, { ...FS, c: [46, 60], w: [38, 44], w2: [44, 48], hd: -6, ln: -14 }, { ...FS, c: [44, 66], w: [22, 72], w2: [28, 76], hd: -20, ln: -30 }].map(z => ({ c: [50, 56], ...z, l: undefined, k: [40, 91.4], k2: [62, 91.4] })), { back: [post(94), pulley([92, 6])], mid: j => l([92, 6], j.wr, 1.2, C.cable), front: (j, f) => rope(mid(j.wr, f.wr, .5)) });
  sb([743], [{ ...FS, w: [24, 40], w2: [40, 52], hd: -6 }, { ...FS, w: [60, 52], w2: [76, 40], hd: 6 }], fdb(), { T: [200, 1300, 200, 1300] });
  X([22], [{ ...C1, k: [72, 91.6], w: [58, 84] }, { ...C1, k: [72, 91.6], w: [66, 87] }], floor, sup, { f: [{ w: [66, 87] }, { w: [58, 84] }], T: [200, 900, 200, 900] });
  /* gainage latéral, couché sur le côté */
  const side90 = { view: 'front', base: [ground] }; X([681], [{ c: [50, 57], a: [84, 4], a2: [30, -46], l: [3, 0], l2: [3, 0] }, { c: [48.6, 57], a: [84, 4], a2: [30, -46], l: [3, 0], l2: [3, 0] }], HOLD, side90, { base: [l([-20, 77.5], [120, 77.5], 1.4, C.eq2)] }, { rot: [-72, 50, 57], box: [1, 4, 8] });
  X([683], [{ c: [50, 56], a: [170, 174], a2: [132, 236], l: [1, 0], l2: [1, 0], ln: 0 }, { c: [50, 56], a: [170, 174], a2: [118, 224], l: [1, 0], l2: [52, 50], ln: 14 }], side90, { base: [l([-20, 69], [120, 69], 1.4, C.eq2)] }, { rot: [-90, 50, 56], box: [.86, 10, 29] });
  X([744], [{ ...PU1, k: undefined, l: [-76, -84], ft: 20 }, { ...PU0, k: undefined, l: [-34, -88], ft: 20 }, { ...PU1, k: undefined, l: [70, -72], ft: 20 }], floor, pub, { f: [{ l: [70, -72] }, { l: [-34, -88] }, { l: [-76, -84] }], T: [250, 1500, 250, 1500] });
  /* kettlebells : gainage */
  sb([403, 18, 226], [{ c: [50, 56], ln: 0, a: [166, 172], a2: [12, 8], k: [40, 91.4], k2: [64, 91.4] }, { c: [44, 57], ln: 74, a: [104, 104], a2: [-64, -60], k: [40, 91.4], k2: [64, 91.4] }], { box: [.86, 7, 12], ...LIFT }, fkb1);
  sb([96], [{ c: [50, 56], ln: 0, a: [40, 168], a2: [24, -40], k: [42, 91.4], k2: [62, 91.4] }, { c: [45, 57], ln: 52, a: [124, 128], a2: [-10, -30], k: [42, 91.4], k2: [62, 91.4] }, { c: [50, 56], ln: 0, a: [170, 174], a2: [24, -40], k: [42, 91.4], k2: [62, 91.4] }], { box: [.84, 8, 14], ...LIFT, front: j => [l(at(j.wr, -20, 0), at(j.wr, 20, 0), 2.2, C.steel), l(at(j.wr, -20, -6), at(j.wr, -20, 6), 4, C.eq), l(at(j.wr, 20, -6), at(j.wr, 20, 6), 4, C.eq)] });
  sb([388, 394], [{ w: [22, 70], w2: [44, 76], b: [28, 76] }, { w: [44, 78], w2: [56, 78], b: [50, 82] }, { w: [56, 76], w2: [78, 70], b: [72, 76] }, { w: [44, 78], w2: [56, 78], b: [50, 82] }].map(z => ({ c: [50, 70], y: 41, k: [32, 91.4], ...z })), { loop: 2600, th: .25, front: (j, f, z) => kettle(z.b, 0) });
  X([517], [{ ...ST, a: [170, 174] }, { hip: [30, 66], to: 118, hd: 128, k: [44, 92], a: [34, 36] }], floor, { box: [.88, 6, 11] }, QUICK, lone([10, 30]), { front: j => o(go(j.wr, j.ang.f, 4), 5.2, C.ball, '#9a7862') });
  X([723], [{ ...SUP, hip: [44, 88], l: [176, 172], ft: 262 }, { ...SUP, hip: [44, 80], to: 284, cv: 20, l: [180, 178], ft: 262, a: [76, 90] }], floor, { box: [.84, 17, 4] }, smith(44), { mid: j => disc(at(j.an, 0, -4), 6) });

  /* ================= HALTÉROPHILIE ================= */
  const PT = [51.8, 93.6], tip = (hip, z) => ({ hip, to: 186, hd: 186, ft: 44, k: an(PT, 44), ...z }), BIG = { T: [500, 2600, 800, 1700], box: [.86, 7, 12.6] };
  const EXT = tip([46.5, 52.4], { w: [50, 47] }), HI = tip([46.5, 53], { to: 184, w: [52, 33] }), RK1 = { ...ST, w: RACK }, FSQ = { hip: [32, 76], to: 158, hd: 168, k: [44, 92], w: [55, 51] }, PCL = { ...ST, hip: [40, 63], to: 172, w: [54.6, 36.4] };
  const OHS = { hip: [32, 75], to: 156, hd: 166, k: [44, 92], w: [46, 20] }, OH = { ...ST, w: [46.5, -1.8] }, PSN = { ...ST, hip: [40, 63], to: 170, w: [47.6, 6] }, HNG = { hip: [36, 57.4], to: 144, hd: 156, k: [44, 92], a: [-8, -8] }, HNGk = { hip: [33, 60], to: 130, hd: 142, k: [44, 92], a: [-9, -9] };
  const oly = (ids, k, ...q) => X(ids, k, floor, BIG, ...q), B8 = bar(8.4);
  oly([174], [D0, D1, EXT, FSQ, RK1], B8); oly([324], [HNG, EXT, FSQ, RK1], B8); oly([325], [HNGk, EXT, FSQ, RK1], B8); oly([563, 564], [D0, D1, EXT, PCL, RK1], B8);
  const blocks = bk(box(34, 88, 34)), hiB = z => ({ ...z, hip: at(z.hip, 2, -4), to: z.to + 6 }); oly([180], [HNGk, EXT, FSQ, RK1], bk([r(54, 78, 14, 17.6, C.eq2, 1.5)]), B8);
  oly([722], [HNG, EXT, PCL, RK1], smith(52), bar(6)); oly([175], DL, B8); oly([736], [{ ...D0, hip: [29, 74], to: 118 }, D1, D2], B8); oly([176], [D0, D1, EXT, HI], B8); oly([737], [{ ...D0, hip: [29, 74], to: 118 }, D1, EXT, HI], B8);
  oly([734], [{ ...D0, hip: [29, 74], to: 118 }, D1, EXT, HI, OHS, OH], B8); oly([739], [HNGk, EXT, HI, OHS, OH], bk([r(54, 78, 14, 17.6, C.eq2, 1.5)]), B8); oly([326], [HNG, EXT, HI, OHS, OH], B8); oly([327], [HNGk, EXT, HI, OHS, OH], B8);
  oly([567], [{ ...D0, hip: [29, 74], to: 118 }, D1, EXT, HI, PSN, OH], B8); oly([568], [HNGk, EXT, HI, PSN, OH], bk([r(54, 78, 14, 17.6, C.eq2, 1.5)]), B8); oly([487], [{ ...D0, hip: [29, 74], to: 118 }, D1, EXT, HI, { ...ST, w: [53, 12] }, OH], B8);
  const spk = { hip: [43, 67], to: 178, k: [62, 92], ft: 76 }, stF = { k: [44, 92], ft: 76 }, spF = { k: [23, 88.6], ft: 44 };
  oly([750], [{ ...D0, hip: [29, 74], to: 118 }, D1, EXT, HI, { ...spk, w: [46, 9.4] }, OH].map(z => ({ ft: 76, ...z })), { f: [stF, stF, { k: an(PT, 44), ft: 44 }, { k: [40, 87], ft: 44 }, spF, stF] }, B8); oly([747], [D0, D1, EXT, { ...spk, w: [54.4, 40] }, RK1].map(z => ({ ft: 76, ...z })), { f: [stF, stF, { k: an(PT, 44), ft: 44 }, spF, stF] }, B8);
  const JD = { ...DIP, w: [55, 31.3] }; oly([748], [RK1, JD, { ...spk, w: [46, 9.4] }, OH].map(z => ({ ft: 76, ...z })), { f: [stF, stF, spF, stF] }, B8); oly([381], [{ ...spk, hip: [43, 60], w: [54.4, 33] }, { ...spk, w: [46, 9.4] }], { f: [spF, spF] }, B8);
  oly([178], [D0, D1, EXT, FSQ, RK1, JD, OH], B8, { T: [500, 3800, 800, 1900] }); oly([179], [D0, D1, EXT, PCL, RK1, { ...ST, w: [53, 9] }, OH], B8, { T: [500, 3600, 800, 1900] });
  oly([540], [OH, OHS], B8, SLOW); oly([735, 331], [{ ...S0, to: 178, a: [-32, 154] }, { ...DIP, a: [-32, 154] }, OHS, OH].map((z, i) => (i < 2 ? { ...z, a: undefined, w: [36.5, 26 + i * 2.8] } : z)), B8);
  X([291], [{ ...S0, a: [88, 90] }, { ...SQb, hip: [32, 76], to: 160, hd: 168, a: [88, 90] }], floor, { mid: j => disc(go(j.sh, 128, 5.4), 7) }); oly([588], [{ ...ST, hip: [42, 60], to: 172, w: [54, 50] }, HI, PCL, RK1], B8);
  const shg = (ids, ...q) => X(ids, [{ ...D2, a: [2, 3] }, tip([46.5, 51], { to: 182, a: [-6, 10] })], floor, ...q); shg([177], B8); shg([738], B8);
  X([416], [{ hip: [26, 79], to: 146, hd: 158, l: [50, -88], ft: 20, ...onBack(146) }, { hip: [40, 62], to: 176, l: [20, -60], ft: 40, ...onBack(176) }, { hip: [32, 76], to: 150, hd: 160, k: [44, 92], ft: 76, ...onBack(150) }], floor, gmb(), { T: [500, 1100, 500, 1400] });

  /* ================= KETTLEBELLS ================= */
  const kbQ = { behind: (j, f, z) => kettle(f.wr, f.ang.f + z.q), front: (j, f, z) => kettle(j.wr, j.ang.f + z.q) }, kbQ1 = { front: (j, f, z) => kettle(j.wr, j.ang.f + z.q) }, rest1 = lone([-14, 6]), KBX = { box: [.86, 7, 12.6], T: [450, 1500, 500, 1600] };
  const HGk = { hip: [31, 61], to: 124, hd: 138, k: [44, 92], a: [-26, -22], q: 0 }, FLk = { hip: [31, 71], to: 124, hd: 136, k: [44, 92], a: [-6, -6], q: 0 }, MIk = { ...ST, a: [-24, 78], q: 20 }, RKk = { ...ST, a: [22, 156], q: 215 }, OVk = { ...ST, a: [174, 178], q: 180 };
  const kbx = (ids, k, ...q) => X(ids, k, floor, KBX, ...q);
  kbx([391, 854], [HGk, MIk, RKk], kbQ); kbx([535], [HGk, MIk, RKk], kbQ); kbx([387], [FLk, MIk, RKk], kbQ); kbx([504, 518], [HGk, MIk, RKk], kbQ1, rest1);
  kbx([28, 222], [HGk, MIk, RKk], kbQ, { f: [{ a: [24, 156] }, { a: [-6, 70] }, { a: [2, 6] }], behind: (j, f, z) => [], T: [300, 1400, 300, 1400] });
  kbx([234], [{ ...HGk, a: [-6, -4] }, { ...MIk }, { ...RKk, a: [18, 150] }], dbS()); kbx([515], [HGk, { ...ST, hip: [45, 55.7], to: 180, a: [82, 86], q: 0 }], kbQ1, rest1);
  kbx([225], [HGk, { ...ST, a: [40, 100], q: 40 }, OVk], kbQ); kbx([512], [HGk, { ...ST, a: [40, 100], q: 40 }, OVk], kbQ1, rest1); kbx([514], [{ ...HGk, ft: 76 }, { ...ST, ft: 76, a: [40, 100], q: 40 }, { ...spk, a: [174, 178], q: 180 }, { ...OVk, ft: 76 }], kbQ1, { f: [{ ...stF, a: [-14, 6] }, { ...stF, a: [-14, 6] }, { ...spF, a: [-20, 0] }, { ...stF, a: [-14, 6] }], T: [450, 2200, 500, 1700] });
  kbx([505], [HGk, MIk, RKk, { ...DIP, a: [24, 154], q: 215 }, OVk], kbQ1, rest1, { T: [450, 2600, 500, 1900] }); kbx([513], [{ ...RKk, ft: 76 }, { ...DIP, a: [24, 154], q: 215, ft: 76 }, { ...spk, a: [174, 178], q: 180 }, { ...OVk, ft: 76 }], kbQ1, { f: [{ ...stF, a: [-14, 6] }, { ...stF, a: [-14, 6] }, { ...spF, a: [-20, 0] }, { ...stF, a: [-14, 6] }], T: [450, 2000, 500, 1700] });
  kbx([400], [{ hip: [32, 76], to: 158, hd: 168, k: [44, 92], a: [34, 156], q: 215 }, RKk, OVk], kbQ);
  const tg = [{ hip: [58, 88], to: 270, hd: 270, k: [78, 91.6], ft: 76, a: [180, 180] }, { hip: [56, 87], to: 232, hd: 222, k: [76, 91.6], ft: 76, a: [180, 180] }, { hip: [54, 86], to: 200, hd: 196, k: [72, 91.6], ft: 76, a: [180, 180] }], tgf = [{ w: [40, 90], l: [90, 92], ft: 170 }, { w: [36, 91.6], l: [92, 92], ft: 170 }, { w: [36, 91.6], l: [92, 92], ft: 170 }], TG = { T: [500, 5000, 700, 3800], box: [.84, 13, 14], front: j => kettle(j.wr, 0 + 180) };
  X([401], [...tg, { hip: [48, 73.4], to: 178, hd: 180, k: [64, 91.8], ft: 76, a: [180, 180] }, { hip: [52, 55.7], to: 178, hd: 180, k: [54, 91.8], ft: 76, a: [180, 180] }], floor, TG, { f: [...tgf, { w: [44, 70], k: [29, 88.6], ft: 40 }, { w: [54, 54], k: [52, 92], ft: 76 }] });
  X([402], [...tg, { hip: [40, 76], to: 160, hd: 168, k: [52, 91.8], ft: 76, a: [180, 180] }, { hip: [52, 55.7], to: 178, hd: 180, k: [54, 91.8], ft: 76, a: [180, 180] }], floor, TG, { f: [...tgf, { w: [64, 66], k: [52, 92], ft: 76 }, { w: [54, 54], k: [52, 92], ft: 76 }] });

  /* ================= FORCE ATHLÉTIQUE DE STRONGMAN ================= */
  const WK2 = (z, o) => gait([46, 55.8], 10, z, o), hold = a => ({ a });
  stride([278], WK2(hold([2, 5])), 1500, track(40), { behind: (j, f) => [l(at(f.wr, -12, 0), at(f.wr, 12, 0), 2.4, C.steel), r(f.wr[0] - 8, f.wr[1] + 2, 16, 8, C.eq2, 3)], front: j => [r(j.wr[0] - 10, j.wr[1] + 2, 20, 9, C.eq, 4), l(at(j.wr, -7, 0), at(j.wr, 7, 0), 2.2, C.steel)] });
  const rick = { mid: j => [l([4, j.wr[1] + 1], [88, j.wr[1] + 1], 2.8, C.steel), disc([12, j.wr[1] + 1], 8), disc([80, j.wr[1] + 1], 8)] }; stride([612], WK2(hold([2, 5])), 1500, track(40), rick); X([613], SU, floor, rick);
  stride([893], WK2({ ...onBack(176) }), 1500, track(40), { mid: j => { const p = go(go(j.sh, j.up, 1), j.up + 90, 5); return [l([p[0] - 1, 8], [p[0] - 1, 86], 4, C.eq), l([p[0] - 14, 86], [p[0] + 14, 86], 3, C.eq), disc([p[0] - 1, 74], 8)]; } });
  stride([191], WK2({ a: [16, 122] }), 1700, track(40), { mid: j => [l([112, j.wr[1] + 6], at(j.el, 3, -3), 4, C.eq), disc(at(j.el, 3, -3), 5)] });
  const tow = (x, y = 86) => [r(x, y - 1, 26, FL - y + 1, C.eq2, 2), r(x + 5, y - 10, 5, 9, C.eq, 1.4), r(x + 12, y - 10, 5, 9, C.eq, 1.4)];
  stride([708], gait([58, 58], 11, { to: 146, hd: 156, a: [-20, 60] }, { dx: -4 }), 1600, track(44), { mid: j => l([4, 88], go(j.hip, j.to, 9), 1.8, C.band) , behind: tow(-22) });
  stride([45], gait([36, 62], 9, { to: 196, hd: 190, w: [62, 48] }, { dx: 8 }).slice().reverse(), 1700, track(36, -1), { mid: j => l(j.wr, [92, 88], 1.8, C.band), behind: tow(90), front: j => grip(j.wr) });
  stride([709], gait([38, 60], 9, { to: 188, hd: 186, a: [150, 154] }, { dx: 6 }).slice().reverse(), 1700, track(36, -1), { mid: j => l(j.wr, [94, 88], 1.8, C.band), behind: tow(92), front: j => grip(j.wr) });
  const PRW = { to: 116, hd: 128, w: [76, 56] }, prow = { mid: j => [l([76, 48], [78, 92], 3.4, C.eq), l([72, 93.4], [106, 93.4], 4, C.eq2), l([92, 70], [92, 92], 3, C.eq), disc([92, 76], 8)] };
  stride([711], gait([34, 63], 13, PRW, { dx: -6, lift: 9 }), 1300, track(52), prow); stride([574], gait([34, 63], 14, PRW, { dx: -7, lift: 12 }), 780, track(56), prow);
  X([78], [{ l: [26, -58], w: [74, 92] }, { l: [-10, -60], w: [66, 92] }, { l: [-34, -50], w: [58, 92] }, { l: [6, -84], w: [66, 85] }].map(z => ({ hip: [38, 66], to: 104, hd: 112, ft: 30, ...z })), track(32), { half: true, loop: 1700, th: 0, mid: j => l([-2, 88], go(j.hip, j.to, 8), 1.8, C.band) });
  X([290], [{ hip: [48, 60], to: 150, hd: 158, k: [58, 92], ft: 76, a: [-40, 80] }, { hip: [48, 60], to: 150, hd: 158, k: [58, 92], ft: 76, a: [70, 76] }], floor, { f: [{ k: [30, 90], ft: 48 }, { k: [30, 90], ft: 48 }], mid: j => l([-4, 80], j.wr, 1.8, C.band), front: j => grip(j.wr), behind: tow(-26) });
  X([569], [{ hip: [34, 66], to: 140, hd: 152, k: [44, 92], a: [-4, -2] }, { hip: [40, 56], to: 172, hd: 174, k: [44, 92], a: [4, 6] }, { hip: [44, 52], to: 170, hd: 172, k: [56, 80], a: [10, 12] }, { hip: [48, 44], to: 174, hd: 176, k: [58, 80.4], a: [6, 8] }], bk([r(54.5, 84, 80, 12, C.eq2, 1), r(84, 72, 40, 14, C.eq2, 1), ground]), { box: [.9, 2, 9], f: [{ k: [42, 92] }, { k: [42, 92] }, { k: [42, 92] }, { k: [54, 80.4] }], front: j => [l(j.wr, at(j.wr, 0, 9), 2.4, C.steel), r(j.wr[0] - 6, j.wr[1] + 8, 12, 8, C.eq, 1.6)], T: [500, 2200, 600, 1700] });
  const ST0 = { hip: [30, 74], to: 104, hd: 116, k: [44, 92], w: [58, 86] }, ST1 = { hip: [32, 78], to: 142, hd: 150, k: [44, 92], w: [60, 66] }, ST2 = tip([46, 54], { to: 186, w: [62, 38], ft: 60, k: an(PT, 60) }), hug = (fn, x = 0) => ({ mid: j => fn(at(j.wr, -1, -1 + x)) }), plat = bk([r(76, 50, 26, 46, C.eq2, 1.5), l([77, 50.6], [101, 50.6], 1.2, C.eqHi)]);
  const stone = p => [o(p, 10.5, '#6b6a68', '#8b8a87', .8), o(at(p, -3.4, -4), 2.6, '#8b8a87')], keg = p => [r(p[0] - 7.5, p[1] - 10, 15, 20, C.eq, 3), l(at(p, -7.5, -4), at(p, 7.5, -4), 1.2, C.eqHi), l(at(p, -7.5, 4), at(p, 7.5, 4), 1.2, C.eqHi)], sand = p => [path(smooth([at(p, -11, 1), at(p, -9, -6), at(p, 0, -7), at(p, 9, -6), at(p, 11, 1), at(p, 9, 7), at(p, 0, 8), at(p, -9, 7)]), { fill: '#7a6a55' }), l(at(p, -6, -1), at(p, 6, -1), 1.1, '#a08d72')];
  oly([42], [ST0, ST1, ST2], plat, hug(stone)); oly([41], [ST0, ST1, ST2], hug(stone)); oly([385], [ST0, ST1, ST2], plat, hug(keg)); oly([632], [ST0, ST1, ST2], plat, hug(sand));
  X([153], SU, floor, { mid: j => { const y = j.wr[1]; return [l([26, y], [116, y - 3], 2.8, C.steel), path(smooth([[72, y + 1], [74, y - 12], [88, y - 22], [118, y - 24], [118, y + 3]]), { fill: C.eq }), o([90, 88], 7, C.eq2, C.eqHi)]; } });
  oly([840], [{ hip: [30, 76], to: 112, hd: 124, k: [40, 92], w: [56, 88], q: 4 }, { hip: [40, 62], to: 132, hd: 142, k: [48, 92], w: [64, 66], q: 34 }, { hip: [50, 60], to: 142, hd: 150, k: [58, 92], w: [73, 42], q: 72 }], { back: (j, f, z) => { const P = [100, 88], u = go(P, 270 - z.q, 46); return [ground, l(P, u, 15, '#26262a'), l(at(P, 0, 0), u, 9, C.eq2), l(go(P, 270 - z.q, 14), go(P, 270 - z.q, 34), 5, C.bg)]; } });
  const logd = { mid: j => [o(j.wr, 8.4, '#7d6248', '#a78a63', .9), o(j.wr, 4.6, 'none', '#a78a63', .7), o(j.wr, 1.4, C.steel)] }; oly([442], [D0, { ...ST0, w: [57, 60], hip: [31, 76], to: 140, hd: 150 }, { ...ST, hip: [42, 58], to: 188, w: [56, 32] }, OH], logd);
  X([173], [{ ...ST, w: [54, 25] }, { ...DIP, w: [54, 28] }, OH], floor, ovh, LIFT, lone([14, 30]), { front: j => [l(at(j.wr, -7, 0), at(j.wr, 7, 0), 2.6, C.steel), o(at(j.wr, -8, 0), 6.4, C.eq, C.eqHi), o(at(j.wr, 8, 0), 6.4, C.eq, C.eqHi)] });
  X([197], [{ ...FS, a: [88, 90] }, { ...FS, a: [86, 87] }], { view: 'front' }, floor, HOLD, F2(p => kettle(p, 0)));

  /* ================= CARDIO ================= */
  const belt = bk([l([20, 94.6], [84, 94.6], 5, C.eq2), l([80, 94], [88, 48], 3.4, C.eq), l([70, 52], [89, 48], 3, C.eq), l([22, 97.6], [82, 97.6], 1.6, C.eq)]), beltT = { mid: (j, f, z) => { const Q = []; for (let i = -1; i < 3; i++) { const x = 22 + (((i + 1) / 3 - (z.t % 1) + 1) % 1) * 58; Q.push(l([x, 93], [x + 4, 93], 1, C.eqHi)); } return Q; } };
  const jog = o => run({ m: .82, ...o }), W3 = { box: [.95, 2, 4] };
  stride([383, 630, 40], jog({ h: 48, dy: -2.4 }), 760, belt, beltT); /* Marche inclinée : bande relevée de 8° à l’avant, les pieds suivent la pente, le buste se penche un peu. */
  const TI = Math.tan(8 * Math.PI / 180), up8 = x => 94 - (x - 50) * TI, beltUp = bk([l([22, up8(22) + 3.6], [22, FL + 1.6], 3, C.eq), l([80, up8(80) + 3.6], [80, FL + 1.6], 3, C.eq), l([20, up8(20) + .6], [84, up8(84) + .6], 5, C.eq2), l([80, up8(80)], [88, 44], 3.4, C.eq), l([70, 48], [89, 44], 3, C.eq), l([18, FL + 1.6], [86, FL + 1.6], 1.6, C.eq)]);
  const beltUpT = { mid: (j, f, z) => { const Q = []; for (let i = -1; i < 3; i++) { const x = 22 + (((i + 1) / 3 - (z.t % 1) + 1) % 1) * 58; Q.push(l([x, up8(x) - 1], [x + 4, up8(x + 4) - 1], 1, C.eqHi)); } return Q; } };
  stride([869], gait([48, 53.6], 11, { to: 171, hd: 175 }, { arms: 1, dy: -2.4 }).map(q => ({ ...q, k: [q.k[0], q.k[1] - (q.k[0] - 50) * TI], ft: q.ft + 8 })), 1250, beltUp, beltUpT);
  stride([629], run({ m: .9 }), 720, track(70)); stride([753], run({ m: 1.12, to: 160 }), 560, track(86)); stride([679], run({ m: 1, to: 158 }), 600, track(80)); stride([843], run({ m: .9, to: 164 }), 760, track(70), { front: () => [], behind: (j, f, z) => { const x = 130 - (z.t % 1) * 210; return [path(smooth([[x, 95.6], [x + 6, 88], [x + 12, 92], [x + 18, 86], [x + 26, 95.6]]), { fill: '#2b3a2f' })]; } });
  stride([868], gait([48, 56], 11, {}, { arms: 1 }), 1200, track(44)); stride([627], gait([48, 56], 11, { to: 170, hd: 178 }, { arms: 1 }), 1250, track(44), { behind: j => { const F = (x, t) => { const p = go(j.hip, j.to, 29 * t), n = go([0, 0], j.to + 90, x); return at(p, n[0], n[1]); }; return [path(smooth([F(3, .25), F(13, .22), F(15, .6), F(12, 1), F(4, 1)]), { fill: '#6b5f49' }), path(smooth([F(9, .3), F(14.4, .34), F(14, .56), F(9, .55)]), { fill: '#7d7057' })]; } });
  const hill = a => ({ base: undefined, rot: [-a, 48, 95], box: [.94, 3, 5] }); stride([336], run({ m: 1.1, to: 152 }), 600, track(84), hill(12)); stride([335], gait([48, 56], 11, { to: 164, hd: 170 }, { arms: 1 }), 1400, track(44), hill(10), { behind: j => { const F = (x, t) => { const p = go(j.hip, j.to, 29 * t), n = go([0, 0], j.to + 90, x); return at(p, n[0], n[1]); }; return [path(smooth([F(3, .4), F(11, .36), F(12.4, .7), F(10, 1), F(4, 1)]), { fill: '#6b5f49' })]; } });
  const spot = (l, d = 3) => l.map(([q, a, y, ft]) => ({ hip: [46, y], to: 176, l: q, a, ft })); const KNEE = [[[2, -2], [-44, 40], 56.6, 76], [[2, -6], [-10, 80], 55.4, 60], [[50, -24], [26, 116], 56.6, 60], [[96, 4], [40, 128], 55.4, 74]], BUTT = [[[2, -2], [-30, 50], 56.6, 76], [[2, -30], [-6, 80], 55.4, 40], [[-2, -110], [14, 108], 56.6, -20], [[6, -66], [2, 90], 55.4, 20]];
  stride([334], spot(KNEE), 640, floor); stride([118], spot(BUTT), 640, floor); stride([279], spot(KNEE), 520, track(40));
  /* vélos */
  const crank = (c, R, off) => [...Array(8)].map((_, i) => { const p = go(c, 180 - i * 45, R); return at(p, off[0], off[1]); }), ride = (base, c, R, off, ft) => crank(c, R, off).map((k, i) => ({ ...base, k, ft: ft + Math.round(8 * Math.sin((i / 8) * 2 * Math.PI) * 10) / 10 }));
  const pedals = (c, R = 6.5) => ({ back: (j, f, z) => { const a = 180 - z.t * 360, p = go(c, a + 180, R); return [l(c, p, 2, C.eq2), l(at(p, -3, 0), at(p, 3, 0), 1.8, C.eq2)]; }, mid: (j, f, z) => { const a = 180 - z.t * 360, p = go(c, a, R); return [o(c, 3.6, C.eq, C.steel, 1), l(c, p, 2.2, C.steel), l(at(p, -3, 0), at(p, 3, 0), 1.8, C.eqHi)]; } });
  const BC = [47, 81], wheelS = (p, R) => (j, f, z) => { const Q = [o(p, R, 'none', C.eq, 2.2), o(p, 1.8, C.steel)]; for (let i = 0; i < 4; i++) { const a = i * 45 - z.t * 720; Q.push(l(go(p, a, R - 1), go(p, a + 180, R - 1), .5, C.eq)); } return Q; };
  stride([97], ride({ hip: [36, 48], to: 138, hd: 152, w: [69, 47] }, BC, 6.5, [-4.6, -3.6], 70), 1100, track(60), { back: wheelS([24, 81], 13.6) }, { back: wheelS([78, 81], 13.6) }, bk([l([24, 81], [47, 81], 1.8, C.gold), l([47, 81], [39.6, 57], 2.2, C.gold), l([24, 81], [40, 59], 1.6, C.gold), l([40.4, 60], [68, 57], 2.2, C.gold), l([47, 81], [69, 60], 2.2, C.gold), l([67, 53], [78, 81], 2, C.steel), l([67, 53], [66, 48], 2, C.steel), l([32, 56], [43, 55.4], 3.2, C.eq2), l([66, 48], [71, 48], 2.2, C.eq2)]), pedals(BC), W3);
  const spin = bk([l([24, 95], [82, 95], 3.4, C.eq2), l([47, 82], [39.6, 57], 4, C.eq), l([47, 82], [72, 78], 4, C.eq), l([72, 78], [66, 46], 3.6, C.eq), l([47, 82], [40, 95], 3.4, C.eq2), l([72, 78], [76, 95], 3.4, C.eq2), l([32, 56], [43, 55.4], 3.6, C.eq2)]), RID = { hip: [36, 48], to: 146, hd: 160, w: [66, 46] };
  stride([98], ride(RID, BC, 6.5, [-4.6, -3.6], 70), 1100, spin, { back: wheelS([74, 82], 9.6) }, pedals(BC), W3);
  X([277], ride({ ...RID, to: 168, hd: 172 }, BC, 6.5, [-4.6, -3.6], 70).map((z, i) => ({ ...z, w: [57 + 7 * Math.cos(i * Math.PI / 4), 40] })), { half: true, loop: 1100, th: 0 }, spin, { back: wheelS([76, 78], 14) }, { behind: (j, f) => l(f.wr, [66, 84], 2.2, C.eq2), mid: j => l(j.wr, [66, 84], 2.6, C.eqHi) }, pedals(BC), W3);
  const RC = [72, 74]; stride([592], ride({ hip: [38, 71], to: 192, hd: 184, a: [4, 30] }, RC, 6, [-3.6, -4.4], 128), 1200, bk([l([26, 40], [33, 74], 6, C.eq), ...slab([30, 81], [46, 81]), l([38, 82], [38, 93], 4, C.eq2), l([20, 95], [86, 95], 3.4, C.eq2), l([72, 74], [76, 95], 5, C.eq), l([74, 74], [70, 44], 3, C.eq2)]), pedals(RC, 6), W3);
  X([269], [...Array(8)].map((_, i) => { const a = i * Math.PI / 4; return { hip: [44, 50 + Math.cos(a * 2) * .6], to: 174, k: [46 + 11 * Math.cos(a), 84 - 4.4 * Math.sin(a)], ft: 76 + 12 * Math.sin(a), w: [62 - 6.5 * Math.cos(a), 38] }; }), { half: true, loop: 1500, th: 0 }, { back: () => [l([14, 96], [88, 96], 3.4, C.eq2), l([80, 95], [74, 34], 3.4, C.eq2), o([80, 84], 9, C.eq2, C.eq, 1.2)], behind: (j, f) => [l(at(f.an, -4, 4.6), [84, 86], 2.6, C.eq2), l(f.wr, [76, 74], 2.4, C.eq2)], mid: j => [l(at(j.an, -5, 4.6), at(j.an, 10, 4.6), 3, C.eq), l(at(j.an, 8, 4.6), [84, 86], 2.6, C.eq), l(j.wr, [76, 74], 2.6, C.eqHi)] }, W3);
  X([759], [{ k: [54, 72], hip: [42, 47], ft: 76 }, { k: [54, 77], hip: [42, 45.6], ft: 76 }, { k: [54, 82], hip: [42, 47], ft: 76 }, { k: [54, 77], hip: [42, 45.6], ft: 76 }].map(z => ({ to: 168, w: [64, 40], ...z })), { half: true, loop: 1500, th: 0, back: () => [l([36, 96], [90, 96], 3.4, C.eq2), l([80, 95], [76, 30], 5, C.eq), l([62, 42], [77, 38], 3, C.eq)], behind: (j, f) => l(at(f.an, -4, 4.6), [78, 82], 3, C.eq2), mid: j => [l(at(j.an, -5, 4.6), at(j.an, 9, 4.6), 3.4, C.eqHi), l(at(j.an, 8, 4.6), [78, 82], 2.8, C.eq)] }, W3);
  X([808], [{ k: [56, 71], hip: [44, 50.4], ft: 76 }, { k: [49, 78.6], hip: [44, 48.4], ft: 76 }, { k: [42, 86.2], hip: [44, 50.4], ft: 62 }, { k: [48, 73], hip: [44, 48.4], ft: 66 }].map(z => ({ to: 168, w: [64, 40], ...z })), { half: true, loop: 1900, th: 0, back: (j, f, z) => { const Q = [l([84, 95], [78, 26], 5, C.eq), l([60, 41], [79, 36], 3, C.eq)]; const m = (z.t * 2) % 1; for (let i = -2; i < 3; i++) { const x = 52 - 14.2 * (i + m), y = 75.6 + 15.4 * (i + m); Q.push(r(x, y, 60, 22, i % 2 ? C.eq2 : C.eq2, .8), l([x, y], [x + 14, y], 1.6, C.eqHi)); } return Q; } }, W3);
  /* rameurs */
  const RWk = [{ hip: [48, 74], to: 156, hd: 164, k: [66, 80], ft: 130, w: [77, 60] }, { hip: [34, 74], to: 166, hd: 172, k: [66, 80], ft: 130, w: [66, 59] }, { hip: [30, 74], to: 198, hd: 190, k: [66, 80], ft: 130, w: [36, 57] }], RWt = { T: [150, 1100, 250, 1400] };
  X([626], RWk, RWt, { back: j => [ground, l([14, 85], [80, 85], 3, C.eq), l([18, 86], [18, FL], 3, C.eq2), l([70, 86], [70, FL], 3, C.eq2), r(j.hip[0] - 7, 80.4, 14, 3.4, C.eqHi, 1.6), o([86, 72], 11, C.eq2, C.eq, 1.6), l([68, 88], [73, 76], 3, C.eq)], mid: j => l([82, 62], j.wr, 1.2, C.cable), front: j => grip(j.wr, 0) });
  const water = (y, dir = 1) => (j, f, z) => { const s = ((z.t || 0) * 24 * dir) % 24, P = []; for (let x = -30; x <= 140; x += 12) P.push([x - s + 24 * (dir > 0 ? 0 : 0), y + ((x / 12) % 2 ? 1 : -1) * 1.1]); return [path(smooth([...P, [170, y], [170, 130], [-60, 130], [-60, y]]), { fill: 'rgba(92,132,158,.34)' }), path(smooth(P, true), { fill: 'none', stroke: 'rgba(160,196,214,.75)', 'stroke-width': .9 })]; };
  X([625], RWk.map(z => ({ ...z, hip: at(z.hip, 4, -2), k: at(z.k, 4, -2), w: at(z.w, 4, -2) })), { T: [150, 1200, 200, 1500], back: j => [path(smooth([[-6, 80], [50, 83], [108, 80], [92, 90], [50, 92], [8, 90]]), { fill: C.eq })], front: j => [l(at(j.wr, -1, 0), at([70, 72], (70 - j.wr[0]) * .9, 12), 1.8, C.wood), o([70, 74], 1.6, C.steel)] }, { front: water(88) });
  /* natation : le bras fait un tour complet */
  const SW = { hip: [44, 62], to: 94, hd: 100, ft: 10 }, wat = y => ({ front: water(y), box: [.82, 6, 8] });
  X([834], [{ a: [92, 94], l: [-84, -88] }, { a: [30, 60], l: [-94, -98] }, { a: [-70, -60], l: [-84, -88] }, { a: [-172, -110], l: [-94, -98] }].map(z => ({ ...SW, ...z })), { half: true, loop: 1900, th: 0, turn: { a: -360 } }, wat(59));
  X([831], [{ a: [270, 268], l: [84, 80] }, { a: [334, 356], l: [96, 90] }, { a: [434, 440], l: [84, 80] }, { a: [540, 542], l: [96, 90] }].map(z => ({ hip: [62, 62], to: 268, hd: 260, ft: 170, ...z })), { half: true, loop: 2100, th: .5, turn: { a: 360 } }, wat(60));
  X([833], [{ a: [92, 94], l: [-80, -96], to: 92, hip: [44, 60] }, { a: [30, 60], l: [-92, -98], to: 98, hip: [44, 63] }, { a: [-70, -60], l: [-80, -100], to: 104, hip: [44, 62] }, { a: [-172, -160], l: [-96, -90], to: 100, hip: [44, 60] }].map(z => ({ ...SW, hd: 104, ...z })), { loop: 1700, th: .75, turn: { a: -360 } }, wat(59));
  X([832], [{ a: [92, 94], l: [-88, -90], ft: 10 }, { a: [66, 74], l: [-88, -90], ft: 10 }, { a: [20, 120], l: [-30, -110], ft: -80, to: 108, hd: 118 }, { a: [70, 110], l: [-62, -88], ft: -50, to: 98 }].map(z => ({ ...SW, ...z })), { loop: 2300, th: .5 }, wat(57));
  X([404], [{ ...SW, hd: 128, a: [84, 90], l: [-80, -86] }, { ...SW, hd: 128, a: [84, 90], l: [-98, -104] }], { half: true, loop: 620, th: 0, mid: j => l(at(j.wr, -8, -1), at(j.wr, 10, -2), 4, C.band) }, wat(59));
  X([36], jog({ h: 48 }), { half: true, loop: 1300, th: 0, front: water(38) });
  /* sur place */
  X([384], [{ y: 27, l: [2, 1], a: [8, 6] }, { y: 23, l: [12, 11], a: [90, 96] }, { y: 28.6, l: [22, 21], a: [164, 168] }, { y: 23, l: [12, 11], a: [90, 96] }], { view: 'front', loop: 1150, th: .5, box: [.88, 6, 11] }, floor);
  X([806], [{ y: 36.6, l: [40, -26], a: [20, 4] }, { y: 14, l: [30, 28], a: [128, 128] }, { y: 36.6, l: [40, -26], a: [20, 4] }, { y: 34, l: [36, -22], a: [16, 4] }], { view: 'front', loop: 1700, th: .25, box: [.86, 7, 12] }, floor);
  X([622], [{ hip: [46, 56.4], k: [46, 92], ft: 76 }, { hip: [46, 53], k: [46, 88], ft: 48 }, { hip: [46, 50.6], k: [46, 85.6], ft: 40 }, { hip: [46, 53], k: [46, 88], ft: 48 }].map(z => ({ to: 178, a: [-14, 60], ...z })), { loop: 620, th: .5, back: ground, front: (j, f, z) => { const a = -z.t * 360 + 180, c = [45, 48], R = 49, p = go(c, a, R), q1 = go(p, a + 118, 17), q2 = go(p, a - 118, 17); return path(smooth([j.wr, q1, p, q2, at(j.wr, -1, 1)], true), { fill: 'none', stroke: C.band, 'stroke-width': 1.4 }); } }, { box: [.86, 7, 10] });
  X([707], [{ c: [40, 63], y: 34, ln: 12, k: [36, 91], k2: [66, 86], a: [40, 70], a2: [20, -30] }, { c: [50, 60], y: 34, ln: 0, k: [36, 88], k2: [64, 88], a: [30, 20], a2: [30, 20] }, { c: [60, 63], y: 34, ln: -12, k: [34, 86], k2: [64, 91], a: [20, -30], a2: [40, 70] }, { c: [50, 60], y: 34, ln: 0, k: [36, 88], k2: [64, 88], a: [30, 20], a2: [30, 20] }], { view: 'front', loop: 1700, th: 0 }, floor, { front: (j, f) => [j, f].map(q => [l(at(q.an, -3, 4.8), at(q.an, 3, 4.8), 1.8, C.eq), o(at(q.an, -2, 6), 1.3, C.band), o(at(q.an, 2, 6), 1.3, C.band)]) });
  X([673], [{ a: [20, 150] }, { a: [84, 88] }, { a: [20, 150] }, { a: [16, 146] }].map((z, i) => ({ hip: [42 + (i === 1 ? 1.4 : 0), 57.6], to: 172 - (i === 1 ? 4 : 0), k: [54, 92], ...z })), { loop: 1100, th: .25, f: [{ a: [24, 152], k: [31, 90], ft: 54 }, { a: [20, 148], k: [31, 90], ft: 54 }, { a: [24, 152], k: [31, 90], ft: 54 }, { a: [86, 90], k: [31, 90], ft: 54 }] }, floor);
  X([116], [{ ...S0, a: [2, 8] }, { hip: [32, 79.4], to: 124, hd: 130, k: [44, 92], a: [6, 8] }, { ...PU0, sh: undefined, hip: [42, 75], to: 111.5, k: [8.6, 89], ft: 24, a: [-6, -4] }, { hip: [32, 79.4], to: 124, hd: 130, k: [44, 92], a: [6, 8] }, { hip: [46, 40], to: 180, hd: 178, k: [45, 76], ft: 38, a: [170, 174] }], { loop: 4200, th: .4, box: [.8, 8, 17] }, floor);

  /* ================= PLIOMÉTRIE ================= */
  const JQ = { hip: [33, 70], to: 142, hd: 154, k: [44, 92], ft: 76, a: [-52, -40] }, JT = { hip: [46, 52.6], to: 172, hd: 172, k: an(PT, 40), ft: 40, a: [120, 130] }, air = (y, z) => ({ hip: [46, y], to: 176, hd: 174, l: [10, -8], ft: 40, a: [150, 158], ...z }), JB = { box: [.82, 8, 16] }, JH = { box: [.74, 11, 23] }, JF = { box: [.76, 2, 21] };
  const hop = (ids, a, o = {}) => X(ids, [JQ, JT, a, { ...JQ, hip: [36, 64], to: 152, a: [40, 60] }], { loop: o.loop || 1700, th: .5 }, o.track ? track(o.track) : floor, JB, ...(o.q || []));
  hop([409], air(42, { l: [128, 14], ft: 70, a: [70, 96] })); hop([227], air(38, { l: [-6, -118], ft: -30, a: [30, 100] })); hop([615], air(36), { q: [JH] }); hop([867], air(40, { a: [60, 70] })); hop([293], { ...air(46, { l: [74, -30], a: [60, 80] }) }, { track: 60, loop: 1500 });
  const cone = x => path(`M${x - 4.4} 95.6L${x - 1} 85h2L${x + 4.4} 95.6Z`, { fill: C.band }), hurdle = x => [l([x, 79], [x, 95], 2, C.band), l([x - 4, 95], [x + 4, 95], 2, C.band)];
  const scroll = (fn, P = 60) => ({ behind: (j, f, z) => [0, 1, 2].map(i => fn(66 + i * P - (((z.t * P) % P) + P) % P - (i ? 0 : 0))) });
  hop([299], air(40, { l: [100, -20], a: [100, 120] }), { track: 60, loop: 1500, q: [scroll(cone)] }); hop([343], air(36, { l: [120, 0], a: [110, 130] }), { track: 60, loop: 1500, q: [scroll(hurdle)] });
  const jto = (ids, land, o = {}) => X(ids, [JQ, { ...JT, hip: [48, 51] }, { hip: [58, 32], to: 166, hd: 172, l: [84, -30], ft: 70, a: [120, 130] }, land], { T: [450, 1100, 700, 1200], ...JF }, ...(o.q || []));
  const landB = { hip: [70, 48], to: 146, hd: 158, k: [80, 72.4], ft: 76, a: [66, 80] }, bigb = bk([...box(70, 76, 40), ground]); jto([109, 297], landB, { q: [bigb] }); X([110], [{ ...S0, l: [60, -20], a: [20, 90], ft: 60 }, { hip: [54, 40], to: 172, l: [70, -10], a: [40, 110], ft: 70 }, { hip: [74, 40], to: 172, l: [2, -4], a: [-20, 40], ft: 76 }], bigb, JB, { f: [{ l: [2, -2], a: [-30, 40], ft: 76 }, { l: [-10, -40], a: [-20, 50], ft: 40 }, { l: [60, -20], a: [30, 100], ft: 60 }], T: [350, 900, 450, 1100] });
  X([251], [{ hip: [28, 71], to: 160, hd: 166, k: [44, 92], ft: 76, a: [4, 6] }, { hip: [38, 60], to: 156, k: [44, 92], ft: 70, a: [2, 4] }, { hip: [56, 38], to: 166, l: [80, -26], ft: 70, a: [0, 2] }, { ...landB, a: [0, 2] }], bk([...box(8, 79, 30), ...box(70, 76, 40), ground]), JF, dbS(), { T: [500, 1300, 700, 1400] });
  X([81], [{ hip: [16, 68], to: 146, hd: 156, k: [26, 92], ft: 76, a: [-50, -40] }, { hip: [34, 42], to: 164, l: [96, -30], ft: 70, a: [120, 130] }, { hip: [58, 34], to: 172, l: [104, -10], ft: 74, a: [110, 124] }, { hip: [80, 66], to: 146, hd: 156, k: [88, 92], ft: 76, a: [40, 50] }], bk([...slab([38, 78], [70, 78]), l([44, 80], [44, FL], 3, C.eq2), l([64, 80], [64, FL], 3, C.eq2), ground]), JF, { T: [450, 1200, 600, 1300] });
  const dj = (ids, end, ...q) => X(ids, [{ hip: [18, 41], to: 176, k: [18, 72.4], ft: 76, a: [2, 10] }, { hip: [34, 46], to: 170, l: [18, 0], ft: 66, a: [30, 50] }, { hip: [36, 66], to: 146, hd: 156, k: [46, 92], ft: 76, a: [-46, -36] }, ...end], bk([...box(0, 76.4, 28), ...q, ground]), JF, { T: [450, 1500, 600, 1500] });
  dj([218], [{ hip: [52, 34], to: 170, l: [16, -10], ft: 40, a: [150, 158] }]); dj([441], [{ hip: [58, 34], to: 166, l: [84, -30], ft: 70, a: [120, 130] }, { hip: [76, 50], to: 146, hd: 158, k: [86, 72.4], ft: 76, a: [66, 80] }], ...box(77, 76.4, 40));
  X([788], [{ ...JQ, hip: [14, 70], k: [25, 92] }, { hip: [32, 54], to: 156, l: [-20, -40], ft: 30, a: [130, 136] }, { hip: [54, 44], to: 160, l: [70, -20], ft: 66, a: [110, 120] }, { hip: [70, 72], to: 138, hd: 150, k: [84, 92], ft: 76, a: [60, 70] }], floor, JF, { T: [450, 1100, 700, 1400] });
  /* fentes et foulées bondissantes */
  const SPL = [{ hip: [46, 72], to: 174, k: [64, 92], ft: 76, a: [-30, 50] }, { hip: [46, 42], to: 178, l: [2, -8], ft: 44, a: [20, 100] }, { hip: [46, 72], to: 174, k: [28, 88.6], ft: 44, a: [50, 120] }, { hip: [46, 42], to: 178, l: [2, -8], ft: 44, a: [20, 100] }];
  X([749, 752], SPL, { half: true, loop: 2600, th: 0 }, floor, JB); X([635], SPL.map((z, i) => (i % 2 ? { ...z, l: i === 1 ? [40, 30] : [-34, -44] } : { ...z, hip: [46, 66] })), { half: true, loop: 1900, th: .25 }, floor, JB);
  const bnd = run({ m: 1.3, to: 170 }).map((z, i) => ({ ...z, hip: [46, i % 3 === 2 ? 46 : z.hip[1]] })); stride([24], bnd, 1100, track(90), JB); stride([587], bnd, 950, track(90), JB, { behind: (j, f, z) => [0, 1].map(i => { const x = 90 + i * 90 - z.t * 90; return r(x, 88, 22, 8, C.eq2, 1.4); }) });
  stride([85], [{ hip: [44, 47], k: [56, 74.4], to: 166, ft: 76, a: [-40, 40] }, { hip: [44, 36], l: [10, -10], to: 172, ft: 50, a: [0, 80] }, { hip: [44, 47], k: [38, 91], to: 166, ft: 60, a: [36, 120] }, { hip: [44, 36], l: [60, -20], to: 172, ft: 60, a: [0, 80] }], 1100, bk([...box(48, 80, 34), ground]), JB); stride([700], [{ hip: [44, 47], k: [56, 74.4], to: 166, ft: 76, a: [-40, 40] }, { hip: [44, 26], l: [40, -10], to: 176, ft: 50, a: [100, 130] }, { hip: [44, 47], k: [38, 91], to: 166, ft: 60, a: [36, 120] }, { hip: [44, 26], l: [-10, -16], to: 176, ft: 40, a: [100, 130] }], 1700, bk([...box(48, 80, 34), ground]), JH);
  X([704], [{ hip: [44, 49], k: [56, 74.4], to: 164, ft: 76, a: [-40, 40] }, { hip: [52, 26], l: [10, -6], to: 176, ft: 40, a: [150, 158] }, { hip: [44, 49], k: [56, 74.4], to: 164, ft: 76, a: [-40, 40] }].slice(0, 2), bk([...box(48, 80, 34), ground]), JH, { f: [{ k: [40, 91.6], ft: 70, a: [30, 110] }, { l: [-6, -12], ft: 40, a: [150, 158] }], T: [400, 800, 150, 1000] });
  const one = (ids, a, fa, ...q) => X(ids, [JQ, a, { ...JQ, hip: [36, 62], to: 156, a: [30, 60] }].map((z, i) => (i === 1 ? z : { ...z, hip: [38, 62], to: 158 })), { loop: 1500, th: .33, f: [{ l: [10, -80], ft: 0 }, { l: fa, ft: 0 }, { l: [10, -80], ft: 0 }] }, JB, ...q); one([697], air(43, { l: [40, -20] }), [30, -70], track(56), scroll(cone, 56)); one([702], air(40, { l: [4, -110], ft: -30 }), [40, -60], floor);
  X([485], [{ l: [-68, -68], ft: 22 }, { l: [-10, -84], ft: 20 }, { l: [76, -40], ft: 30 }, { l: [0, -80], ft: 20 }].map((z, i) => ({ sh: [68, 62], to: 112, hd: 108, w: [70, 92.6], ...z })), { half: true, loop: 900, th: 0 }, floor, pub);
  /* déplacements latéraux, de face */
  const LA = { view: 'front', ...JB }, sid = (ids, k, loop, ...q) => X(ids, k, LA, { loop, th: .25 }, ...q), Lq = (x, z) => ({ c: [x, 70], y: 41, k: [x - 7, 91.4], k2: [x + 7, 91.4], a: [30, -30], ...z }), La = (x, y, z) => ({ c: [x, y], y: 20, k: [x - 6, y + 34], k2: [x + 6, y + 34], a: [70, 120], ...z });
  const cones = xs => ({ back: [ground, ...xs.map(cone)] }); sid([423], [Lq(28), La(50, 46), Lq(72), La(50, 46)], 1900, cones([50])); sid([682], [Lq(28), La(50, 46), Lq(72), La(50, 46)], 1700, cones([50])); sid([688], [Lq(22), La(50, 44), Lq(78), La(50, 44)], 2300, floor);
  const s1 = (x, s) => ({ c: [x, 66], y: 37, k: [x - 3 + (s < 0 ? 0 : -8), s < 0 ? 91.4 : 80], k2: [x + 3 + (s < 0 ? 8 : 0), s < 0 ? 80 : 91.4], a: [40, 20], ln: s * 5 }); sid([421], [s1(26, -1), { ...La(50, 48), ln: 0 }, s1(74, 1), { ...La(50, 48), ln: 0 }], 2000, floor); sid([698], [{ ...s1(34, -1), k2: [48, 78] }, { ...La(50, 48), k2: [60, 76], ln: 0 }, { ...s1(66, -1), k2: [80, 78] }, { ...La(50, 48), k2: [60, 76], ln: 0 }], 1700, floor);
  const lbox = bk([...box(50, 78, 44), ground]); sid([422], [Lq(28), La(46, 40), { ...Lq(70), c: [70, 54], k: [63, 74], k2: [77, 74] }, La(46, 40)], 2400, lbox); sid([691], [{ c: [44, 56], k: [36, 91.4], k2: [54, 74], a: [40, 20] }, { c: [58, 40], k: [52, 73], k2: [64, 73], a: [70, 90] }, { c: [72, 56], k: [62, 74], k2: [80, 91.4], a: [40, 20] }, { c: [58, 40], k: [52, 73], k2: [64, 73], a: [70, 90] }].map(z => ({ y: 27, ...z })), 1700, bk([...box(46, 78, 24), ground]));
  sid([155], [{ k: [36, 91.4], k2: [64, 91.4] }, { k: [50, 88], k2: [56, 91.4] }, { k: [66, 91.4], k2: [50, 91.4] }, { k: [50, 88], k2: [56, 91.4] }].map(z => ({ c: [50, 58], y: 29, a: [84, 90], ...z })), 1300, floor, { box: [.94, 3, 5] }); sid([817], [{ k: [36, 91.4], k2: [64, 91.4], c: [50, 60] }, { k: [46, 84], k2: [54, 84], c: [50, 50] }, { k: [60, 91.4], k2: [40, 91.4], c: [50, 60] }, { k: [46, 84], k2: [54, 84], c: [50, 50] }].map(z => ({ y: 31, a: [30, 20], ...z })), 1400, floor);
  /* sprint : exercices */
  stride([695], run({ m: 1.05, to: 156 }), 620, track(80), scroll(cone, 80)); X([439], [{ hip: [38, 58], to: 116, hd: 122, k: [52, 91.4], ft: 74, a: [4, 6] }, { hip: [48, 56], to: 144, hd: 150, k: [34, 86], ft: 34, a: [-60, 20] }, { hip: [62, 52], to: 158, hd: 162, l: [80, -20], ft: 60, a: [40, 120] }], floor, { f: [{ k: [26, 88], ft: 44, a: [-60, -20] }, { l: [70, -30], ft: 60, a: [40, 120] }, { l: [-24, -40], ft: 34, a: [-60, 20] }], T: [600, 900, 450, 1100], box: [.92, 3, 6] });
  X([440], [{ l: [-34, -34], ft: 34 }, { l: [20, -60], ft: 40 }, { l: [62, -34], ft: 60 }, { l: [10, -56], ft: 40 }].map(z => ({ hip: [40, 61], to: 146, hd: 150, w: [80, 40], ...z })), { half: true, loop: 1100, th: 0 }, floor, bk(r(82, -30, 40, 160, C.eq2, 0)));
  X([486], [{ ...ST, l: [2, -2], ft: 76 }, { ...ST, l: [30, -70], ft: 20 }, { ...ST, l: [80, 10], ft: 74 }, { ...ST, l: [40, 36], ft: 100 }].map(z => ({ ...z, k: undefined, a: [30, 100] })), { loop: 1500, th: .5, f: [0, 0, 0, 0].map(() => ({ l: [0, -2], ft: 76, a: [-40, 40] })) }, floor); X([410], [{ hip: [40, 74], to: 176, l: [2, -88], ft: 20, a: [-50, 40] }, { hip: [40, 74], to: 176, l: [2, -88], ft: 20, a: [38, 128] }], { half: true, loop: 900, th: 0 }, floor);
  /* lancers de médecine-ball : le ballon part, puis revient */
  const BL = b => ({ front: (j, f, z) => [o(z.b, 5.6, C.ball, '#9a7862'), path(smooth([at(z.b, -5, -.6), at(z.b, 0, 2), at(z.b, 5, -.6)], true), { fill: 'none', stroke: '#9a7862', 'stroke-width': .8 })] }), TH = { T: [450, 900, 350, 1300] }, thr = (ids, k, ...q) => X(ids, k, floor, TH, BL(), ...q);
  const ch = (base, ids, ...q) => thr(ids, [{ ...base, w: [base.x + 12, base.y0], b: [base.x + 15, base.y0] }, { ...base, w: [base.x + 27, base.y0 - 3], b: [base.x + 32, base.y0 - 3] }, { ...base, w: [base.x + 27, base.y0 - 2], b: [118, base.y0 + 2] }], ...q);
  ch({ ...ST, hip: [36, 56], k: [40, 92], x: 38, y0: 36 }, [478]); ch({ hip: [32, 74], to: 170, l: [2, -88], ft: 20, x: 38, y0: 53 }, [167, 166]);
  thr([165], [{ hip: [36, 62], to: 112, hd: 122, k: [46, 92], w: [62, 92 - 6], b: [66, 88] }, { hip: [44, 58], to: 140, hd: 146, k: [52, 91], w: [82, 40], b: [87, 38] }, { hip: [48, 57], to: 148, hd: 152, k: [58, 91], w: [84, 36], b: [122, 22] }], { f: [{ k: [22, 89], ft: 44 }, { k: [26, 88], ft: 40 }, { k: [30, 88], ft: 40 }] });
  thr([168], [{ hip: [30, 68], to: 140, hd: 150, k: [40, 92], w: [54, 56], b: [58, 55], ft: 76 }, { hip: [42, 56], to: 146, hd: 152, l: [40, -20], w: [84, 34], b: [89, 32], ft: 60 }, { hip: [54, 55.4], to: 156, l: [60, -30], w: [80, 44], b: [126, 20], ft: 60 }], { f: [{ k: [36, 92], ft: 76 }, { l: [-30, -44], ft: 36 }, { l: [-26, -50], ft: 34 }], box: [.9, 3, 9] });
  thr([593], [{ ...ST, hip: [36, 57], to: 172, w: [62, 40], b: [96, 34] }, { ...ST, hip: [34, 58], to: 176, w: [50, 40], b: [54, 39] }, { ...ST, hip: [37, 56.6], to: 166, w: [69, 36], b: [74, 35] }, { ...ST, hip: [37, 56.6], to: 166, w: [69, 36], b: [120, 32] }]);
  const ovt = { box: [.86, 6, 12.6] }; thr([805], [{ ...ST, to: 184, hd: 180, a: [184, 230], b: [32, 6] }, { ...ST, hip: [42, 56], to: 170, a: [140, 144], b: [66, 8] }, { ...ST, hip: [41, 56.4], to: 158, a: [96, 98], b: [124, 10] }], ovt); thr([157], [{ ...ST, to: 176, a: [128, 132], b: [100, 2] }, { ...ST, to: 184, hd: 180, a: [178, 210], b: [36, -4] }, { ...ST, hip: [42, 56], to: 168, a: [130, 134], b: [70, 10] }, { ...ST, hip: [41, 56.4], to: 158, a: [96, 98], b: [124, 12] }], ovt);
  thr([539], [{ ...ST, to: 182, hd: 180, a: [178, 186], b: [44, -7] }, { hip: [34, 62], to: 130, hd: 138, k: [44, 92], a: [70, 74], b: [92, 50] }, { hip: [31, 66], to: 118, hd: 126, k: [44, 92], a: [30, 34], b: [80, 89.6] }], ovt); thr([46], [{ hip: [31, 68], to: 124, hd: 134, k: [44, 92], a: [-8, -8], b: [52, 86] }, { ...ST, hip: [46, 54], to: 186, a: [110, 114], b: [76, 34] }, tip([47, 52], { to: 200, hd: 206, a: [190, 194], b: [4, -14] })], ovt);
  thr([480], [{ hip: [31, 68], to: 130, hd: 140, k: [44, 92], a: [-14, -10], b: [49, 86] }, { ...ST, hip: [46, 55], to: 178, a: [80, 86], b: [80, 26] }, { ...ST, hip: [46, 54.6], to: 182, a: [140, 144], b: [120, -14] }], ovt);
  const LYb = { hip: [58, 88], to: 270, k: [79, 91.6] }; thr([822], [{ ...LYb, w: [40, 72], b: [40, 68] }, { ...LYb, w: [31, 59.6], b: [31, 54] }, { ...LYb, w: [31, 59.6], b: [31, 10] }], { box: [.86, 13, 4] }); thr([824], [{ ...LYb, a: [272, 274], b: [-6, 86] }, { ...LYb, a: [190, 192], b: [24, 52] }, { ...LYb, a: [130, 132], b: [104, 26] }], { box: [.84, 12, 4] }); thr([823], [{ ...LYb, a: [272, 274], b: [-6, 86] }, { ...LYb, a: [190, 192], b: [24, 52] }, { ...LYb, a: [130, 132], b: [104, 26] }], { box: [.84, 12, 4] }, { f: [0, 0, 0].map(() => ({ a: [80, 88], k: [79, 91.6] })) });
  X([479], [{ ...FS, w: [22, 40], w2: [28, 44], hd: -8, b: [22, 42] }, { ...FS, w: [47, 42], w2: [53, 42], hd: 0, b: [50, 42] }, { ...FS, w: [72, 44], w2: [78, 40], hd: 8, b: [78, 42] }], { view: 'front', T: [200, 1300, 200, 1300] }, floor, BL());
  X([332], [{ hip: [38, 60], to: 172, k: [52, 92], a: [-40, 90] }, { hip: [44, 60], to: 156, k: [52, 92], a: [76, 86] }], floor, { T: [350, 650, 250, 1100], f: [{ k: [24, 90], ft: 48, a: [30, 130] }, { k: [24, 89], ft: 44, a: [10, 110] }], back: j => { const q = j.ang.u > 40 ? (j.ang.u - 40) / 36 : 0, c = [88 + q * 3, 46]; return [l([88, -20], at(c, 0, -24), 1.6, C.steel), l(at(c, -q, -18), at(c, q * 1.5, 18), 17, '#6b3f35'), l(at(c, -7, -10), at(c, 7, -10), 1.2, C.band)]; } });
  X([714], [{ hip: [40, 56], to: 178, k: [52, 92], w: [36, 6], b: [18, -4] }, { hip: [38, 60], to: 146, k: [52, 92], w: [68, 24], b: [84, 8] }, { hip: [35, 64], to: 124, k: [52, 92], w: [70, 66], b: [90, 78] }], floor, { f: [{ k: [26, 90], ft: 60 }], T: [400, 800, 300, 1400], box: [.88, 4, 11], back: [o([93, 90], 9, 'none', C.rubber, 5)], front: (j, f, z) => { const a = dirTo(j.wr, z.b); return [l(go(j.wr, a + 180, 4), z.b, 1.9, C.wood), l(go(z.b, a + 90, 5), go(z.b, a - 90, 5), 5.4, C.eq)]; } });

  /* ================= ÉTIREMENTS ================= */
  const EZ = { T: [450, 1900, 1400, 1900] }, st = (ids, k, ...q) => X(ids, k, EZ, floor, ...q), stF2 = (ids, k, ...q) => X(ids, k, EZ, floor, { view: 'front' }, ...q), sway = { T: [200, 1500, 200, 1500] };
  const mat = bk(r(33, 2, 34, 96, C.eq2, 6)), strap = { mid: j => l(j.wr, go(j.an, j.foot, 5), 1.8, C.band) }, wallAt = x => bk(r(x, -30, 60, 160, C.eq2, 0));
  const SI = { hip: [36, 87], to: 182, hd: 180, l: [89, 90], ft: 168 }, SUPz = { hip: [56, 88], to: 270, hd: 266, a: [84, 90], l: [90, 90], ft: 172 }, low1 = { box: [.94, 3, -4] }, flat0 = [[90, 90], [90, 90]];
  /* cou */
  st([172], two({ ...ST, hd: 178, w: [51, 11] }, { hd: 122, w: [55, 22] })); stF2([687], two({ ...FS, hd: 0, a: [120, 236], a2: [8, 6] }, { hd: -26, a: [104, 222] }), { front: () => [] });
  /* épaules et bras */
  X([37], [{ a: [0, 4] }, { a: [90, 94] }, { a: [180, 184] }, { a: [270, 274] }].map(z => ({ ...ST, ...z })), { loop: 2000, th: .25, turn: { a: 360 } }, floor, ovh); X([264], [{ a: [16, 162] }, { a: [84, 232] }, { a: [150, 300] }, { a: [60, 214] }].map(z => ({ ...ST, ...z })), { loop: 2200, th: .25 }, floor);
  X([675], [{ up: 0, sq: 1 }, { up: 3, sq: .95 }, { up: 5, sq: 1 }, { up: 2, sq: 1.05 }].map(z => ({ ...FS, a: [8, 5], ...z })), { view: 'back', loop: 2200, th: .5 }, floor); X([677], two({ ...FS, a: [8, 5], up: 0 }, { up: 5 }), { view: 'back', ...EZ }, floor);
  stF2([678, 655], two({ ...FS, a: [-70, -84], az: 30, azf: 0, a2: [30, -120], az2: 0, azf2: 0 }, { a: [-86, -92], az: 24, a2: [34, -132] })); stF2([690], two({ ...FS, w: [47, 50], w2: [54, 50] }, { w: [34, 48], w2: [40, 48], ln: -6 }).map(z => ({ ln: 0, ...z })));
  X([624, 164], [{ ...ST, a: [10, 14] }, { ...ST, a: [96, 98] }, { ...ST, a: [178, 180] }, { ...ST, to: 176, a: [206, 208] }], { T: [400, 2200, 600, 2200] }, floor, ovh, { front: j => o(j.wr, 1.9, C.wood) }); stF2([864, 541], two({ ...FS, w: [47, 1.6], w2: [53, 1.6], ln: 0 }, { w: [47, -1.4], w2: [53, -1.4] }), { box: [.86, 7, 13] });
  X([542], two({ ...FS, a: [150, 316], a2: [140, 262] }, { a: [166, 338], a2: [150, 262] }), { view: 'back', ...EZ, box: [.94, 3, 6] }, floor); X([851, 846], two({ ...FS, a: [152, 322], a2: [142, 262], ln: 0 }, { a: [166, 334], a2: [150, 262], ln: 14 }), { view: 'back', ...EZ, box: [.94, 3, 6] }, floor);
  st([766], two({ ...ST, a: [-14, -10] }, { a: [-54, -50], hd: 184 })); st([642], two({ ...SI, hip: [44, 87], to: 196, l: [130, 44], ft: 76, w: [26, 91] }, { hip: [54, 87], to: 214, l: [122, 48], w: [26, 91] }));
  X([890], [{ wa: -34 }, { wa: 0 }, { wa: 34 }, { wa: 0 }].map(z => ({ ...ST, a: [84, 88], ...z })), { loop: 1700, th: .5 }, floor); st([413], two({ hip: [40, 72], to: 100, hd: 106, l: [2, -88], ft: 20, w: [68, 92.4] }, { hip: [30, 76], to: 108, hd: 112, l: [22, -88], w: [68, 92.4] }));
  /* poitrine */
  stF2([79], two({ ...FSEAT, a: [128, 262], az: 54, azf: 30 }, { az: 4, azf: 0 }), fchair); stF2([261], two({ ...FS, a: [90, 92], az: 82 }, { az: 0 }), { T: [250, 1000, 250, 1000] }); X([266], two({ ...FS, a: [46, -60], az: 0 }, { a: [34, -72], sq: .92 }).map(z => ({ sq: 1, ...z })), { view: 'back', ...EZ }, floor);
  st([169], two({ hip: [34, 74], to: 118, hd: 122, l: [4, -88], ft: 20, a: [92, 94] }, { to: 104, hd: 108, a: [100, 102] }), bk([o([82, 79], 16.5, C.rubber, C.eqHi, .8)]));
  /* dos */
  X([260], two({ ...ST, a: [-30, -26] }, { a: [96, 100], to: 174, cv: 14, hd: 158 }), { T: [250, 1100, 250, 1100] }, floor); st([860], two({ ...ST, a: [70, 74] }, { a: [92, 94], cv: 22, hd: 142, to: 180 })); stF2([482], two({ ...FS, w: [24, 32], w2: [36, 34], hd: -6 }, { w: [64, 34], w2: [76, 32], hd: 6 }), sway);
  st([523], two({ ...ST, hip: [40, 56], to: 160, a: [130, 134] }, { hip: [35, 57.5], to: 138, hd: 134, a: [132, 134] }), wallAt(77), lone([10, 16])); X([532], two({ ...CH, l: [2, -4] }, { sh: [47.4, 41.8], l: [2, -4] }), HOLD, bk([l([55, 12], [120, 12], 3, C.eq2), o([55, 12], 3.4, C.steel, C.eqHi)]), { box: [.92, 4, 6] }, lone([4, 10]));
  X([538], two({ ...FSEAT, y: 38, ln: 0, a: [150, 210], a2: [156, 200] }, { ln: 22 }), { view: 'back', ...EZ }, fstool); st([161], two({ ...SEAT, a: [10, 40] }, { to: 96, cv: 24, hd: 60, a: [0, 4] }), stool);
  st([156], [{ hip: [38, 72], to: 97, cv: -14, hd: 128, l: [-2, -88], ft: 0, w: [68, 93] }, { hip: [38, 71], to: 110, cv: 34, hd: 50, l: [-2, -88], ft: 0, w: [68, 93] }]); st([170], two({ hip: [38, 72], to: 97, hd: 104, l: [-2, -88], ft: 0, w: [70, 93] }, { hip: [24, 81], to: 84, cv: 6, hd: 72, l: [62, -88], ft: 0, w: [80, 93] }));
  st([746], two({ ...SEAT, a: [110, 236] }, { to: 160, cv: 50, hd: 76, a: [40, 168] }), stool); st([341], two({ hip: [40, 72], to: 150, hd: 150, l: [10, -88], ft: 20, a: [60, 70] }, { to: 116, cv: 34, hd: 70, a: [36, 60] }), bk([o([68, 81.4], 14, C.rubber, C.eqHi, .8)]));
  st([342], two({ ...SUPz, l: [128, 40], ft: 140, a: [84, 90] }, { l: [212, 88], ft: 170, a: [80, 128], cv: 10, hd: 256 }), low1); stF2([202], two({ y: 56, l: [66, -70], tl: 14, sl: 16, w: [36, 74], w2: [64, 74], hd: 0 }, { w: [54, 80], w2: [70, 76], hd: 16 }), { legsFront: true }); st([800], two({ ...S0, a: [-34, 78] }, { hip: [45, 56], to: 188, cv: 10, hd: 178, a: [-30, 80] }));
  st([550], [{ ...BG[0] }, { ...BG[0], hip: undefined, to: 272 }, BG[1]].map(({ hip, ...z }) => z), up); st([584], two({ sh: [50, 72], to: 96, hd: 100, a: [6, 60], l: [60, -30], ft: 20 }, { cv: 34, hd: 54, a: [6, 40] }).map((z, i) => ({ hip: [i ? 33 : 32, 66], to: i ? 82 : 92, cv: i ? 34 : 12, hd: i ? 40 : 80, k: [16, 90], ft: 30, w: [66, 91] })), bk([o([46, 80], 15.5, C.rubber, C.eqHi, .8)]));
  st([196], [{ ...ST, hip: [54, 55.7], k: [56, 92], a: [60, 64], az: 0 }, { hip: [44, 73.5], to: 176, k: [60, 92], a: [84, 86], az: 0 }, { hip: [44, 73.5], to: 176, k: [60, 92], a: [84, 86], az: 80 }], { f: [{ k: [54, 92], ft: 76 }, Fb, Fb] });
  /* prise au sol, sur le ventre */
  const PRN = { hip: [42, 89.4], to: 92, hd: 96, l: [-90, -90], ft: 0, a: [60, 130] }, prn = { box: [.94, 3, -4] }; st([449], two(PRN, { cv: -34, hd: 128, a: [-60, -56], to: 95 }).map((z, i) => ({ ...z, cv: i ? -34 : 0, a: i ? [-70, -66] : [-84, -82] })), prn); st([821], two({ ...PRN, cv: 0, a: [92, 93] }, { cv: -30, hd: 118, a: [116, 118], l: [-104, -106] }), prn, { box: [.88, 2, 0] });
  st([591], two({ ...PRN, a: [40, 130] }, { l: [-112, -114] }), prn, leg1([-90, -90], [-90, -90])); st([531], two({ ...PRN, a: [92, 93], cv: 0 }, { l: [-110, -112], cv: -20, hd: 112, a: [110, 112] }), { box: [.88, 2, 0] }, { f: [{ l: [-90, -90], a: [92, 93] }, { l: [-90, -90], a: [92, 93] }] });
  st([468], two({ ...PRN, l: [-90, -178], w: [40, 72] }, { l: [-92, -216], w: [38, 74] }), prn, { f: [{ l: [-90, -90], a: [60, 130] }, { l: [-90, -90], a: [60, 130] }] });
  /* abdominaux et hanches */
  stF2([786], two({ ...FS, c: [50, 56], ln: 0, a: [150, 176], a2: [26, -44] }, { ln: 24, a: [164, 184] }), { box: [.9, 5, 9] }); st([666], two({ ...SEAT, a: [150, 154] }, { a: [178, 180], to: 183 }), stool); st([812], two({ ...ST, a: [-34, 78], cv: 0 }, { cv: -8 }), HOLD);
  stF2([842], two({ ...FS, w: [30, 32], w2: [70, 32], hd: 0 }, { w: [30, 32], w2: [70, 32] }).map((z, i) => ({ ...z, w: [i ? 36 : 22, 33], w2: [i ? 78 : 64, 33], hd: i ? 7 : -7 })), sway, { back: (j, f) => l(at(j.wr, -8, 0), at(f.wr, 8, 0), 2.2, C.wood) });
  X([634], [{ l: [104, 102] }, { l: [150, 148] }].map(z => ({ ...SUPz, ...z })), { half: true, loop: 1500, th: 0 }, floor, low1); X([337], [{ l: [-2, -88] }, { l: [-50, -128] }, { l: [-88, -166] }, { l: [-40, -150] }].map(z => ({ ...QD, ...z })), { loop: 2600, th: .5, f: [0, 0, 0, 0].map(() => ({ l: [-2, -88], ft: 0 })) }, floor);
  X([783], [{ l: [8, 0] }, { l: [20, -34] }, { l: [60, 6] }, { l: [30, 10] }].map(z => ({ ...FS, l2: [2, 0], a: [40, -60], ...z })), { view: 'front', loop: 2600, th: .5 }, floor); stF2([685], two({ ...FS, l2: [2, 0], a: [40, -60], l: [4, 1], ln: 0 }, { l: [50, 48], ln: 3 })); st([302], two({ ...ST, l: [-26, -34], a: [-34, 78], ft: 76 }, { l: [78, 76], ft: 158 }), sway, leg1([-1, -3], [-1, -3]));
  st([888], two({ hip: [34, 58], to: 106, hd: 112, k: [42, 92], a: [0, 2] }, { a: [178, 180] }), sway, { f: [{ a: [178, 180] }, { a: [0, 2] }] });
  const LYF = { ...TOP, a: [86, 90], l: [4, 1], tl: undefined, sl: undefined, y: 26 }; delete LYF.tl; delete LYF.sl; const lyf = (ids, k, ...q) => X(ids, k, { view: 'front' }, EZ, mat, ...q); lyf([458, 372], two({ ...LYF, l: [6, 2], l2: [4, 1] }, { l: [-58, -54] }), { box: [.94, 3, 3] }); lyf([366], two({ ...LYF, a: [18, 10], l: [6, 2], l2: [4, 1] }, { l: [58, 56] }), { mid: j => l(j.wr, j.an, 1.8, C.band) });
  lyf([17], two({ ...LYF, a: [24, 10], l: [8, 6] }, { l: [44, 42] })); lyf([452], two({ ...LYF, a: [24, 10], l: [36, -40], tl: 14, sl: 16 }, { l: [66, -66], tl: 17, sl: 17 })); stF2([316], two({ y: 57, l: [70, -72], tl: 15, sl: 15, w: [46, 90] }, { y: 60, l: [82, -84], tl: 16, sl: 16, w: [46, 92] }), { legsFront: true });
  X([686], two({ c: [50, 56], a: [170, 174], a2: [40, -60], l: [2, 0], l2: [2, 0] }, { l2: [54, 52] }), EZ, side90, { base: [l([-20, 69], [120, 69], 1.4, C.eq2)] }, { rot: [-90, 50, 56], box: [.86, 10, 29] }); X([680], two({ c: [50, 60], a: [170, 174], a2: [120, 200], l: [2, 0], l2: [2, 0], ln: 0 }, { a2: [160, 176], l: [10, 4] }), EZ, side90, { base: [l([-20, 73], [120, 73], 1.4, C.eq2)] }, { rot: [-90, 50, 60], box: [.86, 11, 26] });
  X([317], [{ ...PU0, ft: 24 }, { ...PU0, sh: [68, 63], to: 104, k: [56, 91], ft: 70 }], floor, pub, { T: [300, 800, 300, 800], f: [{ k: [8.6, 89], ft: 24 }, { k: [8.6, 89], ft: 24 }] });
  /* fessiers, bassin, sur le dos */
  const kne = (ids, a, b, wa, wb, fl = [128, 40], ...q) => st(ids, two({ ...SUPz, l: a, ft: 150, a: undefined, w: wa }, { l: b, w: wb }), low1, { f: [{ l: fl, ft: fl[0] > 100 ? 122 : 172, w: wa }, { l: fl, ft: fl[0] > 100 ? 122 : 172, w: wb }] }, ...q);
  kne([533], [128, 40], [204, 84], [50, 74], [40, 68], [90, 90]); kne([462], [140, 50], [206, 96], [52, 72], [42, 66]); kne([33], [172, 60], [192, 80], [52, 66], [46, 62], [150, 64]); kne([406], [150, 50], [178, 70], [53, 70], [48, 66], [90, 90]);
  st([656], two({ ...SEAT, l: [96, -40], ft: 60, w: [50, 64], to: 176 }, { to: 140, hd: 140, l: [96, -40] }), stool, { f: [{ k: [56, 91], ft: 76 }, { k: [56, 91], ft: 76 }] });
  kne([346], [150, 150], [172, 172], [52, 62], [46, 60], [90, 90], strap);
  /* ischio-jambiers */
  kne([13], [178, 90], [178, 172], [51, 72], [51, 72], [128, 40]); kne([463, 322], [140, 140], [178, 178], [50, 66], [48, 64], [90, 90], strap); st([427], two({ ...SUPz, l: [150, 148], ft: 230 }, { l: [172, 172], ft: 254 }), low1, bk(r(63.5, -10, 5, 106, C.eq2, 1)), leg1([90, 90], [90, 90]));
  const reachT = (ids, z, b, ...q) => st(ids, two({ ...SI, ...z, a: [70, 74] }, { ...b }), ...q); reachT([654, 658], {}, { to: 128, cv: 26, hd: 104, a: [84, 86] }); reachT([659], {}, { to: 134, cv: 24, hd: 110, w: [70, 84] }, strap); reachT([646], {}, { ft: 206, a: [66, 74] }, strap, { front: () => [] }); reachT([552, 562], { to: 170 }, { ft: 196, to: 160, a: [62, 70] }, strap);
  st([859], two({ ...SI, l: [128, 40], ft: 130, a: [60, 70] }, { to: 130, cv: 30, hd: 90, a: [40, 60], l: [112, 62] })); stF2([837], two({ y: 57, c: [50, 86], l: [84, 84], tl: 17, sl: 17, w: [34, 78], ln: 0 }, { c: [50, 86], w: [20, 86], w2: [38, 84], ln: -28 }), { legsFront: true });
  st([160], two({ ...SEAT, l: [70, 66], ft: 146, a: [30, 60] }, { to: 134, hd: 130, a: [62, 64] }), stool, { f: [{ k: [50, 91], ft: 76 }, { k: [50, 91], ft: 76 }] }); st([803], two({ ...ST, a: [2, 6] }, { hip: [38, 56], to: 62, cv: 26, hd: 10, k: [43, 92], a: [2, 4] })); st([782], two({ ...ST, hip: [36, 57], to: 172, k: [58, 91], ft: 112, a: [10, 14] }, { hip: [32, 60], to: 118, cv: 14, hd: 104, a: [4, 6] }), { f: [{ k: [36, 92], ft: 76 }, { k: [36, 92], ft: 76 }] });
  st([628], two({ hip: [42, 70], to: 122, hd: 134, k: [62, 92], ft: 76, w: [70, 92] }, { hip: [34, 62], to: 104, hd: 92, k: [62, 90], ft: 112, w: [66, 91] }), { f: [{ k: [20, 88.6], ft: 44 }, { k: [20, 88.6], ft: 44 }] });
  X([348], [{ hip: [40, 57], to: 66, cv: 20, hd: 20, k: [40, 92], ft: 76, w: [58, 92] }, { hip: [40, 62], to: 96, hd: 86, k: [28, 89], ft: 50, w: [76, 92.4] }, { hip: [44, 74], to: 108, hd: 106, k: [10, 89], ft: 24, w: [74, 92.6] }], floor, { T: [400, 2600, 500, 2600], box: [.94, 3, 5] });
  st([889], [{ hip: [42, 73], to: 128, hd: 138, k: [64, 92], ft: 76, w: [62, 92] }, { hip: [42, 73], to: 128, hd: 138, k: [64, 92], ft: 76, w: [58, 78] }, { hip: [42, 73], to: 134, hd: 160, k: [64, 92], ft: 76, w: [64, 24] }], { f: [0, 0, 0].map(() => ({ k: [16, 88.6], ft: 40, w: [66, 92] })) });
  /* quadriceps et fléchisseurs */
  st([585], two({ ...ST, l: [0, -120], ft: -30, w: [30, 60] }, { l: [-8, -168], ft: -80, w: [36, 58] }), leg1([1, -1], [1, -1])); X([779], two({ ...ST, l: [-4, -92], ft: 0, a: [-34, 78] }, { l: [-4, -92], ft: 0, hip: [45, 58], to: 184 }), EZ, floor, bk([...slab([8, 80], [32, 80]), l([20, 82], [20, FL], 3, C.eq2)]), { f: [{ k: [45, 92], ft: 76 }, { k: [45, 92], ft: 76 }] });
  const HK = { hip: [38, 74], to: 176, k: [60, 92], ft: 76, a: [60, 60] }, hkf = { f: [{ l: [-4, -88], ft: 20 }, { l: [-36, -88], ft: 10 }] }; st([415, 784], two({ ...HK, w: [50, 72] }, { hip: [47, 78], w: [58, 74], to: 180 }), hkf); st([367], two({ ...HK, w: [52, 72] }, { hip: [46, 77.6], w: [57, 74], to: 180 }), { f: [{ l: [-6, -120], ft: -20, w: [26, 66] }, { l: [-34, -168], ft: -60, w: [34, 66] }] });
  st([20], two({ ...QD, w: [26, 60], l: [-14, -120], ft: -20 }, { l: [-50, -190], ft: -90, w: [40, 60] }), { f: [{ l: [-2, -88], ft: 0, a: [2, 3] }, { l: [-2, -88], ft: 0, a: [2, 3] }] }); st([444], two({ hip: [40, 74], to: 176, hd: 176, l: [2, -88], ft: 20, a: [-20, 10] }, { hip: [43, 74.4], to: 196, cv: -18, hd: 240, l: [-8, -88], a: [-24, -6] }));
  st([498], two({ ...SUPz, l: [56, -70], ft: 0, a: [80, 90] }, { l: [70, -80], ft: 0 }).map((z, i) => ({ ...z, hip: [56, 66], l: i ? [40, -40] : [70, 10], ft: undefined })), bk([...slab([20, 75.4], [60, 75.4]), l([28, 77], [28, FL], 3, C.eq2), l([54, 77], [54, FL], 3, C.eq2)]), { f: [0, 0].map(() => ({ l: [150, 60], ft: 140 })) });
  st([499], two({ ...SUPz, to: 270, l: [88, 0], ft: 0 }, {}).map((z, i) => ({ hip: [48, 86], to: 92, hd: 96, a: [90, 160], l: i ? [-84, -210] : [-88, -160], ft: i ? -120 : -70, w: i ? [44, 76] : [38, 72] })), { f: [0, 0].map(() => ({ l: [-88, -90], ft: 0, a: [90, 160] })), box: [.88, 3, 0] }); st([706], two({ ...S0, a: [40, 60] }, { hip: [30, 80], to: 156, hd: 164, k: [44, 92], a: [70, 74] }));
  /* mollets et chevilles */
  const wst = (ids, a, wk, ...q) => st(ids, two({ hip: [46, 58], to: 160, k: [58, 92], ft: 76, ...a }, { hip: [52, 59.6], to: 156, k: [58, 92], ft: 76, ...wk }), wallAt(84), { f: [{ k: [26, 91], ft: 72 }, { k: [26, 92], ft: 76 }] }, ...q); wst([151], { w: [82, 36] }, { w: [82, 36] }); wst([150], { w: [81, 24] }, { w: [81, 24] });
  st([802], two({ hip: [40, 58], to: 170, k: [54, 92], ft: 76, w: [82, 40] }, { hip: [46, 65], to: 166, w: [82, 40] }), wallAt(80), { f: [{ k: [38, 92], ft: 76 }, { k: [38, 92], ft: 76 }] }); X([781], [{ ...calf({ to: 178, a: [30, 70] }, CT, 76, 40)[0] }, { ...calf({ to: 176, a: [30, 70] }, CT, 112, 40)[0] }], EZ, blk, low);
  X([32], [{ ft: 146 }, { ft: 168 }, { ft: 190 }, { ft: 168 }].map(z => ({ ...SEAT, l: [92, 88], a: [10, 20], ...z })), { loop: 1900, th: .5, f: [0, 0, 0, 0].map(() => ({ k: [56, 91], ft: 76 })) }, stool); X([407], [{ hip: [38, 62], k: [44, 92] }, { hip: [34, 66], k: [44, 92] }, { hip: [36, 69], k: [44, 92] }, { hip: [40, 66], k: [44, 92] }].map(z => ({ to: 128, hd: 140, w: [58, 76], ...z })), { loop: 2400, th: .5 }, floor);
  st([163], two({ hip: [34, 58], to: 124, hd: 120, k: [36, 92], w: [76, 58] }, { hip: [30, 60], to: 96, hd: 92, w: [76, 58] }), bk([r(76, 34, 4.6, 60, C.eq, 2.2), ...slab([78, 74], [98, 74]), l([96, 76], [96, FL], 3, C.eq2)]));

  /* ================= AUTOMASSAGES AU ROULEAU ================= */
  const RL = { T: [200, 1700, 200, 1700] }, smr = (ids, z, d, p, ...q) => X(ids, [z, { ...z, hip: at(z.hip, d, 0) }], RL, floor, { back: (j, f, w) => roll(p, 5.4) }, ...q), sitR = { hip: [42, 83], to: 224, hd: 208, l: [88, 90], ft: 168, w: [20, 92.6] };
  smr([152], { ...sitR, hip: [38, 82] }, 7, [68, 90]); smr([321], { ...sitR, hip: [40, 82] }, 7, [55, 90]); smr([555], { ...sitR, hip: [45, 78], l: [150, 10], ft: 60, w: [24, 91] }, 5, [48, 90], { f: [{ k: [74, 91.6], ft: 76, w: [24, 91] }, { k: [74, 91.6], ft: 76, w: [24, 91] }] });
  const supR = { hip: [58, 82], to: 270, hd: 264, k: [80, 91.6], ft: 76, a: [20, 160] }; smr([448], supR, -7, [46, 90], low1); smr([611], supR, -7, [34, 90], low1); smr([493], { ...supR, hip: [62, 88], a: [84, 90], hd: 262 }, -3, [25, 92], low1);
  const proR = { hip: [42, 80], to: 98, hd: 100, l: [-86, -86], ft: 10, a: [8, 88] }; smr([586], proR, 8, [32, 90], low1); smr([16], { ...proR }, 6, [28, 90], low1, { f: [{ l: [-70, -88], ft: 10 }, { l: [-70, -88], ft: 10 }] }); smr([34], { hip: [42, 66], to: 104, hd: 108, l: [6, -86], ft: 6, w: [68, 92.6] }, 7, [32, 90.6]);
  X([289], two({ ...ST, hip: [42, 55.7], l: [16, 2], ft: 78, a: [-34, 78] }, { l: [34, -6], ft: 80 }), RL, floor, bk(roll([56, 91], 4.4)), leg1([-1, -3], [-1, -3]));
  /* sur le côté */
  const lat0 = (ids, x, z, d = 6) => X(ids, [{ c: [50, 57], ...z }, { c: [50, 57 - d], ...z }], RL, { view: 'front', base: [l([-20, 77], [120, 77], 1.4, C.eq2), ...roll([x, 71.4], 5.2)], rot: [-78, 50, 57], box: [.94, 3, 10] });
  lat0([347], 58, { a: [80, 6], a2: [30, -46], l: [2, 0], l2: [40, -20] }); lat0([551], 78, { a: [80, 6], a2: [30, -46], l: [2, 0], l2: [34, -16] }); lat0([425], 33, { a: [164, 168], a2: [30, -46], l: [2, 0], l2: [30, -20] }, 5); lat0([114], 20, { a: [150, 156], a2: [40, -50], l: [2, 0], l2: [30, -20] }, 5);
})();
