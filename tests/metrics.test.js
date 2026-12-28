// Indicateurs du Bilan : node --test tests/
const test = require('node:test'), assert = require('node:assert');
globalThis.window = globalThis;
require('../src/catalog.js');
const C = require('../src/core.js'), M = require('../src/metrics.js');
const T = '2026-12-28';   /* un lundi */
const lift = (day, kg, o = {}) => ({ ...C.newDraft(0), id: 'l' + day + kg, day, minutes: 60, rpe: 7, blocks: [{ i: 0, note: '', sets: [{ ...C.newSet(), kg, reps: 1 }] }], ...o });
const run = (day, km, sec, o = {}) => ({ ...C.newDraft(1), id: 'r' + day, day, minutes: '', rpe: 5, kind: 0, blocks: [{ n: 1, m: km * 1000, sec, rest: 0, stroke: 0 }], ...o });
const J = (items, o = {}) => ({ ...C.empty(), items, ...o });
const ago = n => C.addDays(T, -n);

test('totaux : chaque discipline dans son unité, séances sans effort exclues de la charge et comptées', () => {
  const x = M.totals([lift(T, 60), lift(T, 40, { prep: true, rpe: '' }), run(T, 10, 3000)]);
  assert.deepStrictEqual(x.by.map(b => [b.k, b.unit, b.volume]), [['strength', 'kg', 60], ['prep', 'kg', 40], ['run', 'km', 10]]);
  assert.strictEqual(x.load, 60 * 7 + 50 * 5); assert.deepStrictEqual([x.n, x.rated, x.timed], [3, 2, 3]);
});
test('séance sans durée : pas de charge inventée', () => { const x = M.totals([lift(T, 60, { minutes: '' })]); assert.deepStrictEqual([x.load, x.rated, x.timed], [0, 0, 0]); });
test('tendance : refusée sans historique, refusée sous 3 séances, calculée sinon', () => {
  const five = [1, 2, 3].map(d => lift(ago(d), 60));
  assert.strictEqual(M.trend(J(five), 7, T).why, 'history');
  assert.strictEqual(M.trend(J([...five, lift(ago(8), 60), lift(ago(40), 60)]), 7, T).why, 'sessions');
  const ok = M.trend(J([...five, ...[8, 9, 10].map(d => lift(ago(d), 60, { minutes: 30 })), lift(ago(20), 60)]), 7, T);
  assert.ok(ok.ok); assert.strictEqual(ok.minutes, 100); assert.strictEqual(ok.load, 100);
  const part = M.trend(J([...five, ...[8, 9, 10].map(d => lift(ago(d), 60, { rpe: d === 8 ? '' : 5 })), lift(ago(20), 60)]), 7, T); assert.strictEqual(part.load, null, 'charge incomplète : pas de comparaison');
});
test('bornes des fenêtres : 7 jours = aujourd’hui et les 6 jours d’avant', () => { assert.deepStrictEqual(M.windowOf(7, T), { from: '2026-12-22', to: T, pFrom: '2026-12-15', pTo: '2026-12-21' }); });
test('performance : 1RM estimé en kg, allure plus basse = mieux, deux séances de chaque côté exigées', () => {
  const it = [lift(ago(1), 100), lift(ago(5), 95), lift(ago(30), 90), lift(ago(35), 88), run(ago(2), 10, 3000), run(ago(4), 10, 3000), run(ago(31), 10, 3200), run(ago(33), 10, 3200)];
  const p = M.performance(J(it), 28, T); assert.strictEqual(p.length, 2);
  assert.deepStrictEqual([p[0].value, p[0].was, p[0].better], [100, 90, 1]); assert.deepStrictEqual([p[1].value, p[1].was, p[1].better, p[1].unit], [300, 320, 1, '/km']);
  assert.strictEqual(M.performance(J(it.slice(1)), 28, T).filter(x => x.k === 'strength').length, 0);
});
test('allures : on ne compare que des sorties du même type', () => { const p = M.performance(J([run(ago(1), 5, 1500), run(ago(2), 5, 1500), run(ago(30), 5, 1200, { kind: 3 }), run(ago(31), 5, 1200, { kind: 3 })]), 28, T); assert.strictEqual(p.length, 0); });
test('charge habituelle : 4 semaines couvertes et au moins 3 notées', () => {
  const past = [1, 2, 3, 4].map(k => lift(ago(7 * k), 60)); assert.strictEqual(M.weekLoad(J([...past, lift(T, 60)]), T).usual, 420);
  assert.strictEqual(M.weekLoad(J([...past.slice(0, 3), lift(T, 60)]), T).usual, null);
});
test('récupération : moyenne sur les jours saisis seulement', () => { const r = M.recovery(J([], { days: { [T]: { 7: 480, 9: 4 }, [ago(1)]: { 7: 420 }, [ago(9)]: { 7: 60 } } }), 7, T); assert.deepStrictEqual([r.sleep.avg, r.sleep.n, r.energy.n, r.protein.avg], [450, 2, 1, null]); });
test('objectifs : nettoyés, comparés à la semaine et aux 4 précédentes', () => {
  assert.deepStrictEqual(M.cleanGoals({ sessions: '3', minutes: -1, runKm: 9999, x: 1, lifts: [{ i: 0, kg: 100 }, { i: 'a', kg: 1 }] }), { sessions: 3, lifts: [{ i: 0, kg: 100 }] });
  const z = J([lift(T, 100), lift(ago(7), 60), lift(ago(6), 60)], { profile: { name: '', goals: { sessions: 2, lifts: [{ i: 0, kg: 100 }] } } }), g = M.goalRows(z, T);
  assert.deepStrictEqual([g[0].now, g[0].done, g[0].past], [1, false, [null, null, null, true]]); assert.deepStrictEqual([g[1].now, g[1].done], [100, true]);
});
test('synthèse : semaine vide, puis faits réels', () => {
  assert.strictEqual(M.synthesis(J([]), T)[0].t, 'empty');
  const f = M.synthesis(J([lift(T, 60, { rpe: '' })]), T).map(x => x.t); assert.deepStrictEqual(f, ['week', 'norpe']);
});
test('durée : jamais « 1 h 60 »', () => { assert.strictEqual(C.dur(119.7), '2 h 00'); assert.strictEqual(C.dur(59.6), '1 h 00'); assert.ok(Number.isNaN(C.parseClock('1:75'))); assert.strictEqual(C.parseClock('90:00'), 5400); });
