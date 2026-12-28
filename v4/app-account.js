/* FAABTRACK : confidentialité, effacement et suppression du compte, lien avec l’ancienne version. */
'use strict';
const fact = (k, v) => `<div class="row" style="grid-template-columns:1fr"><div><div class="t">${k}</div><div class="s">${v}</div></div></div>`;
SCREENS.privacy = () => navBar(backBtn(), t('Confidentialité', 'Privacy'), '', true) + `<main class="page">
  <h2 class="sec">${t('Où sont tes données', 'Where your data is')}</h2><div class="grouped">
  ${fact(t('Sur cet appareil', 'On this device'), t('Ton journal, tes photos, les 12 dernières copies de sécurité et la corbeille (30 jours). Elles ne sont pas chiffrées par FAABTRACK : le code de ton téléphone les protège.', 'Your log, photos, the 12 latest safety copies and the trash (30 days). FAABTRACK does not encrypt them: your phone’s passcode protects them.'))}
  ${fact(t('En ligne, seulement avec un compte', 'Online, only with an account'), t('Une copie du journal entier, avec le sommeil, le poids, la nutrition, l’énergie et le cycle si tu les notes, et tes photos de séance. Le serveur (Supabase) limite l’accès à ton compte. La personne qui administre le serveur peut techniquement y accéder.', 'A copy of the whole log, including sleep, weight, nutrition, energy and cycle if you log them, and your workout photos. The server (Supabase) limits access to your account. The person who administers the server can technically access it.'))}
  ${fact(t('Ton binôme', 'Your partner'), t('Seulement ce que tu coches dans Compte et partage. Nutrition, sommeil, énergie, cycle et notes de séance sont coupés par défaut.', 'Only what you tick in Account & sharing. Nutrition, sleep, energy, cycle and workout notes are off by default.'))}
  ${fact(t('L’assistant', 'The assistant'), t('Quand tu lui écris, ton message et les parties du journal qu’il consulte sont envoyés à Anthropic (Claude). Le cycle n’est lu que si tu l’autorises dans ses options. Rien n’est envoyé si tu ne lui écris pas.', 'When you message it, your message and the parts of the log it reads are sent to Anthropic (Claude). Cycle data is only read if you allow it in its options. Nothing is sent unless you message it.'))}
  ${fact(t('Photos d’exercices', 'Exercise photos'), t('Chargées depuis GitHub seulement si tu les demandes : GitHub voit alors l’adresse internet de ton téléphone.', 'Loaded from GitHub only if you ask for them: GitHub then sees your phone’s internet address.'))}
  ${fact(t('Durée et suivi', 'Retention & tracking'), t('Tes données en ligne restent jusqu’à ce que tu les supprimes. Aucune publicité, aucun outil de mesure d’audience.', 'Online data stays until you delete it. No ads, no analytics.'))}</div>
  <h2 class="sec">${t('Récupérer mes données', 'Get my data')}</h2><button class="btn" data-a="backup">${ic('share', 20)}${t('Télécharger tout mon journal (JSON)', 'Download my whole log (JSON)')}</button>
  <h2 class="sec">${t('Supprimer', 'Delete')}</h2><div class="grouped">
  <button class="row tap" data-a="wipeAsk"><span class="ico">${ic('trash', 20)}</span><span><span class="t red" style="display:block">${t('Effacer de cet appareil', 'Erase from this device')}</span><span class="s" style="display:block">${t('Cette version seulement. L’ancienne et le compte en ligne ne changent pas.', 'This version only. The old one and the online account do not change.')}</span></span><span></span></button>
  ${me() ? `${CLOUD.missing ? '' : `<button class="row tap" data-a="onlineWipe"><span class="ico">${ic('trash', 20)}</span><span><span class="t red" style="display:block">${t('Effacer mes données en ligne', 'Erase my online data')}</span><span class="s" style="display:block">${t('Journal, partage et photos de cette version. Le compte et l’ancienne version restent.', 'Log, sharing and photos of this version. The account and the old version stay.')}</span></span><span></span></button>`}
  <button class="row tap" data-a="accountDel"><span class="ico">${ic('trash', 20)}</span><span><span class="t red" style="display:block">${t('Supprimer mon compte', 'Delete my account')}</span><span class="s" style="display:block">${t('Définitif. Supprime aussi les données en ligne de l’ancienne version.', 'Permanent. Also deletes the old version’s online data.')}</span></span><span></span></button>` : ''}</div></main>`;

/* Efface seulement les clés et bases de cette version (« faabtrack-4… »). */
async function wipePhone() {
  clearTimeout(CLOUD.timer); await Media.close().catch(() => {}); await KV.close().catch(() => {});
  try { Object.keys(localStorage).filter(k => k.startsWith('faabtrack-4')).forEach(k => localStorage.removeItem(k)); localStorage.setItem('faabtrack-4-vide', '1'); } catch (e) { }
  for (const n of ['faabtrack-4-media', 'faabtrack-4-store']) await new Promise(res => { const r = indexedDB.deleteDatabase(n); r.onsuccess = r.onerror = r.onblocked = res; });
  dirty = false; draft = null; location.replace(siteURL());
}
A_.wipeAsk = async () => {
  if (await ask(t('Effacer le journal de cet appareil ?', 'Erase the log on this device?'), me() && !CLOUD.missing && CLOUD.state === 'synced' && !CLOUD.cfg.dirty ? t('Ton journal en ligne reste : tu le retrouveras en te reconnectant.', 'Your online log stays: sign in again to get it back.') : t(`${db.items.length} séances seront perdues si tu ne les as pas sauvegardées : elles ne sont pas en ligne.`, `${db.items.length} workouts will be lost unless backed up: they are not online.`), [[t('Annuler', 'Cancel'), ''], [t('Effacer', 'Erase'), 'danger']]) !== 1) return;
  if (me()) sb('/auth/v1/logout?scope=local', { method: 'POST' }).catch(() => {}); endSession(); await wipePhone();
};
/* Fichiers : toujours par l’API de stockage (une suppression SQL laisserait les images en place). */
async function removeFiles(bucket) {
  const u = me().id;
  for (let k = 0; k < 100; k++) {
    let l; try { l = await sb('/storage/v1/object/list/' + bucket, { method: 'POST', body: { prefix: u + '/', limit: 100, offset: 0 } }); } catch (e) { if (e.status === 400 || e.status === 404) return; throw e; }
    const names = (l || []).filter(x => x.name).map(x => u + '/' + x.name); if (!names.length) return;
    const gone = await sb('/storage/v1/object/' + bucket, { method: 'DELETE', body: { prefixes: names } }); if (!gone || !gone.length) throw Error(t('Le serveur a refusé de supprimer les photos.', 'The server refused to delete the photos.'));
  }
}
A_.onlineWipe = async () => {
  if (await ask(t('Effacer tes données en ligne ?', 'Erase your online data?'), t('Le journal reste sur ce téléphone et tu seras déconnecté. Tes autres appareils gardent leur copie ; ils la renverront s’ils sont encore connectés.', 'The log stays on this phone and you will be signed out. Other devices keep their copy and will send it again if still signed in.'), [[t('Annuler', 'Cancel'), ''], [t('Effacer en ligne', 'Erase online'), 'danger']]) !== 1) return;
  try {
    clearTimeout(CLOUD.timer); if (syncing) await syncing; const u = me().id;
    for (const x of ['v4_shared?user_id', 'v4_links?from_id', 'v4_journals?user_id']) await sb('/rest/v1/' + x + '=eq.' + u, { method: 'DELETE' });
    await removeFiles(BUCKET); await KV.del('base:' + u); sb('/auth/v1/logout?scope=local', { method: 'POST' }).catch(() => {}); endSession(); CLOUD.cfg.owner = ''; CLOUD.cfg.up = []; cloudSave(); closeAll(() => { refresh(); toast(t('Données en ligne effacées', 'Online data erased')); });
  } catch (e) { toast(t('Effacement incomplet : ', 'Erase incomplete: ') + authError(e), 6000); }
};
A_.accountDel = () => openSheet({ render: () => ({ title: t('Supprimer mon compte', 'Delete my account'), body: `<div class="form" style="padding-top:8px"><p class="note">${t('Supprime définitivement le compte, ton journal, ton partage, tes nuits et tes photos en ligne, dans cette version <b>et dans l’ancienne</b>. Le journal de ce téléphone reste ici tant que tu ne l’effaces pas.', 'Permanently deletes the account and your online log, sharing, nights and photos, in this version <b>and the old one</b>. The log on this phone stays until you erase it.')}</p>${field(t('Ton mot de passe, pour confirmer', 'Your password, to confirm'), inp('delPass', 'password', '', ''))}</div>`, foot: `<button class="btn" data-a="sheetX">${t('Annuler', 'Cancel')}</button><button class="btn danger" data-a="accountDelGo">${t('Supprimer', 'Delete')}</button>` }) });
A_.accountDelGo = async (x, el) => {
  const u = me(), password = $('#delPass').value; if (!u || !password) return toast(t('Écris ton mot de passe.', 'Enter your password.')); el.disabled = true;
  try {
    await sb('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: u.email, password }, auth: false });
    try { await sb('/rest/v1/rpc/v4_delete_account', { method: 'POST', body: { go: false } }); }   /* vérifie que la suppression est possible avant de toucher à quoi que ce soit */
    catch (e) { if (notInstalled(e)) throw Error(t('le fichier supabase/v4.sql n’est pas encore installé sur le serveur. Rien n’a été supprimé.', 'supabase/v4.sql is not installed on the server yet. Nothing was deleted.')); throw e; }
    clearTimeout(CLOUD.timer); if (syncing) await syncing;
    await removeFiles(BUCKET); await removeFiles('photos'); await sb('/rest/v1/rpc/v4_delete_account', { method: 'POST', body: { go: true } });
    await KV.del('base:' + u.id); endSession(); Object.assign(CLOUD.cfg, { owner: '', up: [], v3done: '' }); cloudSave(); closeSheet(false); closeAll(() => { refresh(); toast(t('Compte supprimé', 'Account deleted'), 4000); });
  } catch (e) { el.disabled = false; toast(t('Suppression impossible : ', 'Could not delete: ') + authError(e), 6000); }
};

/* ---------- Ancienne version : une copie dans un seul sens, jamais d’écriture chez elle ---------- */
const oldVersionSection = () => { const z = v3Snapshot(); return !z && !me() ? '' : `<h2 class="sec">${t('Ancienne version', 'Old version')}</h2><p class="note">${t('Les deux versions sont indépendantes : ce que tu notes ici n’apparaît pas dans l’ancienne. Si tu as continué à noter là-bas, tu peux ajouter ces séances ici. Rien n’est supprimé, ni ici ni là-bas.', 'The two versions are independent: what you log here does not appear in the old one. If you kept logging there, you can add those workouts here. Nothing is deleted on either side.')}</p><button class="btn mt" data-a="fromOld">${ic('data', 20)}${t('Ajouter les nouveautés de l’ancienne version', 'Add what is new in the old version')}</button>`; };
A_.fromOld = async () => {
  try {
    const before = new Set(db.items.map(a => a.id)), z = v3Snapshot(); let found = !!z;
    if (!localEmpty()) await Copies.save('import', db);
    if (z) { await mergeIn(await KV.get('v3-base').catch(() => null) || null, C.copy(z), { keep: true }); await KV.put('v3-base', z); }
    if (me()) { const r = await v3Remote(); if (r) { found = true; await mergeIn(await KV.get('v3-online').catch(() => null) || null, C.copy(r), { keep: true }); await KV.put('v3-online', r); } }
    persist(); refresh(); const n = db.items.filter(a => !before.has(a.id)).length;
    toast(!found ? t('Aucun journal de l’ancienne version trouvé ici. Connecte-toi, ou restaure une sauvegarde JSON.', 'No old-version log found here. Sign in, or restore a JSON backup.') : n ? plural(n, 'séance ajoutée', 'séances ajoutées', 'workout added', 'workouts added') : t('Tout est déjà ici.', 'Everything is already here.'), 4000);
  } catch (e) { toast(authError(e), 5000); }
};
