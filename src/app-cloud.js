/* FAABTRACK : compte en ligne (Supabase), synchronisation et partage à deux.
   - Le journal complet est privé (table journals). Chaque envoi précise la date de la ligne qu’il remplace : si un autre appareil
     a écrit entre-temps, le serveur ne modifie rien, on relit, on fusionne (merge.js), puis on renvoie. Jamais d’écrasement.
   - Une vue filtrée va dans shared, lisible par le binôme seulement (pairs : chacun a saisi l’e-mail de l’autre).
   - Mêmes tables et même dossier de photos que la version d’avant : rien à installer (supabase/setup.sql).
   Appels REST directs, aucune bibliothèque. L’adresse du projet et sa clé publique sont faites pour être dans l’appli (config.js). */
'use strict';
const CLOUDKEY = 'faabtrack-4-cloud', V3CLOUDKEY = 'stint-v3-cloud', BUCKET = 'photos';
const CLOUD = { cfg: {}, busy: false, err: '', state: 'off', timer: 0, form: {}, pics: new Map(), gen: 0, missing: false, merged: 0 };
try { CLOUD.cfg = JSON.parse(localStorage.getItem(CLOUDKEY) || '{}') || {}; } catch (e) { CLOUD.cfg = {}; }
if (window.STINT_CLOUD) Object.assign(CLOUD.cfg, { url: window.STINT_CLOUD.url, key: window.STINT_CLOUD.key });
/* Passage de la version d’avant : la session, le binôme, la clé du raccourci sommeil et la liste des photos envoyées suivent, sans se reconnecter.
   La session est déplacée et non copiée : la copie de l’ancienne version (dossier v3/) s’ouvre hors compte et ne peut pas réécrire l’historique en ligne. */
(function () {
  if (CLOUD.cfg.v3moved || localStorage.getItem('faabtrack-4-vide')) return;
  try {
    const o = JSON.parse(localStorage.getItem(V3CLOUDKEY) || '{}') || {}, id = o.session && o.session.user && o.session.user.id;
    if (id && !CLOUD.cfg.session && (!CLOUD.cfg.owner || CLOUD.cfg.owner === id)) {
      for (const k of ['session', 'up', 'partner', 'partnerId', 'partnerEmail', 'sleepKey']) if (o[k] !== undefined) CLOUD.cfg[k] = o[k];
      Object.assign(CLOUD.cfg, { owner: id, dirty: true, v3moved: true, v3synced: !o.dirty && !!o.at });
      localStorage.setItem(CLOUDKEY, JSON.stringify(CLOUD.cfg));   /* d’abord écrire ici, ensuite retirer là-bas */
      delete o.session; localStorage.setItem(V3CLOUDKEY, JSON.stringify(o));
    } else if (o.sleepKey && !CLOUD.cfg.sleepKey) CLOUD.cfg.sleepKey = o.sleepKey;
  } catch (e) { }
})();
const cloudSave = () => { try { localStorage.setItem(CLOUDKEY, JSON.stringify(CLOUD.cfg)); } catch (e) { } };
const cloudReady = () => !!(CLOUD.cfg.url && CLOUD.cfg.key);
const me = () => CLOUD.cfg.session && CLOUD.cfg.session.user;
const siteURL = () => location.origin + location.pathname;

async function sb(path, o = {}) {
  const s = CLOUD.cfg.session;
  if (o.auth !== false && !o.token && s && s.expires_at && s.expires_at * 1000 < Date.now() + 60000 && !o.refreshing) await cloudRefresh();
  const h = { apikey: CLOUD.cfg.key, ...(o.headers || {}) };
  if (o.token) h.Authorization = 'Bearer ' + o.token;
  else if (o.auth !== false && CLOUD.cfg.session) h.Authorization = 'Bearer ' + CLOUD.cfg.session.access_token;
  let body = o.body;
  if (body !== undefined && !(body instanceof Blob)) { h['Content-Type'] = 'application/json'; body = JSON.stringify(body); }
  const r = await fetch(CLOUD.cfg.url.replace(/\/+$/, '') + path, { method: o.method || 'GET', headers: h, body });
  if (!r.ok) {
    let m = '', code = ''; try { const j = await r.json(); m = j.msg || j.message || j.error_description || (typeof j.error === 'string' ? j.error : '') || ''; code = j.code || j.error_code || ''; } catch (e) { }
    if (r.status === 401 && o.auth !== false && !o.token && !o.retried && CLOUD.cfg.session) { await cloudRefresh(); return sb(path, { ...o, retried: true }); }
    throw Object.assign(Error(m || 'HTTP ' + r.status), { status: r.status, code });
  }
  if (o.raw) return r;
  const tx = await r.text(); return tx ? JSON.parse(tx) : null;
}
/* Table ou fonction absente : le fichier supabase/setup.sql n’a pas été lancé. */
const notInstalled = e => e.status === 404 && /schema cache|does not exist|not found|Could not find/i.test(e.message) || ['PGRST205', 'PGRST202', '42P01'].includes(e.code);
const isOffline = e => !e.status && (e instanceof TypeError || !navigator.onLine);
const sessionOf = j => ({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: +j.expires_at || Math.floor(Date.now() / 1000) + (+j.expires_in || 3600), user: { id: j.user.id, email: j.user.email } });
let refreshing = null;   /* un jeton de renouvellement ne sert qu’une fois : un seul appel à la fois */
const cloudRefresh = () => refreshing || (refreshing = doRefresh().finally(() => { refreshing = null; }));
async function doRefresh() {
  const s = CLOUD.cfg.session; if (!s) return;
  try { const j = await sb('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh_token }, auth: false, refreshing: true }); if (CLOUD.cfg.session !== s) return; CLOUD.cfg.session = sessionOf(j); cloudSave(); }
  catch (e) {
    if (e.status === 400 || e.status === 401) {
      try { const now = (JSON.parse(localStorage.getItem(CLOUDKEY)) || {}).session; if (now && now.refresh_token !== s.refresh_token) { CLOUD.cfg.session = now; return; } } catch (x) { }   /* un autre onglet l’a déjà renouvelé */
      CLOUD.cfg.session = null; cloudSave(); CLOUD.state = 'off'; CLOUD.err = t('Session terminée : reconnecte-toi. Ton journal est toujours sur ce téléphone.', 'Session ended: sign in again. Your log is still on this phone.');
    }
    throw e;
  }
}

/* ---------- Synchronisation du journal ---------- */
const persistBeforeCloud = persist;
persist = function () {
  const ok = persistBeforeCloud.apply(this, arguments);
  CLOUD.gen++;
  if (me()) { CLOUD.cfg.dirty = true; cloudSave(); clearTimeout(CLOUD.timer); CLOUD.timer = setTimeout(cloudSync, 1500); }
  return ok;
};
const localEmpty = () => !db.items.length && !db.plans.length && !Object.keys(db.days).length;
/* Range le résultat d’une fusion, sans le marquer « à envoyer ». */
function useMerged(z) {
  adopt(C.normalize(z)); stamps.clear(); Merge.stamp(stamps, db, 0);
  try { const raw = JSON.stringify(db); localStorage.setItem(C.KEY, raw); savedJSON = raw; } catch (e) { storageOK = false; throw Error(t('Stockage du téléphone plein.', 'Phone storage is full.')); }
  if (!draft) refresh();
}
const baseKey = u => 'base:' + u.id;
async function mergeIn(base, remote, opt) {
  const m = Merge.merge(base, db, remote, BASE.length, opt);
  if (!C.valid(m.db, BASE.length)) throw Error(t('Fusion refusée : résultat incohérent. Rien n’a été modifié.', 'Merge refused: inconsistent result. Nothing was changed.'));
  if (m.changedLocal) { const was = !localEmpty() && (m.conflicts.length || !base || opt && opt.save) && C.copy(db); useMerged(m.db); if (was) await Copies.save('fusion', was).catch(() => {}); }
  if (!(opt && opt.keep)) CLOUD.merged += m.conflicts.length;
  return m;
}
/* Base sans ce qui manque ici : à la première reprise, une absence sur ce téléphone n’est jamais prise pour une suppression. */
const softBase = b => { if (!b) return null; const z = C.copy(b), has = l => new Set(l.map(a => a.id)), I = has(db.items), P = has(db.plans); z.items = z.items.filter(a => I.has(a.id)); z.plans = z.plans.filter(a => P.has(a.id)); for (const d of Object.keys(z.days)) if (!db.days[d]) delete z.days[d]; else for (const k of Object.keys(z.days[d])) if (db.days[d][k] == null) delete z.days[d][k]; return z; };
/* Premier contact avec le compte après la mise à jour : si l’ancienne version avait tout envoyé, son journal est l’état commun. */
async function firstBase() { if (!CLOUD.cfg.v3synced) return null; const b = await KV.get('v3-base').catch(() => null), z = v3Snapshot(); return b && z && Merge.same(b, z) ? softBase(b) : null; }
/* Qui a écrit la ligne en ligne ? Cette version y laisse « sync.at », égal à la date de la ligne. Sinon l’écriture vient de l’ancienne
   version, qui remplaçait tout le journal : dans ce cas, une absence n’est jamais prise pour une suppression, et une copie est gardée. */
const ownWrite = row => !!(row.data.sync && Date.parse(row.data.sync.at) === Date.parse(row.updated_at));
async function cloudJournal() {
  const u = me(), path = '/rest/v1/journals?user_id=eq.' + u.id;
  for (let k = 0; k < 5; k++) {
    let rows;
    try { rows = await sb(path + '&select=data,updated_at'); CLOUD.missing = false; }
    catch (e) { if (!notInstalled(e)) throw e; CLOUD.missing = true; return; }
    const row = rows && rows[0], known = await KV.get(baseKey(u)).catch(() => null);
    let send = false;
    if (row) {
      /* Un journal en ligne illisible n’est jamais remplacé. */
      if (!C.valid(row.data, BASE.length)) throw Error(t('Le journal en ligne est illisible par cette version. Rien n’a été remplacé, ni en ligne ni ici.', 'The online log cannot be read by this version. Nothing was replaced, online or here.'));
      if (!known || known.at !== row.updated_at || CLOUD.cfg.dirty) {
        const own = ownWrite(row), { sync, ...data } = row.data;
        if (!own && !await KV.get('avant:' + u.id).catch(() => null)) await KV.put('avant:' + u.id, { at: row.updated_at, data: row.data });   /* premier contact : le journal en ligne d’avant est gardé tel quel */
        const m = await mergeIn(known ? C.copy(known.data) : await firstBase(), C.copy(data), own ? {} : { keep: true, save: true });
        await KV.put(baseKey(u), { at: row.updated_at, data }); send = m.changedRemote;
      }
    } else send = true;
    if (!send) { CLOUD.cfg.dirty = false; break; }
    /* L’écriture n’a lieu que si la ligne est encore celle qu’on vient de lire (comparaison faite par le serveur). */
    const gen = CLOUD.gen, data = C.copy(db), at = new Date(Math.max(Date.now(), row ? Date.parse(row.updated_at) + 1 : 0)).toISOString(), body = { data: { ...data, sync: { v: 4, at } }, updated_at: at }, want = { Prefer: 'return=representation' };
    let ok;
    try { ok = row ? await sb(path + '&updated_at=eq.' + encodeURIComponent(row.updated_at) + '&select=updated_at', { method: 'PATCH', headers: want, body }) : await sb('/rest/v1/journals?select=updated_at', { method: 'POST', headers: want, body: { user_id: u.id, ...body } }); }
    catch (e) { if (e.status === 409) continue; throw e; }
    if (!ok || !ok.length) continue;   /* un autre appareil a écrit entre-temps : relire et fusionner */
    await KV.put(baseKey(u), { at: ok[0].updated_at, data }); CLOUD.cfg.dirty = CLOUD.gen !== gen; cloudSave();
    if (!CLOUD.cfg.dirty) break;
  }
  CLOUD.cfg.at = Date.now(); cloudSave();
}
async function cloudShare() {
  const u = me(); if (CLOUD.missing) return;
  await uploadPics();   /* les photos d’abord : l’autre ne voit jamais une image pas encore arrivée */
  const view = C.sharedView(db, sharePrefs()), sig = Merge.stable(view); if (CLOUD.shared === u.id + sig) return;
  await sb('/rest/v1/shared?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: { user_id: u.id, email: u.email, view, updated_at: new Date().toISOString() } }); CLOUD.shared = u.id + sig;
}
/* Sans fetch() : la règle de sécurité de la page (connect-src) refuse les adresses data:. */
const photoBlob = u => { const m = u.match(/^data:([^;,]+);base64,(.*)$/s), b = atob(m[2]), a = new Uint8Array(b.length); for (let k = 0; k < b.length; k++) a[k] = b.charCodeAt(k); return new Blob([a], { type: m[1] }); };
const picsLeft = () => { const up = new Set(CLOUD.cfg.up || []); return C.allPics(db).filter(id => !up.has(id)).length; };
let picBusy = null;
const uploadPics = () => picBusy || (picBusy = sendPics().finally(() => { picBusy = null; }));
async function sendPics() {
  const u = me(), done = new Set(CLOUD.cfg.up || []), want = C.allPics(db), at = id => `/storage/v1/object/${BUCKET}/${u.id}/${encodeURIComponent(id)}.jpg`, save = () => { CLOUD.cfg.up = [...done]; cloudSave(); };
  for (const id of [...done].filter(x => !want.includes(x))) {
    try { await sb(at(id), { method: 'DELETE' }); } catch (e) { if (e.status !== 400 && e.status !== 404) continue; }
    done.delete(id); save();
  }
  for (const id of want.filter(x => !done.has(x))) {
    const v = await Media.get(id).catch(() => null) || await window.remoteMedia(id); if (!v) continue;
    const blob = photoBlob(v); await sb(at(id), { method: 'POST', headers: { 'x-upsert': 'true', 'Content-Type': blob.type || 'image/jpeg' }, body: blob });
    done.add(id); save();
  }
}
/* Photo absente de l’appareil : la sienne ou celle du binôme ;  */
window.CLOUD_PICS = CLOUD.pics;
window.remoteMedia = async id => {
  if (!me()) return null;
  if (CLOUD.pics.has(id)) return CLOUD.pics.get(id);
  for (const owner of [me().id, CLOUD.cfg.partnerId].filter(Boolean)) {
    try {
      const r = await sb(`/storage/v1/object/authenticated/${BUCKET}/${owner}/${encodeURIComponent(id)}.jpg`, { raw: true });
      const data = await new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(f.result); f.onerror = rej; r.blob().then(b => f.readAsDataURL(b), rej); });
      CLOUD.pics.set(id, data); if (owner === me().id) Media.put(id, data).catch(() => {});
      return data;
    } catch (e) { if (isOffline(e)) return null; }
  }
  return null;
};

/* ---------- Binôme ---------- */
async function cloudPartner() {
  const u = me(); if (!u) return;
  if (CLOUD.missing) return;
  const link = await sb('/rest/v1/pairs?select=to_email&from_id=eq.' + u.id);
  CLOUD.cfg.partner = link && link[0] ? link[0].to_email : '';
  let row = null; const get = async table => { const r = await sb(`/rest/v1/${table}?select=user_id,email,view&user_id=neq.${u.id}&limit=1`); return r && r[0]; };
  if (CLOUD.cfg.partner) row = await get('shared');
  const before = JSON.stringify(DUO.view);
  DUO.view = row ? row.view : null; DUO.email = row ? row.email : ''; CLOUD.cfg.partnerId = row ? row.user_id : ''; CLOUD.cfg.partnerEmail = row ? row.email : ''; cloudSave();
  if (JSON.stringify(DUO.view) !== before && !draft) refresh();
}
let syncing = null, again = false;
function cloudSync() {
  if (!cloudReady() || !me()) return Promise.resolve();
  if (syncing) { again = true; return syncing; }
  return (syncing = doSync().finally(() => { syncing = null; if (again) { again = false; clearTimeout(CLOUD.timer); CLOUD.timer = setTimeout(cloudSync, 300); } }));
}
async function doSync() {
  const uid = me().id, mine = () => { if (!me() || me().id !== uid) throw Object.assign(Error('stop'), { stop: true }); };
  if (CLOUD.cfg.owner !== uid) return;   /* le journal de cet appareil appartient à un autre compte : on ne l’envoie jamais */
  try {
    CLOUD.merged = 0; await absorbV3(); await cloudJournal(); mine(); await cloudShare(); mine(); await cloudPartner(); hydrateMedia(document);
    CLOUD.state = CLOUD.missing ? 'setup' : 'synced'; CLOUD.err = '';
    if (CLOUD.merged) toast(t('Deux appareils avaient modifié la même chose : la version la plus récente est gardée, l’autre est dans Copies et corbeille.', 'Two devices changed the same thing: the latest version was kept, the other is in Copies & trash.'), 6000);
  } catch (e) { if (e.stop) return; CLOUD.state = isOffline(e) ? 'offline' : 'error'; CLOUD.err = e.message; }
  finally { const L = topL(); if (L && L.type === 'cloud' && !L.el.contains(document.activeElement && document.activeElement.closest('input'))) refresh(); }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') cloudSync(); });
window.addEventListener('online', () => cloudSync());
setInterval(() => { if (document.visibilityState === 'visible') cloudSync(); }, 120000);
setTimeout(cloudSync, 300);

/* ---------- Écran Compte et partage ---------- */
const syncLine = () => ({ error: t('Synchronisation impossible : ', 'Sync failed: ') + esc(CLOUD.err), offline: t('Hors ligne. Tes saisies sont gardées et partiront au retour du réseau.', 'Offline. Your entries are kept and will be sent when you are back online.'), setup: t('Journal gardé sur ce téléphone seulement', 'Log kept on this phone only') })[CLOUD.state]
  || (CLOUD.cfg.at && !CLOUD.missing ? t('Synchronisé ', 'Synced ') + new Date(CLOUD.cfg.at).toLocaleString(C.L.en ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : t('En attente', 'Pending'));
const inp = (id, type, ph, val, extra = '') => `<input class="inp" id="${id}" type="${type}" autocomplete="${type === 'password' ? 'current-password' : type === 'email' ? 'email' : 'off'}" autocapitalize="off" spellcheck="false" placeholder="${ph}" value="${esc(val || '')}" ${extra}>`;
const setupBanner = () => `<div class="banner mt"><b>${t('Il reste une étape côté serveur', 'One server step is left')}</b><br>${t('Les tables du compte n’existent pas encore. Lance une fois le fichier supabase/setup.sql dans Supabase (SQL Editor). En attendant, tout fonctionne sur ce téléphone, sans envoi en ligne.', 'The account tables do not exist yet. Run supabase/setup.sql once in Supabase (SQL Editor). Until then everything works on this phone, with nothing sent online.')}</div>`;
SCREENS.cloud = () => {
  const u = me(), head = navBar(backBtn(), t('Compte et partage', 'Account & sharing'), '', true);
  if (!cloudReady()) return head + `<main class="page">${emptyState('info', t('Compte en ligne indisponible', 'Online account unavailable'), t('Cette copie de FAABTRACK n’est reliée à aucun serveur. Ton journal reste sur ce téléphone.', 'This copy of FAABTRACK is not linked to a server. Your log stays on this phone.'))}</main>`;
  if (!u) { const up = CLOUD.form.mode === 'up'; return head + `<main class="page"><p class="lead mt">${t('Un compte sert à retrouver ton journal sur un autre appareil et à le partager avec ton binôme. Sans compte, l’appli fonctionne quand même.', 'An account lets you find your log on another device and share it with your partner. The app also works without one.')}</p>
    <div class="seg-wrap mt">${seg([['in', t('Se connecter', 'Sign in')], ['up', t('Créer un compte', 'Create account')]], up ? 'up' : 'in', 'cloudMode')}</div>
    <div class="form mt">${field('E-mail', inp('sbEmail', 'email', 'toi@exemple.fr', CLOUD.form.email, 'inputmode="email"'))}${field(t('Mot de passe', 'Password'), inp('sbPass', 'password', t('8 caractères minimum', 'At least 8 characters'), '', up ? 'autocomplete="new-password"' : ''))}
    ${up ? `<label class="check"><input type="checkbox" id="sbOk"><span>${t('J’accepte que mon journal soit enregistré en ligne, y compris ce que j’y note sur ma santé (sommeil, poids, nutrition, cycle).', 'I agree to my log being stored online, including the health data I enter (sleep, weight, nutrition, cycle).')} <button class="link" data-a="open" data-x="privacy">${t('Détails', 'Details')}</button></span></label>` : ''}
    <button class="btn primary" data-a="${up ? 'cloudUp' : 'cloudIn'}" ${CLOUD.busy ? 'disabled' : ''}>${CLOUD.busy ? t('Un instant…', 'One moment…') : up ? t('Créer mon compte', 'Create my account') : t('Se connecter', 'Sign in')}</button>
    ${up ? '' : `<button class="btn ghost" data-a="cloudForgot" ${CLOUD.busy ? 'disabled' : ''}>${t('Mot de passe oublié', 'Forgot password')}</button>`}</div>
    ${CLOUD.err ? `<div class="banner warn mt" role="alert">${esc(CLOUD.err)}</div>` : ''}
    </main>`; }
  const pe = CLOUD.cfg.partnerEmail, n = C.allPics(db).length;
  return head + `<main class="page">
    <div class="grouped mt"><div class="row"><span class="ico">${ic('profile', 20)}</span><span class="t">${esc(u.email)}</span><span class="v">${t('Connecté', 'Signed in')}</span></div><div class="row"><span class="ico">${ic(CLOUD.state === 'error' || CLOUD.state === 'setup' ? 'info' : 'check', 20)}</span><span class="t">${syncLine()}</span></div>${n && !CLOUD.missing ? `<div class="row"><span class="ico">${ic('image', 20)}</span><span class="t">${t('Photos envoyées', 'Photos sent')}</span><span class="v">${n - picsLeft()} / ${n}</span></div>` : ''}</div>
    ${CLOUD.missing ? setupBanner() : ''}
    <h2 class="sec">${t('Mon binôme', 'My partner')}</h2>
    ${CLOUD.missing ? '' : `<div class="form">${field(t('E-mail de son compte FAABTRACK', 'Their FAABTRACK account email'), inp('sbPartner', 'email', 'binome@exemple.fr', CLOUD.cfg.partner, 'inputmode="email"'))}<button class="btn primary" data-a="cloudPair">${t('Enregistrer', 'Save')}</button></div>`}
    <p class="note mt">${pe ? t('Partage actif avec ', 'Sharing with ') + esc(pe) + '. <button class="link" data-a="duo">' + t('Voir ses séances', 'See their workouts') + '</button>' : CLOUD.cfg.partner ? t('En attente : il faut que l’autre personne saisisse aussi ton e-mail.', 'Waiting: the other person must also enter your email.') : t('Chacun saisit l’e-mail de l’autre ; le partage démarre quand les deux l’ont fait.', 'Each of you enters the other’s email; sharing starts once both have.')}</p>
    ${CLOUD.cfg.partner && !CLOUD.missing ? `<button class="btn ghost danger" data-a="cloudUnpair">${t('Arrêter le partage avec cette personne', 'Stop sharing with this person')}</button>` : ''}
    ${shareSection()}
    <h2 class="sec">${t('Mon compte', 'My account')}</h2>
    <div class="grouped"><button class="row tap" data-a="cloudNow"><span class="ico">${ic('clock', 20)}</span><span class="t">${t('Synchroniser maintenant', 'Sync now')}</span><span></span></button><button class="row tap" data-a="open" data-x="newpass"><span class="ico">${ic('pencil', 20)}</span><span class="t">${t('Changer mon mot de passe', 'Change my password')}</span>${ic('right', 18, 'chev')}</button><button class="row tap" data-a="open" data-x="privacy"><span class="ico">${ic('info', 20)}</span><span class="t">${t('Confidentialité et suppression', 'Privacy & deletion')}</span>${ic('right', 18, 'chev')}</button><button class="row tap" data-a="cloudOut"><span class="ico">${ic('close', 20)}</span><span class="t red">${t('Se déconnecter', 'Sign out')}</span><span></span></button></div></main>`;
};
A_.cloud = () => push('cloud');
const val = id => (($('#' + id, topL() ? topL().el : document) || {}).value || '').trim();
A_.cloudMode = x => { CLOUD.form.email = val('sbEmail'); CLOUD.form.mode = x; CLOUD.err = ''; refresh(); };
const EMAIL = /^\S+@\S+\.\S+$/;
/* À qui est le journal de ce téléphone ? Décidé AVANT d’ouvrir la session, pour ne jamais mélanger deux personnes. Renvoie false si annulé. */
async function claimLog(user, fresh) {
  const own = CLOUD.cfg.owner || '', n = plural(db.items.length, 'séance', 'séances', 'workout', 'workouts'), cancel = [t('Annuler', 'Cancel'), ''];
  let wipe = false;
  if (own && own !== user.id && !localEmpty()) {
    if (await ask(t('Ce téléphone contient le journal d’un autre compte', 'This phone holds another account’s log'), t(`Il ne sera pas ajouté à ${esc(user.email)}. Il est mis de côté sur ce téléphone (${n}) et reviendra dans Copies et corbeille quand l’autre compte se reconnectera.`, `It will not be added to ${esc(user.email)}. It is set aside on this phone (${n}) and comes back under Copies & trash when the other account signs in again.`), [cancel, [t('Ouvrir ce compte', 'Open this account'), 'primary']]) !== 1) return false;
    wipe = true;
  } else if (!own && !localEmpty() && !fresh) {
    let same = false; try { same = ((JSON.parse(localStorage.getItem(V3CLOUDKEY) || '{}').session || {}).user || {}).id === user.id; } catch (e) { }
    if (!same) { const r = await ask(t('Ajouter le journal de ce téléphone à ton compte ?', 'Add this phone’s log to your account?'), t(`Ce téléphone contient ${n}. Si ce journal est à toi, il est réuni avec celui du compte, sans rien effacer.`, `This phone holds ${n}. If it is yours, it is combined with the account’s log and nothing is erased.`), [[t('Oui, il est à moi', 'Yes, it is mine'), 'primary'], [t('Non, ouvrir seulement le compte', 'No, open the account only'), ''], cancel]); if (r < 0 || r === 2) return false; wipe = r === 1; }
  }
  if (wipe) { await Copies.save('compte', db, own); db = C.empty(); stamps.clear(); persistBeforeCloud(); }
  if (own !== user.id) { Object.assign(CLOUD.cfg, { owner: user.id, up: [], at: 0, partner: '', partnerId: '', partnerEmail: '' }); CLOUD.pics.clear(); CLOUD.shared = ''; DUO.view = null; DUO.nights = {}; }
  CLOUD.cfg.dirty = true; return true;
}
async function openSession(j, fresh) {
  if (!await claimLog(j.user, fresh)) { sb('/auth/v1/logout?scope=local', { method: 'POST', token: j.access_token }).catch(() => {}); return false; }
  CLOUD.cfg.session = sessionOf(j); CLOUD.err = ''; cloudSave(); await cloudSync(); return true;
}
const authError = e => isOffline(e) ? t('Pas de réseau : réessaie une fois connecté à internet.', 'No network: try again once you are online.') : /invalid login/i.test(e.message) ? t('E-mail ou mot de passe incorrect.', 'Wrong email or password.') : /not confirmed/i.test(e.message) ? t('Confirme d’abord ton adresse avec le lien reçu par e-mail.', 'Confirm your address first with the link sent by email.') : /signups? not allowed|disabled/i.test(e.message) ? t('Les nouveaux comptes sont fermés pour le moment.', 'New accounts are closed for now.') : e.status === 429 ? t('Trop d’essais : attends quelques minutes.', 'Too many attempts: wait a few minutes.') : /already registered/i.test(e.message) ? t('Un compte existe déjà avec cet e-mail : choisis « Se connecter ».', 'An account already exists with this email: choose “Sign in”.') : e.message;
async function signIn(kind) {
  const email = val('sbEmail').toLowerCase(), password = val('sbPass'), up = kind === 'up'; CLOUD.form.email = email;
  if (!EMAIL.test(email) || password.length < 8) return toast(t('E-mail valide et mot de passe de 8 caractères minimum.', 'Valid email and a password of at least 8 characters.'));
  if (up && !$('#sbOk', topL().el).checked) return toast(t('Coche la case pour accepter l’enregistrement en ligne.', 'Tick the box to accept online storage.'), 3600);
  CLOUD.busy = true; CLOUD.err = ''; refresh();
  try {
    const j = await sb(up ? '/auth/v1/signup?redirect_to=' + encodeURIComponent(siteURL()) : '/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password }, auth: false });
    CLOUD.busy = false;
    if (!j || !j.access_token) { CLOUD.form.mode = 'in'; CLOUD.err = t('Compte créé. Ouvre le lien reçu par e-mail, puis connecte-toi ici.', 'Account created. Open the link sent by email, then sign in here.'); return; }
    if (await openSession(j, up)) toast(t('Connecté. Journal synchronisé.', 'Signed in. Log synced.'));
  } catch (e) { CLOUD.err = authError(e); }
  finally { CLOUD.busy = false; refresh(); }
}
A_.cloudIn = () => signIn('in');
A_.cloudUp = () => signIn('up');
A_.cloudForgot = async () => {
  const email = val('sbEmail').toLowerCase(); CLOUD.form.email = email; if (!EMAIL.test(email)) return toast(t('Écris d’abord ton e-mail au-dessus.', 'Enter your email above first.'));
  try { await sb('/auth/v1/recover?redirect_to=' + encodeURIComponent(siteURL()), { method: 'POST', body: { email }, auth: false }); CLOUD.err = ''; toast(t('Si un compte existe avec cet e-mail, un lien vient de partir. Ouvre-le sur cet appareil.', 'If an account exists with this email, a link was sent. Open it on this device.'), 6000); }
  catch (e) { CLOUD.err = authError(e); refresh(); }
};
/* Nouveau mot de passe : depuis le compte, ou après le lien reçu par e-mail (CLOUD.link). */
SCREENS.newpass = () => navBar(backBtn(), t('Mot de passe', 'Password'), '', true) + `<main class="page"><p class="lead mt">${esc(((CLOUD.link || {}).user || me() || {}).email || '')}</p><div class="form mt">${field(t('Nouveau mot de passe', 'New password'), inp('np1', 'password', t('8 caractères minimum', 'At least 8 characters'), '', 'autocomplete="new-password"'))}${field(t('Encore une fois', 'Once more'), inp('np2', 'password', '', '', 'autocomplete="new-password"'))}<button class="btn primary" data-a="newPassSave">${t('Enregistrer', 'Save')}</button></div></main>`;
A_.newPassSave = async () => {
  const a = val('np1'), b = val('np2'), link = CLOUD.link;
  if (a.length < 8) return toast(t('8 caractères minimum.', 'At least 8 characters.')); if (a !== b) return toast(t('Les deux mots de passe sont différents.', 'The two passwords are different.'));
  try { await sb('/auth/v1/user', { method: 'PUT', body: { password: a }, ...(link ? { token: link.access_token } : {}) }); CLOUD.link = null; toast(t('Mot de passe enregistré', 'Password saved')); back(); if (link) { await openSession(link); refresh(); } }
  catch (e) { toast(authError(e), 5000); }
};
/* Retour d’un lien reçu par e-mail (confirmation ou mot de passe oublié) : les jetons sont dans l’adresse, on les retire aussitôt. */
async function emailLink() {
  const h = new URLSearchParams(location.hash.slice(1)); if (!h.get('access_token') && !h.get('error_description')) return;
  history.replaceState({ d: 0 }, '', location.pathname + location.search);
  if (h.get('error_description')) return toast(t('Ce lien n’est plus valable. Demande-en un nouveau.', 'This link is no longer valid. Request a new one.'), 5000);
  try {
    const user = await sb('/auth/v1/user', { token: h.get('access_token') }), j = { access_token: h.get('access_token'), refresh_token: h.get('refresh_token'), expires_in: h.get('expires_in'), expires_at: h.get('expires_at'), user };
    if (h.get('type') === 'recovery') { CLOUD.link = j; push('newpass'); } else { await openSession(j, true); refresh(); toast(t('Adresse confirmée, tu es connecté.', 'Address confirmed, you are signed in.')); }
  } catch (e) { toast(authError(e), 5000); }
}
setTimeout(emailLink, 50);
A_.cloudPair = async () => {
  const email = val('sbPartner').toLowerCase(), u = me();
  if (!EMAIL.test(email) || email === u.email.toLowerCase()) return toast(t('Saisis l’e-mail du compte de ton binôme.', 'Enter your partner’s account email.'));
  try { await sb('/rest/v1/pairs?on_conflict=from_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: { from_id: u.id, from_email: u.email.toLowerCase(), to_email: email } }); await cloudPartner(); toast(t('Binôme enregistré.', 'Partner saved.')); }
  catch (e) { toast(e.message, 4000); }
  refresh();
};
A_.cloudUnpair = async () => {
  if (await ask(t('Arrêter le partage ?', 'Stop sharing?'), t('Vous ne verrez plus rien l’un de l’autre dans cette version. L’ancienne version garde son propre partage.', 'You will no longer see each other in this version. The old version keeps its own sharing.'), [[t('Annuler', 'Cancel'), ''], [t('Arrêter', 'Stop'), 'danger']]) !== 1) return;
  try { await sb('/rest/v1/pairs?from_id=eq.' + me().id, { method: 'DELETE' }); DUO.nights = {}; await cloudPartner(); toast(t('Partage arrêté', 'Sharing stopped')); } catch (e) { toast(authError(e), 4000); }
  refresh();
};
A_.cloudNow = async () => { await cloudSync(); toast({ error: t('Synchronisation impossible.', 'Sync failed.'), offline: t('Pas de réseau.', 'No network.'), setup: t('Serveur à préparer : rien n’a été envoyé.', 'Server not ready: nothing was sent.') }[CLOUD.state] || t('Synchronisé.', 'Synced.')); refresh(); };
function endSession() { CLOUD.cfg.session = null; Object.assign(CLOUD.cfg, { partnerId: '', partnerEmail: '', partner: '' }); DUO.view = null; DUO.email = ''; DUO.nights = {}; CLOUD.pics.clear(); CLOUD.shared = ''; CLOUD.state = 'off'; CLOUD.err = ''; cloudSave(); }
A_.cloudOut = async () => {
  const late = CLOUD.cfg.dirty || CLOUD.missing || CLOUD.state === 'error' || CLOUD.state === 'offline';
  const r = await ask(t('Se déconnecter ?', 'Sign out?'), late ? t('Tes dernières saisies ne sont pas encore en ligne : elles restent sur ce téléphone.', 'Your latest entries are not online yet: they stay on this phone.') : t('Ton journal est en ligne. Tu peux aussi l’effacer de ce téléphone, par exemple si tu le prêtes.', 'Your log is online. You can also erase it from this phone, for example if you lend it.'), [[t('Annuler', 'Cancel'), ''], [t('Se déconnecter', 'Sign out'), ''], ...(late ? [] : [[t('Se déconnecter et effacer d’ici', 'Sign out and erase from here'), 'danger']])]);
  if (r < 1) return;
  sb('/auth/v1/logout?scope=local', { method: 'POST' }).catch(() => {});   /* cet appareil seulement */
  endSession(); if (r === 2) return wipePhone(); refresh();
};

/* Entrée dans les Préférences. */
const settingsBeforeCloud = SCREENS.settings;
SCREENS.settings = (p, L) => settingsBeforeCloud(p, L).replace('<h2 class="sec">', `<h2 class="sec">${t('Compte', 'Account')}</h2><div class="grouped"><button class="row tap" data-a="cloud"><span class="ico">${ic('profile', 20)}</span><span class="t">${t('Compte et partage', 'Account & sharing')}</span><span class="v">${me() ? esc(me().email) : t('Non connecté', 'Signed out')}</span></button><button class="row tap" data-a="open" data-x="privacy"><span class="ico">${ic('info', 20)}</span><span class="t">${t('Confidentialité', 'Privacy')}</span>${ic('right', 18, 'chev')}</button></div><h2 class="sec">`);
