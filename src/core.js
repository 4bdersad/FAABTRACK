/* FAABTRACK : données, calculs et traductions. Aucune dépendance au DOM : testable sous Node. */
(function (root) {
'use strict';

/* ---------- Langue ---------- */
const L = { en: false };
const t = (fr, en) => (L.en ? en : fr);

/* ---------- Référentiels (repris de la V2) ---------- */
const GROUPS = { chest: ['Pectoraux', 'Chest'], abdominals: ['Abdominaux', 'Abdominals'], quadriceps: ['Quadriceps', 'Quadriceps'], hamstrings: ['Ischio-jambiers', 'Hamstrings'], glutes: ['Fessiers', 'Glutes'], calves: ['Mollets', 'Calves'], abductors: ['Abducteurs', 'Abductors'], adductors: ['Adducteurs', 'Adductors'], lats: ['Grand dorsal', 'Lats'], 'middle back': ['Milieu du dos', 'Middle back'], 'lower back': ['Lombaires', 'Lower back'], traps: ['Trapèzes', 'Traps'], shoulders: ['Épaules', 'Shoulders'], biceps: ['Biceps', 'Biceps'], triceps: ['Triceps', 'Triceps'], forearms: ['Avant-bras', 'Forearms'], neck: ['Cou', 'Neck'], other: ['Autre', 'Other'] };
const EQUIP = { 'body only': ['Poids du corps', 'Bodyweight'], barbell: ['Barre', 'Barbell'], dumbbell: ['Haltères', 'Dumbbell'], cable: ['Poulie', 'Cable'], machine: ['Machine', 'Machine'], kettlebells: ['Kettlebell', 'Kettlebell'], bands: ['Élastiques', 'Bands'], other: ['Autre', 'Other'], 'medicine ball': ['Ballon lesté', 'Medicine ball'], 'exercise ball': ['Ballon', 'Exercise ball'], 'foam roll': ['Rouleau', 'Foam roll'], 'e-z curl bar': ['Barre EZ', 'EZ bar'] };
const UPPER = ['abdominals', 'biceps', 'chest', 'forearms', 'lats', 'lower back', 'middle back', 'neck', 'shoulders', 'traps', 'triceps'];
const LOWER = ['abductors', 'adductors', 'calves', 'glutes', 'hamstrings', 'quadriceps'];
const ALIASES = [['walking, treadmill', 'marche inclinée tapis de course'], ['bench press', 'développé couché'], ['squat', 'squat'], ['deadlift', 'soulevé de terre'], ['leg press', 'presse à cuisses'], ['pullup', 'traction'], ['pull-up', 'traction'], ['chin-up', 'traction supination'], ['pushup', 'pompe'], ['push-up', 'pompe'], ['lateral raise', 'élévation latérale'], ['row', 'rowing tirage horizontal'], ['pulldown', 'tirage vertical'], ['plank', 'gainage planche'], ['shoulder press', 'développé épaules'], ['military press', 'développé militaire'], ['lunge', 'fente'], ['fly', 'écarté'], ['glute bridge', 'pont fessier'], ['leg extension', 'extension de jambes'], ['leg curl', 'flexion de jambes'], ['curl', 'curl flexion'], ['crunch', 'crunch abdos'], ['calf raise', 'extension mollets'], ['dips', 'dips'], ['hip thrust', 'extension de hanches']];
const group = k => (GROUPS[k] ? GROUPS[k][L.en ? 1 : 0] : k);
const equipment = k => (EQUIP[k] ? EQUIP[k][L.en ? 1 : 0] : k);
const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const alias = name => (ALIASES.find(a => norm(name).includes(a[0])) || [])[1] || '';

const SPORTS = () => [t('Musculation', 'Strength'), t('Course à pied', 'Running'), t('Natation', 'Swimming')];
const SPORT_SHORT = () => [t('Muscu', 'Strength'), t('Course', 'Run'), t('Natation', 'Swim')];
const KINDS = s => s === 1
  ? t(['Sortie longue', 'Sortie courte', 'Footing facile', 'Fractionné', 'Tempo', 'Compétition', 'Trail'], ['Long run', 'Short run', 'Easy run', 'Intervals', 'Tempo', 'Race', 'Trail'])
  : t(['Endurance', 'Technique', 'Sprint', 'Intervalles', 'Eau libre', 'Compétition'], ['Endurance', 'Drills', 'Sprint', 'Intervals', 'Open water', 'Race']);
const STROKES = () => t(['Crawl', 'Dos', 'Brasse', 'Papillon', '4 nages', 'Éducatifs', 'Jambes', 'Libre'], ['Freestyle', 'Backstroke', 'Breaststroke', 'Butterfly', 'Medley', 'Drills', 'Kick', 'Open']);
const SET_TYPES = () => t(['Travail', 'Échauffement', 'Dégressive', 'Échec'], ['Working', 'Warm-up', 'Drop set', 'Failure']);
const SET_MARK = ['', 'É', 'D', 'F'];
const SET_MARK_EN = ['', 'W', 'D', 'F'];
const unit = s => ['kg', 'km', 'm'][s];

/* ---------- Dates ---------- */
const local = x => [x.getFullYear(), String(x.getMonth() + 1).padStart(2, '0'), String(x.getDate()).padStart(2, '0')].join('-');
const dayDate = d => { const x = new Date(); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() + d); return x; };
const iso = d => local(dayDate(d));
const parseDay = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const addDays = (s, n) => { const x = parseDay(s); x.setDate(x.getDate() + n); return local(x); };
const weekStart = s => { const x = parseDay(s); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return local(x); };
const fmtDate = (s, opt) => parseDay(s).toLocaleDateString(L.en ? 'en-GB' : 'fr-FR', opt || { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const shortDate = s => parseDay(s).toLocaleDateString(L.en ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'short' });

/* ---------- Nombres ---------- */
const round = x => Math.round(x * 100) / 100;
const num = (n, d = 2) => Number((+n || 0).toFixed(d)).toLocaleString(L.en ? 'en-US' : 'fr-FR');
const parseNum = s => { if (s === '' || s == null) return ''; const v = Number(String(s).trim().replace(/\s/g, '').replace(',', '.')); return Number.isFinite(v) ? v : NaN; };
const pace = s => { s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const clock = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(r).padStart(2, '0'); };
const parseClock = s => { if (s === '' || s == null) return ''; s = String(s).trim().replace(',', '.'); if (!s.includes(':')) { const v = Number(s); return Number.isFinite(v) && v >= 0 ? v : NaN; } const p = s.split(':').map(Number); if (p.length > 3 || p.some((x, k) => !Number.isFinite(x) || x < 0 || k && x >= 60)) return NaN; return p.reduce((a, x) => a * 60 + x, 0); };
/* Durée courte : « 45 min », « 1 h 05 ». On arrondit d’abord, sinon 119,7 min donnerait « 1 h 60 ». */
const dur = m => { m = Math.round(+m || 0); return m >= 60 ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') : num(m, 0) + ' min'; };
const hm = m => { m = Math.round(m); return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0'); };
const sum = (a, f) => a.reduce((s, x) => s + (f ? f(x) : x), 0);

/* ---------- Calculs (identiques à la V2, plus chronos individuels) ---------- */
const setKg = x => (x.per && x.per.length ? sum(x.per, z => +z || 0) : (+x.kg || 0) * (+x.reps || 0));
const setReps = x => (x.per && x.per.length ? x.per.length : +x.reps || 0);
const sumKg = b => sum(b.sets, setKg);
const blockMoving = b => (b.times && b.times.length ? sum(b.times, z => +z || 0) : (+b.n || 0) * (+b.sec || 0));
const volume = a => sum(a.blocks, b => (a.s ? (+b.n || 0) * (+b.m || 0) : sumKg(b))) / (a.s === 1 ? 1000 : 1);
const moving = a => sum(a.blocks, blockMoving);
const rested = a => sum(a.blocks, b => Math.max(0, (+b.n || 0) - 1) * (+b.rest || 0));
const duration = a => (a.minutes !== '' && a.minutes != null ? +a.minutes : (moving(a) + rested(a)) / 60);
const paceSec = a => { const v = volume(a); return v ? moving(a) / v * (a.s === 2 ? 100 : 1) : 0; };
const load = a => (a.rpe === '' || a.rpe == null ? 0 : duration(a) * a.rpe);
const totalSets = a => (a.s ? 0 : sum(a.blocks, b => b.sets.length));
const totalReps = a => (a.s ? 0 : sum(a.blocks, b => sum(b.sets, setReps)));
const isVariable = x => !!(x.per && x.per.length && new Set(x.per.map(Number)).size > 1);
const heaviest = x => (x.per && x.per.length ? Math.max(...x.per.map(Number)) : +x.kg || 0);
/* Marche inclinée : la fiche « Walking, Treadmill » du catalogue. Une série = une durée à vitesse et inclinaison données (kmh, inc, hr) ; kg = lest porté. */
const WALK = 869;
const newWalk = () => ({ ...newSet(), reps: 0, kmh: '', inc: '', hr: '' });
const setFor = i => (i === WALK ? newWalk() : newSet());
const isWalkSet = x => x.kmh != null || x.inc != null;
const walkKm = x => (+x.kmh || 0) * (+x.sec || 0) / 3600;
/* La pente est la tangente de l’angle ; la distance du tapis est mesurée le long de la bande. */
const walkUp = x => { const g = (+x.inc || 0) / 100; return walkKm(x) * 1000 * g / Math.sqrt(1 + g * g); };
/* Équation de marche de l’ACSM : VO2 = 0,1 v + 1,8 v × pente + 3,5 (v en m/min), 5 kcal par litre d’O2. Valable en marche seulement. */
const walkKcal = (x, weight) => { const v = (+x.kmh || 0) * 1000 / 60; return weight > 0 && v > 0 && x.kmh <= 7 ? (.1 * v + 1.8 * v * (+x.inc || 0) / 100 + 3.5) * (weight + (+x.kg || 0)) / 1000 * 5 * (+x.sec || 0) / 60 : 0; };
function walkSum(sets, weight) {
  const w = sets.filter(isWalkSet), sec = sum(w, x => +x.sec || 0), km = sum(w, walkKm), fast = w.some(x => x.kmh > 7);
  return { n: w.length, sec, km, up: sum(w, walkUp), kcal: fast ? 0 : sum(w, x => walkKcal(x, weight)), kmh: Math.max(0, ...w.map(x => +x.kmh || 0)), inc: Math.max(0, ...w.map(x => +x.inc || 0)) };
}
const bodyWeight = db => { const d = Object.keys(db.days).filter(k => db.days[k][6] && db.days[k][6][0] > 0).sort().pop(); return d ? db.days[d][6][0] : 0; };
/* Epley (1985) : 1RM ≈ charge × (1 + reps / 30). Estimation, séries de travail de 1 à 10 reps à charge unique. */
const epley = (kg, reps) => (reps === 1 ? kg : kg * (1 + reps / 30));

/* ---------- Modèle ---------- */
const KEY = 'faabtrack-4', V2KEY = 'stint-log-v2', LANGKEY = 'faabtrack-4-lang', PREVKEY = 'faabtrack-4-previous',
  V3KEY = 'stint-v3', V3LANGKEY = 'stint-v3-lang';
const empty = () => ({ version: 2, items: [], plans: [], extra: [], days: {}, photos: {}, profile: { name: '' }, cycle: { on: false, periods: [] } });
const copy = x => JSON.parse(JSON.stringify(x));
const uid = () => (root.crypto && root.crypto.randomUUID ? root.crypto.randomUUID() : String(Date.now() + Math.random()));
const newSet = () => ({ kg: 0, reps: 8, rir: '', kind: 0, per: [], sec: 0 });
const rowFor = s => (s === 1 ? { n: 1, m: 1000, sec: 300, rest: 0, stroke: 0 } : { n: 1, m: 100, sec: 110, rest: 0, stroke: 0 });
const newDraft = s => ({ id: uid(), s, day: iso(0), name: '', minutes: '', rpe: '', kind: 0, pool: 25, gain: '', hr: '', note: '', blocks: s ? [rowFor(s)] : [] });

/* Validation reprise de la V2, élargie aux champs facultatifs de la V3 (profil, chronos). */
function valid(z, baseLength) {
  try {
    const n = x => typeof x === 'number' && Number.isFinite(x) && x >= 0, opt = x => x === '' || n(x), int = Number.isInteger,
      dateOk = x => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x) && Number.isFinite(Date.parse(x)),
      set = x => n(x.kg) && n(x.reps) && n(x.sec) && opt(x.rir) && int(x.kind) && Array.isArray(x.per) && x.per.every(n) && [x.kmh, x.inc, x.hr].every(v => v == null || opt(v)),
      check = a => [0, 1, 2].includes(a.s) && dateOk(a.day) && typeof a.id === 'string' && opt(a.minutes) && opt(a.rpe) && opt(a.gain) && opt(a.hr) && int(a.kind) && [25, 50].includes(a.pool) && Array.isArray(a.blocks) &&
        (a.pics == null || Array.isArray(a.pics) && a.pics.every(x => typeof x === 'string')) &&
        a.blocks.every(b => (a.s ? [b.n, b.m, b.rest, b.sec, b.stroke].every(n) && (b.times == null || Array.isArray(b.times) && b.times.every(n)) : int(b.i) && b.i >= 0 && b.i < baseLength + z.extra.length && Array.isArray(b.sets) && b.sets.every(set)));
    return z && z.version === 2 && Array.isArray(z.items) && Array.isArray(z.plans) && Array.isArray(z.extra) && z.days && typeof z.days === 'object' && z.photos && typeof z.photos === 'object' &&
      z.extra.every(x => Array.isArray(x) && typeof x[0] === 'string' && Array.isArray(x[1]) && x[1].every(m => Object.hasOwn(GROUPS, m)) && Array.isArray(x[2]) && Object.hasOwn(EQUIP, x[3]) && Array.isArray(x[4])) &&
      z.items.every(check) && z.plans.every(check) &&
      Object.entries(z.days).every(([d, y]) => dateOk(d) && y && (!y[6] || y[6].length === 4 && y[6].every(n)) && (y[7] == null || n(y[7])) && (y[8] == null || [0, 1, 2, 3].includes(y[8])) && (y[9] == null || n(y[9]))) &&
      (z.cycle == null || typeof z.cycle === 'object' && Array.isArray(z.cycle.periods) && z.cycle.periods.every(c => dateOk(c.start) && (c.end === '' || c.end == null || dateOk(c.end)))) &&
      (z.media == null || typeof z.media === 'object' && Object.values(z.media).every(s => typeof s === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(s))) &&
      Object.values(z.photos).every(s => typeof s === 'string' && /^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(s)) &&
      (z.profile == null || typeof z.profile === 'object' && typeof (z.profile.name ?? '') === 'string');
  } catch (e) { return false; }
}
const normalize = z => { z.profile = z.profile || { name: '' }; if (typeof z.profile.name !== 'string') z.profile.name = ''; z.cycle = z.cycle || { on: false, periods: [] }; delete z.media; delete z.sync; return z; };

/* Cycle : uniquement des dates déclarées. Aucune phase ni prévision. */
function cycleInfo(db, today) {
  const ps = ((db.cycle && db.cycle.periods) || []).slice().sort((a, b) => a.start.localeCompare(b.start));
  const diff = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 864e5);
  const lens = ps.slice(1).map((p, k) => diff(ps[k].start, p.start)).filter(x => x > 0);
  const last = ps[ps.length - 1] || null;
  return { periods: ps, last, day: last ? diff(last.start, today) + 1 : null, ongoing: !!(last && !last.end), lengths: lens, avg: lens.length ? lens.reduce((a, b) => a + b, 0) / lens.length : null, durations: ps.filter(p => p.end).map(p => diff(p.start, p.end) + 1) };
}

/* ---------- Requêtes sur le journal ---------- */
const ordered = db => db.items.slice().reverse().sort((a, b) => b.day.localeCompare(a.day));
const kcal = f => (f ? Math.round(4 * f[1] + 4 * f[2] + 9 * f[3]) : 0);

/* Historique par exercice : une entrée par séance (ordre chronologique). */
function exerciseHistory(db, i) {
  return ordered(db).filter(a => !a.s && a.blocks.some(b => b.i === i)).reverse().map(a => {
    const sets = a.blocks.filter(b => b.i === i).flatMap(b => b.sets);
    const work = sets.filter(x => x.kind !== 1 && setReps(x) > 0);
    const heavy = work.length ? Math.max(...work.map(heaviest)) : 0;
    const best = work.reduce((m, x) => (setKg(x) > m.v ? { v: setKg(x), x } : m), { v: -1, x: null });
    const est = work.filter(x => !isVariable(x) && setReps(x) >= 1 && setReps(x) <= 10 && heaviest(x) > 0).map(x => epley(heaviest(x), setReps(x)));
    return { a, sets, day: a.day, heaviest: heavy, volume: sum(sets, setKg), reps: sum(sets, setReps), bestSet: best.x, bestSetKg: Math.max(0, best.v), walk: walkSum(sets, 0), e1rm: est.length ? Math.max(...est) : 0 };
  });
}

/* Dernière performance d’un exercice avant une séance donnée. */
function previousFor(db, i, draft) {
  const last = ordered(db).find(a => a.s === 0 && a.id !== draft.id && a.day <= draft.day && a.blocks.some(y => y.i === i));
  return last ? { a: last, block: last.blocks.find(y => y.i === i) } : null;
}

function recentExercises(db) {
  const seen = new Set(), out = [];
  for (const a of ordered(db)) if (!a.s) for (const b of a.blocks) if (!seen.has(b.i)) { seen.add(b.i); out.push(b.i); }
  return out;
}

/* Records de charge. Une série compte si elle est faite, hors échauffement, avec au moins une répétition et un poids.
   La toute première séance d’un exercice sert de point de départ : elle n’est pas annoncée comme un record. */
const topKg = sets => Math.max(0, ...sets.filter(x => !x.todo && x.kind !== 1 && setReps(x) > 0).map(heaviest));
const setsOf = (a, i) => (a.s ? [] : a.blocks.filter(b => b.i === i).flatMap(b => b.sets));
function sessionRecords(db, a) {
  if (a.s) return [];
  const list = ordered(db), at = list.findIndex(x => x.id === a.id), older = at < 0 ? list.filter(x => x.day <= a.day) : list.slice(at + 1);
  return [...new Set(a.blocks.map(b => b.i))].filter(i => i !== WALK).map(i => ({ i, kg: topKg(setsOf(a, i)), was: Math.max(0, ...older.map(x => topKg(setsOf(x, i)))) })).filter(r => r.was > 0 && r.kg > r.was);
}
/* La série x de la séance en cours bat-elle tout ce qui a été fait avant, séries précédentes de la séance comprises ? */
function setRecord(db, a, i, x) {
  if (a.s || i === WALK) return null;
  const kg = topKg([x]), before = Math.max(0, ...db.items.filter(y => y.id !== a.id && y.day <= a.day).map(y => topKg(setsOf(y, i))));
  return before > 0 && kg > Math.max(before, topKg(setsOf(a, i).filter(y => y !== x))) ? { i, kg, was: before } : null;
}

/* Programme de la semaine : profile.week = { 0…6 : [{ id, p: routine } | { id, s: sport, k: type }], since, skip }, lundi = 0. Il se répète chaque semaine.
   Rien n’est coché à la main : une séance prévue est faite quand le journal contient la séance correspondante, même un autre jour de la semaine. */
function weekProgram(db, ws, today) {
  const W = (db.profile && db.profile.week) || {}, items = db.items.filter(a => a.day >= ws && a.day <= addDays(ws, 6)).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0)), used = new Set(), out = [];
  const plan = id => db.plans.find(p => p.id === id), skip = Array.isArray(W.skip) ? W.skip : [];
  for (let d = 0; d < 7; d++) for (const e of Array.isArray(W[d]) ? W[d] : []) { const p = e && e.p ? plan(e.p) : null; if (e && (p || !e.p && [0, 1, 2].includes(e.s))) out.push({ e, d, day: addDays(ws, d), plan: p, s: p ? p.s : e.s, item: null }); }
  const routine = (x, a) => x.plan && a.s === x.s && (a.from ? a.from === x.e.p : !!x.plan.name && norm(a.name || '') === norm(x.plan.name)), kind = (x, a) => !x.plan && a.s === x.s && (x.e.k == null || !x.s || a.kind === x.e.k);
  const pass = f => out.forEach(x => { if (x.item) return; const a = items.find(y => !used.has(y.id) && f(x, y)); if (a) { x.item = a; used.add(a.id); } });
  pass((x, a) => a.day === x.day && routine(x, a)); pass((x, a) => a.day === x.day && kind(x, a)); pass(routine); pass(kind);
  pass((x, a) => a.day === x.day && a.s === x.s && !(a.from && plan(a.from)));   /* même sport, même jour : faite librement */
  out.forEach(x => { x.state = x.item ? 'done' : skip.includes(ws + '/' + x.e.id) || x.day < today && x.day < (W.since || '') ? 'skip' : x.day < today ? 'late' : x.day === today ? 'today' : 'next'; });
  return out;
}

/* Agrégats hebdomadaires pour le profil. */
function weekly(db, weeks, metric) {
  const end = weekStart(iso(0)), starts = [];
  for (let k = weeks - 1; k >= 0; k--) starts.push(addDays(end, -7 * k));
  return starts.map(w => {
    const items = db.items.filter(a => weekStart(a.day) === w);
    const v = metric === 'duration' ? sum(items, a => duration(a)) / 60
      : metric === 'volume' ? sum(items.filter(a => !a.s), volume)
      : metric === 'reps' ? sum(items, totalReps)
      : metric === 'run' ? sum(items.filter(a => a.s === 1), volume)
      : metric === 'swim' ? sum(items.filter(a => a.s === 2), volume)
      : 0;
    return { w, v };
  });
}

/* Historique par semaine, de la plus récente à la première séance. Les semaines vides qui se suivent sont regroupées ({ gap }) ;
   la semaine en cours est toujours présente, même vide. */
function weekHistory(db) {
  if (!db.items.length) return [];
  const by = new Map(), now = weekStart(iso(0)), out = [];
  for (const a of ordered(db)) { const w = weekStart(a.day); by.has(w) ? by.get(w).push(a) : by.set(w, [a]); }
  const keys = [...by.keys()].sort(), first = keys[0];
  let w = keys[keys.length - 1] > now ? keys[keys.length - 1] : now;
  for (; w >= first; w = addDays(w, -7)) {
    const items = by.get(w), prev = out[out.length - 1];
    if (items || w === now) out.push({ w, items: items || [] });
    else if (prev && prev.gap) prev.gap++;
    else out.push({ gap: 1 });
  }
  return out;
}

/* Séries de travail par muscle principal (V2 : premier muscle principal, hors échauffement). */
function muscleSets(db, cat, fromDay) {
  const m = new Map();
  for (const a of db.items) if (!a.s && a.day >= fromDay) for (const b of a.blocks) {
    const sets = b.sets.filter(x => x.kind !== 1 && !isWalkSet(x)); if (!sets.length) continue; const k = (cat[b.i] || [0, ['other']])[1][0] || 'other', r = m.get(k) || [0, 0, 0];
    r[0] += sets.length; r[1] += sum(sets, setReps); r[2] += sum(sets, setKg); m.set(k, r);
  }
  return [...m.entries()].sort((a, b) => b[1][0] - a[1][0]);
}

/* Table journalière croisée : sommeil, apports, énergie, charge. */
function dailyRows(db) {
  const dates = [...new Set([...Object.keys(db.days), ...db.items.map(a => a.day)])].sort().reverse();
  return dates.map(d => {
    const y = db.days[d] || {}, ls = db.items.filter(x => x.day === d);
    return { d, sleep: y[7] ?? null, food: y[6] || null, kcal: y[6] ? kcal(y[6]) : null, energy: y[9] ?? null, load: ls.length ? sum(ls, load) : null, sessions: ls.length, minutes: sum(ls, duration) };
  });
}

/* Comparaison descriptive (pas de causalité) : charge les jours suivant une nuit courte vs longue. */
function sleepLoadContrast(db, threshold = 420) {
  const rows = dailyRows(db).filter(r => r.sleep != null && r.load != null);
  const lo = rows.filter(r => r.sleep < threshold), hi = rows.filter(r => r.sleep >= threshold);
  const avg = a => (a.length ? sum(a, r => r.load) / a.length : null);
  return { n: rows.length, lo: { n: lo.length, avg: avg(lo) }, hi: { n: hi.length, avg: avg(hi) } };
}

/* Complétude des données pour le futur moteur prédictif (aucune prédiction). */
function readiness(db, days = 28) {
  const from = iso(-(days - 1)); let sleep = 0, food = 0, energy = 0;
  for (let k = 0; k < days; k++) { const d = addDays(from, k), y = db.days[d] || {}; if (y[7] != null) sleep++; if (y[6]) food++; if (y[9] != null) energy++; }
  const its = db.items.filter(a => a.day >= from);
  return { days, sleep, food, energy, sessions: its.length, withRpe: its.filter(a => a.rpe !== '').length };
}

function datasetCSV(db) {
  const head = 'date,sleep_min,weight_kg,carbs_g,protein_g,fat_g,kcal,energy_1_5,sessions,minutes,load_au,strength_kg,run_km,swim_m';
  const rows = dailyRows(db).slice().reverse().map(r => {
    const its = db.items.filter(a => a.day === r.d), f = r.food || ['', '', '', ''];
    return [r.d, r.sleep ?? '', f[0], f[1], f[2], f[3], r.kcal ?? '', r.energy ?? '', r.sessions, round(r.minutes), round(sum(its, load)), round(sum(its.filter(a => a.s === 0), volume)), round(sum(its.filter(a => a.s === 1), volume)), round(sum(its.filter(a => a.s === 2), volume))].join(',');
  });
  return [head, ...rows].join('\n');
}

/* Conseil illustratif V2 (aucun score médical). */
function advice(energy, impact) {
  return impact === 3 ? t('Gêne importante signalée. Mets la séance en pause. Si la douleur est intense, nouvelle ou persistante, demande un avis médical.', 'Severe discomfort reported. Pause the workout. Seek medical advice for severe, new or persistent pain.')
    : (energy != null && energy <= 2) || impact === 2 ? t('Énergie basse ou gêne modérée. Tu peux raccourcir la séance, passer à un effort facile ou choisir le repos.', 'Low energy or moderate discomfort. Consider a shorter session, an easy effort or rest.')
    : t('Si tu te sens bien, garde le programme prévu. Réévalue ton ressenti à l’échauffement.', 'If you feel well, keep your plan. Reassess how you feel during the warm-up.');
}

/* Import du catalogue Hevy (format produit par import_hevy.py). */
function hevyRows(db, z) {
  if (!z || z.format !== 'stint-hevy-1' || !Array.isArray(z.rows)) throw Error('format');
  const ids = new Set(db.extra.map(x => x[5])), out = [];
  for (const x of z.rows) {
    if (!x || !x.id || !x.name || ids.has(String(x.id))) continue;
    ids.add(String(x.id));
    out.push([String(x.name), [Object.hasOwn(GROUPS, x.muscle) ? x.muscle : 'other'], [], Object.hasOwn(EQUIP, x.equipment) ? x.equipment : 'other', [], String(x.id)]);
  }
  return out;
}

/* ---------- Import de l’export Hevy « workout_data.csv » ---------- */
function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  text = String(text).replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  const head = (rows.shift() || []).map(h => h.trim());
  return rows.filter(r => r.some(x => x !== '')).map(r => Object.fromEntries(head.map((h, k) => [h, r[k] ?? ''])));
}
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12, janv: 1, févr: 2, fevr: 2, mars: 3, avr: 4, mai: 5, juin: 6, juil: 7, août: 8, aout: 8, sept: 9, déc: 12 };
function hevyTime(s) {
  s = String(s || '').trim();
  let m = s.match(/^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)/);
  if (m) return { day: `${m[1]}-${m[2]}-${m[3]}`, min: +m[4] * 60 + +m[5], key: `${m[1]}${m[2]}${m[3]}${m[4]}${m[5]}` };
  m = s.match(/^(\d{1,2})\s+([A-Za-zéûè]+)\.?\s+(\d{4}),?\s+(\d{1,2}):(\d\d)/);
  if (!m) return null;
  const mo = MONTHS[m[2].toLowerCase()] || MONTHS[m[2].toLowerCase().slice(0, 3)]; if (!mo) return null;
  const day = `${m[3]}-${String(mo).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`;
  return { day, min: +m[4] * 60 + +m[5], key: day.replace(/-/g, '') + String(m[4]).padStart(2, '0') + m[5] };
}
/* Exercices Hevy courants → indice du catalogue STINT (équivalent direct uniquement). */
const HEVY_MAP = {
  'face pull': 276, 'triceps rope pushdown': 849, 'triceps pushdown': 848, 'preacher curl (machine)': 475, 'preacher curl (barbell)': 570, 'seated incline curl (dumbbell)': 23,
  'lat pulldown (cable)': 11, 'lat pulldown - close grip (cable)': 187, 'incline bench press (smith machine)': 724, 'bench press (smith machine)': 717, 'hammer curl (cable)': 125, 'hammer curl (dumbbell)': 319,
  'seated cable row - v grip (cable)': 643, 'seated cable row - bar grip': 643, 'chest press (machine)': 431, 'cable crunch': 123, 'straight arm lat pulldown (cable)': 814, 'chest fly (machine)': 120,
  'seated shoulder press (machine)': 437, 'shoulder press (dumbbell)': 253, 'overhead press (barbell)': 69, 'crunch (machine)': 14, 'crunch': 200, 'pull up': 8, 'chin up': 866, 'overhead press (smith machine)': 727,
  'single arm curl (cable)': 793, 'bicep curl (cable)': 765, 'bicep curl (barbell)': 1, 'shrug (dumbbell)': 254, 'shrug (barbell)': 70, 'muscle up': 488, 'lateral raise (dumbbell)': 10,
  'bench press (barbell)': 0, 'incline bench press (barbell)': 63, 'incline bench press (dumbbell)': 320, 'chest fly (dumbbell)': 236, 'rear delt reverse fly (machine)': 608,
  'leg press (machine)': 725, 'calf raise (smith machine)': 719
};
const HEVY_CARDIO = { running: 1, 'treadmill': 1, 'outdoor run': 1, jogging: 1, 'trail running': 1, swimming: 2, 'pool swim': 2 };
function hevyGuess(title) {
  const n = title.toLowerCase(), has = (...k) => k.some(x => n.includes(x));
  const muscle = has('tricep', 'pushdown', 'skull') ? 'triceps' : has('curl') && !has('leg curl') ? 'biceps' : has('lateral raise', 'shoulder', 'delt', 'overhead press', 'arnold') ? 'shoulders'
    : has('chest', 'bench', 'fly', 'push up', 'dip') ? 'chest' : has('pulldown', 'pull up', 'chin up', 'lat ') ? 'lats' : has('row') ? 'middle back' : has('shrug') ? 'traps'
    : has('squat', 'leg press', 'lunge', 'leg extension', 'split squat') ? 'quadriceps' : has('deadlift', 'leg curl', 'hamstring', 'good morning') ? 'hamstrings' : has('hip thrust', 'glute') ? 'glutes'
    : has('calf') ? 'calves' : has('crunch', 'plank', 'ab ', 'sit up', 'leg raise') ? 'abdominals' : has('back extension') ? 'lower back' : 'other';
  const eq = has('smith', 'machine') ? 'machine' : has('cable') ? 'cable' : has('dumbbell') ? 'dumbbell' : has('barbell') ? 'barbell' : has('kettlebell') ? 'kettlebells' : has('band') ? 'bands' : has('ez bar') ? 'e-z curl bar' : has('bodyweight', 'pull up', 'push up', 'dip') ? 'body only' : 'other';
  return [muscle, eq];
}
/* Construit les séances à partir des lignes du CSV. Rien n’est écrit : le résultat est proposé avant import. */
function hevyCSV(db, text, baseLength) {
  const rows = parseCSV(text);
  if (!rows.length || !('exercise_title' in rows[0]) || !('start_time' in rows[0])) throw Error('format');
  const names = db.extra.map(x => x[0].toLowerCase()), extra = [], mapped = new Set(), created = new Set(), fixes = [];
  const exIndex = title => {
    const k = title.trim().toLowerCase();
    if (Object.hasOwn(HEVY_MAP, k)) { mapped.add(title); return HEVY_MAP[k]; }
    let j = names.indexOf(k); if (j < 0) { const [m, e] = hevyGuess(title); extra.push([title.trim(), [m], [], e, [], 'hevy:' + k]); names.push(k); j = names.length - 1; created.add(title); }
    else if (!created.has(title)) mapped.add(title);
    return baseLength + j;
  };
  const groups = new Map();
  for (const r of rows) { const k = r.start_time + '|' + r.title; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
  const have = new Set(db.items.map(a => a.id)), items = []; let skipped = 0, bad = 0;
  for (const rs of groups.values()) {
    const st = hevyTime(rs[0].start_time), en = hevyTime(rs[0].end_time); if (!st) { bad++; continue; }
    let minutes = en ? (en.day === st.day ? en.min - st.min : en.min + 1440 - st.min) : ''; if (!(minutes > 0 && minutes < 1440)) minutes = '';
    const id = 'hevy-' + st.key, title = String(rs[0].title || '').replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu, '').trim();
    const lift = rs.filter(r => !HEVY_CARDIO[r.exercise_title.trim().toLowerCase()]), cardio = rs.filter(r => HEVY_CARDIO[r.exercise_title.trim().toLowerCase()]);
    if (lift.length) {
      if (have.has(id)) skipped++;
      else {
        const a = { ...newDraft(0), id, day: st.day, name: title, minutes, note: rs[0].description || '', blocks: [] };
        let cur = null, curKey = null;
        for (const r of lift) {
          const key = r.exercise_title + '#' + (r.superset_id || '');
          if (key !== curKey) { cur = { i: exIndex(r.exercise_title), sets: [], note: r.exercise_notes || '' }; a.blocks.push(cur); curKey = key; }
          const rpe = parseFloat(r.rpe), sec = parseFloat(r.duration_seconds);
          cur.sets.push({ ...newSet(), kg: Math.max(0, parseFloat(r.weight_kg) || 0), reps: Math.max(0, Math.round(parseFloat(r.reps) || 0)), kind: { warmup: 1, dropset: 2, failure: 3 }[r.set_type] || 0, rir: rpe >= 5 && rpe <= 10 ? 10 - rpe : '', sec: sec > 0 ? sec : 0 });
        }
        items.push(a);
      }
    }
    cardio.forEach((r, k) => {
      const cid = id + '-c' + k; if (have.has(cid)) { skipped++; return; }
      const s = HEVY_CARDIO[r.exercise_title.trim().toLowerCase()];
      let km = parseFloat(r.distance_km) || 0, sec = parseFloat(r.duration_seconds) || 0;
      if (km > 100) { fixes.push({ day: st.day, from: km, to: km / 1000 }); km = km / 1000; }
      const a = { ...newDraft(s), id: cid, day: st.day, name: lift.length ? '' : title, minutes: sec ? round(sec / 60) : minutes };
      a.blocks = [{ ...rowFor(s), n: 1, m: round(s === 1 ? km * 1000 : km * 1000), sec, rest: 0 }];
      if (!a.blocks[0].m && !sec) { bad++; return; }
      items.push(a);
    });
  }
  const days = items.map(a => a.day).sort();
  return { items, extra, skipped, bad, fixes, mapped: [...mapped], created: [...created], from: days[0], to: days[days.length - 1] };
}

/* ---------- Partage à deux : ce que l’autre personne peut voir ---------- */
const SHARE_DEFAULT = { workouts: true, photos: true, nutrition: false, sleep: false, energy: false, cycle: false, notes: true, routines: true };
/* Photos postées hors séance : [{ id, day, pic, text }]. Ce qui vient de l’autre personne est toujours filtré. */
const okImage = s => typeof s === 'string' && /^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(s);
const cleanPosts = a => (Array.isArray(a) ? a : []).filter(p => p && typeof p.id === 'string' && typeof p.pic === 'string' && typeof p.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(p.day)).map(p => ({ id: p.id, day: p.day, pic: p.pic, text: typeof p.text === 'string' ? p.text.slice(0, 140) : '' }));
const allPics = z => [...new Set([...(z.items || []).flatMap(a => a.pics || []), ...cleanPosts(z.profile ? z.profile.posts : z.posts).map(p => p.pic)])];
/* « Bravo » donnés aux séances et photos de l’autre personne : { identifiant: jour }. Partagés sous forme de liste. */
const cleanLikes = l => (Array.isArray(l) ? l : Object.keys(l && typeof l === 'object' ? l : {})).filter(x => typeof x === 'string' && x.length < 80);
function sharedView(db, prefs) {
  const P = { ...SHARE_DEFAULT, ...(prefs || {}) };
  const items = P.workouts ? db.items.map(a => { const c = copy(a); if (!P.photos) delete c.pics; if (!P.notes) { c.note = ''; if (!c.s) c.blocks.forEach(b => { b.note = ''; }); } delete c.mt; return c; }) : [];
  const plans = P.routines ? db.plans.map(a => { const c = copy(a); delete c.mt; if (!P.notes) { c.note = ''; if (!c.s) c.blocks.forEach(b => { b.note = ''; }); } return c; }) : [];
  const days = {};
  for (const [d, y] of Object.entries(db.days)) {
    const o = {};
    if (P.nutrition && y[6]) o[6] = y[6];
    if (P.sleep && y[7] != null) o[7] = y[7];
    if (P.energy && y[9] != null) o[9] = y[9];
    if (P.cycle && y[8] != null) o[8] = y[8];
    if (Object.keys(o).length) days[d] = o;
  }
  const who = db.profile || {}, mine = P.photos ? { avatar: okImage(who.avatar) ? who.avatar : '', posts: cleanPosts(who.posts) } : {};
  /* Sommeil automatique : jours dont la valeur vient du raccourci (la version du serveur fait foi) et jours effacés à la main. */
  const auto = P.sleep ? Object.entries(who.sleepAuto || {}) : [], y7 = d => (db.days[d] || {})[7];
  const sleep = P.sleep ? { auto: auto.filter(([d, n]) => y7(d) === n.m).map(x => x[0]), off: auto.filter(([d]) => y7(d) == null).map(x => x[0]) } : undefined;
  return { v: 1, name: who.name || '', ...mine, ...(sleep ? { sleep } : {}), share: P, items, extra: P.workouts || P.routines ? db.extra : [], days, photos: {}, plans, likes: cleanLikes(who.likes) };
}
function partnerDb(view, baseLength) {
  const z = { ...empty(), items: Array.isArray(view && view.items) ? view.items : [], extra: Array.isArray(view && view.extra) ? view.extra : [], days: (view && view.days) || {}, profile: { name: (view && view.name) || '', avatar: view && okImage(view.avatar) ? view.avatar : '', posts: cleanPosts(view && view.posts), likes: cleanLikes(view && view.likes) } };
  if (!valid(z, baseLength)) return null;
  /* Des routines illisibles ne doivent jamais masquer le reste. */
  const plans = Array.isArray(view.plans) ? view.plans : []; if (plans.length && valid({ ...z, plans }, baseLength)) z.plans = plans;
  return z;
}

const Core = { L, t, GROUPS, EQUIP, UPPER, LOWER, group, equipment, norm, alias, SPORTS, SPORT_SHORT, KINDS, STROKES, SET_TYPES, SET_MARK, SET_MARK_EN, unit,
  local, dayDate, iso, parseDay, addDays, weekStart, fmtDate, shortDate, round, num, parseNum, pace, clock, parseClock, dur, hm, sum,
  setKg, setReps, sumKg, blockMoving, volume, moving, rested, duration, paceSec, load, totalSets, totalReps, isVariable, heaviest, epley, WALK, newWalk, setFor, isWalkSet, walkKm, walkUp, walkKcal, walkSum, bodyWeight,
  KEY, V2KEY, LANGKEY, PREVKEY, V3KEY, V3LANGKEY, empty, copy, uid, newSet, rowFor, newDraft, valid, normalize, ordered, kcal, exerciseHistory, previousFor, recentExercises,
  topKg, sessionRecords, setRecord, weekProgram, weekly, weekHistory, muscleSets, cycleInfo, dailyRows, sleepLoadContrast, readiness, datasetCSV, advice, hevyRows, parseCSV, hevyTime, hevyCSV, HEVY_MAP, SHARE_DEFAULT, sharedView, cleanPosts, cleanLikes, allPics, partnerDb };
root.Core = Core;
if (typeof module !== 'undefined') module.exports = Core;
})(typeof window !== 'undefined' ? window : globalThis);
