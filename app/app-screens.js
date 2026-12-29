/* FAABTRACK : onglets (Accueil, Séances, Profil), détail de séance, routines, calendrier. */
'use strict';

/* La racine, les onglets et la barre du bas sont dans app-nav.js. */
const TABS = {};

/* L’Accueil, commun aux deux personnes, est dans app-duo.js. */
TABS.home = () => '';

/* ---------- Séances ---------- */
TABS.workouts = () => {
  const s = S.sport, plans = db.plans.filter(a => a.s === s), items = C.ordered(db).filter(a => a.s === s);
  return `<main class="page"><div class="bar"><h1><span>${t('Séances', 'Workouts')}</span></h1></div>${resumeCard()}
    <div class="seg-wrap">${seg(C.SPORTS().map((l, k) => [k, l]), s, 'sport')}</div>
    ${(m => hero(t('Ce mois-ci', 'This month'), m.length, s === 0 ? (m.length === 1 ? t('séance de musculation', 'strength workout') : t('séances de musculation', 'strength workouts')) : (m.length === 1 ? t('séance', 'workout') : t('séances', 'workouts')) + ' · ' + (s === 1 ? C.num(C.sum(m, C.volume), 1) + ' km' : C.num(C.sum(m, C.volume), 0) + ' m')))(items.filter(a => a.day.slice(0, 7) === C.iso(0).slice(0, 7)))}
    <button class="btn start mt" data-a="log" data-x="${s}">${ic('plus')}<span>${t('Saisir une séance', 'Log a workout')}</span></button>
    ${programRow()}
    <h2 class="sec">${t('Routines', 'Routines')}</h2>
    <div class="duo"><button class="tile" data-a="newRoutine" data-x="${s}">${ic('clipboard', 26)}<span>${t('Créer', 'New routine')}</span></button><button class="tile" data-a="open" data-x="routines">${ic('list', 26)}<span>${t('Mes routines', 'My routines')}</span></button></div>${theirRoutinesLink()}
    ${s === 0 ? `<button class="short mt" data-a="catalog" style="width:100%">${ic('search')}<span style="flex:1">${t('Catalogue d’exercices', 'Exercise library')}</span><span class="muted">${cat.length}</span>${ic('right', 18, 'faint')}</button>` : ''}
    ${plans.length ? `<div class="mt grouped">${plans.slice(0, 6).map(a => `<div class="row"><span class="ico">${ic(sportIcon(a.s), 20)}</span><button data-a="routine" data-x="${esc(a.id)}" style="min-height:44px"><div class="t">${sessionName(a)}</div><div class="s">${routineSummary(a)}</div></button><button class="pill" data-a="useRoutine" data-x="${esc(a.id)}">${t('Utiliser', 'Use')}</button></div>`).join('')}</div>` : ''}
    ${items.length ? `<h2 class="sec">${t('Dernières séances', 'Recent workouts')}</h2>${feedOf(items.slice(0, 8))}` : ''}
  </main>`;
};
A_.sport = x => { S.sport = +x; renderRoot(); };
const plural = (n, fr, frs, en, ens) => n + ' ' + (n > 1 ? t(frs, ens) : t(fr, en));
const routineSummary = a => (a.s === 0 ? plural(a.blocks.length, 'exercice', 'exercices', 'exercise', 'exercises') + ' · ' + plural(C.sum(a.blocks, b => b.sets.length), 'série', 'séries', 'set', 'sets') : plural(a.blocks.length, 'bloc', 'blocs', 'block', 'blocks') + ' · ' + fmtVol(a));

/* ---------- Profil (IMG 2439) ---------- */
TABS.profile = () => {
  const items = C.ordered(db), name = db.profile.name || '', ini = (name.trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2) || 'S').toUpperCase();
  const weeksActive = new Set(db.items.map(a => C.weekStart(a.day))).size;
  const P = S.prof, W = C.weekly(db, P.weeks, P.metric);
  const fmt = { duration: (v, f) => (f ? C.num(v, 1) : C.num(v, 0)) + ' h', volume: (v, f) => (f ? C.num(v, 0) : v >= 1000 ? C.num(v / 1000, 1) + ' t' : C.num(v, 0)) + (f || v < 1000 ? ' kg' : ''), reps: v => C.num(v, 0), run: (v, f) => C.num(v, f ? 2 : 0) + ' km', swim: (v, f) => (v >= 1000 && !f ? C.num(v / 1000, 1) + ' km' : C.num(v, 0) + ' m') }[P.metric];
  const cur = W[W.length - 1].v;
  const headline = { duration: () => [C.num(cur, 1), t('heures d’entraînement', 'hours of training')], volume: () => { const [n, u] = bigVol(cur); return [n, u + ' ' + t('soulevés', 'lifted')]; }, reps: () => [C.num(cur, 0), t('répétitions', 'reps')], run: () => [C.num(cur, 1), t('km de course', 'km run')], swim: () => [C.num(cur, 0), t('mètres de natation', 'metres swum')] }[P.metric]();
  const periods = [[5, t('Dernier mois', 'Last month')], [13, t('3 derniers mois', 'Last 3 months')], [26, t('6 derniers mois', 'Last 6 months')], [52, t('12 derniers mois', 'Last 12 months')]];
  const labels = W.map(w => C.shortDate(w.w));
  const dash = [['stats', 'chart', t('Statistiques', 'Statistics')], ['catalog', 'workout', t('Exercices', 'Exercises')], ['calendar', 'calendar', t('Calendrier', 'Calendar')], ['weeks', 'clock', t('Par semaine', 'By week')], ['days', 'moon', t('Jour par jour', 'Day by day')], ['recovery', 'leaf', t('Récupération', 'Recovery')], ['routines', 'clipboard', t('Routines', 'Routines')], ['data', 'data', t('Mes données', 'My data')], ['method', 'book', t('Méthode et sources', 'Method & sources')], ['settings', 'globe', t('Préférences', 'Preferences')]];
  const left = `
    <div class="who"><button class="avatar" data-a="avatar" aria-label="${t('Photo de profil', 'Profile photo')}">${db.profile.avatar ? `<img alt="" src="${db.profile.avatar}">` : esc(ini)}</button>
      <div><h2>${esc(name) || `<span class="muted">${t('Ajoute ton nom', 'Add your name')}</span>`}</h2><div class="trio"><div><small>${t('Séances', 'Workouts')}</small><b>${db.items.length}</b></div><div><small>${t('Heures', 'Hours')}</small><b>${C.num(C.sum(db.items, C.duration) / 60, 0)}</b></div><div><small>${t('Semaines', 'Weeks')}</small><b>${weeksActive}</b></div></div></div></div>
    ${hero(t('Cette semaine', 'This week'), headline[0], headline[1])}<div class="headline"><h2 class="sec" style="margin:0">${t('Évolution', 'Trend')}</h2><button class="select-link" data-a="profPeriod">${periods.find(p => p[0] === P.weeks)[1]}${ic('down', 18)}</button></div>
    ${barChart(W.map(w => w.v), labels, fmt, { share: .5, label: t('Histogramme hebdomadaire', 'Weekly histogram'), tap: { a: 'week2', keys: W.map(w => w.w) } })}
    <div class="chips" role="group">${[['duration', t('Durée', 'Duration')], ['volume', t('Volume', 'Volume')], ['reps', t('Répétitions', 'Reps')], ['run', t('Course · km', 'Run · km')], ['swim', t('Natation · m', 'Swim · m')]].map(([k, l]) => chip(l, P.metric === k, 'profMetric', k)).join('')}</div>
    <p class="note" style="margin-top:0">${{ duration: t('Durée totale de toutes les séances, par semaine.', 'Total duration of all workouts, per week.'), volume: t('Somme charge × répétitions en musculation, par semaine.', 'Sum of weight × reps in strength workouts, per week.'), reps: t('Répétitions de musculation par semaine.', 'Strength reps per week.'), run: t('Distance de course à pied par semaine. Les allures sont dans Statistiques.', 'Running distance per week. Paces are in Statistics.'), swim: t('Distance de natation par semaine. Les allures sont dans Statistiques.', 'Swimming distance per week. Paces are in Statistics.') }[P.metric]}</p>`;
  const right = `
    <h2 class="sec">${t('Tableau de bord', 'Dashboard')}</h2>
    <div class="duo">${dash.map(([k, i, l]) => `<button class="short" data-a="${k === 'catalog' ? 'catalog' : 'open'}" data-x="${k}">${ic(i)}<span>${l}</span></button>`).join('')}</div>
    <h2 class="sec">${t('Historique', 'History')}${items.length ? `<button class="link blue" data-a="open" data-x="weeks">${t('Par semaine', 'By week')}</button>` : ''}</h2>
    ${items.length ? `${feedOf(items.slice(0, P.shown))}${items.length > P.shown ? `<button class="btn mt" data-a="moreHistory">${t('Afficher plus', 'Show more')}</button>` : ''}` : `<p class="note">${t('Aucune séance enregistrée pour l’instant.', 'No workouts logged yet.')}</p>`}`;
  return `<main class="page wide"><div class="bar"><h1><span>${esc(name) || t('Profil', 'Profile')}</span></h1><div class="capsule"><button data-a="editName" aria-label="${t('Modifier le nom', 'Edit name')}">${ic('pencil')}</button><button data-a="open" data-x="data" aria-label="${t('Exporter mes données', 'Export my data')}">${ic('share')}</button><button data-a="open" data-x="settings" aria-label="${t('Préférences', 'Preferences')}">${ic('gear')}</button></div></div>
    <div class="cols"><div>${left}</div><div>${right}</div></div></main>`;
};
A_.profMetric = x => { S.prof.metric = x; renderRoot(); };
A_.profPeriod = () => menu(t('Période', 'Period'), [[5, t('Dernier mois', 'Last month')], [13, t('3 derniers mois', 'Last 3 months')], [26, t('6 derniers mois', 'Last 6 months')], [52, t('12 derniers mois', 'Last 12 months')]].map(([w, l]) => [l, null, () => { S.prof.weeks = w; renderRoot(); }, '', S.prof.weeks === w]));
A_.moreHistory = () => { S.prof.shown += 20; renderRoot(); };
A_.editName = () => {
  openSheet({ render: () => ({ title: t('Ton nom', 'Your name'), body: `<div class="form" style="padding-top:16px">${field(t('Nom affiché', 'Display name'), `<input id="nameIn" maxlength="40" value="${esc(db.profile.name)}" autofocus autocomplete="off">`)}</div>`, foot: `<button class="btn" data-a="sheetX">${t('Annuler', 'Cancel')}</button><button class="btn primary" data-a="saveName">${t('Enregistrer', 'Save')}</button>` }) });
};
A_.saveName = () => { db.profile.name = $('#nameIn').value.trim(); persist(); closeSheet(false); refresh(); };
/* Portrait : si le téléphone refuse d’enregistrer, on remet l’ancien au lieu d’afficher une photo qui disparaîtra. */
function setAvatar(d) {
  const was = db.profile.avatar; if (d) db.profile.avatar = d; else delete db.profile.avatar;
  if (!persist()) { if (was) db.profile.avatar = was; else delete db.profile.avatar; return refresh(); }
  refresh(); if (!d) return toast(t('Photo de profil retirée', 'Profile photo removed'));
  toast(!DUO.view || sharePrefs().photos ? t('Photo de profil enregistrée', 'Profile photo saved') : t('Photo enregistrée. Partage des photos coupé : ton binôme ne la voit pas.', 'Photo saved. Photo sharing is off: your partner cannot see it.'), 4000);
}
A_.avatar = () => {
  const items = [[t('Choisir une photo', 'Choose a photo'), 'image', () => pickImage(setAvatar)]];
  if (db.profile.avatar) items.push([t('Retirer la photo', 'Remove photo'), 'trash', () => setAvatar(''), 'danger']);
  menu(t('Photo de profil (facultative)', 'Profile photo (optional)'), items);
};
/* Portrait et photos d’exercice : même champ que les publications (pickPhoto), puis réduction avant stockage.
   Pas de rechargement automatique tant que la photo n’est pas enregistrée. */
function pickImage(done) {
  pickPhoto(async f => {
    PICK.at = Date.now();
    try { let d; try { d = await compressImage(f, 480, .72); } catch (e) { return badPhoto(); } done(d); } finally { PICK.at = 0; }
  });
}

/* ---------- Ouverture d’écrans ---------- */
A_.open = x => push(x);
A_.back = () => back();

/* ---------- Détail d’une séance ---------- */
SCREENS.session = p => {
  const a = findItem(p.id);
  if (!a) return navBar(backBtn(), '') + `<main class="page">${emptyState('info', t('Séance introuvable', 'Workout not found'))}</main>`;
  const stats = [[t('Durée', 'Duration'), fmtDur(C.duration(a))], [t('Effort', 'Effort'), a.rpe === '' ? '—' : C.num(a.rpe, 1) + '/10'], [t('Charge', 'Load'), a.rpe === '' ? '—' : C.num(C.load(a), 0) + ' ' + t('UA', 'AU')]];
  if (a.s) stats.push([t('Allure active', 'Active pace'), paceLabel(a)], [t('Temps actif', 'Moving time'), C.clock(C.moving(a))], [t('Repos', 'Rest'), C.clock(C.rested(a))]);
  else stats.push([t('Séries', 'Sets'), C.totalSets(a)], ...(C.totalReps(a) ? [[t('Répétitions', 'Reps'), C.totalReps(a)]] : []));
  const wk = C.walkSum(a.s ? [] : a.blocks.flatMap(b => b.sets), C.bodyWeight(db));
  if (wk.km) stats.push([t('Marche', 'Walk'), C.num(wk.km, 2) + ' km'], [t('Dénivelé', 'Climb'), C.num(wk.up, 0) + ' m']);
  if (wk.kcal) stats.push([t('Calories marche', 'Walk calories'), '≈ ' + C.num(wk.kcal, 0)]);
  if (a.s && a.hr !== '') stats.push([t('FC moyenne', 'Avg HR'), a.hr + ' bpm']);
  if (a.s === 1 && a.gain !== '') stats.push(['D+', a.gain + ' m']);
  if (a.s === 2) stats.push([t('Bassin', 'Pool'), a.kind === 4 ? t('Eau libre', 'Open water') : a.pool + ' m']);
  return navBar(backBtn(), sessionName(a), `<button class="pill icon" data-a="sessionMenu" data-x="${esc(a.id)}" aria-label="${t('Actions', 'Actions')}">${ic('more')}</button>`, true) + `<main class="page">
    <p class="lead mt">${esc(C.fmtDate(a.day))} · ${sportName(a)}${a.s && a.name ? ' · ' + C.KINDS(a.s)[a.kind] : ''}</p>
    <h1 class="big" style="margin-top:0">${sessionName(a)}</h1>
    ${a.s === 0 && !C.volume(a) ? hero(t('Durée', 'Duration'), C.num(C.duration(a), 0), 'minutes') : (([n, u]) => hero(a.s ? 'Distance' : t('Volume soulevé', 'Volume lifted'), n, u))(a.s === 0 ? bigVol(C.volume(a)) : a.s === 1 ? [C.num(C.volume(a), 1), t('kilomètres', 'kilometres')] : [C.num(C.volume(a), 0), t('mètres', 'metres')])}
    ${facts(stats)}
    ${recordList(a)}
    ${a.pics && a.pics.length ? `<h2 class="sec">${t('Photos', 'Photos')}</h2><div class="gallery">${a.pics.map(id => `<button class="ph" data-a="viewPic" data-x="${esc(id)}" aria-label="${t('Agrandir la photo', 'Open photo')}"><img alt="" data-media="${esc(id)}"></button>`).join('')}</div>` : ''}
    ${breakdown(a)}
    ${a.note ? `<h2 class="sec">${t('Note', 'Note')}</h2><p class="note">${esc(a.note)}</p>` : ''}
    <div class="grouped mt2">
      <button class="row tap" data-a="editSession" data-x="${esc(a.id)}"><span class="ico">${ic('pencil', 20)}</span><span class="t">${t('Modifier la séance', 'Edit workout')}</span>${ic('right', 18, 'chev')}</button>
      <button class="row tap" data-a="toRoutine" data-x="${esc(a.id)}"><span class="ico">${ic('clipboard', 20)}</span><span class="t">${t('Enregistrer comme routine', 'Save as routine')}</span>${ic('right', 18, 'chev')}</button>
      <button class="row tap" data-a="deleteSession" data-x="${esc(a.id)}"><span class="ico">${ic('trash', 20)}</span><span class="t red">${t('Supprimer', 'Delete')}</span><span></span></button>
    </div></main>`;
};
function breakdown(a) {
  if (a.s === 0) return a.blocks.map(b => `<div class="block"><div class="block-head" style="grid-template-columns:56px minmax(0,1fr)"><button data-a="exInfo" data-x="${b.i}" aria-label="${t('Fiche', 'Details')}">${thumbFor(b.i, 44)}</button><button class="name" data-a="exInfo" data-x="${b.i}">${exName(b.i)}</button></div>
    <table class="table mt" style="margin-top:8px"><thead><tr>${b.i === C.WALK ? `<th>${t('Palier', 'Stage')}</th><th>${t('Durée · vitesse · pente', 'Time · speed · incline')}</th><th></th>` : `<th>${t('Série', 'Set')}</th><th>${t('Charge × reps', 'Weight × reps')}</th><th>RIR</th>`}</tr></thead><tbody>${b.sets.map((x, k) => `<tr><td>${x.kind ? `<span class="${['', 'k1', 'k2', 'k3'][x.kind]}" style="color:${['', '#f5b13d', '#b48cff', 'var(--error)'][x.kind]}">${(C.L.en ? C.SET_MARK_EN : C.SET_MARK)[x.kind]}</span>` : k + 1 - b.sets.slice(0, k).filter(y => y.kind === 1).length}</td><td>${x.per && x.per.length ? `${C.isVariable(x) ? `<span class="blue">${t('Variable', 'Variable')}</span> ` : ''}[${x.per.map(v => C.num(v)).join(' / ')}] = ${C.num(C.setKg(x))} kg` : setLabel(x)}</td><td>${C.isWalkSet(x) ? '' : x.rir === '' ? '—' : x.rir}</td></tr>`).join('')}</tbody></table>${b.note ? `<p class="note mt">${esc(b.note)}</p>` : ''}</div>`).join('');
  return `<h2 class="sec">${t('Blocs', 'Blocks')}</h2><div class="grouped">${a.blocks.map(b => {
    const per = b.times && b.times.length ? C.blockMoving(b) / b.n : b.sec;
    return `<div class="row" style="grid-template-columns:minmax(0,1fr) auto"><div><div class="t">${b.n} × ${C.num(b.m, 0)} m${a.s === 2 ? ' · ' + C.STROKES()[b.stroke] : ''}</div><div class="s">${C.clock(per)} / ${t('rép.', 'rep')}${b.rest ? ' · ' + t('repos', 'rest') + ' ' + b.rest + ' s' : ''}${b.times && b.times.length ? ' · ' + b.times.map(C.pace).join(' / ') : ''}</div></div><div class="v">${C.pace(per / b.m * (a.s === 1 ? 1000 : 100))} ${a.s === 1 ? '/km' : '/100 m'}</div></div>`;
  }).join('')}</div>`;
}
A_.session = x => { if (findItem(x)) push('session', { id: x }); };
A_.sessionMenu = x => menu(t('Séance', 'Workout'), [
  [t('Modifier', 'Edit'), 'pencil', () => A_.editSession(x)],
  [t('Dupliquer pour aujourd’hui', 'Duplicate for today'), 'copy', () => { const a = C.copy(findItem(x)); a.id = C.uid(); a.day = C.iso(0); startDraft(a.s, false, a, true); }],
  [t('Enregistrer comme routine', 'Save as routine'), 'clipboard', () => A_.toRoutine(x)],
  [t('Supprimer', 'Delete'), 'trash', () => A_.deleteSession(x), 'danger']]);
A_.editSession = x => { const a = findItem(x); if (a) startDraft(a.s, false, a); };
A_.toRoutine = x => { const a = C.copy(findItem(x)); a.id = C.uid(); a.day = C.iso(0); delete a.from; a.rpe = ''; a.hr = ''; a.gain = ''; a.blocks.forEach(b => (b.sets || []).forEach(s => { if (s.hr != null) s.hr = ''; })); startDraft(a.s, true, a, true); };
A_.deleteSession = async x => {
  if (await ask(t('Supprimer cette séance ?', 'Delete this workout?'), t('Elle reste 30 jours dans la corbeille de cet appareil (Mes données).', 'It stays in this device’s trash for 30 days (My data).'), [[t('Annuler', 'Cancel'), ''], [t('Supprimer', 'Delete'), 'danger']]) !== 1) return;
  if (!trashItem(x)) return; persist();
  if (topL() && topL().type === 'session') back(); else refresh();
  toast(t('Séance supprimée', 'Workout deleted'), 6000, [t('Annuler', 'Undo'), async () => { if (await Trash.restore(x).catch(() => false)) { refresh(); toast(t('Séance remise', 'Workout restored')); } }]);
};

/* ---------- Routines ---------- */
SCREENS.routines = () => {
  const s = S.sport, plans = db.plans.filter(a => a.s === s);
  return navBar(backBtn(), t('Mes routines', 'My routines'), `<button class="pill" data-a="newRoutine" data-x="${s}">${t('Créer', 'New')}</button>`, true) + `<main class="page">
    <div class="seg-wrap">${seg(C.SPORTS().map((l, k) => [k, l]), s, 'routineSport')}</div>
    <p class="note mt">${t('Une routine est un modèle : ses valeurs restent des propositions à confirmer, elle ne crée jamais de résultat sans validation.', 'A routine is a template: its values stay suggestions until you confirm them, and it never creates a result on its own.')}</p>
    ${plans.length ? `<div class="feed mt">${plans.map(a => `<div class="card"><div class="top" style="justify-content:space-between"><button data-a="routine" data-x="${esc(a.id)}" style="text-align:left;flex:1;min-height:44px"><h3 style="margin:0">${sessionName(a)}</h3><div class="when">${routineSummary(a)}</div></button><button class="pill icon" data-a="routineMenu" data-x="${esc(a.id)}" aria-label="${t('Actions', 'Actions')}">${ic('more')}</button></div>${a.s === 0 ? `<ul>${a.blocks.slice(0, 4).map(b => `<li>${thumbFor(b.i, 28)}<span><b>${b.sets.length} × </b>${exName(b.i)}</span></li>`).join('')}</ul>` : ''}<button class="btn primary mt" data-a="useRoutine" data-x="${esc(a.id)}">${t('Saisir à partir de cette routine', 'Log from this routine')}</button></div>`).join('')}</div>`
      : emptyState('clipboard', t('Aucune routine', 'No routines yet'), t('Crée un modèle, ou enregistre une séance passée comme routine depuis son détail.', 'Create a template, or save a past workout as a routine from its details.'), `<button class="btn small" data-a="newRoutine" data-x="${s}">${ic('plus', 20)}${t('Créer une routine', 'New routine')}</button>`)}
  </main>`;
};
A_.routineSport = x => { S.sport = +x; refresh(); };
A_.routine = x => A_.routineMenu(x);
A_.routineMenu = x => {
  const k = db.plans.findIndex(a => a.id === x), a = db.plans[k];
  const same = db.plans.map((p, j) => [p, j]).filter(([p]) => p.s === a.s).map(([, j]) => j), pos = same.indexOf(k);
  const move = d => { const j = same[pos + d]; [db.plans[k], db.plans[j]] = [db.plans[j], db.plans[k]]; persist(); refresh(); };
  const items = [[t('Saisir à partir de la routine', 'Log from routine'), 'plus', () => A_.useRoutine(x)], [t('Modifier le modèle', 'Edit template'), 'pencil', () => startDraft(a.s, true, a)], [t('Dupliquer', 'Duplicate'), 'copy', () => { const c = C.copy(a); c.id = C.uid(); c.name = (a.name || sessionName(a)) + ' (2)'; db.plans.splice(k + 1, 0, c); persist(); refresh(); }]];
  if (!a.s) items.push([(a.fill !== false ? '✓ ' : '') + t('Reprendre mes derniers poids et répétitions', 'Use my latest weights and reps'), 'clock', () => { a.fill = a.fill === false; persist(); refresh(); toast(a.fill !== false ? t('Remplissage automatique activé', 'Auto-fill on') : t('Valeurs du modèle utilisées', 'Template values used')); }]);
  if (pos > 0) items.push([t('Monter', 'Move up'), 'up', () => move(-1)]);
  if (pos < same.length - 1) items.push([t('Descendre', 'Move down'), 'down', () => move(1)]);
  items.push([t('Supprimer', 'Delete'), 'trash', async () => { if (await ask(t('Supprimer la routine ?', 'Delete routine?'), t('Les séances déjà enregistrées ne changent pas.', 'Logged workouts are not affected.'), [[t('Annuler', 'Cancel'), ''], [t('Supprimer', 'Delete'), 'danger']]) === 1) { db.plans.splice(k, 1); persist(); refresh(); } }, 'danger']);
  menu(sessionName(a), items);
};
/* Reprise d’une routine (V2 : reuse) : tout est marqué « à confirmer ». */
A_.useRoutine = x => {
  const a = C.copy(findPlan(x)); a.id = C.uid(); a.day = C.iso(0); a.rpe = ''; a.hr = ''; a.minutes = ''; a.note = ''; a.gain = '';
  let filled = 0;
  if (!a.s && a.fill !== false) a.blocks.forEach(b => { const prev = C.previousFor(db, b.i, { id: '', day: a.day }); if (prev && prev.block.sets.length) { b.sets = C.copy(prev.block.sets).map(s => ({ ...s, per: [] })); filled++; } });
  if (!a.s) a.blocks.forEach(b => b.sets.forEach(s => { s.rir = ''; if (s.hr != null) s.hr = ''; s.todo = true; })); else a.blocks.forEach(b => { b.todo = true; });
  delete a.fill; a.from = x;   /* relie la séance à sa routine, pour le programme de la semaine */
  if (filled) setTimeout(() => toast(t('Préremplie avec tes derniers poids', 'Prefilled with your latest weights')), 350);
  startDraft(a.s, false, a, true);
};
A_.newRoutine = x => startDraft(+x || 0, true);

/* ---------- Calendrier ---------- */
SCREENS.calendar = () => {
  const m = S.cal || C.iso(0).slice(0, 7), [y, mo] = m.split('-').map(Number), first = new Date(y, mo - 1, 1, 12), lead = (first.getDay() + 6) % 7, n = new Date(y, mo, 0).getDate(), today = C.iso(0);
  const inMonth = db.items.filter(a => a.day.startsWith(m));
  const cells = [];
  for (let k = 0; k < lead; k++) cells.push('<span></span>');
  for (let d = 1; d <= n; d++) {
    const day = m + '-' + String(d).padStart(2, '0'), its = db.items.filter(a => a.day === day), ss = [...new Set(its.map(a => a.s))].sort();
    cells.push(`<button class="${day === today ? 'today' : ''}" data-a="calDay" data-x="${day}" aria-label="${esc(C.fmtDate(day))}${its.length ? ' · ' + its.length + ' ' + t('séance(s)', 'workout(s)') : ''}">${d}<span class="pips">${ss.map(s => `<b class="s${s}"></b>`).join('')}</span></button>`);
  }
  const title = first.toLocaleDateString(C.L.en ? 'en-GB' : 'fr-FR', { month: 'long', year: 'numeric' });
  return navBar(backBtn(), t('Calendrier', 'Calendar'), '', true) + `<main class="page">
    ${hero(t('Ce mois-ci', 'This month').replace(/.*/, x => (m === C.iso(0).slice(0, 7) ? x : first.toLocaleDateString(C.L.en ? 'en-GB' : 'fr-FR', { month: 'long' }).replace(/^./, z => z.toUpperCase()))), inMonth.length, inMonth.length === 1 ? t('séance', 'workout') : t('séances', 'workouts'))}
    <div class="headline"><div class="k" style="text-transform:capitalize">${esc(title)}</div><div style="display:flex;gap:8px"><button class="pill icon" data-a="calMove" data-x="-1" aria-label="${t('Mois précédent', 'Previous month')}">${ic('left')}</button><button class="pill icon" data-a="calMove" data-x="1" aria-label="${t('Mois suivant', 'Next month')}">${ic('right')}</button></div></div>
    <div class="cal">${C.t(['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'], ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']).map(d => `<span class="dow">${d}</span>`).join('')}${cells.join('')}</div>
    <div class="legend">${C.SPORTS().map((l, s) => `<span><b class="s${s}"></b>${l}</span>`).join('')}</div>
    ${inMonth.length ? `<h2 class="sec">${t('Séances du mois', 'Workouts of the month')}</h2>` : ''}
    ${inMonth.length ? `<div class="grouped">${C.ordered(db).filter(a => a.day.startsWith(m)).map(a => `<button class="row tap" data-a="session" data-x="${esc(a.id)}"><span class="ico">${ic(sportIcon(a.s), 20)}</span><span><span class="t">${sessionName(a)}</span><span class="s" style="display:block">${esc(C.fmtDate(a.day, { weekday: 'short', day: 'numeric', month: 'short' }))} · ${fmtDur(C.duration(a))}</span></span><span class="v">${fmtVol(a)}</span></button>`).join('')}</div>` : ''}
  </main>`;
};
A_.calMove = x => { const m = S.cal || C.iso(0).slice(0, 7); let [y, mo] = m.split('-').map(Number); mo += +x; if (mo < 1) { mo = 12; y--; } if (mo > 12) { mo = 1; y++; } S.cal = y + '-' + String(mo).padStart(2, '0'); paint(topL()); };
A_.calDay = x => {
  if (x > C.iso(0)) return toast(t('Ce jour n’est pas encore arrivé', 'This day has not come yet'));
  A_.day(x);
};

const cycleLine = () => { if (!db.cycle.on) return t('Désactivé', 'Off'); const c = C.cycleInfo(db, C.iso(0)); return c.last ? (c.ongoing ? t('Règles en cours · jour ', 'Period · day ') + c.day : t('Jour ', 'Day ') + c.day + t(' du cycle', ' of cycle')) : t('Aucune date saisie', 'No date logged'); };

/* ---------- Photos de séance : galerie plein écran ---------- */
A_.viewPic = x => { const [id, list] = [x, (findItem(topL().p.id) || {}).pics || [x]]; push('viewer', { id, list }, true); };
SCREENS.viewer = p => navBar(`<button class="pill" data-a="back">${t('Fermer', 'Close')}</button>`, (p.list.indexOf(p.id) + 1) + ' / ' + p.list.length, p.list.length > 1 ? `<button class="pill icon" data-a="nextPic" aria-label="${t('Suivante', 'Next')}">${ic('right')}</button>` : '') + `<main class="viewer"><img alt="" data-media="${esc(p.id)}"></main>`;
A_.nextPic = () => { const L = topL(), k = L.p.list.indexOf(L.p.id); L.p.id = L.p.list[(k + 1) % L.p.list.length]; paint(L); };
