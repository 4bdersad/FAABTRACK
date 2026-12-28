// Tests unitaires des calculs FAABTRACK (Node ≥ 18) : node --test tests/
const test = require('node:test'), assert = require('node:assert');
globalThis.window = globalThis;
require('../src/catalog.js');
const C = require('../src/core.js');
const BASE = globalThis.STINT_BASE;
const set = (kg, reps, extra = {}) => ({ kg, reps, rir: '', kind: 0, per: [], sec: 0, ...extra });

test('catalogue : 897 fiches, ordre figé', () => {
  assert.strictEqual(BASE.length, 897);
  assert.strictEqual(BASE[0][0], 'Barbell Bench Press - Medium Grip');
  assert.strictEqual(BASE[896][0], 'Zottman Preacher Curl');
});
test('7 reps à 60 kg + 1 à 55 kg = 475 kg ; + 8 × 60 = 955 kg', () => {
  const s1 = set(60, 8, { per: [60, 60, 60, 60, 60, 60, 60, 55] });
  const a = { s: 0, minutes: 50, rpe: 6, blocks: [{ i: 0, sets: [s1] }] };
  assert.strictEqual(C.volume(a), 475);
  assert.ok(C.isVariable(s1));
  a.blocks[0].sets.push(set(60, 8));
  assert.strictEqual(C.volume(a), 955);
  assert.strictEqual(C.totalReps(a), 16);
  assert.strictEqual(C.load(a), 300);
});
test('course 12 km en 66 min = 5:30 /km', () => {
  const a = { s: 1, minutes: '', blocks: [{ n: 1, m: 12000, sec: 3960, rest: 0, stroke: 0 }] };
  assert.strictEqual(C.volume(a), 12);
  assert.strictEqual(C.pace(C.paceSec(a)), '5:30');
  assert.strictEqual(C.duration(a), 66);
});
test('natation 8 × 100 m en 110 s, 7 pauses de 20 s : 800 m, 14:40 actives, 17:00 total, 1:50 /100 m', () => {
  const a = { s: 2, minutes: '', pool: 25, kind: 0, blocks: [{ n: 8, m: 100, sec: 110, rest: 20, stroke: 0 }] };
  assert.strictEqual(C.volume(a), 800);
  assert.strictEqual(C.clock(C.moving(a)), '14:40');
  assert.strictEqual(C.rested(a), 140);
  assert.strictEqual(C.duration(a), 17);
  assert.strictEqual(C.pace(C.paceSec(a)), '1:50');
});
test('chronos individuels : temps actif = somme des chronos', () => {
  const a = { s: 2, minutes: '', blocks: [{ n: 4, m: 100, sec: 0, rest: 15, stroke: 0, times: [100, 102, 104, 98] }] };
  assert.strictEqual(C.moving(a), 404);
  assert.strictEqual(C.duration(a), (404 + 45) / 60);
});
test('saisie à virgule et chronos', () => {
  assert.strictEqual(C.parseNum('62,5'), 62.5);
  assert.strictEqual(C.parseNum(''), '');
  assert.ok(Number.isNaN(C.parseNum('abc')));
  assert.strictEqual(C.parseClock('1:50'), 110);
  assert.strictEqual(C.parseClock('1:06:00'), 3960);
  assert.strictEqual(C.parseClock('95'), 95);
});
test('Epley : 100 kg × 5 ≈ 116,7 kg ; 1 rep = charge', () => {
  assert.strictEqual(Math.round(C.epley(100, 5) * 10) / 10, 116.7);
  assert.strictEqual(C.epley(120, 1), 120);
});
test('historique d’exercice : échauffements exclus des records', () => {
  const db = C.empty();
  db.items.push({ id: 'a', s: 0, day: '2026-12-01', minutes: 40, rpe: 7, kind: 0, pool: 25, gain: '', hr: '', note: '', name: '', blocks: [{ i: 5, sets: [set(100, 5, { kind: 1 }), set(80, 8)] }] });
  const h = C.exerciseHistory(db, 5);
  assert.strictEqual(h.length, 1);
  assert.strictEqual(h[0].heaviest, 80);
  assert.strictEqual(h[0].volume, 1140);
});
test('validation : sauvegarde V2 acceptée, données corrompues refusées', () => {
  const z = C.empty(); delete z.profile;
  z.items.push({ id: 'x', s: 1, day: '2026-12-02', minutes: '', rpe: 5, kind: 0, pool: 25, gain: '', hr: '', note: '', name: '', blocks: [{ n: 1, m: 12000, sec: 3960, rest: 0, stroke: 0 }] });
  assert.ok(C.valid(z, BASE.length));
  const bad = C.copy(z); bad.items[0].blocks[0].m = -1;
  assert.ok(!C.valid(bad, BASE.length));
  const bad2 = C.copy(z); bad2.items.push({ ...z.items[0], s: 0, blocks: [{ i: 9999, sets: [] }] });
  assert.ok(!C.valid(bad2, BASE.length));
});
test('import Hevy : doublons ignorés, groupes inconnus → other', () => {
  const db = C.empty(), file = { format: 'stint-hevy-1', rows: [{ id: 'h1', name: 'Sample Lift', muscle: 'chest', equipment: 'barbell' }, { id: 'h2', name: 'Odd', muscle: 'wings', equipment: 'rocket' }] };
  db.extra.push(...C.hevyRows(db, file));
  assert.strictEqual(db.extra.length, 2);
  assert.deepStrictEqual(db.extra[1].slice(1, 4), [['other'], [], 'other']);
  assert.strictEqual(C.hevyRows(db, file).length, 0);
});
test('hebdomadaire : unités séparées (kg, km, m jamais additionnés)', () => {
  const db = C.empty(), d = C.iso(0);
  db.items.push({ id: 'r', s: 1, day: d, minutes: '', rpe: 5, kind: 0, pool: 25, gain: '', hr: '', note: '', name: '', blocks: [{ n: 1, m: 10000, sec: 3000, rest: 0, stroke: 0 }] });
  db.items.push({ id: 'w', s: 2, day: d, minutes: '', rpe: 5, kind: 0, pool: 25, gain: '', hr: '', note: '', name: '', blocks: [{ n: 8, m: 100, sec: 110, rest: 20, stroke: 0 }] });
  assert.strictEqual(C.weekly(db, 1, 'run')[0].v, 10);
  assert.strictEqual(C.weekly(db, 1, 'swim')[0].v, 800);
  assert.strictEqual(C.weekly(db, 1, 'volume')[0].v, 0);
});

test('import Hevy CSV : séances, séries, course en mètres corrigée, réimport sans doublon', () => {
  const csv = '"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"\n' +
    '"Push 💪","3 Nov 2026, 18:00","3 Nov 2026, 19:05","","Chest Press (Machine)",,"",0,"warmup",20,12,,,\n' +
    '"Push 💪","3 Nov 2026, 18:00","3 Nov 2026, 19:05","","Chest Press (Machine)",,"",1,"normal",60,8,,,8\n' +
    '"Push 💪","3 Nov 2026, 18:00","3 Nov 2026, 19:05","","Lateral Raise (Machine)",,"note, avec virgule",0,"normal",35,12,,,\n' +
    '"Push 💪","3 Nov 2026, 18:00","3 Nov 2026, 19:05","","Pull Up",,"",0,"failure",,10,,,\n' +
    '"Footing","4 Nov 2026, 07:30","4 Nov 2026, 07:55","","Running",,"",0,"normal",,,5000,1500,\n';
  const db = C.empty(), r = C.hevyCSV(db, csv, BASE.length);
  assert.equal(r.items.length, 2);
  const a = r.items.find(x => x.s === 0);
  assert.equal(a.day, '2026-11-03'); assert.equal(a.minutes, 65); assert.equal(a.name, 'Push');
  assert.equal(a.blocks.length, 3); assert.equal(a.blocks[0].i, 431); assert.equal(a.blocks[0].sets[0].kind, 1); assert.equal(a.blocks[0].sets[1].rir, 2);
  assert.equal(a.blocks[1].i, BASE.length); assert.equal(a.blocks[1].note, 'note, avec virgule'); assert.equal(a.blocks[2].sets[0].kg, 0); assert.equal(a.blocks[2].sets[0].kind, 3);
  assert.equal(C.volume(a), 20 * 12 + 60 * 8 + 35 * 12);
  const run = r.items.find(x => x.s === 1);
  assert.equal(C.volume(run), 5); assert.equal(C.pace(C.paceSec(run)), '5:00'); assert.deepEqual(r.fixes[0], { day: '2026-11-04', from: 5000, to: 5 });
  assert.deepEqual(r.created, ['Lateral Raise (Machine)']);
  db.items.push(...r.items); db.extra.push(...r.extra);
  assert.ok(C.valid(db, BASE.length));
  const again = C.hevyCSV(db, csv, BASE.length);
  assert.equal(again.items.length, 0); assert.equal(again.skipped, 2); assert.equal(again.extra.length, 0);
  assert.throws(() => C.hevyCSV(db, 'a,b\n1,2', BASE.length));
});

test('marche inclinée : distance, dénivelé, calories, hors tonnage', () => {
  assert.strictEqual(BASE[C.WALK][0], 'Walking, Treadmill');
  const x = { ...C.newWalk(), sec: 1800, kmh: 5, inc: 12 };
  assert.ok(Math.abs(C.walkKm(x) - 2.5) < 1e-9);
  assert.ok(Math.abs(C.walkUp(x) - 297.9) < .1);
  /* 83,33 m/min : VO2 = 8,333 + 18 + 3,5 = 29,83 ml/kg/min ; × 70 kg × 5 kcal/L × 30 min */
  assert.ok(Math.abs(C.walkKcal(x, 70) - 313.25) < .1);
  assert.strictEqual(C.walkKcal({ ...x, kmh: 9 }, 70), 0); assert.strictEqual(C.walkKcal(x, 0), 0);
  assert.strictEqual(C.setKg({ ...x, kg: 10 }), 0);
  const db = C.empty(), a = C.newDraft(0); a.blocks = [{ i: C.WALK, note: '', sets: [x] }]; db.items.push(a);
  assert.ok(C.valid(db, 897)); assert.deepStrictEqual(C.muscleSets(db, BASE, '0000'), []);
  x.inc = -1; assert.ok(!C.valid(db, 897));
});
test('historique par semaine : regroupement lundi-dimanche, semaines vides réunies, semaine en cours présente', () => {
  const now = C.weekStart(C.iso(0)), it = (id, day) => ({ id, day, s: 0, minutes: 30, blocks: [] });
  assert.deepStrictEqual(C.weekHistory({ items: [] }), []);
  const h = C.weekHistory({ items: [it('a', C.addDays(now, -28)), it('b', C.addDays(now, -22)), it('c', C.addDays(now, -7)), it('d', C.addDays(now, -1))] });
  assert.deepStrictEqual(h.map(r => (r.gap ? 'gap' + r.gap : r.w + ':' + r.items.map(a => a.id).join(''))), [now + ':', C.addDays(now, -7) + ':dc', 'gap2', C.addDays(now, -28) + ':ba']);
});
