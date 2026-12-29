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
  return `<h2 class="sec">${t('Son sommeil', 'Their sleep')}</h2>${facts([[t('Cette nuit', 'Last night'), last != null ? C.hm(last) : '—'], [t('Moyenne sur 7 jours', '7-day average'), wk.length ? C.hm(C.sum(wk, n => n.v) / wk.length) : '—'], [t('Nuits reçues', 'Nights received'), wk.length + ' / 7']])}<div class="mt">${barChart(l.map(n => (n.v || 0) / 60), l.map(n => C.shortDate(n.day)), (h, f) => (f ? C.hm(h * 60) : C.num(h, 0) + ' h'), { label: t('Son sommeil sur 14 jours', 'Their sleep over 14 days'), tap: { a: 'duoDay', keys: l.map(n => n.day), none: t('nuit non reçue', 'not received') } })}</div>`;
}
function sleepPair(z) {
  const A = nights14(db)[13].v, B = nights14(z)[13].v; if (A == null && B == null) return '';
  const M = Math.max(A || 0, B || 0) || 1, line = (n, v, c) => `<div class="cmp-r ${c}"><span>${esc(n)}</span><i style="--w:${(v || 0) / M * 100}%"></i><b>${v != null ? C.hm(v) : '—'}</b></div>`;
  return `<h2 class="sec">${t('Votre nuit', 'Your night')}</h2><button class="card sleep2" data-a="open" data-x="days">${line(myName(), A, '')}${line(partnerName(), B, 'her')}</button>`;
}
const duoRow = (a, i, l, v) => `<button class="row tap" data-a="${a}"><span class="ico">${ic(i, 20)}</span><span class="t">${l}</span><span class="v">${v}${ic('right', 18, 'chev')}</span></button>`;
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
    ${hero(t('Cette semaine', 'This week'), weekCount(z), weekCount(z) > 1 ? t('séances', 'workouts') : t('séance', 'workout'))}${weekBars(both, t('Minutes d’entraînement par jour', 'Training minutes per day'), undefined, { a: 'duoDay', keys: weekDays(C.weekStart(C.iso(0))) })}<div class="card">${bars}</div>
    <div class="grouped mt2">${duoRow('duoRoutines', 'clipboard', t('Ses routines', 'Their routines'), z.plans.length || '')}${duoRow('duoDays', 'moon', t('Son historique jour par jour', 'Their day-by-day history'), '')}</div>
    ${theirSleep(z)}
    <h2 class="sec">${t('Ses 8 dernières semaines', 'Their last 8 weeks')}</h2>${barChart(theirs.map(x => x.v), theirs.map(x => C.shortDate(x.w)), (h, full) => (full ? C.hm(h * 60) : C.num(h, 1) + ' h'), { tap: { a: 'duoWeek', keys: theirs.map(x => x.w) } })}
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
const postBtn = cls => `<button class="btn ${cls}" data-a="postPic" aria-label="${t('Poster une photo', 'Post a photo')}">${ic('image', 20)}<span>${t('Poster une photo', 'Post a photo')}</span></button>`;
const badPhoto = () => toast(t('Cette photo ne s’ouvre pas. Essaie avec une autre.', 'This photo cannot be opened. Try another one.'), 4000);
const seenBy = ok => (!DUO.view ? t('Ton binôme la verra dès que vos comptes seront reliés.', 'Your partner will see it once your accounts are linked.') : ok ? t('Visible par ', 'Visible to ') + esc(partnerName()) : t('Partage des photos coupé : visible par toi seulement.', 'Photo sharing is off: only you see it.'));
/* Le panneau s’ouvre tout de suite ; la photo arrive dès qu’elle est réduite. L’aperçu est exactement la publication. */
A_.postPic = () => pickPhoto(async f => {
  const st = { data: '', text: '' };
  const sh = openSheet({ st, calm: true, render: () => ({ title: t('Nouvelle photo', 'New photo'), body: `<div class="compose">${st.data ? postCard({ who: 0, day: C.iso(0), text: st.text, pics: [], src: st.data }) : `<div class="shot wait" role="status">${t('Préparation de la photo…', 'Preparing the photo…')}</div>`}<input id="postText" class="inp" data-in="postText" maxlength="140" autocomplete="off" enterkeyhint="done" placeholder="${t('Ajouter une légende', 'Add a caption')}" aria-label="${t('Légende', 'Caption')}"><p class="note">${seenBy(sharePrefs().photos)}</p></div>`, footClass: 'stack', foot: `<button class="btn primary" data-a="postSend" ${st.data ? '' : 'disabled'}>${t('Poster', 'Post')}</button>` }) });
  try { st.data = await compressImage(f); } catch (e) { if (topSheet() === sh) closeSheet(false); return badPhoto(); }
  if (sheets.includes(sh)) paintSheet(sh);
});
A_.postText = v => { const sh = topSheet(); if (!sh || !sh.spec.st) return; sh.spec.st.text = v.trim(); const n = $('.txt', sh.el); if (n) n.textContent = sh.spec.st.text; sh.key = sheetKey(sh.spec.render()); };
A_.postSend = async () => {
  const sh = topSheet(), st = sh && sh.spec.st; if (!st || !st.data || sh.sent) return; sh.sent = true;
  const pic = 'pic-' + C.uid();
  try { await Media.put(pic, st.data); } catch (e) { sh.sent = false; return toast(t('Stockage plein : photo non enregistrée.', 'Storage full: photo not saved.')); }
  db.profile.posts = [...C.cleanPosts(db.profile.posts), { id: C.uid(), day: C.iso(0), pic, text: st.text }];
  if (!persist()) { db.profile.posts.pop(); Media.del(pic).catch(() => {}); sh.sent = false; return; }
  if (topSheet() === sh) closeSheet(false); refresh(); toast(t('Photo postée', 'Photo posted'));
  const top = !layers.length && S.tab === 'home' && $('.pane[data-tab=home] .posts'), pane = top && top.closest('.pane'); if (top) pane.scrollTo({ top: pane.scrollTop + top.getBoundingClientRect().top - 120, behavior: reducedMotion() ? 'auto' : 'smooth' });
};
A_.moment = x => push('moment', { pic: x });
SCREENS.moment = p => {
  const m = moments().find(x => x.pic === p.pic); if (!m) return navBar(backBtn(), 'Photo') + `<main class="page">${emptyState('image', t('Cette photo n’est plus partagée', 'This photo is no longer shared'))}</main>`;
  return navBar(backBtn(), esc(whoName(m)), '', true) + `<main class="page"><div class="moment"><span class="ph"><img alt="" data-media="${esc(m.pic)}"></span></div>
    ${m.text ? `<h1 class="big mt">${esc(m.text)}</h1>` : ''}<p class="lead">${esc(dayAgo(m.day))}</p>
    ${m.ses ? `<button class="btn mt" data-a="${m.who ? 'duoSession' : 'session'}" data-x="${esc(m.ses)}">${t('Voir la séance', 'View workout')}</button>` : ''}
    ${m.post && !m.who ? `<button class="btn danger mt" data-a="postDel" data-x="${esc(m.post)}">${t('Supprimer la photo', 'Delete photo')}</button>` : ''}</main>`;
};
A_.postDel = async x => {
  if (await ask(t('Supprimer cette photo ?', 'Delete this photo?'), t('Elle disparaît aussi chez ton binôme.', 'It also disappears for your partner.'), [[t('Annuler', 'Cancel'), ''], [t('Supprimer', 'Delete'), 'danger']]) !== 1) return;
  const p = C.cleanPosts(db.profile.posts).find(q => q.id === x); if (!p) return;
  db.profile.posts = db.profile.posts.filter(q => q.id !== x); Media.del(p.pic).catch(() => {}); persist(); back(); toast(t('Photo supprimée', 'Photo deleted'));
};
SCREENS.moments = () => { const l = moments(); return navBar(backBtn(), t('Nos photos', 'Our photos'), '', true) + `<main class="page"><div class="mt">${postBtn('primary')}</div><div class="mt">${l.length ? wall(l) : emptyState('image', t('Aucune photo', 'No photos yet'))}</div></main>`; };

/* Ce que l’autre voit. Séances et photos oui ; nutrition, sommeil, énergie et cycle non, par défaut. */
const SHARE_ROWS = () => [['workouts', t('Mes séances et performances', 'My workouts and performance')], ['photos', t('Mes photos et mon portrait', 'My photos and profile picture')], ['routines', t('Mes routines', 'My routines')], ['notes', t('Mes notes de séance', 'My workout notes')], ['nutrition', t('Ma nutrition et mon poids', 'My nutrition and weight')], ['sleep', t('Mon sommeil', 'My sleep')], ['energy', t('Mon énergie du jour', 'My daily energy')], ['cycle', t('Mon suivi du cycle', 'My cycle tracking')]];
const shareSection = () => `<h2 class="sec">${t('Ce que mon binôme voit', 'What my partner sees')}</h2><div class="grouped">${SHARE_ROWS().map(([k, l]) => `<div class="row" style="grid-template-columns:minmax(0,1fr) auto"><span class="t">${l}</span><label class="switch"><input type="checkbox" data-in="shareSwitch" data-k="${k}" ${sharePrefs()[k] ? 'checked' : ''} aria-label="${esc(l)}"><i></i></label></div>`).join('')}</div>`;
A_.shareSwitch = (v, el) => { const P = { ...sharePrefs(), [el.dataset.k]: el.checked }; if (!P.workouts) P.photos = false; db.profile.share = P; persist(); refresh(); };
A_.shareSwitchChange = () => {};
