// Profil fictif pour captures et tests (aucune donnée réelle). Usage navigateur : window.__fixture(Core) → objet db.
window.__fixture = function (C) {
  const db = C.empty(); db.profile.name = 'Alex Martin';
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const S = (kg, reps, kind = 0, rir = '') => ({ kg, reps, rir, kind, per: [], sec: 0 });
  const find = n => window.STINT_BASE.findIndex(x => x[0] === n);
  const bench = find('Barbell Bench Press - Medium Grip'), squat = find('Barbell Squat'), row = find('Bent Over Barbell Row'), lat = find('Side Lateral Raise'), curl = find('Dumbbell Bicep Curl'), press = find('Standing Military Press'), dead = find('Barbell Deadlift'), pull = find('Pullups');
  for (let d = 88; d >= 1; d--) {
    const day = C.iso(-d), w = (88 - d) / 88, dow = C.parseDay(day).getDay();
    if (dow === 1 || dow === 4) {
      const up = dow === 1, b = up ? [[bench, 60 + 12 * w], [row, 50 + 10 * w], [lat, 8 + 2 * Math.round(w * 2)], [curl, 12 + 4 * w]] : [[squat, 80 + 15 * w], [dead, 100 + 20 * w], [press, 35 + 7.5 * w], [pull, 0]];
      db.items.push({ id: 'f' + d, s: 0, day, name: up ? 'Haut du corps' : 'Bas du corps', minutes: 55 + Math.round(rnd() * 20), rpe: 6 + Math.round(rnd() * 3), kind: 0, pool: 25, gain: '', hr: '', note: '',
        blocks: b.map(([i, kg]) => ({ i, note: '', sets: [S(Math.round(kg * .6 / 2.5) * 2.5, 10, 1), S(Math.round(kg / 2.5) * 2.5, 8, 0, 2), S(Math.round(kg / 2.5) * 2.5, 8, 0, 1), S(Math.round(kg / 2.5) * 2.5, 7, 0, 0)] })) });
    }
    if (dow === 2 || dow === 6) {
      const long = dow === 6, km = long ? 12 + Math.round(w * 4) : 7, pace = (long ? 345 : 330) - 15 * w;
      db.items.push({ id: 'r' + d, s: 1, day, name: '', minutes: '', rpe: long ? 6 : 5, kind: long ? 0 : 2, pool: 25, gain: long ? 120 : '', hr: long ? 148 : 141, note: '', blocks: [{ n: 1, m: km * 1000, sec: Math.round(km * pace), rest: 0, stroke: 0 }] });
    }
    if (dow === 3) db.items.push({ id: 's' + d, s: 2, day, name: '', minutes: '', rpe: 6, kind: 3, pool: 25, gain: '', hr: '', note: '', blocks: [{ n: 4, m: 50, sec: 60, rest: 15, stroke: 5 }, { n: 8, m: 100, sec: Math.round(118 - 8 * w), rest: 20, stroke: 0 }, { n: 4, m: 50, sec: 70, rest: 15, stroke: 2 }] });
    if (d < 40 && rnd() > .2) db.days[day] = { 7: 390 + Math.round(rnd() * 100), 6: [72, 260 + Math.round(rnd() * 80), 120 + Math.round(rnd() * 40), 70 + Math.round(rnd() * 20)], 9: 2 + Math.round(rnd() * 3) };
  }
  db.plans.push({ id: 'p1', s: 0, day: C.iso(0), name: 'Haut du corps A', minutes: '', rpe: '', kind: 0, pool: 25, gain: '', hr: '', note: '', blocks: [{ i: bench, note: '', sets: [S(70, 8), S(70, 8)] }, { i: lat, note: '', sets: [S(10, 12), S(10, 12)] }] });
  db.plans.push({ id: 'p2', s: 0, day: C.iso(0), name: 'Bas du corps B', minutes: '', rpe: '', kind: 0, pool: 25, gain: '', hr: '', note: '', blocks: [{ i: squat, note: '', sets: [S(90, 6), S(90, 6), S(90, 6)] }] });
  return db;
};
