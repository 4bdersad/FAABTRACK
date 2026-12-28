/* Sommeil automatique : un raccourci iPhone lit l’app Santé et envoie les nuits à Supabase (supabase/sommeil.sql).
   Ici : la mise en place (clé personnelle, étapes) et la lecture des nuits reçues, les siennes et celles du binôme.
   Une valeur saisie ou effacée à la main garde toujours la priorité sur la valeur automatique. */
'use strict';
const SLEEP = { last: null, on: false, missing: false, busy: false };
const sleepKey = () => { const k = CLOUD.cfg.sleepKey; return k && me() && k.u === me().id ? k.k : ''; };
const nightsOf = rows => Object.fromEntries((Array.isArray(rows) ? rows : []).filter(r => r && /^\d{4}-\d\d-\d\d$/.test(r.day) && Number.isInteger(r.minutes) && r.minutes > 0 && r.minutes <= 1440).map(r => [r.day, { m: r.minutes, bed: !!r.in_bed }]));
const noTable = e => e.status === 404 || /schema cache|does not exist/i.test(e.message);

function mergeNights(nights) {
  const auto = { ...(db.profile.sleepAuto || {}) }; let changed = false;
  for (const [d, n] of Object.entries(nights)) {
    const cur = (db.days[d] || {})[7], was = auto[d];
    if (cur == null ? was : !was || cur !== was.m) continue;   /* effacé ou saisi à la main : on n’y touche pas */
    if (cur === n.m && was.bed === n.bed) continue;
    db.days[d] = { ...db.days[d], 7: n.m }; auto[d] = n; changed = true;
  }
  if (!changed) return false;
  const min = C.addDays(C.iso(0), -45);
  db.profile.sleepAuto = Object.fromEntries(Object.entries(auto).filter(([d]) => d >= min));
  persist(); return true;
}
async function sleepPull() {
  const u = me(); if (!u) return;
  const q = '/rest/v1/sleep_nights?select=day,minutes,in_bed&day=gte.' + C.addDays(C.iso(0), -30) + '&user_id=eq.';
  let changed = false;
  try {
    const keys = await sb('/rest/v1/sleep_keys?select=last_at&user_id=eq.' + u.id), k = keys && keys[0], stamp = JSON.stringify([SLEEP.on, SLEEP.last]);
    SLEEP.missing = false; SLEEP.on = !!k; SLEEP.last = k ? k.last_at : null;
    if (JSON.stringify([SLEEP.on, SLEEP.last]) !== stamp && topL() && topL().type === 'sleepauto') changed = true;
    changed = mergeNights(nightsOf(await sb(q + u.id))) || changed;
    const pid = CLOUD.cfg.partnerId, theirs = pid ? nightsOf(await sb(q + pid)) : {};
    if (JSON.stringify(theirs) !== JSON.stringify(DUO.nights || {})) { DUO.nights = theirs; changed = true; }
  } catch (e) { if (noTable(e)) SLEEP.missing = true; else throw e; }
  if (changed && !draft) refresh();
}
const partnerBeforeSleep = cloudPartner;
cloudPartner = async function () { await partnerBeforeSleep(); await sleepPull(); };

/* ---------- Mise en place ---------- */
const copyRow = (l, v, shown) => `<button class="row tap" data-a="sleepCopy" data-x="${esc(v)}" aria-label="${t('Copier', 'Copy')} ${esc(l)}"><span class="ico">${ic('clipboard', 20)}</span><span><span class="t" style="display:block">${esc(l)}</span><span class="s" style="display:block;overflow-wrap:anywhere">${esc(shown || v)}</span></span><span class="v">${t('Copier', 'Copy')}</span></button>`;
A_.sleepCopy = async v => {
  try { await navigator.clipboard.writeText(v); toast(t('Copié', 'Copied')); }
  catch (e) { toast(t('Copie refusée : garde le doigt appuyé sur le texte pour le copier.', 'Copy blocked: press and hold the text to copy it.'), 4000); }
};
SCREENS.sleepauto = () => {
  const head = navBar(backBtn(), t('Sommeil automatique', 'Automatic sleep'), '', true);
  if (!me()) return head + `<main class="page"><p class="lead mt">${t('Connecte-toi d’abord : tes nuits arrivent sur ton compte FAABTRACK.', 'Sign in first: your nights arrive on your FAABTRACK account.')}</p><button class="btn primary mt" data-a="cloud">${t('Compte et partage', 'Account & sharing')}</button></main>`;
  const key = sleepKey(), who = DUO.view ? esc(partnerName()) : t('ton binôme', 'your partner');
  const intro = `<p class="lead mt">${t('Un raccourci sur ton iPhone lit tes nuits dans l’app Santé et les envoie ici. Tu l’installes une fois, ensuite tu ne saisis plus rien.', 'A shortcut on your iPhone reads your nights from the Health app and sends them here. Set it up once, then stop typing.')}</p>`;
  const missing = SLEEP.missing ? `<div class="banner mt"><b>${t('Il manque une étape côté serveur', 'One server step is missing')}</b><br>${t('Le fichier sommeil.sql doit être lancé une fois dans Supabase, puis rouvre FAABTRACK.', 'Run sommeil.sql once in Supabase, then reopen FAABTRACK.')}</div>` : '';
  if (!SLEEP.on && !key) return head + `<main class="page">${intro}${missing}
    <p class="note mt">${t('L’app Santé doit déjà contenir tes nuits, par exemple grâce à une Apple Watch portée la nuit ou une app de sommeil.', 'The Health app must already contain your nights, for example from an Apple Watch worn at night or a sleep app.')}</p>
    <p class="note">${t('En activant, la durée de tes nuits devient visible par ', 'Turning this on makes your sleep duration visible to ')}${who}. ${t('Tu peux couper ce partage à tout moment.', 'You can stop sharing at any time.')}</p>
    <button class="btn primary mt" data-a="sleepOn" ${SLEEP.busy ? 'disabled' : ''}>${t('Activer et partager', 'Turn on and share')}</button></main>`;
  const base = CLOUD.cfg.url.replace(/\/+$/, ''), step = (n, title, body) => `<h2 class="sec">${n}. ${title}</h2>${body}`, p = x => `<p class="note">${x}</p>`;
  const steps = key ? step(1, t('Crée le raccourci', 'Create the shortcut'), p(t('Dans l’app Raccourcis, touche +, puis ajoute l’action qui recherche des échantillons de santé (tape « santé »). Choisis le type <b>Analyse du sommeil</b> et ajoute le filtre <b>Date de début, dans les 7 derniers jours</b>.', 'In Shortcuts, tap +, then add <b>Find Health Samples</b>. Choose <b>Sleep Analysis</b> and add the filter <b>Start Date is in the last 7 days</b>.')) + `<a class="btn mt" href="shortcuts://create-shortcut">${t('Ouvrir Raccourcis', 'Open Shortcuts')}</a>`)
    + step(2, t('Ajoute l’envoi', 'Add the upload'), p(t('Ajoute l’action <b>Obtenir le contenu de l’URL</b>, colle l’adresse, puis déplie ses options : méthode <b>POST</b>, un en-tête nommé <b>apikey</b>, corps de la requête <b>JSON</b>.', 'Add <b>Get Contents of URL</b>, paste the address, then expand it: method <b>POST</b>, one header named <b>apikey</b>, request body <b>JSON</b>.')) + `<div class="grouped mt">${copyRow(t('Adresse', 'Address'), base + '/rest/v1/rpc/log_sleep')}${copyRow(t('Valeur de l’en-tête apikey', 'Value of the apikey header'), CLOUD.cfg.key)}</div>`)
    + step(3, t('Remplis les 4 champs JSON', 'Fill the 4 JSON fields'), p(t('Quatre champs de type Texte. Pour les trois derniers, insère la variable <b>Échantillons de santé</b>, puis touche-la pour choisir le détail indiqué.', 'Four Text fields. For the last three, insert the <b>Health Samples</b> variable, then tap it to pick the detail shown.')) + `<div class="grouped mt">${copyRow('cle', key, t('Ta clé personnelle : ', 'Your personal key: ') + key)}${copyRow('debuts', 'debuts', t('Échantillons de santé, Date de début', 'Health Samples, Start Date'))}${copyRow('fins', 'fins', t('Échantillons de santé, Date de fin', 'Health Samples, End Date'))}${copyRow('valeurs', 'valeurs', t('Échantillons de santé, Valeur', 'Health Samples, Value'))}</div>` + p(t('« Copier » donne la clé pour la première ligne, et le nom du champ pour les trois autres.', '“Copy” gives the key for the first row, and the field name for the other three.')))
    + step(4, t('Essaie-le', 'Try it'), p(t('Nomme-le <b>Sommeil FAABTRACK</b>, touche ▶ et accepte les autorisations. Tu dois lire « Sommeil envoyé à FAABTRACK ».', 'Name it <b>Sommeil FAABTRACK</b>, tap ▶ and allow access. You should read “Sommeil envoyé à FAABTRACK”.')))
    + step(5, t('Rends-le automatique', 'Make it automatic'), p(t('Dans Raccourcis, page <b>Automation</b>, touche +. Touche la puce <b>Automation</b> sous la recherche et choisis le déclencheur d’app <b>When [app] is Opened</b>, avec une app que tu ouvres chaque matin. Laisse <b>Automation</b> activé et <b>Notify</b> désactivé. Cherche ensuite <b>Run Shortcut</b> et choisis ton raccourci. Sur un iOS plus ancien : onglet Automatisation, +, App, Est ouverte, Exécuter immédiatement. L’iPhone bloque l’app Santé quand il est verrouillé : c’est pour cela que l’envoi se fait à l’ouverture d’une app.', 'In Shortcuts, <b>Automation</b> page, tap +. Tap the <b>Automation</b> chip under the search and choose the app trigger <b>When [app] is Opened</b>, with an app you open every morning. Leave <b>Automation</b> on and <b>Notify</b> off. Then search <b>Run Shortcut</b> and pick your shortcut. On an older iOS: Automation tab, +, App, Is Opened, Run Immediately. iPhone locks Health data while locked, which is why it runs when an app opens.')))
    : `<p class="note mt">${t('Le raccourci a été préparé sur un autre appareil. Pour le refaire ici, crée une nouvelle clé : l’ancienne ne marchera plus.', 'The shortcut was set up on another device. To redo it here, create a new key: the old one will stop working.')}</p>`;
  return head + `<main class="page">${intro}${missing}
    <div class="grouped mt"><div class="row"><span class="ico">${ic(SLEEP.last ? 'check' : 'moon', 20)}</span><span class="t">${SLEEP.last ? t('Dernier envoi ', 'Last upload ') + esc(new Date(SLEEP.last).toLocaleString(C.L.en ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) : t('En attente du premier envoi', 'Waiting for the first upload')}</span></div>
    <div class="row" style="grid-template-columns:minmax(0,1fr) auto"><span class="t">${t('Visible par ', 'Visible to ')}${who}</span><label class="switch"><input type="checkbox" data-in="shareSwitch" data-k="sleep" ${sharePrefs().sleep ? 'checked' : ''} aria-label="${t('Partager mon sommeil', 'Share my sleep')}"><i></i></label></div></div>
    ${steps}<div class="form mt"><button class="btn ghost" data-a="sleepOn">${t('Créer une nouvelle clé', 'Create a new key')}</button><button class="btn ghost danger" data-a="sleepOff">${t('Arrêter le sommeil automatique', 'Turn off automatic sleep')}</button></div></main>`;
};
A_.sleepOn = async () => {
  const u = me(); if (!u || SLEEP.busy) return;
  if (!SLEEP.on) {   /* clé déjà créée sur un autre téléphone : ne pas la remplacer sans prévenir */
    SLEEP.busy = true; await sleepPull().catch(() => {}); SLEEP.busy = false;
    if (SLEEP.on) return refresh();
  }
  const first = !SLEEP.on;
  if (!first && await ask(t('Créer une nouvelle clé ?', 'Create a new key?'), t('Ton raccourci actuel s’arrêtera tant que tu n’y auras pas collé la nouvelle clé.', 'Your current shortcut stops until you paste the new key into it.'), [[t('Annuler', 'Cancel'), ''], [t('Créer', 'Create'), '']]) !== 1) return;
  SLEEP.busy = true;
  try {
    const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''), k = hex(crypto.getRandomValues(new Uint8Array(16)));
    const h = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(k)));
    await sb('/rest/v1/sleep_keys?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: { user_id: u.id, key_hash: h } });
    CLOUD.cfg.sleepKey = { u: u.id, k }; cloudSave(); SLEEP.on = true; SLEEP.missing = false;
    if (first) { db.profile.share = { ...sharePrefs(), sleep: true }; persist(); }
  } catch (e) { if (noTable(e)) SLEEP.missing = true; else toast(e.message, 4000); }
  finally { SLEEP.busy = false; refresh(); }
};
A_.sleepOff = async () => {
  if (await ask(t('Arrêter le sommeil automatique ?', 'Turn off automatic sleep?'), t('Le raccourci ne pourra plus rien envoyer. Les nuits déjà reçues restent dans ton journal.', 'The shortcut can no longer send anything. Nights already received stay in your log.'), [[t('Annuler', 'Cancel'), ''], [t('Arrêter', 'Turn off'), 'danger']]) !== 1) return;
  try { await sb('/rest/v1/sleep_keys?user_id=eq.' + me().id, { method: 'DELETE' }); delete CLOUD.cfg.sleepKey; cloudSave(); SLEEP.on = false; SLEEP.last = null; toast(t('Arrêté', 'Turned off')); }
  catch (e) { toast(e.message, 4000); }
  refresh();
};

/* Entrée dans l’écran Sommeil. */
const sleepBeforeAuto = SCREENS.sleep;
SCREENS.sleep = (p, L) => {
  const d = dayOf(), a = (db.profile.sleepAuto || {})[d], v = (db.days[d] || {})[7];
  const src = a && a.m === v ? `<p class="note">${a.bed ? t('Reçu de l’app Santé : temps passé au lit, le sommeil n’était pas mesuré.', 'From the Health app: time in bed, sleep was not measured.') : t('Reçu de l’app Santé.', 'From the Health app.')}</p>` : '';
  return sleepBeforeAuto(p, L).replace('<div class="form mt">', () => `${src}<div class="grouped mt"><button class="row tap" data-a="open" data-x="sleepauto"><span class="ico">${ic('moon', 20)}</span><span class="t">${t('Sommeil automatique', 'Automatic sleep')}</span><span class="v">${SLEEP.on ? t('Activé', 'On') : t('Configurer', 'Set up')}</span></button></div><div class="form mt">`);
};
