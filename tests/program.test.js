/* Records de charge et programme de la semaine (core.js). */
const test = require('node:test'), eq = require('node:assert').strict.deepEqual, C = require('../src/core.js'), M = require('../src/merge.js');
const set = (kg, reps, o) => ({ ...C.newSet(), kg, reps, ...o }), it = (id, day, sets, o) => ({ ...C.newDraft(0), id, day, minutes: 40, rpe: 7, blocks: [{ i: 5, sets, note: '' }], ...o });
const db = (items, plans = [], week) => ({ ...C.empty(), items, plans, profile: { name: '', ...(week ? { week } : {}) } });
const W = '2026-12-21', T = '2026-12-24';   /* lundi, jeudi */
const st = z => C.weekProgram(z, W, T).map(x => x.state);
test('record : plus lourd qu’avant, jamais la première fois ni l’échauffement', () => {
  const a = it('a', '2026-12-01', [set(80, 5)]), b = it('b', '2026-12-08', [set(100, 3, { kind: 1 }), set(82.5, 5)]), c = it('c', '2026-12-09', [set(82.5, 8)]), z = db([a, b, c]);
  eq([a, b, c].map(x => C.sessionRecords(z, x).length), [0, 1, 0]); eq(C.sessionRecords(z, b)[0], { i: 5, kg: 82.5, was: 80 });
});
test('record en direct : une seule annonce par charge, puis une autre si on monte encore', () => {
  const z = db([it('a', '2026-12-01', [set(80, 5)])]), s = [set(85, 5), set(85, 5), set(87.5, 1)], d = it('d', '2026-12-24', [s[0], { ...s[1], todo: true }, { ...s[2], todo: true }]);
  const x = d.blocks[0].sets; eq(C.setRecord(z, d, 5, x[0]).kg, 85); delete x[1].todo; eq(C.setRecord(z, d, 5, x[1]), null); delete x[2].todo; eq(C.setRecord(z, d, 5, x[2]), { i: 5, kg: 87.5, was: 80 });
  eq(C.setRecord(db([]), d, 5, x[0]), null);
});
const plan = (id, name) => ({ ...C.newDraft(0), id, name, blocks: [] });
test('programme : faite, à rattraper, aujourd’hui, prévue', () => {
  const p = [plan('p1', 'Dos'), plan('p2', 'Jambes')], w = { 0: [{ id: 'e1', p: 'p1' }], 1: [{ id: 'e2', p: 'p2' }], 3: [{ id: 'e3', s: 1, k: 2 }], 5: [{ id: 'e4', p: 'p1' }], since: '2026-12-01' };
  eq(st(db([it('a', W, [set(1, 1)], { from: 'p1' })], p, w)), ['done', 'late', 'today', 'next']);
  /* faite un autre jour : comptée une seule fois */
  eq(st(db([it('a', '2026-12-23', [set(1, 1)], { from: 'p2' })], p, w)), ['late', 'done', 'today', 'next']);
  /* même nom sans lien, course d’un autre type */
  eq(st(db([it('a', W, [set(1, 1)], { name: 'dos' }), { ...C.newDraft(1), id: 'r', day: T, kind: 3 }], p, w)), ['done', 'late', 'done', 'next']);
});
test('programme : routine supprimée ignorée, semaine de création et séance laissée de côté sans reproche', () => {
  const p = [plan('p1', 'Dos')], w = { 0: [{ id: 'e1', p: 'p1' }], 1: [{ id: 'x', p: 'nul' }], 2: [{ id: 'e2', s: 0 }] };
  eq(st(db([], p, { ...w, since: '2026-12-23' })), ['skip', 'late']); eq(st(db([], p, { ...w, skip: [W + '/e2'] })), ['late', 'skip']); eq(st(db([], p)), []);
});
test('programme : deux jours changés sur deux téléphones sont gardés', () => {
  const b = db([], [], { 0: [{ id: 'a', s: 0 }] }), l = C.copy(b), r = C.copy(b); l.profile.week[1] = [{ id: 'l', s: 1 }]; r.profile.week[2] = [{ id: 'r', s: 2 }];
  eq(Object.keys(M.merge(b, l, r, 897).db.profile.week).sort(), ['0', '1', '2']);
});
