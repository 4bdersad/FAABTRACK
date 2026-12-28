/* FAABTRACK : indicateurs du Bilan. Fonctions pures, sans DOM (tests/metrics.test.js). Définitions : docs/INDICATEURS.md.
   Principes : uniquement les données saisies ; chaque discipline garde son unité (kg, km, m ne sont jamais additionnés) ;
   une valeur dit toujours sur combien de séances elle porte ; pas assez de données → null, jamais une estimation. */
(function (root) {
'use strict';
const C = root.Core || (typeof require !== 'undefined' ? require('./core.js') : null);
const DISC = ['strength', 'prep', 'run', 'swim'];
const MIN_SESSIONS = 3, MIN_EFFORTS = 2, MIN_WEEKS = 3;
/* Préparation physique : une séance de musculation marquée « prep », pour rester lisible par l’ancienne version. */
const disc = a => (a.s === 0 ? (a.prep ? 'prep' : 'strength') : a.s === 1 ? 'run' : 'swim');
const unitOf = k => ({ strength: 'kg', prep: 'kg', run: 'km', swim: 'm' })[k];
const hasTime = a => C.duration(a) > 0;
const hasLoad = a => a.rpe !== '' && a.rpe != null && hasTime(a);
const between = (db, from, to) => db.items.filter(a => a.day >= from && a.day <= to);
const mean = l => (l.length ? C.sum(l) / l.length : null);

/* Total d’un groupe de séances. timed / rated : nombre de séances réellement comptées dans la durée et la charge. */
function totals(items) {
  const one = l => ({ n: l.length, minutes: C.sum(l, a => C.duration(a) || 0), timed: l.filter(hasTime).length, load: C.sum(l.filter(hasLoad), C.load), rated: l.filter(hasLoad).length });
  return { ...one(items), by: DISC.map(k => { const l = items.filter(a => disc(a) === k); return { k, unit: unitOf(k), volume: C.sum(l, C.volume), ...one(l) }; }).filter(x => x.n) };
}
/* Fenêtre de n jours finissant aujourd’hui, et la fenêtre de même longueur juste avant. */
const windowOf = (days, today) => ({ from: C.addDays(today, 1 - days), to: today, pFrom: C.addDays(today, 1 - 2 * days), pTo: C.addDays(today, -days) });
const firstDay = db => db.items.reduce((m, a) => (!m || a.day < m ? a.day : m), '');

/* Tendance : comparée seulement si l’historique couvre la fenêtre précédente et s’il y a assez de séances des deux côtés. */
function trend(db, days, today) {
  const w = windowOf(days, today), cur = totals(between(db, w.from, w.to)), prev = totals(between(db, w.pFrom, w.pTo)), first = firstDay(db);
  const why = !first || first > w.pFrom ? 'history' : cur.n < MIN_SESSIONS || prev.n < MIN_SESSIONS ? 'sessions' : '';
  const pct = (a, b) => (b > 0 ? (a - b) / b * 100 : null), full = x => x.n > 0 && x.rated === x.n, timed = x => x.n > 0 && x.timed === x.n;
  return { ...w, days, cur, prev, ok: !why, why, need: MIN_SESSIONS,
    minutes: !why && timed(cur) && timed(prev) ? pct(cur.minutes, prev.minutes) : null,
    load: !why && full(cur) && full(prev) ? pct(cur.load, prev.load) : null };
}

/* Performance, dans l’unité de chaque discipline.
   Force : meilleur 1RM estimé (Epley) des exercices les plus pratiqués. Course et natation : allure du type de sortie / de la nage le plus pratiqué. */
function performance(db, days, today, max = 3) {
  const w = windowOf(days, today), inCur = d => d >= w.from && d <= w.to, inPrev = d => d >= w.pFrom && d <= w.pTo, out = [];
  const used = new Map();
  for (const a of between(db, w.from, w.to)) if (!a.s) for (const i of new Set(a.blocks.map(b => b.i))) used.set(i, (used.get(i) || 0) + 1);
  for (const [i] of [...used.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])) {
    if (out.length >= max) break;
    const h = C.exerciseHistory(db, i).filter(x => x.e1rm > 0), cur = h.filter(x => inCur(x.day)), prev = h.filter(x => inPrev(x.day));
    if (cur.length < MIN_EFFORTS || prev.length < MIN_EFFORTS) continue;
    const best = Math.max(...cur.map(x => x.e1rm)), was = Math.max(...prev.map(x => x.e1rm));
    out.push({ k: 'strength', i, unit: 'kg', value: best, was, diff: best - was, better: Math.sign(C.round(best - was)), n: cur.length, nPrev: prev.length });
  }
  const paceOf = (list, per) => { const d = C.sum(list, x => x.m), s = C.sum(list, x => x.sec); return d ? s / d * per : 0; };
  const pace = (k, efforts, per) => {
    const groups = new Map(); for (const e of efforts) if (e.m > 0 && e.sec > 0) { const g = groups.get(e.g) || { cur: [], prev: [] }; if (inCur(e.day)) g.cur.push(e); else if (inPrev(e.day)) g.prev.push(e); groups.set(e.g, g); }
    const days_ = l => new Set(l.map(e => e.id)).size, ok = [...groups.entries()].filter(([, g]) => days_(g.cur) >= MIN_EFFORTS && days_(g.prev) >= MIN_EFFORTS).sort((a, b) => days_(b[1].cur) - days_(a[1].cur))[0];
    if (!ok) return; const [g, l] = ok, value = paceOf(l.cur, per), was = paceOf(l.prev, per);
    out.push({ k, kind: g, unit: per === 1000 ? '/km' : '/100 m', value, was, diff: value - was, better: Math.sign(Math.round(was) - Math.round(value)), n: days_(l.cur), nPrev: days_(l.prev) });
  };
  pace('run', db.items.filter(a => a.s === 1).map(a => ({ id: a.id, day: a.day, g: a.kind, m: C.volume(a) * 1000, sec: C.moving(a) })), 1000);
  pace('swim', db.items.filter(a => a.s === 2).flatMap(a => a.blocks.map(b => ({ id: a.id, day: a.day, g: b.stroke, m: (+b.n || 0) * (+b.m || 0), sec: C.blockMoving(b) }))), 100);
  return out;
}

/* Charge de la semaine et moyenne des 4 semaines précédentes. Simple repère : ni zone idéale, ni risque de blessure. */
function weekLoad(db, today) {
  const ws = C.weekStart(today), weeks = [4, 3, 2, 1, 0].map(k => { const w = C.addDays(ws, -7 * k); return { w, ...totals(between(db, w, C.addDays(w, 6))) }; });
  const now = weeks[4], past = weeks.slice(0, 4), first = firstDay(db), seen = past.filter(x => first && first <= x.w), rated = seen.filter(x => x.rated > 0);
  return { weeks, now, usual: seen.length === 4 && rated.length >= MIN_WEEKS ? C.sum(seen, x => x.load) / 4 : null, day: Math.round((C.parseDay(today) - C.parseDay(ws)) / 864e5) + 1 };
}
/* Charge par semaine et par discipline. */
function loadHistory(db, n, today) {
  const ws = C.weekStart(today);
  return Array.from({ length: n }, (_, j) => { const w = C.addDays(ws, -7 * (n - 1 - j)), t = totals(between(db, w, C.addDays(w, 6))); return { w, load: t.load, n: t.n, rated: t.rated, by: Object.fromEntries(t.by.map(x => [x.k, x.load])) }; });
}
/* Récupération : moyennes sur les jours réellement saisis. */
function recovery(db, days, today) {
  const from = C.addDays(today, 1 - days), D = Object.entries(db.days).filter(([d]) => d >= from && d <= today).map(x => x[1]);
  const sleep = D.map(y => y[7]).filter(v => v != null), energy = D.map(y => y[9]).filter(v => v != null), prot = D.map(y => y[6]).filter(Boolean).map(f => f[2]);
  return { days, sleep: { avg: mean(sleep), n: sleep.length }, energy: { avg: mean(energy), n: energy.length }, protein: { avg: mean(prot), n: prot.length } };
}

/* Objectifs hebdomadaires, saisis par la personne. */
const GOAL_KEYS = ['sessions', 'minutes', 'runKm', 'swimM', 'sleepMin', 'protein'];
const GOAL_MAX = { sessions: 30, minutes: 6000, runKm: 500, swimM: 100000, sleepMin: 960, protein: 500 };
function cleanGoals(g) {
  const o = {}, x = g && typeof g === 'object' ? g : {};
  for (const k of GOAL_KEYS) if (Number.isFinite(+x[k]) && +x[k] > 0 && +x[k] <= GOAL_MAX[k]) o[k] = +x[k];
  o.lifts = (Array.isArray(x.lifts) ? x.lifts : []).filter(l => l && Number.isInteger(l.i) && l.i >= 0 && Number.isFinite(+l.kg) && +l.kg > 0 && +l.kg <= 1000).map(l => ({ i: l.i, kg: +l.kg })).slice(0, 5);
  return o;
}
function weekValue(db, k, w) {
  const items = between(db, w, C.addDays(w, 6)), D = Array.from({ length: 7 }, (_, j) => db.days[C.addDays(w, j)] || {});
  if (k === 'sessions') return items.length;
  if (k === 'minutes') return C.sum(items, a => C.duration(a) || 0);
  if (k === 'runKm') return C.sum(items.filter(a => a.s === 1), C.volume);
  if (k === 'swimM') return C.sum(items.filter(a => a.s === 2), C.volume);
  if (k === 'sleepMin') return mean(D.map(y => y[7]).filter(v => v != null));
  return mean(D.map(y => y[6]).filter(Boolean).map(f => f[2]));
}
/* past : pour chacune des 4 semaines complètes précédentes, atteint (true), manqué (false) ou sans donnée (null). */
function goalRows(db, today) {
  const g = cleanGoals(db.profile && db.profile.goals), ws = C.weekStart(today), first = firstDay(db);
  const rows = GOAL_KEYS.filter(k => g[k]).map(k => {
    const now = weekValue(db, k, ws);
    return { k, goal: g[k], now, done: now != null && now >= g[k], past: [4, 3, 2, 1].map(j => { const w = C.addDays(ws, -7 * j); if (!first || first > C.addDays(w, 6)) return null; const v = weekValue(db, k, w); return v == null ? null : v >= g[k]; }) };
  });
  const lifts = g.lifts.map(l => { const h = C.exerciseHistory(db, l.i), best = h.length ? Math.max(...h.map(x => x.heaviest)) : null; return { k: 'lift', i: l.i, goal: l.kg, now: best, done: best != null && best >= l.kg, past: [] }; });
  return [...rows, ...lifts];
}

/* Synthèse de la semaine : des faits calculés par des règles fixes, sans IA. La mise en phrases est faite par l’écran. */
function synthesis(db, today) {
  const L = weekLoad(db, today), now = L.now, prev = L.weeks[3], rec = recovery(db, 7, today), f = [], goals = goalRows(db, today);
  if (!now.n) f.push({ t: 'empty', last: db.items.length ? db.items.reduce((m, a) => (a.day > m ? a.day : m), '') : '' });
  else {
    f.push({ t: 'week', n: now.n, minutes: now.minutes, timed: now.timed, by: now.by });
    if (L.day === 7 && prev.n) f.push({ t: 'before', n: now.n - prev.n, prev: prev.n });
    if (now.rated && L.usual != null) f.push({ t: 'load', load: now.load, usual: L.usual, day: L.day });
    if (now.rated < now.n) f.push({ t: 'norpe', n: now.n - now.rated });
  }
  const p = performance(db, 28, today).filter(x => x.better > 0).slice(0, 2); if (p.length) f.push({ t: 'progress', list: p });
  if (rec.sleep.n >= 3) f.push({ t: 'sleep', avg: rec.sleep.avg, n: rec.sleep.n });
  if (goals.length) f.push({ t: 'goals', done: goals.filter(x => x.done).length, total: goals.length });
  return f;
}
const Metrics = { DISC, MIN_SESSIONS, MIN_EFFORTS, GOAL_KEYS, GOAL_MAX, disc, unitOf, hasLoad, hasTime, totals, windowOf, trend, performance, weekLoad, loadHistory, recovery, cleanGoals, weekValue, goalRows, synthesis, firstDay };
root.Metrics = Metrics;
if (typeof module !== 'undefined') module.exports = Metrics;
})(typeof window !== 'undefined' ? window : globalThis);
