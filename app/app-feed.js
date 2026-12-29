/* FAABTRACK : Accueil en fil à deux. Chaque séance terminée devient une publication, avec sa photo ou, sans photo, une affiche dessinée.
   Rien de nouveau côté serveur : les publications viennent des deux journaux, les « bravo » de profile.likes (vue partagée).
   Contient aussi les routines du binôme, en lecture seule, avec copie dans les siennes. */
'use strict';

/* ---------- Publications ---------- */
function feedPosts() {
  const of = (x, who) => [
    ...x.items.map((a, k) => ({ who, id: a.id, day: a.day, a, pics: a.pics || [], k })),
    ...C.cleanPosts(x.profile && x.profile.posts).map((p, k) => ({ who, id: p.id, day: p.day, text: p.text, pics: [p.pic], k: 1e6 + k }))];
  const z = partnerData();
  return [...of(db, 0), ...(z ? of(z, 1) : [])].sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : b.who - a.who || b.k - a.k));
}
const dayAgo = d => { const now = C.iso(0); return d === now ? t('Aujourd’hui', 'Today') : d === C.addDays(now, -1) ? t('Hier', 'Yesterday') : C.fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long', ...(d.slice(0, 4) !== now.slice(0, 4) ? { year: 'numeric' } : {}) }).replace(/^./, x => x.toUpperCase()); };
const postStats = a => [[t('Durée', 'Duration'), C.duration(a) ? fmtDur(C.duration(a)) : '—'], ...(a.s ? [['Distance', fmtVol(a)], [t('Allure', 'Pace'), paceLabel(a)]] : [...(C.volume(a) ? [['Volume', bigVol(C.volume(a)).join(' ').replace(/tonnes$/, 't')]] : []), [t('Séries', 'Sets'), C.totalSets(a)]])];
/* Affiche d’une séance sans photo : les muscles travaillés, ou la distance en grand. */
function poster(a) {
  if (a.s) return `<span class="poster"><b class="p-n">${a.s === 1 ? C.num(C.volume(a), 1) : C.num(C.volume(a), 0)}<small>${a.s === 1 ? 'km' : 'm'}</small></b>${ic(sportIcon(a.s), 150)}</span>`;
  const main = new Set(), more = new Set();
  a.blocks.forEach(b => { const e = cat[b.i]; if (e) { e[1].forEach(m => main.add(m)); e[2].forEach(m => more.add(m)); } });
  const list = [...main], back = list.filter(m => A.BACK_SET.has(m)).length > list.length / 2, fig = v => `<svg viewBox="0 0 200 400">${A.figure(v, list, [...more].filter(m => !main.has(m)))}</svg>`;
  return `<span class="poster figs">${fig(back ? 'back' : 'front')}${fig(back ? 'front' : 'back')}</span>`;
}
/* Image d’une publication : la photo plein cadre, le titre et les chiffres posés dessus. */
function postMedia(p) {
  const a = p.a, open = p.who ? 'duoSession' : 'session', pics = p.pics;
  const over = a ? `<span class="over"><b>${sessionName(a)}</b><span class="nums">${postStats(a).filter(x => pics.length || x[0] !== 'Distance').map(([k, v]) => `<span><small>${k}</small>${v}</span>`).join('')}</span></span>` : p.text ? `<span class="over"><b class="txt">${esc(p.text)}</b></span>` : '';
  const go = id => (a ? `data-a="${open}" data-x="${esc(a.id)}"` : `data-a="moment" data-x="${esc(id)}"`), name = a ? t('Ouvrir la séance ', 'Open workout ') + sessionName(a) : t('Agrandir la photo', 'Open photo');
  if (!pics.length) return `<div class="shot bare"><button ${go()} aria-label="${name}">${poster(a)}</button>${over}</div>`;
  return `<div class="shot"><div class="reel${pics.length > 1 ? ' many' : ''}">${pics.map(id => `<button ${go(id)} aria-label="${name}"><span class="ph"><img alt="" data-media="${esc(id)}"></span></button>`).join('')}</div>${pics.length > 1 ? `<span class="count">${ic('image', 14)}${pics.length}</span>` : ''}${over}</div>`;
}
const picInput = (id, cls, label) => `<label class="${cls}">${ic('image', 20)}<span>${label}</span><input class="sr" type="file" accept="image/*" data-in="sesPic" data-k="${esc(id)}"></label>`;
function postCard(p) {
  const z = partnerData(), inner = () => {
    const x = db, name = p.who ? partnerName() : myName(), a = p.a;
    return { head: `<header>${face(x, name)}<span><b>${esc(name)}</b><small>${esc(dayAgo(p.day))}${a ? ' · ' + sportName(a) : ''}</small></span></header>`, media: postMedia(p), note: a && a.note ? `<p class="said">${esc(a.note)}</p>` : '' };
  };
  const r = p.who ? asPartner(inner) : inner(), mine = C.cleanLikes(db.profile.likes), theirs = z ? z.profile.likes : [];
  const foot = p.who ? `<button class="like${mine.includes(p.id) ? ' on' : ''}" data-a="like" data-x="${esc(p.id)}" aria-pressed="${mine.includes(p.id)}">${ic('heart', 24)}<span>${mine.includes(p.id) ? t('Bravo envoyé', 'Cheered') : t('Bravo', 'Cheer')}</span></button>`
    : `${theirs.includes(p.id) ? `<span class="like on">${ic('heart', 24)}<span>${t('Bravo de ', 'Cheered by ')}${esc(partnerName())}</span></span>` : ''}${p.a && !p.pics.length ? picInput(p.id, 'like add', t('Ajouter une photo', 'Add a photo')) : ''}`;
  return `<article class="post">${r.head}${r.media}${r.note}${foot ? `<footer>${foot}</footer>` : ''}</article>`;
}
A_.like = x => {
  const l = { ...(db.profile.likes || {}) }; if (l[x]) delete l[x]; else l[x] = C.iso(0);
  db.profile.likes = l; if (!persist()) return;
  refresh(); const b = $(`.post .like[data-x="${CSS.escape(x)}"]`, topL() ? topL().el : $('#root')); if (b && l[x] && !reducedMotion()) b.firstElementChild.animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.35)', offset: .45 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
};
/* Photo ajoutée à une séance déjà enregistrée, depuis le fil. */
A_.sesPic = async (v, el) => {
  const f = el.files[0], id = el.dataset.k; el.value = ''; if (!f) return;
  let data; try { data = await compressImage(f); } catch (e) { return toast(t('Photo illisible.', 'Unreadable photo.')); }
  const pic = 'pic-' + C.uid(); try { await Media.put(pic, data); } catch (e) { return toast(t('Stockage plein : photo non enregistrée.', 'Storage full: photo not saved.')); }
  const a = findItem(id); if (!a) return Media.del(pic).catch(() => {});
  a.pics = [...(a.pics || []), pic];
  if (!persist()) { a.pics.pop(); if (!a.pics.length) delete a.pics; Media.del(pic).catch(() => {}); return; }
  refresh(); $$('.sheet').forEach(hydrateMedia); if (!topSheet()) toast(t('Photo ajoutée à la séance', 'Photo added to the workout'));
};
/* Juste après une séance du jour : l’aperçu de la publication, et la photo en un geste. */
function sharePrompt(id) {
  openSheet({ render: () => {
    const a = findItem(id); if (!a) return { title: '', body: '' };
    const seen = partnerData() ? sharePrefs().workouts ? t('Visible par ', 'Visible to ') + esc(partnerName()) + (a.pics && !sharePrefs().photos ? t(', sans la photo : le partage de tes photos est coupé.', ', without the photo: photo sharing is off.') : '.') : t('Le partage de tes séances est coupé : visible par toi seulement.', 'Workout sharing is off: only you see it.') : t('Visible sur ton Accueil.', 'Visible on your Home.');
    return { title: t('Séance enregistrée', 'Workout saved'), body: `<div class="post in-sheet">${postMedia({ who: 0, id, day: a.day, a, pics: a.pics || [] }).replace(/data-a="session"/g, 'tabindex="-1"')}</div><p class="note mt">${seen}</p>`,
      footClass: a.pics ? 'stack' : '', foot: a.pics ? `<button class="btn primary" data-a="sheetX">${t('Terminé', 'Done')}</button>` : `<button class="btn" data-a="sheetX">${t('Sans photo', 'No photo')}</button>${picInput(id, 'btn primary', t('Ajouter une photo', 'Add a photo'))}` };
  } });
}

/* ---------- Accueil ---------- */
const FEED_HOME = 5;
TABS.home = () => {
  const today = C.iso(0), ws = C.weekStart(today), z = partnerData(), y = db.days[today] || {};
  const mine = weekCount(db), theirs = z ? weekCount(z) : 0, n = mine + theirs, mins = x => fmtDur(C.sum(x.items.filter(a => a.day >= ws), C.duration));
  const who = (x, name, k, cls, a) => `<button class="${cls}" data-a="${a}">${face(x, name)}<span><b>${esc(name)}</b><small>${k ? plural(k, 'séance', 'séances', 'workout', 'workouts') + '<br>' + mins(x) : t('Rien cette semaine', 'Nothing this week')}</small></span></button>`;
  const pair = z ? `<div class="pair row2">${who(db, myName(), mine, 'mine', 'myProfile')}${who(z, partnerName(), theirs, 'hers duo-card', 'duo')}</div>`
    : `<div class="card pad mt2"><b class="big">${t('Ajoute ton binôme', 'Add your partner')}</b><p>${t('Reliez vos deux comptes : ses séances et ses photos arriveront dans ce fil, et les tiennes dans le sien.', 'Link your two accounts: their workouts and photos will show in this feed, and yours in theirs.')}</p><button class="btn" data-a="cloud">${t('Compte et partage', 'Account & sharing')}</button></div>`;
  const posts = feedPosts(), plan = db.plans[0], rec = [
    ['nutrition', 'food', t('Nutrition', 'Nutrition'), y[6] ? C.num(C.kcal(y[6]), 0) + ' kcal' : t('À noter', 'Not logged')],
    ['sleep', 'moon', t('Sommeil', 'Sleep'), y[7] != null ? C.hm(y[7]) : t('À noter', 'Not logged')],
    ['readiness', 'pulse', t('État de forme', 'Readiness'), y[9] != null ? y[9] + '/5' : t('À noter', 'Not logged')],
    ['cycle', 'drop', t('Cycle', 'Cycle'), cycleLine()]];
  return `<main class="page"><div class="bar"><h1><span>${t('Accueil', 'Home')}</span></h1></div><p class="lead">${esc((x => x.charAt(0).toUpperCase() + x.slice(1))(C.fmtDate(today, { weekday: 'long', day: 'numeric', month: 'long' })))}</p>
    ${homeNotice()}
    ${reducedMotion() ? `<div class="banner mt"><b>${t('Animations coupées', 'Animations are off')}</b><br>${t('Ton téléphone est réglé sur « Réduire les animations ». Tu peux les activer seulement pour FAABTRACK.', 'Your phone is set to Reduce Motion. You can turn animations on for FAABTRACK only.')}<button class="btn primary mt" data-a="motionOn">${t('Activer les animations', 'Turn on animations')}</button></div>` : ''}
    ${z ? pair : ''}
    <div class="startrow mt"><button class="btn primary" data-a="${plan ? 'useRoutine' : 'liveStart'}" data-x="${plan ? esc(plan.id) : 0}">${ic('pulse', 20)}<span>${t('Démarrer la séance', 'Start workout')}${plan ? `<small>${sessionName(plan)}</small>` : ''}</span></button>${postBtn('')}</div>
    <h2 class="sec">${t('Le fil', 'Feed')}${moments().length ? `<button class="link blue" data-a="open" data-x="moments">${t('Photos', 'Photos')}</button>` : ''}</h2>
    ${posts.length ? `<div class="posts">${posts.slice(0, FEED_HOME).map(postCard).join('')}</div>` : `<p class="note">${t('Chaque séance terminée apparaît ici, avec sa photo.', 'Every finished workout appears here, with its photo.')}</p>`}
    ${posts.length > FEED_HOME ? `<button class="btn mt" data-a="open" data-x="feed">${t('Voir tout le fil', 'See the whole feed')}</button>` : ''}
    ${z ? '' : pair}
    ${n ? hero(z ? t('Cette semaine, à vous deux', 'This week, the two of you') : t('Cette semaine', 'This week'), n, n > 1 ? t('séances', 'workouts') : t('séance', 'workout')) + weekBars(z ? [weekMinutes(db), weekMinutes(z)] : [weekMinutes(db)], t('Minutes d’entraînement par jour', 'Training minutes per day'), undefined, { a: 'day', keys: weekDays(ws) }) : ''}
    <div class="grouped mt2"><button class="row tap" data-a="open" data-x="days"><span class="ico">${ic('moon', 20)}</span><span><span class="t" style="display:block">${t('Jour par jour', 'Day by day')}</span><span class="s" style="display:block">${t('Sommeil et séances de chaque jour', 'Sleep and workouts for each day')}</span></span>${ic('right', 18, 'chev')}</button><button class="row tap" data-a="open" data-x="weeks"><span class="ico">${ic('clock', 20)}</span><span class="t">${t('Historique par semaine', 'Weekly history')}</span>${ic('right', 18, 'chev')}</button></div>
    ${z ? sleepPair(z) : ''}
    ${perfCard()}
    <h2 class="sec">${t('Récupération', 'Recovery')}<button class="link blue" data-a="open" data-x="recovery">${t('Tout voir', 'See all')}</button></h2>
    <div class="feed rows">${rec.map(([k, i, l, v]) => `<button class="srow card-row" data-a="open" data-x="${k}">${ic(i)}<span class="m">${l}</span><em>${v}</em></button>`).join('')}</div></main>`;
};
A_.myProfile = () => A_.tab('profile');
SCREENS.feed = p => {
  const who = partnerData() ? p.who || 0 : 0, l = feedPosts().filter(x => !who || x.who === who - 1), n = p.shown || 10;
  return navBar(backBtn(), t('Le fil', 'Feed'), '', true) + `<main class="page">${partnerData() ? `<div class="seg-wrap">${seg([[0, t('Tous', 'All')], [1, t('Moi', 'Me')], [2, esc(partnerName())]], who, 'feedWho')}</div>` : ''}
    ${l.length ? `<div class="posts mt">${l.slice(0, n).map(postCard).join('')}</div>` : emptyState('image', t('Rien à afficher', 'Nothing to show'))}${l.length > n ? `<button class="btn mt" data-a="feedMore">${t('Afficher plus', 'Show more')}</button>` : ''}</main>`;
};
A_.feedWho = x => { const L = topL(); L.p.who = +x; L.p.shown = 10; paint(L); };
A_.feedMore = () => { const L = topL(); L.p.shown = (L.p.shown || 10) + 10; paint(L); };

/* ---------- Routines du binôme ---------- */
/* Un exercice ajouté par l’autre n’a pas de fiche ici : on retire le lien, sinon il ouvrirait un autre exercice. */
const noExtraLinks = html => html.replace(/data-a="exInfo" data-x="(\d+)"/g, (m, i) => (+i >= BASE.length ? 'disabled' : m));
const theirRoutinesLink = () => { const z = partnerData(); return z && z.plans.length ? `<div class="grouped mt">${duoRow('duoRoutines', 'clipboard', t('Routines de ', 'Routines: ') + esc(partnerName()), z.plans.length)}</div>` : ''; };
SCREENS.duoRoutines = () => {
  const z = partnerData(), head = navBar(backBtn(), t('Ses routines', 'Their routines'), '', true), name = esc(partnerName());
  if (!z || !z.plans.length) {
    const share = DUO.view && DUO.view.share, off = share && share.routines === false, old = share && share.routines === undefined;
    return head + `<main class="page">${emptyState('clipboard', t('Aucune routine à afficher', 'No routines to show'), off ? t(`${name} ne partage pas ses routines.`, `${name} does not share their routines.`) : old ? t(`Elles arriveront dès que ${name} ouvrira FAABTRACK avec du réseau.`, `They will arrive once ${name} opens FAABTRACK online.`) : t(`${name} n’a pas encore créé de routine.`, `${name} has not created a routine yet.`))}</main>`;
  }
  return head + `<main class="page"><p class="lead mt">${t(`Les modèles de séance de ${name}. Ouvre une routine pour voir le détail ou la copier dans les tiennes.`, `${name}’s workout templates. Open one to see the details or copy it to yours.`)}</p><div class="feed mt">${asPartner(() => db.plans.map(a => `<button class="card" data-a="duoRoutine" data-x="${esc(a.id)}"><h3 style="margin:0">${sessionName(a)}</h3><small class="muted">${sportName(a)} · ${routineSummary(a)}</small>${a.s === 0 ? `<ul>${a.blocks.slice(0, 5).map(b => `<li>${thumbFor(b.i, 28)}<span><b>${b.sets.length} × </b>${exName(b.i)}</span></li>`).join('')}</ul>${a.blocks.length > 5 ? `<small class="muted">+ ${plural(a.blocks.length - 5, 'exercice', 'exercices', 'exercise', 'exercises')}</small>` : ''}` : ''}</button>`).join(''))}</div></main>`;
};
SCREENS.duoRoutine = p => {
  const z = partnerData(), a = z && z.plans.find(x => x.id === p.id);
  if (!a) return navBar(backBtn(), '') + `<main class="page">${emptyState('clipboard', t('Cette routine n’est plus partagée', 'This routine is no longer shared'))}</main>`;
  return asPartner(() => navBar(backBtn(), sessionName(a), '', true) + `<main class="page"><p class="lead mt">${t('Routine de ', 'Routine by ')}${esc(partnerName())} · ${sportName(a)}</p><h1 class="big" style="margin-top:0">${sessionName(a)}</h1><p class="lead">${routineSummary(a)}</p>
    <button class="btn primary mt" data-a="copyRoutine" data-x="${esc(a.id)}">${ic('copy', 20)}${t('Copier dans mes routines', 'Copy to my routines')}</button>${noExtraLinks(breakdown(a))}${a.note ? `<h2 class="sec">${t('Note', 'Note')}</h2><p class="note">${esc(a.note)}</p>` : ''}
    <p class="note mt">${t('Copiée, elle devient la tienne : au démarrage, tes derniers poids remplacent les siens quand tu connais déjà l’exercice.', 'Once copied it is yours: when you start it, your latest weights replace theirs for exercises you already do.')}</p></main>`);
};
A_.duoRoutines = () => push('duoRoutines');
A_.duoRoutine = x => push('duoRoutine', { id: x });
A_.copyRoutine = x => {
  const z = partnerData(), src = z && z.plans.find(a => a.id === x); if (!src) return;
  const a = C.copy(src); a.id = C.uid(); a.day = C.iso(0); delete a.fill;
  /* Exercices ajoutés à la main : retrouvés dans ma liste, sinon ajoutés. */
  if (!a.s) { const theirs = Merge.extraKeys(z.extra); a.blocks.forEach(b => { if (b.i < BASE.length) return; const k = theirs[b.i - BASE.length]; let j = Merge.extraKeys(db.extra).indexOf(k); if (j < 0) { db.extra.push(C.copy(z.extra[b.i - BASE.length])); j = db.extra.length - 1; hay = null; } b.i = BASE.length + j; }); }
  db.plans.push(a); if (!persist()) return;
  refresh(); toast(t('Routine ajoutée aux tiennes', 'Routine added to yours'), 6000, [t('Démarrer', 'Start'), () => closeAll(() => A_.useRoutine(a.id))]);
};
