/* FAABTRACK : rangement secondaire (IndexedDB). Copies de sécurité du journal, corbeille des séances, repères de synchronisation.
   Le journal lui-même reste dans localStorage ; rien ici ne touche aux données de l’ancienne version. */
'use strict';
const KV = (() => {
  let p = null;
  const open = () => p || (p = new Promise((res, rej) => { const r = indexedDB.open('faabtrack-4-store', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => { p = null; rej(r.error); }; }));
  const run = async (mode, fn) => { const d = await open(); return new Promise((res, rej) => { const x = d.transaction('kv', mode), q = fn(x.objectStore('kv')); x.oncomplete = () => res(q && q.result); x.onerror = x.onabort = () => rej(x.error); }); };
  return {
    get: k => run('readonly', s => s.get(k)), put: (k, v) => run('readwrite', s => s.put(v, k)), del: k => run('readwrite', s => s.delete(k)),
    keys: prefix => run('readonly', s => s.getAllKeys(IDBKeyRange.bound(prefix, prefix + '\uffff'))),
    close: async () => { const d = p && await p.catch(() => null); p = null; if (d) d.close(); }
  };
})();
/* Compte auquel appartient le journal de cet appareil ('' : jamais connecté). Défini dans app-cloud.js. */
const ownerId = () => (typeof CLOUD !== 'undefined' && CLOUD.cfg.owner) || '';

/* ---------- Copies de sécurité ---------- */
const COPY_MAX = 12;
const COPY_WHY = { jour: ['Copie automatique du jour', 'Automatic daily copy'], fusion: ['Avant une fusion entre appareils', 'Before merging devices'], restauration: ['Avant une restauration', 'Before a restore'], compte: ['Avant un changement de compte', 'Before switching accounts'], import: ['Avant un import', 'Before an import'], plein: ['Stockage plein', 'Storage full'], efface: ['Avant un effacement', 'Before erasing'] };
window.Copies = {
  async save(why, z, owner = ownerId()) {
    const at = new Date().toISOString(), id = 'copie:' + at + ':' + Math.random().toString(36).slice(2, 6);
    await KV.put(id, { id, at, why, owner, n: z.items.length, days: Object.keys(z.days).length, json: JSON.stringify(z) });
    const all = await KV.keys('copie:'); for (const k of all.slice(0, Math.max(0, all.length - COPY_MAX))) await KV.del(k);
    return id;
  },
  /* Une copie prise sous un autre compte n’est jamais montrée. */
  async list() { const out = []; for (const k of (await KV.keys('copie:')).reverse()) { const c = await KV.get(k); if (c && (!c.owner || c.owner === ownerId())) out.push(c); } return out; },
  async daily() { if (!db.items.length && !Object.keys(db.days).length) return; const day = C.iso(0); if (await KV.get('copie-jour') === day) return; await this.save('jour', db); await KV.put('copie-jour', day); }
};

/* ---------- Corbeille : une séance supprimée se retrouve pendant 30 jours ---------- */
const TRASH_DAYS = 30;
const Trash = {
  async add(a) { const at = Date.now(); await KV.put('corbeille:' + a.id, { at, owner: ownerId(), a, extra: C.copy(db.extra) }); },
  async list() { const out = []; for (const k of await KV.keys('corbeille:')) { const x = await KV.get(k); if (x && x.owner === ownerId()) out.push(x); } return out.sort((x, y) => y.at - x.at); },
  async restore(id) { const x = await KV.get('corbeille:' + id); if (!x) return false; if (!findItem(id)) { const a = C.copy(x.a); delete a.mt; const z = Merge.merge(null, db, { ...C.empty(), extra: x.extra || db.extra, items: [a] }, BASE.length).db; if (!C.valid(z, BASE.length)) return false; adopt(z); stamps.delete(id); if (!persist()) return false; } await KV.del('corbeille:' + id); return true; },
  /* Passé le délai : la séance part de la corbeille, et ses photos si plus rien ne les utilise. */
  async purge() {
    const min = Date.now() - TRASH_DAYS * 864e5, used = new Set(C.allPics(db));
    for (const k of await KV.keys('corbeille:')) { const x = await KV.get(k); if (x && x.at < min) { for (const p of x.a.pics || []) if (!used.has(p)) await Media.del(p).catch(() => {}); await KV.del(k); } }
  }
};
function trashItem(id) { const a = findItem(id); if (!a) return null; db.items = db.items.filter(x => x.id !== id); Trash.add(C.copy(a)).catch(() => {}); return a; }

SCREENS.safety = p => (p.data || p.asked || ((p.asked = true), setTimeout(safetyLoad)), '') + navBar(backBtn(), t('Copies et corbeille', 'Copies & trash'), '', true) + `<main class="page">
  <p class="lead mt">${t('FAABTRACK garde ici, sur cet appareil, les dernières copies de ton journal et les séances supprimées depuis moins de 30 jours.', 'FAABTRACK keeps the latest copies of your log and workouts deleted in the last 30 days here, on this device.')}</p>
  <h2 class="sec">${t('Séances supprimées', 'Deleted workouts')}</h2>${!p.data ? `<p class="note">${t('Lecture…', 'Loading…')}</p>` : p.data.trash.length ? `<div class="grouped">${p.data.trash.map(x => `<div class="row"><span class="ico">${ic(sportIcon(x.a.s), 20)}</span><span><span class="t" style="display:block">${sessionName(x.a)}</span><span class="s" style="display:block">${esc(C.fmtDate(x.a.day, { day: 'numeric', month: 'long', year: 'numeric' }))}</span></span><button class="pill" data-a="trashBack" data-x="${esc(x.a.id)}">${t('Remettre', 'Restore')}</button></div>`).join('')}</div>` : `<p class="note">${t('La corbeille est vide.', 'The trash is empty.')}</p>`}
  <h2 class="sec">${t('Copies du journal', 'Log copies')}</h2>${!p.data ? '' : p.data.copies.length ? `<div class="grouped">${p.data.copies.map(c => `<div class="row"><span class="ico">${ic('clock', 20)}</span><span><span class="t" style="display:block">${esc(new Date(c.at).toLocaleString(C.L.en ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }))}</span><span class="s" style="display:block">${t(...(COPY_WHY[c.why] || COPY_WHY.jour))} · ${plural(c.n, 'séance', 'séances', 'workout', 'workouts')}</span></span><button class="pill" data-a="copyBack" data-x="${esc(c.id)}">${t('Voir', 'Review')}</button></div>`).join('')}</div>` : `<p class="note">${t('Aucune copie pour l’instant. La première est faite dès que ton journal contient une séance.', 'No copies yet. The first is made once your log has a workout.')}</p>`}
  <p class="note mt">${t('Ces copies ne remplacent pas une sauvegarde : si l’appli est supprimée du téléphone, elles disparaissent avec elle. Les photos des séances n’y sont pas incluses.', 'These copies do not replace a backup: they go away if the app is removed from the phone. Workout photos are not included.')}</p></main>`;
async function safetyLoad() { const L = layers.find(l => l.type === 'safety'); if (!L) return; try { L.p.data = { trash: await Trash.list(), copies: await Copies.list() }; } catch (e) { L.p.data = { trash: [], copies: [] }; } paint(L); }
A_.safety = () => push('safety');
A_.trashBack = async x => { const ok = await Trash.restore(x).catch(() => false); toast(ok ? t('Séance remise dans le journal', 'Workout restored') : t('Impossible de remettre cette séance.', 'Could not restore this workout.')); refresh(); safetyLoad(); };
A_.copyBack = async x => {
  const c = await KV.get(x).catch(() => null), z = c && readLog(c.json); if (!z) return toast(t('Copie illisible.', 'Copy unreadable.'));
  if (await previewRestore(z, t('Copie du ', 'Copy from ') + new Date(c.at).toLocaleString(C.L.en ? 'en-GB' : 'fr-FR')) === 1) { applyRestore(z); safetyLoad(); }
};
setTimeout(() => { Copies.daily().catch(() => {}); Trash.purge().catch(() => {}); if (fromV3) KV.put('v3-base', C.copy(v3Snapshot() || db)).catch(() => {}); }, 2500);
