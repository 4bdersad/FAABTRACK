/* FAABTRACK : premier lancement, messages de l’Accueil, mode hors ligne et mise à jour. Chargé en dernier. */
'use strict';
const WELCOME = 'faabtrack-4-accueil';
const flag = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return '1'; } };

/* ---------- Bienvenue ---------- */
SCREENS.welcome = () => `<main class="page welcome"><div class="w-top"><div class="w-mark">FAABTRACK</div><h1>${t('Toute ta performance, dans un seul journal', 'All your performance, in one log')}</h1><p class="lead">${t('Musculation, course, natation, préparation physique, nutrition et sommeil. Tu notes tes séances, FAABTRACK montre ce qui progresse.', 'Strength, running, swimming, conditioning, nutrition and sleep. You log your sessions, FAABTRACK shows what is improving.')}</p></div>
  <div class="form">${field(t('Ton prénom (facultatif)', 'Your first name (optional)'), `<input class="inp" id="wName" maxlength="40" autocomplete="given-name" value="${esc(db.profile.name)}">`)}<button class="btn primary" data-a="welcomeGo">${t('Commencer', 'Get started')}</button></div>
  <h2 class="sec">${t('Tu as déjà un journal ?', 'Already have a log?')}</h2><div class="grouped">
  <button class="row tap" data-a="welcomeSign"><span class="ico">${ic('profile', 20)}</span><span><span class="t" style="display:block">${t('Me connecter', 'Sign in')}</span><span class="s" style="display:block">${t('Même compte que l’ancienne version : ton journal est copié ici.', 'Same account as the old version: your log is copied here.')}</span></span>${ic('right', 18, 'chev')}</button>
  <label class="row tap"><span class="ico">${ic('data', 20)}</span><span><span class="t" style="display:block">${t('Restaurer une sauvegarde', 'Restore a backup')}</span><span class="s" style="display:block">${t('Fichier JSON de FAABTRACK', 'FAABTRACK JSON file')}</span></span>${ic('right', 18, 'chev')}<input class="sr" type="file" accept=".json,application/json" data-in="welcomeFile"></label>
  <label class="row tap"><span class="ico">${ic('data', 20)}</span><span><span class="t" style="display:block">${t('Importer mes séances Hevy', 'Import my Hevy workouts')}</span><span class="s" style="display:block">workout_data.csv</span></span>${ic('right', 18, 'chev')}<input class="sr" type="file" accept=".csv,text/csv,text/plain" data-in="welcomeHevy"></label></div>
  <p class="note mt">${t('Ton journal reste sur cet appareil tant que tu ne crées pas de compte.', 'Your log stays on this device until you create an account.')} <button class="link" data-a="open" data-x="privacy">${t('Confidentialité', 'Privacy')}</button></p>
  <div class="seg-wrap mt">${seg([['fr', 'Français'], ['en', 'English']], C.L.en ? 'en' : 'fr', 'lang')}</div></main>`;
const welcomeName = () => { const n = $('#wName'); if (n && n.value.trim() !== db.profile.name) { db.profile.name = n.value.trim(); persist(); } flag(WELCOME, '1'); };
A_.welcomeGo = () => { welcomeName(); back(); };
A_.welcomeSign = () => { welcomeName(); push('cloud'); };
A_.welcomeFile = A_.welcomeHevy = () => {};
A_.welcomeFileChange = async (v, el) => { welcomeName(); await A_.restoreFile(v, el); if (db.items.length || db.plans.length) closeAll(refresh); };
A_.welcomeHevyChange = async (v, el) => { welcomeName(); await A_.hevyCsv(v, el); if (db.items.length) closeAll(refresh); };

/* ---------- Messages de l’Accueil : un seul à la fois ---------- */
function homeNotice() {
  const b = (title, text, btn) => `<div class="banner mt"><b>${title}</b><br>${text}${btn || ''}</div>`;
  if (!storageOK) return b(t('Enregistrement impossible sur ce téléphone', 'Cannot save on this phone'), t('Le stockage est plein ou bloqué (navigation privée ?). Exporte ton journal avant de fermer.', 'Storage is full or blocked (private browsing?). Export your log before closing.'), `<button class="btn small mt" data-a="backup">${t('Exporter', 'Export')}</button>`);
  if (me() && CLOUD.state === 'error') return b(t('Synchronisation arrêtée', 'Sync stopped'), esc(CLOUD.err) + ' ' + t('Ton journal est gardé ici.', 'Your log is kept here.'), `<button class="btn small mt" data-a="cloud">${t('Voir', 'Review')}</button>`);
  if (flag('faabtrack-4-copie') === '1') return b(t('Bienvenue dans la nouvelle version', 'Welcome to the new version'), t('Ton journal a été copié depuis l’ancienne, qui reste intacte à son adresse. Ce que tu notes ici ne s’ajoute pas là-bas.', 'Your log was copied from the old one, which stays intact at its own address. What you log here is not added there.'), `<button class="btn small mt" data-a="noticeOk">${t('Compris', 'Got it')}</button>`);
  return '';
}
A_.noticeOk = () => { flag('faabtrack-4-copie', '0'); refresh(); };

/* ---------- Hors ligne et mise à jour ---------- */
const UPD = { reg: null, ready: false };
const quiet = () => !draft && !layers.length && !sheets.length && !AI.busy && !(document.activeElement && document.activeElement.matches('input, textarea'));
/* Une nouvelle version s’installe en arrière-plan ; elle ne prend la place qu’à un moment où rien n’est en cours. */
function applyUpdate(force) { const w = UPD.reg && UPD.reg.waiting; if (!w || !(force || quiet())) return; UPD.reload = true; w.postMessage('activer'); }
async function startWorker() {
  if (!('serviceWorker' in navigator) || !window.FAAB_VERSION || location.protocol !== 'https:' && location.hostname !== '127.0.0.1') return;
  try {
    const had = !!navigator.serviceWorker.controller, reg = UPD.reg = await navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' });
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && UPD.reload) { UPD.reload = false; location.reload(); } });
    const seen = w => w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) { UPD.ready = true; applyUpdate(); } });
    seen(reg.installing); reg.addEventListener('updatefound', () => seen(reg.installing)); if (reg.waiting && had) { UPD.ready = true; applyUpdate(); }
    const check = () => { if (document.visibilityState !== 'visible') return; if (UPD.ready) applyUpdate(); else if (navigator.onLine) reg.update().catch(() => {}); };
    document.addEventListener('visibilitychange', check); setInterval(check, 600000);
  } catch (e) { console.warn('Mode hors ligne indisponible', e); }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});   /* demande au navigateur de ne pas vider le stockage tout seul */
}
function netBadge() { let n = $('.offline'); if (navigator.onLine) return n && n.remove(); if (!n) { n = document.createElement('div'); n.className = 'offline'; n.setAttribute('role', 'status'); document.body.append(n); } n.textContent = t('Hors ligne · tout est gardé sur ce téléphone', 'Offline · everything is kept on this phone'); }
addEventListener('online', netBadge); addEventListener('offline', netBadge); netBadge();
A_.appUpdate = () => { if (UPD.ready) applyUpdate(true); else if (UPD.reg) UPD.reg.update().then(() => toast(UPD.reg.installing || UPD.reg.waiting ? t('Nouvelle version en cours d’installation', 'New version installing') : t('Tu as la dernière version', 'You have the latest version'))).catch(() => toast(t('Pas de réseau.', 'No network.'))); else toast(t('Mise à jour automatique indisponible ici.', 'Automatic updates unavailable here.')); };
const settingsBeforeStart = SCREENS.settings;
SCREENS.settings = (p, L) => settingsBeforeStart(p, L).replace(/<p class="note mt">FAABTRACK [^<]*<\/p>/, m => `<div class="grouped mt"><button class="row tap" data-a="appUpdate"><span class="ico">${ic('clock', 20)}</span><span class="t">${t('Rechercher une mise à jour', 'Check for updates')}</span><span class="v">${UPD.ready ? t('Prête', 'Ready') : ''}</span></button></div>${m}`);

if (fromV3) { flag('faabtrack-4-copie', '1'); flag(WELCOME, '1'); refresh(); }
else if (localEmpty() && !db.profile.name && !me() && !flag(WELCOME) && !location.hash.includes('access_token') && (!navigator.webdriver || window.FAAB_TEST)) push('welcome');
else refresh();
startWorker();
