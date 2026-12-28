/* FAABTRACK : partage à deux. Indépendant du service en ligne : app-cloud.js remplit DUO.view
   (ce que l’autre personne partage) et fournit window.remoteMedia(id) pour les photos. */
'use strict';
const DUO = { view: null, email: '', nights: {} };
const sharePrefs = () => ({ ...C.SHARE_DEFAULT, ...(db.profile.share || {}) });
let partnerCache = null, partnerJSON = '';
function partnerData() {
  if (!DUO.view) return null;
  const j = JSON.stringify([DUO.view, DUO.nights]); if (j === partnerJSON) return partnerCache;
  partnerJSON = j; partnerCache = C.partnerDb(DUO.view, BASE.length);
  /* Nuits envoyées par son raccourci : visibles sans que l’autre personne ait ouvert l’appli. */
  if (partnerCache) {
    const s = DUO.view.sleep || {}, has = (a, d) => Array.isArray(a) && a.includes(d), days = partnerCache.days = { ...partnerCache.days };
    for (const [d, n] of Object.entries(DUO.nights || {})) if (!has(s.off, d) && ((days[d] || {})[7] == null || has(s.auto, d))) days[d] = { ...days[d], 7: n.m };
  }
  return partnerCache;
}
/* Rend un écran avec le journal de l’autre personne à la place du sien, puis remet tout en place. */
function asPartner(fn) {
  const z = partnerData(); if (!z) return fn();
  const d0 = db, c0 = cat; db = z; cat = BASE.concat(z.extra);
  try { return fn(); } finally { db = d0; cat = c0; }
}
const partnerName = () => { const n = (DUO.view && DUO.view.name) || (DUO.email || '').split('@')[0].replace(/[._-]+/g, ' ').trim(); return n ? n.charAt(0).toUpperCase() + n.slice(1) : t('Ton binôme', 'Your partner'); };
/* Sommeil : les 14 derniers jours d’une personne. */
const nights14 = x => Array.from({ length: 14 }, (_, k) => { const day = C.addDays(C.iso(0), k - 13); return { day, v: (x.days[day] || {})[7] }; });
function theirSleep(z) {
  const l = nights14(z), wk = l.slice(7).filter(n => n.v != null); if (!l.some(n => n.v != null)) return '';
  const last = l[13].v;
  return `<h2 class="sec">${t('Son sommeil', 'Their sleep')}</h2>${facts([[t('Cette nuit', 'Last night'), last != null ? C.hm(last) : '—'], [t('Moyenne sur 7 jours', '7-day average'), wk.length ? C.hm(C.sum(wk, n => n.v) / wk.length) : '—'], [t('Nuits reçues', 'Nights received'), wk.length + ' / 7']])}<div class="mt">${barChart(l.map(n => (n.v || 0) / 60), l.map(n => C.shortDate(n.day)), (h, f) => (f ? C.hm(h * 60) : C.num(h, 0) + ' h'), { label: t('Son sommeil sur 14 jours', 'Their sleep over 14 days') })}</div>`;
}
function sleepPair(z) {
  const A = nights14(db)[13].v, B = nights14(z)[13].v; if (A == null && B == null) return '';
  const M = Math.max(A || 0, B || 0) || 1, line = (n, v, c) => `<div class="cmp-r ${c}"><span>${esc(n)}</span><i style="--w:${(v || 0) / M * 100}%"></i><b>${v != null ? C.hm(v) : '—'}</b></div>`;
  return `<h2 class="sec">${t('Votre nuit', 'Your night')}</h2><button class="card sleep2" data-a="duo">${line(myName(), A, '')}${line(partnerName(), B, 'her')}</button>`;
}
const weekCount = x => x.items.filter(a => C.weekStart(a.day) === C.weekStart(C.iso(0))).length;

SCREENS.duo = () => {
  const z = partnerData();
  if (!z) return navBar(backBtn(), 'Duo', '', true) + `<main class="page">${emptyState('profile', t('Rien de partagé pour l’instant', 'Nothing shared yet'), t('Connectez-vous chacun dans Préférences → Compte et partage, puis indiquez l’e-mail de l’autre.', 'Each of you signs in under Preferences → Account & sharing, then enters the other’s email.'), `<button class="btn primary" data-a="cloud">${t('Compte et partage', 'Account & sharing')}</button>`)}</main>`;
  const both = [weekMinutes(db), weekMinutes(z)], one = (x, k) => C.weekly(x, 1, k)[0].v;
  const rows = [
    [t('Séances', 'Workouts'), weekCount(db), weekCount(z), v => C.num(v, 0)],
    [t('Durée', 'Duration'), one(db, 'duration'), one(z, 'duration'), v => C.hm(v * 60)],
    [t('Volume muscu', 'Strength volume'), one(db, 'volume'), one(z, 'volume'), v => C.num(Math.round(v)) + ' kg'],
    [t('Course', 'Running'), one(db, 'run'), one(z, 'run'), v => C.num(v, 1) + ' km']];
  const bars = rows.map(([k, A, B, f]) => { const M = Math.max(A, B) || 1; return `<div class="cmp"><div class="cmp-k">${k}</div><div class="cmp-r"><span>${t('Toi', 'You')}</span><i style="--w:${A / M * 100}%"></i><b>${f(A)}</b></div><div class="cmp-r her"><span>${esc(partnerName())}</span><i style="--w:${B / M * 100}%"></i><b>${f(B)}</b></div></div>`; }).join('');
  const theirs = C.weekly(z, 8, 'duration');
  const feed = asPartner(() => C.ordered(db).slice(0, 15).map(a => sessionCard(a).replace('data-a="session"', 'data-a="duoSession"')).join(''));
  return navBar(backBtn(), esc(partnerName()), '', true) + `<main class="page">
    ${hero(t('Cette semaine', 'This week'), weekCount(z), weekCount(z) > 1 ? t('séances', 'workouts') : t('séance', 'workout'))}${weekBars(both, t('Minutes d’entraînement par jour', 'Training minutes per day'))}<div class="card">${bars}</div>
    ${theirSleep(z)}
    <h2 class="sec">${t('Ses 8 dernières semaines', 'Their last 8 weeks')}</h2>${barChart(theirs.map(x => x.v), theirs.map(x => C.shortDate(x.w)), (h, full) => (full ? C.hm(h * 60) : C.num(h, 1) + ' h'))}
    <h2 class="sec">${t('Ses dernières séances', 'Their latest workouts')}</h2>${feed ? `<div class="feed rows">${feed}</div>` : `<p class="note">${t('Aucune séance partagée.', 'No shared workouts.')}</p>`}
    <p class="note mt">${t('Tu vois seulement ce que ton binôme choisit de partager, en lecture seule.', 'You only see what your partner chooses to share, read-only.')}</p></main>`;
};
A_.duo = () => push('duo');
A_.duoSession = x => push('session', { id: x, partner: true });
const sessionScreenBase = SCREENS.session;
SCREENS.session = (p, L) => {
  if (!p.partner) return sessionScreenBase(p, L);
  return asPartner(() => sessionScreenBase(p, L)).replace(/<button class="pill icon" data-a="sessionMenu"[\s\S]*?<\/button>/, '');
};

/* ---------- Photos : celles des séances et celles postées à part, des deux personnes ---------- */
const initials = n => (String(n || '').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2) || '·').toUpperCase();
const face = (x, n) => `<span class="avatar">${x.profile && x.profile.avatar ? `<img alt="" src="${esc(x.profile.avatar)}">` : esc(initials(n))}</span>`;
const myName = () => (db.profile.name || '').trim() || t('Moi', 'Me');
function moments() {
  const of = (x, who) => [
    ...x.items.flatMap(a => (a.pics || []).map(pic => ({ who, pic, day: a.day, ses: a.id, text: a.name || sportName(a) }))),
    ...C.cleanPosts(x.profile && x.profile.posts).map(p => ({ who, pic: p.pic, day: p.day, post: p.id, text: p.text }))];
  const z = partnerData(), all = [...of(db, 0), ...(z ? of(z, 1) : [])];
  return all.map((m, k) => [m, k]).sort((a, b) => (a[0].day < b[0].day ? 1 : a[0].day > b[0].day ? -1 : b[1] - a[1])).map(x => x[0]);
}
const whoName = m => (m.who ? partnerName() : t('Moi', 'Me'));
const wall = list => `<div class="wall">${list.map(m => `<button data-a="moment" data-x="${esc(m.pic)}" aria-label="${t('Agrandir la photo', 'Open photo')}"><span class="ph"><img alt="" data-media="${esc(m.pic)}"></span><span class="by"><b>${esc(whoName(m))}</b>${esc(m.text ? m.text + ' · ' : '')}${esc(C.shortDate(m.day))}</span></button>`).join('')}</div>`;
const postBtn = cls => `<label class="btn ${cls}">${ic('image', 20)}<span>${t('Poster une photo', 'Post a photo')}</span><input class="sr" type="file" accept="image/*" data-in="postPic"></label>`;
A_.postPic = async (v, el) => {
  const f = el.files[0]; el.value = ''; if (!f) return;
  let data; try { data = await compressImage(f); } catch (e) { return toast(t('Photo illisible.', 'Unreadable photo.')); }
  openSheet({ data, render: () => ({ title: t('Poster une photo', 'Post a photo'), body: `<img class="preview" alt="" src="${data}">${field(t('Légende (facultative)', 'Caption (optional)'), '<input id="postText" class="inp" maxlength="140" autocomplete="off">')}<p class="note mt">${!DUO.view ? t('Ton binôme la verra dès que vos comptes seront reliés.', 'Your partner will see it once your accounts are linked.') : sharePrefs().photos ? t('Visible par ', 'Visible to ') + esc(partnerName()) + '.' : t('Le partage de tes photos est coupé : elle reste visible sur ton compte uniquement.', 'Photo sharing is off: only you will see it.')}</p>`, foot: `<button class="btn" data-a="sheetX">${t('Annuler', 'Cancel')}</button><button class="btn primary" data-a="postSend">${t('Poster', 'Post')}</button>` }) });
};
A_.postSend = async () => {
  const sh = topSheet(); if (!sh || !sh.spec.data || sh.sent) return; sh.sent = true;
  const pic = 'pic-' + C.uid(), text = $('#postText').value.trim();
  try { await Media.put(pic, sh.spec.data); } catch (e) { sh.sent = false; return toast(t('Stockage plein : photo non enregistrée.', 'Storage full: photo not saved.')); }
  db.profile.posts = [...C.cleanPosts(db.profile.posts), { id: C.uid(), day: C.iso(0), pic, text }];
  if (!persist()) { db.profile.posts.pop(); Media.del(pic).catch(() => {}); sh.sent = false; return; }
  if (topSheet() === sh) closeSheet(false); refresh(); toast(t('Photo postée', 'Photo posted'));
};
A_.moment = x => push('moment', { pic: x });
SCREENS.moment = p => {
  const m = moments().find(x => x.pic === p.pic); if (!m) return navBar(backBtn(), 'Photo') + `<main class="page">${emptyState('image', t('Cette photo n’est plus partagée', 'This photo is no longer shared'))}</main>`;
  return navBar(backBtn(), esc(whoName(m)), '', true) + `<main class="page"><div class="moment"><span class="ph"><img alt="" data-media="${esc(m.pic)}"></span></div>
    ${m.text ? `<h1 class="big mt">${esc(m.text)}</h1>` : ''}<p class="lead">${esc(C.fmtDate(m.day))}</p>
    ${m.ses ? `<button class="btn mt" data-a="${m.who ? 'duoSession' : 'session'}" data-x="${esc(m.ses)}">${t('Voir la séance', 'View workout')}</button>` : ''}
    ${m.post && !m.who ? `<button class="btn danger mt" data-a="postDel" data-x="${esc(m.post)}">${t('Supprimer la photo', 'Delete photo')}</button>` : ''}</main>`;
};
A_.postDel = async x => {
  if (await ask(t('Supprimer cette photo ?', 'Delete this photo?'), t('Elle disparaît aussi chez ton binôme.', 'It also disappears for your partner.'), [[t('Annuler', 'Cancel'), ''], [t('Supprimer', 'Delete'), 'danger']]) !== 1) return;
  const p = C.cleanPosts(db.profile.posts).find(q => q.id === x); if (!p) return;
  db.profile.posts = db.profile.posts.filter(q => q.id !== x); Media.del(p.pic).catch(() => {}); persist(); back(); toast(t('Photo supprimée', 'Photo deleted'));
};
SCREENS.moments = () => { const l = moments(); return navBar(backBtn(), t('Nos photos', 'Our photos'), '', true) + `<main class="page"><div class="mt">${postBtn('primary')}</div><div class="mt">${l.length ? wall(l) : emptyState('image', t('Aucune photo', 'No photos yet'))}</div></main>`; };

/* ---------- Accueil : moi et mon binôme ---------- */
/* La dernière séance de l’autre, en entier sur l’Accueil. */
function theirWorkout() {
  return asPartner(() => {
    const a = C.ordered(db)[0]; if (!a) return '';
    const facts3 = [[t('Durée', 'Duration'), fmtDur(C.duration(a))], [a.s ? 'Distance' : 'Volume', fmtVol(a)], a.s ? [t('Allure', 'Pace'), paceLabel(a)] : [t('Séries', 'Sets'), C.totalSets(a)]];
    const best = b => b.sets.filter(x => x.kind !== 1).reduce((m, x) => (!m || C.setKg(x) > C.setKg(m) ? x : m), null) || b.sets[0];
    const lines = a.s ? a.blocks.map(b => `<li><span>${b.n > 1 ? b.n + ' × ' : ''}${C.num(b.m, 0)} m</span><em>${C.clock(C.blockMoving(b))}</em></li>`) : a.blocks.map(b => `<li><span>${b.sets.length} × ${exName(b.i)}</span><em>${b.sets.length ? restSet(best(b)) : ''}</em></li>`);
    return `<button class="theirs" data-a="duoSession" data-x="${esc(a.id)}"><span class="h">${face(db, partnerName())}<span><b>${sessionName(a)}</b><small>${esc(C.fmtDate(a.day))}</small></span>${ic('right', 18, 'faint')}</span><span class="trio">${facts3.map(([k, v]) => `<span><small>${k}</small><b>${v}</b></span>`).join('')}</span><ul>${lines.slice(0, 4).join('')}</ul>${lines.length > 4 ? `<small>+ ${a.s ? plural(lines.length - 4, 'bloc', 'blocs', 'block', 'blocks') : plural(lines.length - 4, 'exercice', 'exercices', 'exercise', 'exercises')}</small>` : ''}</button>`;
  });
}
TABS.home = () => {
  const today = C.iso(0), ws = C.weekStart(today), items = C.ordered(db), z = partnerData(), y = db.days[today] || {};
  const mine = weekCount(db), theirs = z ? weekCount(z) : 0, n = mine + theirs, mins = x => fmtDur(C.sum(x.items.filter(a => a.day >= ws), C.duration));
  const who = (x, name, k, cls, a) => `<button class="${cls}" data-a="${a}">${face(x, name)}<b>${esc(name)}</b><small>${plural(k, 'séance', 'séances', 'workout', 'workouts')}<br>${k ? mins(x) : t('rien cette semaine', 'nothing this week')}</small></button>`;
  const pair = z ? `<div class="pair">${who(db, myName(), mine, 'mine', 'myProfile')}${who(z, partnerName(), theirs, 'hers duo-card', 'duo')}</div>`
    : `<div class="card pad mt2"><b class="big">${t('Ajoute ton binôme', 'Add your partner')}</b><p>${t('Reliez vos deux comptes : cette page montrera ses séances et vos photos à tous les deux.', 'Link your two accounts: this page will show their workouts and photos from both of you.')}</p><button class="btn" data-a="cloud">${t('Compte et partage', 'Account & sharing')}</button></div>`;
  const last = z ? theirWorkout() : '', pics = moments();
  const plan = db.plans[0], rec = [
    ['nutrition', 'food', t('Nutrition', 'Nutrition'), y[6] ? C.num(C.kcal(y[6]), 0) + ' kcal' : t('À noter', 'Not logged')],
    ['sleep', 'moon', t('Sommeil', 'Sleep'), y[7] != null ? C.hm(y[7]) : t('À noter', 'Not logged')],
    ['readiness', 'pulse', t('État de forme', 'Readiness'), y[9] != null ? y[9] + '/5' : t('À noter', 'Not logged')],
    ['cycle', 'drop', t('Cycle', 'Cycle'), cycleLine()]];
  return `<main class="page"><div class="bar"><h1><span>${t('Accueil', 'Home')}</span></h1></div><p class="lead">${esc((x => x.charAt(0).toUpperCase() + x.slice(1))(C.fmtDate(today, { weekday: 'long', day: 'numeric', month: 'long' })))}</p>
    ${homeNotice()}
    ${reducedMotion() ? `<div class="banner mt"><b>${t('Animations coupées', 'Animations are off')}</b><br>${t('Ton téléphone est réglé sur « Réduire les animations ». Tu peux les activer seulement pour FAABTRACK.', 'Your phone is set to Reduce Motion. You can turn animations on for FAABTRACK only.')}<button class="btn primary mt" data-a="motionOn">${t('Activer les animations', 'Turn on animations')}</button></div>` : ''}
    ${hero(z ? t('Cette semaine, à vous deux', 'This week, the two of you') : t('Cette semaine', 'This week'), n, n > 1 ? t('séances', 'workouts') : t('séance', 'workout'))}
    ${z ? pair : ''}
    ${n ? weekBars(z ? [weekMinutes(db), weekMinutes(z)] : [weekMinutes(db)], t('Minutes d’entraînement par jour', 'Training minutes per day')) : ''}
    <button class="btn ghost" data-a="open" data-x="weeks">${t('Historique par semaine', 'Weekly history')}</button>
    ${perfCard()}
    <h2 class="sec">${t('Aujourd’hui', 'Today')}</h2><div class="card pad">${plan ? `<b class="big">${sessionName(plan)}</b><p>${routineSummary(plan)}</p><button class="btn primary" data-a="useRoutine" data-x="${esc(plan.id)}">` : `<b class="big">${t('Prêt à t’entraîner ?', 'Ready to train?')}</b><p>${t('Le chrono démarre tout de suite, tu ajoutes les exercices au fur et à mesure.', 'The timer starts right away; add exercises as you go.')}</p><button class="btn primary" data-a="liveStart" data-x="0">`}${ic('pulse', 20)}${t('Démarrer la séance', 'Start workout')}</button></div>
    ${z ? sleepPair(z) : ''}
    ${z ? `<h2 class="sec">${t('Dernière séance de ', 'Latest workout: ')}${esc(partnerName())}</h2>${last || `<p class="note">${t('Aucune séance partagée pour l’instant.', 'No shared workouts yet.')}</p>`}${last ? `<button class="btn ghost" data-a="duo">${t('Voir toutes ses séances', 'See all their workouts')}</button>` : ''}` : ''}
    <h2 class="sec">${z ? t('Nos photos', 'Our photos') : t('Mes photos', 'My photos')}${pics.length > 5 ? `<button class="link blue" data-a="open" data-x="moments">${t('Tout voir', 'See all')}</button>` : ''}</h2>
    ${pics.length ? wall(pics.slice(0, 5)) : `<p class="note">${z ? t('Les photos que vous postez et celles de vos séances apparaissent ici.', 'Photos you post and photos from your workouts appear here.') : t('Les photos que tu ajoutes et celles de tes séances apparaissent ici.', 'Photos you add and photos from your workouts appear here.')}</p>`}${postBtn('mt')}
    <h2 class="sec">${t('Récupération', 'Recovery')}<button class="link blue" data-a="open" data-x="recovery">${t('Tout voir', 'See all')}</button></h2>
    <div class="feed rows">${rec.map(([k, i, l, v]) => `<button class="srow card-row" data-a="open" data-x="${k}">${ic(i)}<span class="m">${l}</span><em>${v}</em></button>`).join('')}</div>
    ${items.length ? `<h2 class="sec">${t('Mes dernières séances', 'My recent workouts')}</h2>${feedOf(items.slice(0, 5))}${items.length > 5 ? `<button class="btn ghost" data-a="tab" data-x="profile">${t('Tout l’historique dans Profil', 'Full history in Profile')}</button>` : ''}` : ''}${z ? '' : pair}</main>`;
};
A_.myProfile = () => A_.tab('profile');

/* Ce que l’autre voit. Séances et photos oui ; nutrition, sommeil, énergie et cycle non, par défaut. */
const SHARE_ROWS = () => [['workouts', t('Mes séances et performances', 'My workouts and performance')], ['photos', t('Mes photos et mon portrait', 'My photos and profile picture')], ['notes', t('Mes notes de séance', 'My workout notes')], ['nutrition', t('Ma nutrition et mon poids', 'My nutrition and weight')], ['sleep', t('Mon sommeil', 'My sleep')], ['energy', t('Mon énergie du jour', 'My daily energy')], ['cycle', t('Mon suivi du cycle', 'My cycle tracking')]];
const shareSection = () => `<h2 class="sec">${t('Ce que mon binôme voit', 'What my partner sees')}</h2><div class="grouped">${SHARE_ROWS().map(([k, l]) => `<div class="row" style="grid-template-columns:minmax(0,1fr) auto"><span class="t">${l}</span><label class="switch"><input type="checkbox" data-in="shareSwitch" data-k="${k}" ${sharePrefs()[k] ? 'checked' : ''} aria-label="${esc(l)}"><i></i></label></div>`).join('')}</div>`;
A_.shareSwitch = (v, el) => { const P = { ...sharePrefs(), [el.dataset.k]: el.checked }; if (!P.workouts) P.photos = false; db.profile.share = P; persist(); refresh(); };
A_.shareSwitchChange = () => {};
