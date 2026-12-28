// Fusion de journaux : node --test tests/
const test = require('node:test'), assert = require('node:assert');
globalThis.window = globalThis;
require('../src/catalog.js');
const C = require('../src/core.js'), M = require('../src/merge.js');
const N = globalThis.STINT_BASE.length;
const item = (id, o = {}) => ({ ...C.newDraft(0), id, day: '2026-12-01', name: id, minutes: 50, rpe: 7, blocks: [{ i: 0, note: '', sets: [{ ...C.newSet(), kg: 60 }] }], ...o });
const J = (o = {}) => ({ ...C.empty(), ...o });
const ids = z => z.items.map(a => a.id).sort().join();
const go = (b, l, r, o) => { const [lb, ll, lr] = [b, l, r].map(x => JSON.stringify(x)); const m = M.merge(b, l, r, N, o); assert.deepStrictEqual([b, l, r].map(x => JSON.stringify(x)), [lb, ll, lr], 'entrées non modifiées'); assert.ok(C.valid(m.db, N), 'résultat valide'); return m; };

test('deux téléphones ajoutent chacun une séance : les deux restent', () => {
  const b = J({ items: [item('a')] }), m = go(b, J({ items: [item('a'), item('b')] }), J({ items: [item('a'), item('c')] }));
  assert.strictEqual(ids(m.db), 'a,b,c'); assert.strictEqual(m.conflicts.length, 0); assert.ok(m.changedLocal && m.changedRemote);
});
test('sans base (première connexion) : union, rien n’est supprimé', () => {
  assert.strictEqual(ids(go(null, J({ items: [item('b')] }), J({ items: [item('a')] })).db), 'a,b');
  assert.strictEqual(ids(go(null, J(), J({ items: [item('a')] })).db), 'a');
});
test('suppression d’un côté, séance inchangée de l’autre : supprimée', () => {
  const b = J({ items: [item('a'), item('b')] });
  assert.strictEqual(ids(go(b, J({ items: [item('a')] }), b).db), 'a'); assert.strictEqual(ids(go(b, b, J({ items: [item('b')] })).db), 'b');
});
test('suppression d’un côté, modification de l’autre : la modification est gardée', () => {
  const b = J({ items: [item('a')] }), m = go(b, J(), J({ items: [item('a', { minutes: 70 })] })); assert.strictEqual(m.db.items[0].minutes, 70);
});
test('import (keep) : une absence dans l’ancienne version ne supprime jamais', () => {
  const b = J({ items: [item('a')], days: { '2026-12-01': { 7: 400 } } });
  const m = go(b, b, J(), { keep: true }); assert.strictEqual(ids(m.db), 'a'); assert.strictEqual(m.db.days['2026-12-01'][7], 400);
  assert.strictEqual(go(b, J(), b, { keep: true }).db.items.length, 0, 'supprimé dans la V4 : ne revient pas');
});
test('même séance modifiée des deux côtés : la plus récente gagne, l’autre est signalée', () => {
  const b = J({ items: [item('a')] }), L = J({ items: [item('a', { minutes: 60, mt: 10 })] }), R = J({ items: [item('a', { minutes: 80, mt: 20 })] });
  const m = go(b, L, R); assert.strictEqual(m.db.items[0].minutes, 80); assert.strictEqual(m.conflicts[0].other.minutes, 60);
  assert.strictEqual(go(b, R, L).db.items[0].minutes, 80, 'même résultat depuis l’autre appareil');
});
test('jour : sommeil d’un côté, énergie de l’autre, les deux gardés', () => {
  const b = J({ days: { '2026-12-01': { 6: [70, 1, 2, 3] } } });
  const m = go(b, J({ days: { '2026-12-01': { 6: [70, 1, 2, 3], 7: 420 } } }), J({ days: { '2026-12-01': { 6: [70, 1, 2, 3], 9: 4 } } }));
  assert.deepStrictEqual(m.db.days['2026-12-01'], { 6: [70, 1, 2, 3], 7: 420, 9: 4 });
});
test('exercices ajoutés dans un ordre différent : chaque séance garde le bon exercice', () => {
  const X = n => [n, ['chest'], [], 'other', []], at = i => [{ i, note: '', sets: [C.newSet()] }];
  const L = J({ extra: [X('Local')], items: [item('l', { blocks: at(N) })], photos: { [N]: 'data:image/png;base64,AA==' }, profile: { name: '', restBy: { [N]: 90, 3: 60 }, goals: { lifts: [{ i: N, kg: 50 }] } } });
  const R = J({ extra: [X('Distant'), X('Commun')], items: [item('r', { blocks: at(N + 1) })] });
  const z = go(null, L, R).db, name = i => z.extra[i - N][0], of = id => name(z.items.find(a => a.id === id).blocks[0].i);
  assert.strictEqual(of('l'), 'Local'); assert.strictEqual(of('r'), 'Commun');
  assert.strictEqual(name(+Object.keys(z.photos)[0]), 'Local'); assert.strictEqual(z.profile.restBy[3], 60); assert.strictEqual(name(z.profile.goals.lifts[0].i), 'Local');
});
test('ordre des clés changé par PostgreSQL : aucun changement détecté', () => {
  const flip = x => (Array.isArray(x) ? x.map(flip) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).reverse().map(([k, v]) => [k, flip(v)])) : x);
  const z = J({ items: [item('a')], days: { '2026-12-01': { 7: 1, 9: 2 } } }), m = go(z, z, flip(z)); assert.ok(!m.changedLocal && !m.changedRemote && !m.conflicts.length);
});
test('pas de renvoi sans fin quand seule la date de modification diffère', () => {
  const A = J({ items: [item('a', { mt: 1 })] }), B = J({ items: [item('a', { mt: 2 })] }), b = J({ items: [item('a')] });
  const x = go(b, A, B), y = go(b, B, A); assert.ok(M.same(x.db, y.db)); assert.ok(!x.changedRemote);
});
test('convergence : après échange, les deux appareils ont le même journal', () => {
  let rnd = 5; const r = n => (rnd = rnd * 48271 % 2147483647) % n;
  for (let k = 0; k < 200; k++) {
    const b = J({ items: ['a', 'b', 'c', 'd'].map(i => item(i)) });
    const mut = (z, w) => { z = C.copy(z); for (let j = 0; j < 3; j++) { const q = r(4), a = z.items[r(z.items.length || 1)]; if (q === 0) z.items.push(item(w + j + k, { mt: r(99) })); else if (q === 1 && a) z.items = z.items.filter(x => x !== a); else if (q === 2 && a) { a.minutes = r(200); a.mt = r(99); } else z.days['2026-12-0' + (1 + r(3))] = { [6 + r(2) * 3]: r(2) ? [1, r(9), 3, 4] : [2, 2, 2, r(9)] }; } Object.values(z.days).forEach(y => { if (y[9]) y[9] = r(5) + 1; }); return z; };
    const L = mut(b, 'l'), R = mut(b, 'r'), server = go(b, L, R).db, back = go(b, R, server).db, again = go(server, server, back);
    /* le premier appareil a envoyé « server » ; le second fusionne puis renvoie ; le premier relit */
    assert.ok(M.same(again.db, back)); for (const a of [...L.items, ...R.items]) if (!b.items.some(x => x.id === a.id)) assert.ok(back.items.some(x => x.id === a.id), 'ajout perdu');
  }
});
test('annuler l’assistant garde ce qui a été saisi depuis', () => {
  const before = J({ items: [item('a'), item('b')] }), after = J({ items: [item('a', { minutes: 99 }), item('ia')] }), now = J({ items: [item('a', { minutes: 99 }), item('ia'), item('moi')] });
  assert.strictEqual(ids(M.revert(before, after, now, N)), 'a,b,moi'); assert.strictEqual(M.revert(before, after, now, N).items.find(a => a.id === 'a').minutes, 50);
});
test('date de modification posée seulement sur ce qui change', () => {
  const p = new Map(), z = J({ items: [item('a'), item('b')] }); M.stamp(p, z, 5); assert.strictEqual(z.items[0].mt, 5);
  z.items[1].minutes = 1; M.stamp(p, z, 9); assert.deepStrictEqual(z.items.map(a => a.mt), [5, 9]);
});
