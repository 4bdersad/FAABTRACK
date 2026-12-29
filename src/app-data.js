/* FAABTRACK : récupération, statistiques, données, méthode, préférences et démarrage. */
'use strict';

/* ================= Récupération ================= */
const dayOf = () => S.rec.day || C.iso(0);
const dayField = () => field(t('Jour', 'Day'), `<input class="inp" type="date" data-in="recDay" value="${dayOf()}" max="${C.iso(0)}" min="1900-01-01">`);
A_.recDayChange = v => { if (/^\d{4}-\d\d-\d\d$/.test(v) && v <= C.iso(0)) { S.rec.day = v; paint(topL()); } };
A_.recDay = () => {};
const valIn = (id, v, ph, type = 'num') => `<input class="inp" id="${id}" inputmode="${type === 'int' ? 'numeric' : 'decimal'}" autocomplete="off" value="${v === '' || v == null ? '' : String(v).replace('.', C.L.en ? '.' : ',')}" placeholder="${ph}">`;
const readNum = (id, max) => { const el = $('#' + id, topL().el), v = C.parseNum(el.value), bad = v !== '' && (Number.isNaN(v) || v < 0 || v > max); el.classList.toggle('bad', bad); return bad ? NaN : v; };

SCREENS.recovery = () => {
  const y = db.days[C.iso(0)] || {};
  const rows = [['nutrition', 'food', t('Nutrition', 'Nutrition'), y[6] ? C.num(C.kcal(y[6]), 0) + ' kcal · ' + C.num(y[6][2], 0) + ' g ' + t('protéines', 'protein') : t('Apports du jour, poids, repère protéique', 'Daily intake, weight, protein reference')],
    ['sleep', 'moon', t('Sommeil', 'Sleep'), y[7] != null ? C.hm(y[7]) + ' ' + t('la nuit dernière', 'last night') : t('Durée de la dernière nuit', 'Duration of last night')],
    ['readiness', 'pulse', t('État de forme', 'Readiness'), y[9] != null ? t('Énergie ', 'Energy ') + y[9] + '/5' : t('Énergie ressentie et options du jour', 'Perceived energy and today’s options')],
    ['cycle', 'drop', t('Suivi menstruel (facultatif)', 'Menstrual tracking (optional)'), cycleLine()]];
  return navBar(backBtn(), t('Récupération', 'Recovery'), '', true) + `<main class="page"><p class="note mt">${t('Saisies déclaratives. Elles servent à croiser tes données, sans diagnostic ni prévision.', 'Self-reported entries used to cross-reference your data, with no diagnosis or forecast.')}</p>
    <div class="grouped mt">${rows.map(([k, i, l, s]) => `<button class="row tap" data-a="open" data-x="${k}"><span class="ico">${ic(i, 20)}</span><span><span class="t" style="display:block">${l}</span><span class="s" style="display:block">${s}</span></span>${ic('right', 18, 'chev')}</button>`).join('')}</div></main>`;
};

SCREENS.nutrition = () => {
  const d = dayOf(), f = (db.days[d] || {})[6], w = f ? f[0] : '', hist = C.dailyRows(db).filter(r => r.food).slice(0, 14);
  const lastW = (C.dailyRows(db).find(r => r.food) || {}).food?.[0];
  const diet = db.profile.diet;
  return navBar(backBtn(), t('Nutrition', 'Nutrition'), '', true) + `<main class="page">
    ${diet ? `<details class="card diet mt"><summary><span class="spark">${ic('sparkle', 18)}</span><span><b>${esc(diet.title)}</b><small>${t('Plan de l’assistant', 'Assistant plan')} · ${esc(C.fmtDate(diet.date))}${diet.kcal ? ' · ' + C.num(diet.kcal, 0) + ' kcal' : ''}${diet.p ? ' · P ' + C.num(diet.p, 0) + ' g' : ''}</small></span>${ic('down', 18, 'chev')}</summary><div class="bub ai">${md(diet.plan)}</div><button class="btn ghost danger" data-a="dietDel">${t('Retirer ce plan', 'Remove this plan')}</button></details>` : `<button class="row tap card mt coach-cta" data-a="coachDiet"><span class="spark">${ic('sparkle', 18)}</span><span class="t">${t('Demander un plan alimentaire à l’assistant', 'Ask the assistant for a meal plan')}</span>${ic('right', 18, 'chev')}</button>`}
    ${hero(d === C.iso(0) ? t('Aujourd’hui', 'Today') : esc(C.fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long' })).replace(/^./, z => z.toUpperCase()), f ? C.num(C.kcal(f), 0) : '—', t('kcal, énergie estimée', 'kcal, estimated energy'), null, 'nK')}
    <div class="form mt">${dayField()}
    <div class="grid2">${field(t('Poids (kg)', 'Body weight (kg)'), valIn('nW', w, lastW ? String(lastW) : 'kg'))}${field(t('Glucides (g)', 'Carbohydrate (g)'), valIn('nC', f ? f[1] : '', 'g'))}${field(t('Protéines (g)', 'Protein (g)'), valIn('nP', f ? f[2] : '', 'g'))}${field(t('Lipides (g)', 'Fat (g)'), valIn('nF', f ? f[3] : '', 'g'))}</div>
    <button class="btn primary" data-a="saveFood">${t('Enregistrer', 'Save')}</button>${f ? `<button class="btn ghost danger" data-a="clearDay" data-x="6">${t('Effacer cette saisie', 'Clear this entry')}</button>` : ''}</div>
    <h2 class="sec">${t('Repère protéique', 'Protein reference')}</h2>
    <div class="banner">${(w || lastW) ? `<b>${C.num((w || lastW) * 1.4, 0)} – ${C.num((w || lastW) * 2, 0)} g ${t('par jour', 'per day')}</b><br>` : ''}${t('ISSN 2017 : 1,4 à 2,0 g/kg/j pour des adultes sportifs. Repère général, sans objectif calorique. Les besoins dépendent aussi de la charge, de la santé et de l’alimentation globale.', 'ISSN 2017: 1.4–2.0 g/kg/day for exercising adults. General guidance, no calorie target. Needs also depend on training load, health and overall diet.')}</div>
    <h2 class="sec">${t('14 derniers jours saisis', 'Last 14 logged days')}</h2>
    ${hist.length ? `<div class="scroll-x"><table class="table"><thead><tr><th>${t('Jour', 'Day')}</th><th>kcal</th><th>${t('Prot.', 'Prot.')}</th><th>${t('Gluc.', 'Carbs')}</th><th>${t('Lip.', 'Fat')}</th><th>kg</th></tr></thead><tbody>${hist.map(r => `<tr><td>${esc(C.shortDate(r.d))}</td><td>${C.num(r.kcal, 0)}</td><td>${C.num(r.food[2], 0)}</td><td>${C.num(r.food[1], 0)}</td><td>${C.num(r.food[3], 0)}</td><td>${r.food[0] ? C.num(r.food[0], 1) : '—'}</td></tr>`).join('')}</tbody></table></div>` : `<p class="note">${t('Aucune donnée saisie. Les champs vides ne sont pas des exemples.', 'Nothing logged yet. Empty fields are not examples.')}</p>`}
    <p class="note mt">${t('kcal ≈ 4 × glucides + 4 × protéines + 9 × lipides. Les apports ne mesurent pas les besoins.', 'kcal ≈ 4 × carbs + 4 × protein + 9 × fat. Intake does not measure requirements.')}</p></main>`;
};
AFTER.nutrition = L => { ['nC', 'nP', 'nF'].forEach(id => { const el = $('#' + id, L.el); el.oninput = () => { const v = ['nC', 'nP', 'nF'].map(k => C.parseNum($('#' + k, L.el).value)); $('#nK', L.el).textContent = v.every(x => x === '' ) ? '—' : v.some(x => Number.isNaN(x)) ? '—' : C.num(C.kcal([0, +v[0] || 0, +v[1] || 0, +v[2] || 0]), 0); }; }); };
A_.saveFood = () => {
  const w = readNum('nW', 500), c = readNum('nC', 5000), p = readNum('nP', 5000), f = readNum('nF', 5000);
  if ([w, c, p, f].some(Number.isNaN)) return toast(t('Vérifie les champs en rouge.', 'Check the fields in red.'));
  if ([c, p, f].every(v => v === '')) return toast(t('Saisis au moins un macronutriment.', 'Enter at least one macronutrient.'));
  const d = dayOf(); db.days[d] = { ...db.days[d], 6: [w === '' ? 0 : w, +c || 0, +p || 0, +f || 0] }; persist(); refresh(); toast(t('Nutrition enregistrée', 'Nutrition saved'));
};
A_.clearDay = async k => {
  if (await ask(t('Effacer cette saisie ?', 'Clear this entry?'), esc(C.fmtDate(dayOf())), [[t('Annuler', 'Cancel'), ''], [t('Effacer', 'Clear'), 'danger']]) !== 1) return;
  const d = dayOf(), y = { ...db.days[d] }; delete y[k]; if (Object.keys(y).length) db.days[d] = y; else delete db.days[d]; persist(); refresh();
};

SCREENS.sleep = () => {
  const d = dayOf(), v = (db.days[d] || {})[7], last = [];
  for (let k = 13; k >= 0; k--) { const day = C.addDays(C.iso(0), -k); last.push({ day, v: (db.days[day] || {})[7] }); }
  const known = last.filter(x => x.v != null), avg7 = last.slice(7).filter(x => x.v != null);
  return navBar(backBtn(), t('Sommeil', 'Sleep'), '', true) + `<main class="page">
    ${hero(d === C.iso(0) ? t('Cette nuit', 'Last night') : esc(C.fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long' })).replace(/^./, z => z.toUpperCase()), v != null ? Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0') : '—', v != null ? t('heures de sommeil', 'hours of sleep') : t('nuit non saisie', 'not logged'))}
    <div class="form mt">${field(t('Nuit se terminant le', 'Night ending on'), `<input class="inp" type="date" data-in="recDay" value="${d}" max="${C.iso(0)}" min="1900-01-01">`)}
    <div class="grid2">${field(t('Heures', 'Hours'), valIn('sH', v != null ? Math.floor(v / 60) : '', '0', 'int'))}${field('Minutes', valIn('sM', v != null ? v % 60 : '', '0', 'int'))}</div>
    <button class="btn primary" data-a="saveSleep">${t('Enregistrer', 'Save')}</button>${v != null ? `<button class="btn ghost danger" data-a="clearDay" data-x="7">${t('Effacer cette saisie', 'Clear this entry')}</button>` : ''}</div>
    <div class="headline"><div class="k">${avg7.length ? C.hm(C.sum(avg7, x => x.v) / avg7.length) : '—'} <span>${t('moyenne 7 nuits saisies', 'avg of logged nights (7 d)')}</span></div></div>
    ${known.length ? barChart(last.map(x => (x.v || 0) / 60), last.map(x => C.shortDate(x.day)), (h, f) => (f ? C.hm(h * 60) : C.num(h, 0) + ' h'), { label: t('Sommeil sur 14 jours', 'Sleep over 14 days'), tap: { a: 'day', keys: last.map(x => x.day), none: t('nuit non notée', 'not logged') } }) : `<p class="note">${t('Aucune nuit saisie.', 'No nights logged.')}</p>`}
    <button class="btn ghost" data-a="open" data-x="days">${t('Remonter dans l’historique', 'Browse the history')}</button>
    <p class="note mt">${t('Sommeil déclaré. Les jours sans saisie restent vides, jamais remplacés par des exemples. Une nuit isolée ne suffit pas à anticiper une performance.', 'Self-reported sleep. Days without an entry stay empty, never filled with examples. One night alone cannot predict performance.')}</p></main>`;
};
A_.saveSleep = () => {
  const h = readNum('sH', 23), m = readNum('sM', 59);
  if (Number.isNaN(h) || Number.isNaN(m) || (h === '' && m === '') || !Number.isInteger(+h || 0) || !Number.isInteger(+m || 0)) return toast(t('Heures de 0 à 23 et minutes de 0 à 59.', 'Hours 0–23 and minutes 0–59.'));
  const d = dayOf(); db.days[d] = { ...db.days[d], 7: (+h || 0) * 60 + (+m || 0) }; persist(); refresh(); toast(t('Sommeil enregistré', 'Sleep saved'));
};

SCREENS.readiness = () => {
  const d = dayOf(), y = db.days[d] || {}, e = y[9];
  const hist = C.dailyRows(db).filter(r => r.energy != null).slice(0, 10);
  return navBar(backBtn(), t('État de forme', 'Readiness'), '', true) + `<main class="page">
    ${hero(t('Énergie', 'Energy'), e ?? '—', e != null ? t('sur 5', 'out of 5') : t('à renseigner', 'not logged yet'), [5, k => e != null && k < e])}
    <div class="form mt">${dayField()}
    <div class="field"><span>${t('Énergie ressentie, de 1 (très basse) à 5 (excellente)', 'Perceived energy, 1 (very low) to 5 (great)')}</span>${seg([1, 2, 3, 4, 5].map(v => [v, v]), e ?? '', 'energy')}</div>
    <div class="kv"><span>${t('Nuit précédente', 'Previous night')}</span><b>${y[7] != null ? C.hm(y[7]) : '—'}</b></div>
    ${db.cycle.on ? `<div class="kv"><span>${t('Gêne liée au cycle', 'Cycle-related discomfort')}</span><b>${IMPACT()[y[8] || 0]}</b></div>` : ''}</div>
    <h2 class="sec">${t('Options du jour', 'Today’s options')}</h2>
    <div class="banner">${e != null || (db.cycle.on && y[8]) ? C.advice(e, db.cycle.on ? y[8] || 0 : 0) : t('Indique ton énergie pour afficher les options.', 'Enter your energy to see options.')}</div>
    <p class="note mt">${t('Règle illustrative fondée sur l’énergie déclarée et, si activée, la gêne signalée. Aucun score médical ni prédictif.', 'Illustrative rule based on reported energy and, if enabled, discomfort. No medical or predictive score.')}</p>
    ${hist.length ? `<h2 class="sec">${t('Dernières saisies', 'Recent entries')}</h2><div class="grouped">${hist.map(r => `<div class="row" style="grid-template-columns:minmax(0,1fr) auto"><span class="t">${esc(C.fmtDate(r.d, { weekday: 'short', day: 'numeric', month: 'short' }))}</span><span class="v">${r.energy}/5${r.sleep != null ? ' · ' + C.hm(r.sleep) : ''}</span></div>`).join('')}</div>` : ''}
    ${e != null ? `<button class="btn ghost danger mt" data-a="clearDay" data-x="9">${t('Effacer cette saisie', 'Clear this entry')}</button>` : ''}</main>`;
};
A_.energy = x => { const d = dayOf(); db.days[d] = { ...db.days[d], 9: +x }; persist(); refresh(); };

const IMPACT = () => t(['Aucune', 'Légère', 'Modérée', 'Importante'], ['None', 'Mild', 'Moderate', 'Severe']);
const todayImpact = () => (db.cycle.on ? (db.days[C.iso(0)] || {})[8] || 0 : 0);
SCREENS.cycle = () => {
  const on = db.cycle.on, c = C.cycleInfo(db, C.iso(0)), d = dayOf(), imp = (db.days[d] || {})[8];
  return navBar(backBtn(), t('Cycle', 'Cycle'), '', true) + `<main class="page">
  <div class="grouped mt"><div class="row" style="grid-template-columns:minmax(0,1fr) auto"><span><span class="t" style="display:block">${t('Suivi menstruel', 'Menstrual tracking')}</span><span class="s" style="display:block">${me() ? t('Facultatif. Enregistré sur cet appareil et, comme tu es connecté, dans ton journal privé en ligne. Ton binôme ne le voit que si tu l’actives.', 'Optional. Stored on this device and, as you are signed in, in your private online log. Your partner only sees it if you allow it.') : t('Facultatif, désactivé par défaut. Données gardées sur cet appareil et dans tes sauvegardes.', 'Optional, off by default. Data stays on this device and in your backups.')}</span></span><label class="switch"><input type="checkbox" data-in="cycleSwitch" ${on ? 'checked' : ''} aria-label="${t('Activer le suivi', 'Enable tracking')}"><i></i></label></div></div>
  ${on ? `
  ${hero(c.last ? t('Jour', 'Day') : t('Aucune date', 'No date yet'), c.last ? c.day : '—', c.last ? (c.ongoing ? t('règles en cours', 'period ongoing') : t('du cycle', 'of the cycle')) : t('à saisir le premier jour', 'log it on day one'))}
  ${dayField()}
  ${c.ongoing ? `<button class="btn primary big-action mt" data-a="periodEnd">${ic('check')}${t('Mes règles sont terminées', 'My period has ended')}</button>` : `<button class="btn primary big-action mt" data-a="periodStart">${ic('drop')}${t('J’ai commencé mes règles', 'My period started')}</button>`}
  <h2 class="sec">${t('Gêne ce jour-là', 'Discomfort that day')}</h2>${seg(IMPACT().map((l, k) => [k, l]), imp ?? '', 'impact')}
  <div class="banner mt">${C.advice((db.days[d] || {})[9] ?? null, imp || 0)}</div>
  <h2 class="sec">${t('Historique', 'History')}</h2>
  ${c.periods.length ? `<div class="grouped">${c.periods.slice().reverse().map(p => `<div class="row" style="grid-template-columns:minmax(0,1fr) auto"><span><span class="t" style="display:block">${esc(C.fmtDate(p.start, { day: 'numeric', month: 'long', year: 'numeric' }))}</span><span class="s" style="display:block">${p.end ? t('Fin le ', 'Ended ') + esc(C.shortDate(p.end)) : t('En cours', 'Ongoing')}</span></span><button class="pill icon" data-a="periodDel" data-x="${p.start}" aria-label="${t('Supprimer', 'Delete')}">${ic('trash', 20)}</button></div>`).join('')}</div>
  <div class="grid2 mt"><div class="kv"><span>${t('Cycle moyen', 'Average cycle')}</span><b>${c.avg ? C.num(c.avg, 0) + t(' j', ' d') : '—'}</b></div><div class="kv"><span>${t('Durée moyenne', 'Average length')}</span><b>${c.durations.length ? C.num(c.durations.reduce((a, b) => a + b, 0) / c.durations.length, 0) + t(' j', ' d') : '—'}</b></div></div>` : `<p class="note">${t('Touche « J’ai commencé mes règles » le premier jour.', 'Tap “My period started” on day one.')}</p>`}` : ''}
  <p class="note mt">${t('Moyennes calculées uniquement à partir de tes dates. Aucune phase n’est déduite et aucun conseil ne dépend d’une phase supposée : seule la gêne que tu signales compte.', 'Averages come only from your dates. No phase is inferred and no advice depends on an assumed phase: only the discomfort you report counts.')}</p></main>`;
};
A_.cycleSwitch = async (v, el) => {
  if (el.checked) { db.cycle.on = true; persist(); return refresh(); }
  const r = await ask(t('Désactiver le suivi ?', 'Turn tracking off?'), t('Tu peux garder l’historique pour plus tard ou l’effacer.', 'You can keep the history for later or erase it.'), [[t('Garder l’historique', 'Keep history'), ''], [t('Tout effacer', 'Erase all'), 'danger']]);
  if (r < 0) return refresh();
  db.cycle.on = false; if (r === 1) { db.cycle.periods = []; Object.values(db.days).forEach(y => delete y[8]); } persist(); refresh();
};
A_.cycleSwitchChange = () => {};
A_.periodStart = () => { const d = dayOf(); if (!db.cycle.periods.some(p => p.start === d)) { db.cycle.periods.forEach(p => { if (!p.end && p.start < d) p.end = C.addDays(d, -1); }); db.cycle.periods.push({ start: d, end: '' }); } persist(); refresh(); toast(t('Début des règles enregistré', 'Period start saved')); };
A_.periodEnd = () => { const c = C.cycleInfo(db, C.iso(0)), d = dayOf(); if (c.last && d >= c.last.start) { c.last.end = d; persist(); refresh(); toast(t('Fin des règles enregistrée', 'Period end saved')); } else toast(t('La fin doit suivre le début.', 'The end must follow the start.')); };
A_.periodDel = async x => { if (await ask(t('Supprimer ce cycle ?', 'Delete this cycle?'), esc(C.fmtDate(x)), [[t('Annuler', 'Cancel'), ''], [t('Supprimer', 'Delete'), 'danger']]) === 1) { db.cycle.periods = db.cycle.periods.filter(p => p.start !== x); persist(); refresh(); } };
A_.impact = x => { const d = dayOf(); db.days[d] = { ...db.days[d], 8: +x }; persist(); refresh(); };

/* ================= Statistiques avancées ================= */
SCREENS.stats = () => {
  const days = S.stats.days, from = C.iso(-(days - 1)), its = db.items.filter(a => a.day >= from), weekly = days > 28;
  const keys = []; if (weekly) { let w = C.weekStart(from); while (w <= C.iso(0)) { keys.push(w); w = C.addDays(w, 7); } } else for (let k = 0; k < days; k++) keys.push(C.addDays(from, k));
  const loads = keys.map(k => C.sum(its.filter(a => (weekly ? C.weekStart(a.day) === k : a.day === k)), C.load));
  const by = s => its.filter(a => a.s === s);
  const run = by(1), swim = by(2), str = by(0);
  const paceRows = (arr, s, labels, key) => labels.map((l, j) => { const r = arr.filter(a => key(a) === j || key(a).includes?.(j)); return r.length ? [l, r.length, C.sum(r, C.volume), C.sum(r, C.moving) / C.sum(r, C.volume) * (s === 2 ? 100 : 1)] : null; }).filter(Boolean);
  const runRows = paceRows(run, 1, C.KINDS(1), a => a.kind);
  const strokeRows = C.STROKES().map((l, j) => { const bl = swim.flatMap(a => a.blocks.filter(b => b.stroke === j)); const m = C.sum(bl, b => b.n * b.m), mv = C.sum(bl, C.blockMoving); return m ? [l, bl.length, m, mv / m * 100] : null; }).filter(Boolean);
  const muscles = C.muscleSets(db, cat, from), used = [...new Set(str.flatMap(a => a.blocks.map(b => b.i)))];
  const rows = C.dailyRows(db).filter(r => r.d >= from);
  const con = C.sleepLoadContrast({ ...db, items: its, days: Object.fromEntries(Object.entries(db.days).filter(([d]) => d >= from)) });
  const rd = C.readiness(db, 28);
  const meter = (l, n, tot) => `<div class="kv" style="grid-template-columns:minmax(0,1fr) auto"><span>${l}<div class="meter"><i style="width:${Math.round(n / tot * 100)}%"></i></div></span><b>${n}/${tot}</b></div>`;
  return navBar(backBtn(), t('Statistiques', 'Statistics'), '', true) + `<main class="page">
    <div class="seg-wrap">${seg([[7, t('7 j', '7 d')], [28, t('28 j', '28 d')], [90, t('90 j', '90 d')], [365, t('1 an', '1 yr')]], days, 'statDays')}</div>
    ${hero(t('Charge', 'Load'), C.num(C.sum(its, C.load), 0), t('UA sur ', 'AU over ') + (days === 365 ? t('1 an', '1 year') : days + t(' jours', ' days')))}
    ${barChart(loads, keys.map(k => (weekly ? C.shortDate(k) : days <= 7 ? C.parseDay(k).toLocaleDateString(C.L.en ? 'en-GB' : 'fr-FR', { weekday: 'short' }) : C.shortDate(k))), (v, f) => C.num(v, 0), { label: t('Charge', 'Load'), tap: { a: weekly ? 'week2' : 'day', keys } })}
    <p class="note">${t('UA = minutes × effort global /10 (session RPE). ', 'AU = minutes × session effort /10 (session RPE). ')}${weekly ? t('Barres hebdomadaires.', 'Weekly bars.') : t('Les jours sans saisie valent 0 enregistré.', 'Days without entries show 0 logged.')}</p>

    <h2 class="sec">${t('Par discipline', 'By sport')}</h2>
    <div class="grouped">
      <div class="row"><span class="ico">${ic('workout', 20)}</span><span><span class="t" style="display:block">${C.SPORTS()[0]}</span><span class="s" style="display:block">${str.length} ${t('séances', 'workouts')} · ${C.sum(str, C.totalSets)} ${t('séries', 'sets')} · ${C.num(C.sum(str, C.totalReps), 0)} reps</span></span><span class="v">${C.num(C.sum(str, C.volume), 0)} kg</span></div>
      <div class="row"><span class="ico">${ic('run', 20)}</span><span><span class="t" style="display:block">${C.SPORTS()[1]}</span><span class="s" style="display:block">${run.length} ${t('sorties', 'runs')}${run.length ? ' · ' + C.pace(C.sum(run, C.moving) / C.sum(run, C.volume)) + ' /km ' + t('active', 'moving') : ''}</span></span><span class="v">${C.num(C.sum(run, C.volume), 1)} km</span></div>
      <div class="row"><span class="ico">${ic('swim', 20)}</span><span><span class="t" style="display:block">${C.SPORTS()[2]}</span><span class="s" style="display:block">${swim.length} ${t('séances', 'sessions')}${swim.length ? ' · ' + C.pace(C.sum(swim, C.moving) / C.sum(swim, C.volume) * 100) + ' /100 m' : ''}</span></span><span class="v">${C.num(C.sum(swim, C.volume), 0)} m</span></div>
    </div>
    <p class="note mt">${t('Chaque discipline garde son unité : on n’additionne jamais kg, km et m.', 'Each sport keeps its own unit: kg, km and m are never added together.')}</p>

    <h2 class="sec">${t('Séries par muscle principal', 'Sets per primary muscle')}</h2>
    ${muscles.length ? `<div class="scroll-x"><table class="table"><thead><tr><th>${t('Muscle', 'Muscle')}</th><th>${t('Séries', 'Sets')}</th><th>Reps</th><th>kg</th></tr></thead><tbody>${muscles.map(([m, r]) => `<tr><td>${C.group(m)}</td><td>${r[0]}</td><td>${C.num(r[1], 0)}</td><td>${C.num(r[2], 0)}</td></tr>`).join('')}</tbody></table></div><p class="note mt">${t('Hors échauffement. Chaque série est attribuée au premier muscle principal pour éviter le double comptage.', 'Warm-ups excluded. Each set counts for the first primary muscle only, to avoid double counting.')}</p>` : `<p class="note">${t('Aucune série de musculation sur la période.', 'No strength sets in this period.')}</p>`}

    ${used.length ? `<h2 class="sec">${t('Progression par exercice', 'Progress by exercise')}</h2><div class="grouped">${used.map(i => { const h = C.exerciseHistory(db, i); return `<button class="row tap" data-a="exInfo" data-x="${i}">${thumbFor(i, 36)}<span><span class="t" style="display:block">${exName(i)}</span><span class="s" style="display:block">${h.length} ${t('séances', 'sessions')}</span></span><span class="v">${C.num(Math.max(...h.map(x => x.heaviest)))} kg</span></button>`; }).join('')}</div>` : ''}

    ${runRows.length ? `<h2 class="sec">${t('Course · allure active par type', 'Running · moving pace by type')}</h2><div class="scroll-x"><table class="table"><thead><tr><th>Type</th><th>${t('Sorties', 'Runs')}</th><th>km</th><th>${t('Allure', 'Pace')}</th></tr></thead><tbody>${runRows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${C.num(r[2], 1)}</td><td>${C.pace(r[3])} /km</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${strokeRows.length ? `<h2 class="sec">${t('Natation · allure par nage', 'Swimming · pace by stroke')}</h2><div class="scroll-x"><table class="table"><thead><tr><th>${t('Nage', 'Stroke')}</th><th>${t('Blocs', 'Blocks')}</th><th>m</th><th>${t('Allure', 'Pace')}</th></tr></thead><tbody>${strokeRows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${C.num(r[2], 0)}</td><td>${C.pace(r[3])} /100 m</td></tr>`).join('')}</tbody></table></div><p class="note mt">${t('Allures calculées sur le temps de nage, pauses exclues.', 'Paces use swim time only, rests excluded.')}</p>` : ''}

    <h2 class="sec">${t('Analyse croisée', 'Cross-analysis')}</h2>
    ${rows.length ? `<div class="scroll-x"><table class="table"><thead><tr><th>${t('Jour', 'Day')}</th><th>${t('Sommeil', 'Sleep')}</th><th>kcal</th><th>${t('Énergie', 'Energy')}</th><th>${t('Charge', 'Load')}</th></tr></thead><tbody>${rows.slice(0, 21).map(r => `<tr><td>${esc(C.shortDate(r.d))}</td><td>${r.sleep != null ? C.hm(r.sleep) : '—'}</td><td>${r.kcal != null ? C.num(r.kcal, 0) : '—'}</td><td>${r.energy != null ? r.energy + '/5' : '—'}</td><td>${r.load != null ? C.num(r.load, 0) : '—'}</td></tr>`).join('')}</tbody></table></div>` : `<p class="note">${t('Aucune donnée sur la période.', 'No data in this period.')}</p>`}
    <div class="banner mt">${con.lo.n >= 3 && con.hi.n >= 3 ? `${t('Charge moyenne les jours suivant une nuit de moins de 7 h', 'Average load on days after a night under 7 h')} : <b>${C.num(con.lo.avg, 0)} ${t('UA', 'AU')}</b> (n = ${con.lo.n}). ${t('Après 7 h ou plus', 'After 7 h or more')} : <b>${C.num(con.hi.avg, 0)} ${t('UA', 'AU')}</b> (n = ${con.hi.n}). ` : t('Comparaison sommeil / charge affichée à partir de 3 jours renseignés de chaque côté du seuil de 7 h. ', 'Sleep / load comparison shown once 3 logged days exist on each side of the 7 h threshold. ')}${t('Description seulement : aucune conclusion causale.', 'Descriptive only: no causal conclusion.')}</div>

    <h2 class="sec">${t('Moteur prédictif · préparation', 'Predictive engine · preparation')}</h2>
    <div class="banner"><b>${t('Aucune prévision n’est calculée.', 'No forecast is computed.')}</b> ${t('Une prévision fiable demandera des efforts comparables, des données disponibles avant la séance et une validation sur des séances futures. Voici la complétude de tes données sur 28 jours.', 'A reliable forecast will need comparable efforts, data available before the session and validation on future sessions. Here is how complete your last 28 days are.')}</div>
    <div class="mt">${meter(t('Nuits saisies', 'Nights logged'), rd.sleep, rd.days)}${meter(t('Jours avec nutrition', 'Days with nutrition'), rd.food, rd.days)}${meter(t('Jours avec énergie', 'Days with energy'), rd.energy, rd.days)}${meter(t('Séances avec effort renseigné', 'Workouts with effort'), rd.withRpe, Math.max(1, rd.sessions))}</div>
    <button class="btn mt" data-a="exportCSV">${ic('share', 20)}${t('Exporter le jeu de données (CSV)', 'Export dataset (CSV)')}</button>
  </main>`;
};
A_.statDays = x => { S.stats.days = +x; paint(topL()); };
function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); }
A_.exportCSV = () => download('FAABTRACK-dataset-' + C.iso(0) + '.csv', C.datasetCSV(db), 'text/csv');

/* ================= Mes données ================= */
SCREENS.data = () => {
  let size = 0; try { size = (localStorage.getItem(C.KEY) || '').length; } catch (e) { }
  const prev = (() => { try { return localStorage.getItem(C.PREVKEY); } catch (e) { return null; } })();
  return navBar(backBtn(), t('Mes données', 'My data'), '', true) + `<main class="page">
    ${hero(t('Ton journal', 'Your log'), db.items.length, db.items.length === 1 ? t('séance', 'workout') : t('séances', 'workouts'))}
    <div class="banner mt"><b>${storageOK ? t('Stockage local actif', 'Local storage active') : t('Stockage local indisponible', 'Local storage unavailable')}</b><br>${(me() ? t('Le journal est sur cet appareil et dans ton compte en ligne privé.', 'Your log is on this device and in your private online account.') : t('Le journal est seulement sur cet appareil. Sans compte, il disparaît si l’appli est supprimée : fais des sauvegardes.', 'Your log is only on this device. Without an account it is lost if the app is removed: make backups.')) + ' ' + t('Le fichier exporté n’est pas chiffré : garde-le pour toi.', 'The exported file is not encrypted: keep it private.')}</div>
    <div class="grouped mt">${[[t('Routines', 'Routines'), db.plans.length], [t('Jours de récupération', 'Recovery days'), Object.keys(db.days).length], [t('Exercices ajoutés', 'Added exercises'), db.extra.length], [t('Photos locales', 'Local photos'), Object.keys(db.photos).length], [t('Taille', 'Size'), C.num(size / 1024, 0) + ' ko']].map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
    <h2 class="sec">${t('Sauvegarde', 'Backup')}</h2>
    <button class="btn primary" data-a="backup">${ic('share', 20)}${t('Télécharger ma sauvegarde JSON', 'Download my JSON backup')}</button>
    <p class="note mt">${t('Séances, routines, récupération et photos dans un seul fichier. Son nom contient la date. L’ancienne version sait aussi le relire.', 'Workouts, routines, recovery and photos in one file. Its name includes the date. The old version can read it too.')}</p>
    <h2 class="sec">${t('Restaurer', 'Restore')}</h2>
    <label class="btn">${ic('data', 20)}${t('Choisir une sauvegarde (FAABTRACK ou STINT)', 'Choose a backup (FAABTRACK or STINT)')}<input class="sr" type="file" accept=".json,application/json" data-in="restoreFile"></label>
    <p class="note mt">${t('Aperçu puis confirmation avant tout remplacement. Le journal actuel est conservé sur cet appareil pour pouvoir annuler.', 'Preview and confirmation before anything is replaced. The current log is kept on this device so you can undo.')}</p>
    <button class="btn mt" data-a="safety">${ic('clock', 20)}${t('Copies automatiques et corbeille', 'Automatic copies & trash')}</button>
    ${prev ? `<button class="btn mt" data-a="undoRestore">${t('Annuler la dernière restauration', 'Undo last restore')}</button>` : ''}
    ${oldVersionSection()}
    <h2 class="sec">${t('Importer mes séances Hevy', 'Import my Hevy workouts')}</h2>
    <label class="btn primary">${ic('data', 20)}${t('Choisir l’export Hevy (workout_data.csv)', 'Choose the Hevy export (workout_data.csv)')}<input class="sr" type="file" accept=".csv,text/csv,text/plain" data-in="hevyCsv"></label>
    <p class="note mt">${t('Dans Hevy : Profil → Réglages → Exporter et importer les données → Exporter les séances. Les séances déjà importées sont ignorées : tu peux réimporter un export plus récent pour synchroniser.', 'In Hevy: Profile → Settings → Export & Import Data → Export Workouts. Workouts already imported are skipped: re-import a newer export to sync.')}</p>
    <h2 class="sec">Hevy · ${t('catalogue facultatif', 'optional library')}</h2>
    <label class="btn">${ic('data', 20)}${t('Importer le JSON de import_hevy.py', 'Import JSON from import_hevy.py')}<input class="sr" type="file" accept=".json,application/json" data-in="hevyFile"></label>
    <p class="note mt">${t('Aucune clé à saisir ici. Les identifiants déjà importés sont ignorés ; les groupes inconnus deviennent Autre.', 'No key is entered here. Already imported IDs are skipped; unknown groups become Other.')} ${db.extra.length} ${t('exercices supplémentaires.', 'additional exercises.')}</p>
    <h2 class="sec">${t('Jeu de données', 'Dataset')}</h2>
    <button class="btn" data-a="exportCSV">${t('Exporter les données journalières (CSV)', 'Export daily data (CSV)')}</button>
  </main>`;
};
A_.backup = async () => {
  const media = {};
  for (const id of C.allPics(db)) { const v = await Media.get(id).catch(() => null); if (v) media[id] = v; }
  download('FAABTRACK-' + C.iso(0) + '-' + new Date().toTimeString().slice(0, 5).replace(':', 'h') + '.json', JSON.stringify(Object.keys(media).length ? { ...db, media } : db), 'application/json');
};
function previewRestore(z, source) {
  const days = z.items.map(a => a.day).sort();
  return ask(t('Remplacer le journal ?', 'Replace your log?'), `<b>${esc(source)}</b><br>${z.items.length} ${t('séances', 'workouts')} · ${z.plans.length} ${t('routines', 'routines')} · ${Object.keys(z.days).length} ${t('jours de récupération', 'recovery days')} · ${z.extra.length} ${t('exercices ajoutés', 'added exercises')} · ${Object.keys(z.photos).length} ${t('photos', 'photos')}${days.length ? `<br>${esc(C.shortDate(days[0]))} → ${esc(C.shortDate(days[days.length - 1]))}` : ''}<br><br>${t('Journal actuel', 'Current log')} : ${db.items.length} ${t('séances', 'workouts')}. ${t('Il est conservé sur cet appareil pour pouvoir annuler.', 'It is kept on this device so you can undo.')}`, [[t('Annuler', 'Cancel'), ''], [t('Remplacer', 'Replace'), 'primary']]);
}
function applyRestore(z) {
  try { localStorage.setItem(C.PREVKEY, JSON.stringify(db)); } catch (e) { toast(t('Impossible de conserver une copie : restauration annulée. Exporte d’abord ton journal.', 'Could not keep a copy: restore cancelled. Export your log first.'), 4500); return false; }
  Copies.save('restauration', db).catch(() => {});
  const media = z.media || {}; Object.entries(media).forEach(([id, v]) => Media.put(id, v).catch(() => {}));
  db = C.normalize(C.copy(z)); persist(); refresh(); toast(t('Journal restauré', 'Log restored')); return true;
}
A_.restoreFile = async (v, el) => {
  const f = el.files[0]; el.value = ''; if (!f) return;
  try { const z = JSON.parse(await f.text()); if (!C.valid(z, BASE.length)) throw Error(); if (await previewRestore(z, f.name) === 1) applyRestore(z); }
  catch (e) { toast(t('Fichier invalide ou incompatible.', 'Invalid or incompatible file.'), 3500); }
};
A_.undoRestore = async () => {
  if (await ask(t('Annuler la restauration ?', 'Undo the restore?'), t('Le journal d’avant la dernière restauration revient. Le journal actuel sera perdu s’il n’est pas exporté.', 'The log from before the last restore comes back. The current log is lost unless exported.'), [[t('Annuler', 'Cancel'), ''], [t('Revenir en arrière', 'Undo'), 'primary']]) !== 1) return;
  try { const z = JSON.parse(localStorage.getItem(C.PREVKEY)); if (!C.valid(z, BASE.length)) throw Error(); db = C.normalize(z); persist(); localStorage.removeItem(C.PREVKEY); refresh(); toast(t('Restauration annulée', 'Restore undone')); } catch (e) { toast(t('Copie illisible.', 'Copy unreadable.')); }
};
A_.hevyCsv = async (v, el) => {
  const f = el.files[0]; el.value = ''; if (!f) return;
  let r; try { r = C.hevyCSV(db, await f.text(), BASE.length); } catch (e) { return toast(t('Ce fichier n’est pas un export de séances Hevy (CSV).', 'This file is not a Hevy workout export (CSV).'), 4000); }
  if (!r.items.length) return toast(r.skipped ? t('Tout est déjà importé : aucune nouvelle séance.', 'Everything is already imported: no new workouts.') : t('Aucune séance lisible dans ce fichier.', 'No readable workout in this file.'), 3600);
  const lifts = r.items.filter(a => !a.s).length, cardio = r.items.length - lifts, sets = C.sum(r.items, a => a.s ? 0 : C.totalSets(a));
  const body = `<div class="kv"><span>${t('Période', 'Period')}</span><b>${esc(C.fmtDate(r.from, { day: 'numeric', month: 'short' }))} → ${esc(C.fmtDate(r.to, { day: 'numeric', month: 'short', year: 'numeric' }))}</b></div>
    <div class="kv"><span>${t('Séances de musculation', 'Strength workouts')}</span><b>${lifts} · ${sets} ${t('séries', 'sets')}</b></div>${cardio ? `<div class="kv"><span>${t('Course / natation', 'Run / swim')}</span><b>${cardio}</b></div>` : ''}
    <div class="kv"><span>${t('Exercices reliés au catalogue', 'Exercises matched to the library')}</span><b>${r.mapped.length}</b></div>${r.created.length ? `<div class="kv"><span>${t('Exercices créés', 'Exercises created')}</span><b>${r.created.length}</b></div><p class="note">${r.created.map(esc).join(', ')}</p>` : ''}
    ${r.skipped ? `<p class="note">${r.skipped} ${t('déjà importées, ignorées.', 'already imported, skipped.')}</p>` : ''}${r.fixes.map(x => `<p class="note">${t('Distance du', 'Distance on')} ${esc(C.fmtDate(x.day))} : ${C.num(x.from, 0)} → ${C.num(x.to, 2)} km (${t('valeur en mètres corrigée', 'metres value corrected')})</p>`).join('')}
    <p class="note">${t('Ton journal actuel est gardé : les séances s’ajoutent, et une copie permet d’annuler.', 'Your current log is kept: workouts are added, and a copy lets you undo.')}</p>`;
  if (await ask(t('Importer depuis Hevy ?', 'Import from Hevy?'), body, [[t('Annuler', 'Cancel'), ''], [t('Importer ', 'Import ') + r.items.length + t(' séances', ' workouts'), 'primary']]) !== 1) return;
  try { localStorage.setItem(C.PREVKEY, JSON.stringify(db)); } catch (e) { return toast(t('Stockage plein : exporte d’abord ton journal.', 'Storage full: export your log first.'), 4000); }
  const before = C.copy(db); db.extra.push(...r.extra); db.items.push(...r.items);
  if (!C.valid(db, BASE.length)) { db = C.normalize(before); return toast(t('Import refusé : données incohérentes.', 'Import refused: inconsistent data.')); }
  persist(); refresh(); toast(r.items.length + t(' séances Hevy importées', ' Hevy workouts imported'));
};
A_.hevyFile = async (v, el) => {
  const f = el.files[0]; el.value = ''; if (!f) return;
  try { const rows = C.hevyRows(db, JSON.parse(await f.text())); db.extra.push(...rows); persist(); refresh(); toast(rows.length + t(' fiches ajoutées', ' entries added')); }
  catch (e) { toast(t('Fichier invalide ou incompatible.', 'Invalid or incompatible file.')); }
};

/* ================= Méthode et sources ================= */
SCREENS.method = () => navBar(backBtn(), t('Méthode et sources', 'Method & sources'), '', true) + `<main class="page">
  <h2 class="sec">${t('Comment lire les chiffres', 'Understanding the numbers')}</h2>
  <div class="grouped">${[
    [t('Volume', 'Volume'), t('Somme charge × répétitions. Avec le détail par répétition, somme réelle des charges (ex. 7 × 60 kg + 55 kg = 475 kg). Charge externe, sans le poids du corps.', 'Sum of weight × reps. With per-rep weights, the actual sum (e.g. 7 × 60 kg + 55 kg = 475 kg). External load, bodyweight excluded.')],
    [t('Charge d’entraînement', 'Training load'), t('Unités arbitraires (UA) = durée en minutes × effort global perçu de 0 à 10 (session RPE).', 'Arbitrary units (AU) = minutes × overall perceived effort from 0 to 10 (session RPE).')],
    [t('Allures', 'Paces'), t('Course : temps actif ÷ km. Natation : temps de nage ÷ distance × 100. Les pauses sont exclues de l’allure mais ajoutées à la durée totale.', 'Running: moving time ÷ km. Swimming: swim time ÷ distance × 100. Rests are excluded from pace but added to elapsed time.')],
    [t('Marche inclinée', 'Incline walk'), t('Distance = vitesse × durée ; dénivelé = distance × pente. Calories : équation de marche de l’ACSM avec ton dernier poids noté (jusqu’à 7 km/h). C’est une estimation, plus haute que la réalité si tu te tiens aux barres.', 'Distance = speed × time; climb = distance × incline. Calories: ACSM walking equation with your last logged body weight (up to 7 km/h). An estimate, higher than reality if you hold the rails.')],
    [t('1RM estimé', 'Estimated 1RM'), t('Formule d’Epley (1985) : charge × (1 + reps / 30), séries de travail de 1 à 10 répétitions à charge unique. Toujours affiché comme estimation, distinct d’une répétition réalisée.', 'Epley formula (1985): weight × (1 + reps / 30), working sets of 1–10 reps at one weight. Always shown as an estimate, distinct from a lifted rep.')],
    [t('Énergie alimentaire', 'Food energy'), t('kcal ≈ 4 × glucides + 4 × protéines + 9 × lipides, en grammes. Pas de diagnostic ni de prescription.', 'kcal ≈ 4 × carbs + 4 × protein + 9 × fat, in grams. No diagnosis or prescription.')],
    [t('Prévisions', 'Forecasts'), t('Aucune. Le moteur prédictif n’est qu’en préparation : il ne produit aucun score.', 'None. The predictive engine is only being prepared: it produces no score.')]].map(([k, v]) => `<div class="row" style="grid-template-columns:1fr"><div><div class="t">${k}</div><div class="s">${v}</div></div></div>`).join('')}</div>
  <h2 class="sec">${t('Sources', 'Sources')}</h2>
  <div class="grouped">${[['Haddad · session RPE', 'https://doi.org/10.3389/fnins.2017.00612'], ['Walsh · Sleep', 'https://pubmed.ncbi.nlm.nih.gov/33144349/'], ['ISSN · Protein', 'https://pubmed.ncbi.nlm.nih.gov/28642676/'], ['McNulty · Cycle', 'https://pubmed.ncbi.nlm.nih.gov/32661839/'], ['IOC · REDs', 'https://bjsm.bmj.com/content/bjsports/57/17/1073'], ['Schumann · Concurrent training', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8891239/'], ['Free Exercise DB · Unlicense', 'https://github.com/yuhonas/free-exercise-db'], ['Epley · 1RM', 'https://en.wikipedia.org/wiki/One-repetition_maximum']].map(([n, u]) => `<a class="row tap" href="${u}" target="_blank" rel="noopener noreferrer"><span class="ico">${ic('link', 20)}</span><span class="t">${n}</span>${ic('external', 18, 'chev')}</a>`).join('')}</div>
  <p class="note mt">${t('897 fiches d’origine en anglais ; recherche française par muscle, matériel et alias courants. Schémas musculaires originaux, indicatifs.', '897 original English entries; search by muscle, equipment and common aliases. Original, indicative muscle diagrams.')}</p></main>`;

/* ================= Préférences ================= */
SCREENS.settings = () => navBar(backBtn(), t('Préférences', 'Preferences'), '', true) + `<main class="page">
  <h2 class="sec">${t('Langue', 'Language')}</h2>${seg([['fr', 'Français'], ['en', 'English']], C.L.en ? 'en' : 'fr', 'lang')}
  <h2 class="sec">${t('Exercices', 'Exercises')}</h2>
  ${systemCalm() ? `<div class="grouped mb"><div class="row" style="grid-template-columns:minmax(0,1fr) auto"><span><span class="t" style="display:block">${t('Animations dans FAABTRACK', 'Animations in FAABTRACK')}</span><span class="s" style="display:block">${t('Ton téléphone est réglé sur « Réduire les animations ».', 'Your phone is set to Reduce Motion.')}</span></span><label class="switch"><input type="checkbox" data-in="motionSwitch" ${motionForced() ? 'checked' : ''} aria-label="${t('Animations dans FAABTRACK', 'Animations in FAABTRACK')}"><i></i></label></div></div>` : ''}
  <div class="grouped"><div class="row" style="grid-template-columns:minmax(0,1fr) auto"><span><span class="t" style="display:block">${t('Photos dans les listes', 'Photos in lists')}</span><span class="s" style="display:block">${t('Remplace les dessins animés du catalogue par les photos de Free Exercise DB, chargées depuis GitHub. Droits des images non garantis : usage personnel.', 'Replaces the animated drawings in the library with Free Exercise DB photos, loaded from GitHub. Image rights not guaranteed: personal use.')}</span></span><label class="switch"><input type="checkbox" data-in="srcSwitch" ${db.profile.srcPhotos ? 'checked' : ''} aria-label="${t('Photos des exercices', 'Exercise photos')}"><i></i></label></div></div>
  <h2 class="sec">${t('Assistant IA', 'AI assistant')}</h2>
  <div class="grouped"><button class="row tap" data-a="coachKey"><span class="ico">${ic('sparkle', 20)}</span><span class="t">${t('Clé API Anthropic', 'Anthropic API key')}</span><span class="v">${AI.cfg.key ? t('Connectée', 'Connected') : t('Aucune', 'None')}</span></button></div>
  <h2 class="sec">${t('Profil', 'Profile')}</h2>
  <div class="grouped"><button class="row tap" data-a="editName"><span class="ico">${ic('pencil', 20)}</span><span class="t">${t('Nom affiché', 'Display name')}</span><span class="v">${esc(db.profile.name) || '—'}</span></button>
  <button class="row tap" data-a="avatar"><span class="ico">${ic('image', 20)}</span><span class="t">${t('Photo de profil', 'Profile photo')}</span><span class="v">${db.profile.avatar ? t('Oui', 'Yes') : t('Initiales', 'Initials')}</span></button></div>
  <h2 class="sec">${t('Application', 'App')}</h2>
  <div class="grouped"><button class="row tap" data-a="open" data-x="data"><span class="ico">${ic('data', 20)}</span><span class="t">${t('Mes données', 'My data')}</span>${ic('right', 18, 'chev')}</button><button class="row tap" data-a="open" data-x="method"><span class="ico">${ic('book', 20)}</span><span class="t">${t('Méthode et sources', 'Method & sources')}</span>${ic('right', 18, 'chev')}</button></div>
  <p class="note mt">FAABTRACK ${window.FAAB_VERSION || '4'}</p></main>`;
A_.srcSwitch = (v, el) => { db.profile.srcPhotos = el.checked; persist(); refresh(); };
A_.srcSwitchChange = () => {};
A_.dietDel = async () => { if (await ask(t('Retirer le plan alimentaire ?', 'Remove the meal plan?'), '', [[t('Annuler', 'Cancel'), ''], [t('Retirer', 'Remove'), 'danger']]) !== 1) return; delete db.profile.diet; persist(); refresh(); };
A_.coachDiet = () => { AI.text = t('Fais-moi un plan alimentaire adapté à mon entraînement. Mon objectif : ', 'Build me a meal plan that fits my training. My goal: '); push('coach'); };
A_.lang = x => { C.L.en = x === 'en'; try { localStorage.setItem(C.LANGKEY, x); } catch (e) { } hay = null; refresh(); };

/* ================= Événements globaux et démarrage ================= */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
  const fn = A_[el.dataset.a]; if (!fn) return;
  if (el.tagName === 'A') e.preventDefault();
  fn(el.dataset.x, el, e);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (sheets.length) { e.preventDefault(); closeSheet(true); } else if (layers.length) { e.preventDefault(); back(); } return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('circle[data-a]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
  if (e.key === 'Tab') { const box = sheets.length ? topSheet().el : null; if (box) { const f = $$('button, input, select, textarea, a[href], [tabindex="0"]', box).filter(x => !x.disabled && x.offsetParent !== null); if (!f.length) return; if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); } } }
});
window.addEventListener('beforeunload', e => { if (draft && dirty) { e.preventDefault(); e.returnValue = ''; } });
/* Safari change la hauteur quand ses barres bougent : seul un changement de largeur demande de redessiner. */
let rz, rw = innerWidth; window.addEventListener('resize', () => { if (innerWidth === rw) return; rw = innerWidth; clearTimeout(rz); rz = setTimeout(refresh, 180); });
A_.motionSwitch = (v, el) => { setMotion(el.checked); refresh(); };
A_.motionOn = () => { setMotion(true); refresh(); toast(t('Animations activées', 'Animations on')); };
/* Clavier virtuel : garder le champ actif visible au-dessus du clavier. */
document.addEventListener('focusin', e => { if (e.target.matches('input, textarea, select') && window.visualViewport) setTimeout(() => { if (visualViewport.height < window.innerHeight - 120) e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 320); });

load(); buildSprite(); if (!/access_token|error_description/.test(location.hash)) history.replaceState({ d: 0 }, ''); renderRoot();
