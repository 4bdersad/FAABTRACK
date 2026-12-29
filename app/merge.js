/* FAABTRACK : fusion de deux versions d’un même journal. Fonctions pures, sans DOM ni réseau (tests/merge.test.js).
   base   = dernière version connue des deux côtés (ou null si inconnue)
   local  = journal de cet appareil
   remote = journal reçu (compte en ligne, ancienne version, copie)
   Règle générale : un seul côté a changé → on prend ce changement ; les deux ont changé → on fusionne champ par champ
   quand c’est possible, sinon la modification la plus récente gagne et l’autre est signalée dans « conflicts ».
   Sans base, rien n’est jamais supprimé : on fait l’union. Voir docs/SYNCHRONISATION.md. */
(function (root) {
'use strict';
const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const copy = x => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
/* PostgreSQL (jsonb) réordonne les clés : on compare un texte aux clés triées. */
function stable(x) {
  if (Array.isArray(x)) return '[' + x.map(v => (v === undefined ? 'null' : stable(v))).join(',') + ']';
  if (isObj(x)) return '{' + Object.keys(x).filter(k => x[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + stable(x[k])).join(',') + '}';
  return x === undefined ? 'null' : JSON.stringify(x);
}
const same = (a, b) => (a === undefined || b === undefined ? a === b : stable(a) === stable(b));

/* mt (date de modification) ne compte pas comme un changement. */
const bare = x => { if (!isObj(x) || x.mt === undefined) return x; const { mt, ...y } = x; return y; };
const like = (a, b) => same(bare(a), bare(b));
const newer = (l, r) => ((+(r && r.mt) || 0) > (+(l && l.mt) || 0) ? r : l);   /* égalité : le premier */
/* Choix entre trois valeurs. undefined = absent. keep : une absence côté distant ne supprime jamais (import). */
function pick3(b, l, r, o) {
  if (like(l, r)) return l === undefined ? l : newer(r, l);   /* même contenu : même date des deux côtés, sinon les appareils se renverraient le journal sans fin */
  if (o.noBase || b === undefined) { if (l === undefined) return r; if (r === undefined) return l; return o.clash(l, r); }
  if (like(l, b)) return o.keep && (r === undefined || (+(b && b.mt) || 0) > (+(r && r.mt) || 0)) ? l : r;   /* keep : ni suppression, ni retour à un état plus ancien */
  if (like(r, b)) return l;
  if (l === undefined) return r;          /* supprimé ici mais modifié ailleurs : on garde la modification */
  if (r === undefined) return l;
  return o.clash(l, r);
}
/* Objet clé → valeur, fusionné clé par clé. */
function mergeMap(b, l, r, o, each) {
  b = isObj(b) ? b : {}; l = isObj(l) ? l : {}; r = isObj(r) ? r : {};
  const out = {};
  for (const k of new Set([...Object.keys(r), ...Object.keys(l)])) {
    const v = each ? each(b[k], l[k], r[k], k) : pick3(b[k], l[k], r[k], { ...o, clash: (x, y) => o.clash(x, y, k) });
    if (v !== undefined) out[k] = v;
  }
  return out;
}
/* Liste d’éléments identifiés. L’ordre local est gardé si seul cet appareil l’a changé. */
function mergeList(b, l, r, o, idOf) {
  b = Array.isArray(b) ? b : []; l = Array.isArray(l) ? l : []; r = Array.isArray(r) ? r : [];
  const map = a => new Map(a.map(x => [idOf(x), x])), B = map(b), L = map(l), R = map(r), ids = a => stable(a.map(idOf));
  const first = !o.noBase && ids(r) === ids(b) ? l : r, second = first === l ? r : l, out = [], seen = new Set();
  for (const x of [...first, ...second]) {
    const id = idOf(x); if (seen.has(id)) continue; seen.add(id);
    const v = pick3(B.get(id), L.get(id), R.get(id), { ...o, clash: (p, q) => o.clash(p, q, id) });
    if (v !== undefined) out.push(v);
  }
  return out;
}

/* Exercices ajoutés : désignés par leur position dans la liste, qui peut différer d’un appareil à l’autre.
   On construit une liste commune, puis on renumérote tout ce qui y fait référence. */
const extraKeys = list => { const n = {}; return (list || []).map(x => { const k = x[5] ? 'id:' + x[5] : 'nom:' + String(x[0]).trim().toLowerCase(); n[k] = (n[k] || 0) + 1; return n[k] > 1 ? k + '#' + n[k] : k; }); };
function reindex(z, to, baseLength) {
  z = copy(z);
  const old = extraKeys(z.extra), at = i => (Number.isInteger(+i) && +i >= baseLength && old[+i - baseLength] !== undefined ? baseLength + to.indexOf(old[+i - baseLength]) : +i);
  for (const a of [...(z.items || []), ...(z.plans || [])]) if (a.s === 0) (a.blocks || []).forEach(b => { b.i = at(b.i); });
  const keys = o => (isObj(o) ? Object.fromEntries(Object.entries(o).map(([k, v]) => [/^\d+$/.test(k) ? at(k) : k, v])) : o);
  z.photos = keys(z.photos);
  if (z.profile) {
    if (z.profile.restBy) z.profile.restBy = keys(z.profile.restBy);
    const g = z.profile.goals; if (g && Array.isArray(g.lifts)) g.lifts.forEach(x => { x.i = at(x.i); });
  }
  return z;
}

function merge(base, local, remote, baseLength, opt = {}) {
  const rk = extraKeys(remote.extra), lk = extraKeys(local.extra), keys = [...rk, ...lk.filter(k => !rk.includes(k))];
  const extra = [...copy(remote.extra || []), ...copy((local.extra || []).filter((_, j) => !rk.includes(lk[j])))];
  const B = base ? reindex(base, keys, baseLength) : {}, L = reindex(local, keys, baseLength), R = reindex(remote, keys, baseLength);
  const conflicts = [];
  const o = where => ({ noBase: !base, keep: !!opt.keep, clash: (l, r, id) => { const v = newer(l, r); conflicts.push({ where, id, kept: v === l ? 'local' : 'remote', other: copy(v === l ? r : l) }); return v; } });
  const byId = x => String(x.id);
  const out = { ...R, ...L, version: 2, extra };
  out.items = mergeList(B.items, L.items, R.items, o('items'), byId);
  out.plans = mergeList(B.plans, L.plans, R.plans, o('plans'), byId);
  out.days = mergeMap(B.days, L.days, R.days, o('days'), (b, l, r, d) => { const y = mergeMap(b, l, r, o('days.' + d)); return Object.keys(y).length ? y : undefined; });
  out.photos = mergeMap(B.photos, L.photos, R.photos, o('photos'));
  const bc = B.cycle || {}, lc = L.cycle || {}, rc = R.cycle || {};
  out.cycle = { ...rc, ...lc, on: base ? !!pick3(!!bc.on, !!lc.on, !!rc.on, o('cycle')) : !!(lc.on || rc.on), periods: mergeList(bc.periods, lc.periods, rc.periods, o('cycle'), p => p.start).sort((a, b) => (a.start < b.start ? -1 : 1)) };
  const NESTED = new Set(['share', 'goals', 'restBy', 'sleepAuto', 'likes', 'week']);
  out.profile = mergeMap(B.profile, L.profile, R.profile, o('profile'), (b, l, r, k) => {
    if (k === 'posts') return mergeList(b, l, r, o('posts'), byId);
    if (NESTED.has(k) && (isObj(l) || isObj(r))) return mergeMap(b, l, r, o('profile.' + k));
    if (k === 'name' && !base) return l || r || '';
    return pick3(b, l, r, { ...o('profile'), clash: (x, y) => o('profile').clash(x, y, k) });
  });
  if (typeof out.profile.name !== 'string') out.profile.name = '';
  delete out.media;
  return { db: out, conflicts, changedLocal: !same(out, local), changedRemote: !same(out, remote) };
}
/* Annule ce qui s’est passé entre « before » et « after » sans toucher à ce qui a été fait depuis. */
const revert = (before, after, now, baseLength) => merge(after, now, before, baseLength).db;

/* Date chaque séance ou routine modifiée depuis le dernier enregistrement (sert à départager deux modifications). */
function stamp(prev, z, at) {
  for (const k of ['items', 'plans']) for (const a of z[k]) {
    const { mt, ...rest } = a, was = prev.get(a.id), now = stable(rest);
    if (was !== undefined && was !== now) a.mt = at; else if (was === undefined && !mt && at) a.mt = at;
    prev.set(a.id, now);
  }
}
const Merge = { merge, revert, stable, same, stamp, extraKeys, reindex };
root.Merge = Merge;
if (typeof module !== 'undefined') module.exports = Merge;
})(typeof window !== 'undefined' ? window : globalThis);
