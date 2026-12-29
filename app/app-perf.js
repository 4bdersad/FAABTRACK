/* FAABTRACK : onglet Bilan (synthèse, durée, charge, performance, récupération, objectifs).
   Tous les chiffres viennent de metrics.js, donc des seules séances saisies. Définitions : docs/INDICATEURS.md. */
'use strict';
const MT = window.Metrics;
S.perf = { days: 28 };
const DISC_NAME = () => ({ strength: t('Musculation', 'Strength'), prep: t('Préparation physique', 'Conditioning'), run: t('Course', 'Running'), swim: t('Natation', 'Swimming') });
const DISC_ICON = { strength: 'workout', prep: 'flame', run: 'run', swim: 'swim' };
const discVol = x => (x.k === 'run' ? C.num(x.volume, 1) + ' km' : x.k === 'swim' ? C.num(x.volume, 0) + ' m' : x.volume ? bigVol(x.volume).join(' ') : '');
const nSes = n => plural(n, 'séance', 'séances', 'workout', 'workouts');
const signed = (v, d = 0) => (v > 0 ? '+' : v < 0 ? '−' : '') + C.num(Math.abs(v), d);
const dayWord = n => t(`${n} jours`, `${n} days`);
const perfName = p => (p.k === 'strength' ? exName(p.i) : p.k === 'run' ? t('Course', 'Running') + ' · ' + C.KINDS(1)[p.kind] : t('Natation', 'Swimming') + ' · ' + C.STROKES()[p.kind]);
const perfVal = (p, v) => (p.k === 'strength' ? C.num(v, 1) + ' kg' : C.pace(v) + ' ' + p.unit);
const perfDiff = p => (!p.better ? t('stable', 'steady') : p.k === 'strength' ? signed(p.diff, 1) + ' kg' : t(p.diff < 0 ? `${C.num(Math.round(p.was) - Math.round(p.value), 0)} s de moins` : `${C.num(Math.round(p.value) - Math.round(p.was), 0)} s de plus`, `${C.num(Math.abs(Math.round(p.was) - Math.round(p.value)), 0)} s ${p.diff < 0 ? 'faster' : 'slower'}`));

/* Les phrases de la semaine : chaque fait vient d’une règle fixe de Metrics.synthesis. */
function weekSentences() {
  return MT.synthesis(db, C.iso(0)).map(f => {
    if (f.t === 'empty') return f.last ? t('Pas encore de séance cette semaine. La dernière date du ', 'No workout yet this week. The last one was on ') + `<b>${esc(C.fmtDate(f.last, { day: 'numeric', month: 'long' }))}</b>.` : '';
    if (f.t === 'week') return `<b>${nSes(f.n)}</b>${f.timed ? ` ${t('et', 'and')} <b>${fmtDur(f.minutes)}</b>${f.timed < f.n ? ' ' + t(`(durée notée pour ${f.timed})`, `(time logged for ${f.timed})`) : ''}` : ''}${t(' cette semaine : ', ' this week: ')}${f.by.map(x => DISC_NAME()[x.k].toLowerCase() + (discVol(x) ? ' ' + discVol(x) : '')).join(', ')}.`;
    if (f.t === 'before') return f.n === 0 ? t('Autant de séances que la semaine dernière.', 'As many workouts as last week.') : t(`${nSes(Math.abs(f.n))} de ${f.n > 0 ? 'plus' : 'moins'} que la semaine dernière.`, `${nSes(Math.abs(f.n))} ${f.n > 0 ? 'more' : 'fewer'} than last week.`);
    if (f.t === 'load') return t(`Charge de <b>${C.num(f.load, 0)} UA</b> après ${f.day === 1 ? '1 jour' : f.day + ' jours'}, pour ${C.num(f.usual, 0)} UA par semaine en moyenne sur les 4 précédentes.`, `Load of <b>${C.num(f.load, 0)} AU</b> after ${f.day === 1 ? '1 day' : f.day + ' days'}, against an average of ${C.num(f.usual, 0)} AU per week over the previous 4.`);
    if (f.t === 'norpe') return t(`${nSes(f.n)} sans effort ou sans durée : pas ${f.n > 1 ? 'comptées' : 'comptée'} dans la charge.`, `${nSes(f.n)} without effort or time: not counted in the load.`);
    if (f.t === 'progress') return t('En progrès sur 28 jours : ', 'Improving over 28 days: ') + f.list.map(p => `<b>${perfName(p)}</b> (${perfDiff(p)})`).join(', ') + '.';
    if (f.t === 'sleep') return t(`Sommeil moyen <b>${C.hm(f.avg)}</b> sur ${f.n} nuits notées.`, `Average sleep <b>${C.hm(f.avg)}</b> over ${f.n} logged nights.`);
    return t(`<b>${f.done} ${f.done > 1 ? 'objectifs atteints' : 'objectif atteint'}</b> sur ${f.total}.`, `<b>${f.done} of ${f.total} goals</b> reached.`);
  }).filter(Boolean);
}
/* Barres empilées : charge par semaine et par discipline (même unité, donc additionnable). Toucher une semaine ouvre son détail. */
function loadChart(n) {
  const rows = MT.loadHistory(db, n, C.iso(0)), W = chartWidth(.5), H = 208, L = 44, B = 26, T = 8, max = niceMax(Math.max(...rows.map(r => r.load), 0)), step = (W - L) / n, bw = Math.min(28, step * .62), y = v => (H - T - B) * v / max;
  const used = MT.DISC.filter(k => rows.some(r => r.by[k])); let g = '';
  for (let k = 0; k <= 4; k++) { const yy = T + (H - T - B) * (1 - k / 4); g += `<line class="grid" x1="${L}" x2="${W}" y1="${yy}" y2="${yy}"/><text x="${L - 8}" y="${yy + 4}" text-anchor="end">${C.num(max * k / 4, 0)}</text>`; }
  const every = Math.max(1, Math.ceil(n / Math.floor((W - L) / 54)));
  rows.forEach((r, k) => {
    const x = L + step * k + (step - bw) / 2; let top = H - B; const parts = used.filter(d => r.by[d] > 0);
    const txt = `${C.shortDate(r.w)} : ${C.num(r.load, 0)} ${t('UA', 'AU')}${parts.length ? ' (' + parts.map(d => DISC_NAME()[d] + ' ' + C.num(r.by[d], 0)).join(', ') + ')' : ''}`;
    g += `<g class="wk" data-a="week2" data-x="${r.w}" role="button" tabindex="0" aria-label="${esc(txt)}"><title>${esc(txt)}</title><rect class="wk-hit" x="${(L + step * k).toFixed(1)}" y="${T}" width="${step.toFixed(1)}" height="${H - T}" rx="8"/>`;
    parts.forEach((d, j) => { const h = Math.max(2, y(r.by[d])), last = j === parts.length - 1, hh = Math.max(1, h - (last ? 0 : 2)), q = last ? Math.min(4, hh) : 0; top -= h; const y0 = top + h - hh; g += `<path class="d-${d}" d="M${x.toFixed(1)} ${(y0 + hh).toFixed(1)}v${(q - hh).toFixed(1)}q0 ${-q} ${q} ${-q}h${(bw - 2 * q).toFixed(1)}q${q} 0 ${q} ${q}v${(hh - q).toFixed(1)}z"/>`; });
    if ((n - 1 - k) % every === 0) g += `<text x="${(x + bw / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle">${esc(C.shortDate(r.w))}</text>`; g += '</g>';
  });
  return `<svg class="chart load" viewBox="0 0 ${W} ${H}" role="group" aria-label="${t('Charge par semaine et par discipline', 'Load per week and sport')}">${g}</svg>${used.length ? `<div class="legend">${used.map(k => `<span><i class="d-${k}"></i>${DISC_NAME()[k]}</span>`).join('')}</div>` : ''}
    <details class="tbl"><summary>${t('Voir les chiffres', 'See the numbers')}</summary><div class="scroll-x"><table class="table"><thead><tr><th>${t('Semaine du', 'Week of')}</th>${used.map(k => `<th>${DISC_NAME()[k]}</th>`).join('')}<th>Total</th></tr></thead><tbody>${rows.slice().reverse().map(r => `<tr><td>${esc(C.shortDate(r.w))}</td>${used.map(k => `<td>${r.by[k] ? C.num(r.by[k], 0) : '—'}</td>`).join('')}<td>${C.num(r.load, 0)}</td></tr>`).join('')}</tbody></table></div></details>`;
}
A_.week2 = x => push('week', { w: x });
const trendLine = (pct, days) => (pct == null ? '' : Math.abs(pct) < 1 ? t('comme les ', 'same as the previous ') + dayWord(days) + t(' d’avant', '') : signed(pct) + ' % ' + t(`par rapport aux ${days} jours d’avant`, `vs the previous ${days} days`));
const goalName = r => ({ sessions: t('Séances', 'Workouts'), minutes: t('Durée d’entraînement', 'Training time'), runKm: t('Course', 'Running'), swimM: t('Natation', 'Swimming'), sleepMin: t('Sommeil moyen', 'Average sleep'), protein: t('Protéines par jour', 'Daily protein'), lift: r.k === 'lift' ? exName(r.i) : '' })[r.k];
const goalVal = (r, v) => (v == null ? '—' : ({ sessions: () => C.num(v, 0), minutes: () => fmtDur(v), runKm: () => C.num(v, 1) + ' km', swimM: () => C.num(v, 0) + ' m', sleepMin: () => C.hm(v), protein: () => C.num(v, 0) + ' g', lift: () => C.num(v) + ' kg' })[r.k]());
function goalList(rows) {
  return `<div class="grouped">${rows.map(r => { const past = r.past.filter(x => x != null); return `<div class="goal ${r.done ? 'ok' : ''}"><div class="g-top"><span>${goalName(r)}</span><b>${goalVal(r, r.now)} <small>/ ${goalVal(r, r.goal)}</small></b></div><div class="meter"><i style="width:${Math.min(100, Math.round((r.now || 0) / r.goal * 100))}%"></i></div><small>${r.done ? ic('check', 14) + t('Atteint', 'Reached') : r.now == null ? t('Rien de noté cette semaine', 'Nothing logged this week') : r.k === 'lift' ? t('Charge la plus lourde notée', 'Heaviest logged weight') : t('Semaine en cours', 'Current week')}${past.length ? ' · ' + t(`atteint ${past.filter(Boolean).length} fois sur les ${past.length} dernières semaines`, `reached ${past.filter(Boolean).length} of the last ${past.length} weeks`) : ''}</small></div>`; }).join('')}</div>`;
}

TABS.perf = () => {
  const days = S.perf.days, today = C.iso(0), head = `<main class="page wide"><div class="bar"><h1><span>${t('Bilan', 'Stats')}</span></h1></div>`;
  if (!db.items.length) return head + emptyState('chart', t('Ton bilan commence à la première séance', 'Your stats start with the first workout'), t('Durée, charge, progression et objectifs se calculent à partir de ce que tu notes. Rien n’est inventé en attendant.', 'Time, load, progress and goals are worked out from what you log. Nothing is made up in the meantime.'), `<button class="btn primary" data-a="log" data-x="0">${t('Saisir une séance', 'Log a workout')}</button><button class="btn ghost" data-a="open" data-x="goals">${t('Fixer mes objectifs', 'Set my goals')}</button>`) + '</main>';
  const T = MT.trend(db, days, today), c = T.cur, R = MT.recovery(db, days, today), P = MT.performance(db, days, today, 4), G = MT.goalRows(db, today), said = weekSentences();
  const why = { history: t(`Comparaison possible quand ton journal couvrira ${2 * days} jours.`, `Comparison available once your log covers ${2 * days} days.`), sessions: t(`Comparaison affichée à partir de ${T.need} séances sur chaque période.`, `Comparison shown from ${T.need} workouts in each period.`) }[T.why];
  const kpi = (k, v, s) => `<div><small>${k}</small><b>${v}</b>${s ? `<span>${s}</span>` : ''}</div>`;
  const synth = `<h2 class="sec">${t('Ma semaine', 'My week')}</h2><div class="card pad synth">${said.map(s => `<p>${s}</p>`).join('')}<small>${t('Calculé à partir de ton journal, sans IA.', 'Worked out from your log, without AI.')}</small></div>`;
  const goals = `<h2 class="sec">${t('Objectifs', 'Goals')}${G.length ? `<button class="link blue" data-a="open" data-x="goals">${t('Modifier', 'Edit')}</button>` : ''}</h2>${G.length ? goalList(G) : `<div class="card pad"><p>${t('Fixe un nombre de séances, une distance, un temps de sommeil ou une charge à atteindre.', 'Set a number of workouts, a distance, a sleep time or a weight to reach.')}</p><button class="btn" data-a="open" data-x="goals">${t('Fixer mes objectifs', 'Set my goals')}</button></div>`}`;
  const totals = `<h2 class="sec">${t(`Sur ${days} jours`, `Last ${days} days`)}</h2><div class="seg-wrap">${seg([[7, t('7 jours', '7 days')], [28, t('28 jours', '28 days')], [90, t('90 jours', '90 days')]], days, 'perfDays')}</div>
    <div class="kpis">${kpi(t('Séances', 'Workouts'), c.n, T.ok ? t(`${T.prev.n} avant`, `${T.prev.n} before`) : '')}${kpi(t('Durée', 'Time'), c.timed ? fmtDur(c.minutes) : '—', trendLine(T.minutes, days))}${kpi(t('Charge', 'Load'), c.rated ? C.num(c.load, 0) + ' ' + t('UA', 'AU') : '—', c.rated < c.n ? t(`${c.rated} séances sur ${c.n} comptées`, `${c.rated} of ${c.n} workouts counted`) : trendLine(T.load, days))}</div>
    ${why ? `<p class="note">${why}</p>` : ''}
    ${c.by.length ? `<div class="grouped mt">${c.by.map(x => `<div class="row"><span class="ico">${ic(DISC_ICON[x.k], 20)}</span><span><span class="t" style="display:block">${DISC_NAME()[x.k]}</span><span class="s" style="display:block">${nSes(x.n)}${x.timed ? ' · ' + fmtDur(x.minutes) : ''}${c.minutes && x.timed ? ' · ' + C.num(x.minutes / c.minutes * 100, 0) + ' % ' + t('du temps', 'of time') : ''}</span></span><span class="v">${discVol(x)}</span></div>`).join('')}</div>` : `<p class="note">${t('Aucune séance sur cette période.', 'No workouts in this period.')}</p>`}`;
  const load = `<h2 class="sec">${t('Charge par semaine', 'Load per week')}</h2><p class="note">${t('Durée en minutes × effort de 0 à 10. Un repère personnel : ce n’est ni un score validé, ni une prévision de blessure.', 'Minutes × effort from 0 to 10. A personal reference: not a validated score, nor an injury forecast.')}</p>${loadChart(days === 90 ? 13 : 8)}`;
  const perf = `<h2 class="sec">${t('Performance', 'Performance')}</h2>${P.length ? `<div class="grouped">${P.map(p => `<${p.k === 'strength' ? `button data-a="exInfo" data-x="${p.i}"` : 'div'} class="row ${p.k === 'strength' ? 'tap' : ''}"><span class="ico">${ic(DISC_ICON[p.k], 20)}</span><span><span class="t" style="display:block">${perfName(p)}</span><span class="s" style="display:block">${p.k === 'strength' ? t('1RM estimé', 'Estimated 1RM') : t('Allure active', 'Moving pace')} · ${t('avant', 'before')} ${perfVal(p, p.was)}</span></span><span class="v"><b>${perfVal(p, p.value)}</b><small class="${p.better > 0 ? 'up' : ''}">${perfDiff(p)}</small></span></${p.k === 'strength' ? 'button' : 'div'}>`).join('')}</div><p class="note mt">${t(`Comparé aux ${days} jours d’avant, au moins ${MT.MIN_EFFORTS} séances de chaque côté, même exercice, même type de sortie ou même nage.`, `Compared with the previous ${days} days, at least ${MT.MIN_EFFORTS} workouts on each side, same exercise, run type or stroke.`)}</p>` : `<p class="note">${t(`Il faut au moins ${MT.MIN_EFFORTS} séances du même exercice (ou du même type de sortie) sur ces ${days} jours et sur les ${days} jours d’avant.`, `This needs at least ${MT.MIN_EFFORTS} workouts with the same exercise (or run type) in these ${days} days and in the previous ${days}.`)}</p>`}`;
  const recov = `<h2 class="sec">${t('Récupération', 'Recovery')}<button class="link blue" data-a="open" data-x="days">${t('Jour par jour', 'Day by day')}</button></h2>${facts([[t('Sommeil moyen', 'Average sleep'), R.sleep.n ? C.hm(R.sleep.avg) : '—', R.sleep.n], [t('Énergie moyenne', 'Average energy'), R.energy.n ? C.num(R.energy.avg, 1) + '/5' : '—', R.energy.n], [t('Protéines par jour', 'Protein per day'), R.protein.n ? C.num(R.protein.avg, 0) + ' g' : '—', R.protein.n]].map(([k, v, n]) => [k + (n ? ` · ${n} ${t(n > 1 ? 'jours notés' : 'jour noté', n > 1 ? 'days logged' : 'day logged')}` : ''), v]))}`;
  const last = `<h2 class="sec">${t('Dernières séances', 'Latest workouts')}<button class="link blue" data-a="open" data-x="weeks">${t('Par semaine', 'By week')}</button></h2>${feedOf(C.ordered(db).slice(0, 4))}<button class="btn ghost" data-a="open" data-x="stats">${t('Statistiques détaillées', 'Detailed statistics')}</button>`;
  return head + `<div class="cols"><div>${synth}${totals}${load}</div><div>${goals}${perf}${recov}${last}</div></div></main>`;
};
A_.perfDays = x => { S.perf.days = +x; renderRoot(); };
/* Carte de l’Accueil : la première phrase de la semaine et les objectifs en cours. */
function perfCard() {
  if (!db.items.length) return '';
  const G = MT.goalRows(db, C.iso(0)), s = weekSentences();
  return `<button class="card perfcard" data-a="tab" data-x="perf"><span class="h"><b>${t('Mon bilan', 'My stats')}</b>${ic('right', 18, 'faint')}</span><span class="p">${s.slice(0, 2).join(' ')}</span>${G.slice(0, 3).map(r => `<span class="g"><span>${goalName(r)}</span><i class="meter"><i style="width:${Math.min(100, Math.round((r.now || 0) / r.goal * 100))}%"></i></i><em>${goalVal(r, r.now)} / ${goalVal(r, r.goal)}</em></span>`).join('')}</button>`;
}

/* ---------- Objectifs ---------- */
const GOAL_FIELDS = () => [['sessions', t('Séances', 'Workouts'), t('par semaine', 'per week'), 1, 'int'], ['minutes', t('Heures d’entraînement', 'Training hours'), t('par semaine', 'per week'), 60], ['runKm', t('Course (km)', 'Running (km)'), t('par semaine', 'per week'), 1], ['swimM', t('Natation (m)', 'Swimming (m)'), t('par semaine', 'per week'), 1], ['sleepMin', t('Sommeil (heures)', 'Sleep (hours)'), t('par nuit', 'per night'), 60], ['protein', t('Protéines (g)', 'Protein (g)'), t('par jour', 'per day'), 1]];
SCREENS.goals = p => {
  const g = MT.cleanGoals(db.profile.goals); p.lifts = p.lifts || g.lifts.map(x => ({ ...x }));
  const known = C.recentExercises(db).filter(i => i !== C.WALK && !p.lifts.some(l => l.i === i)).slice(0, 40);
  return navBar(backBtn(), t('Mes objectifs', 'My goals'), `<button class="pill solid" data-a="goalSave">${t('Enregistrer', 'Save')}</button>`, true) + `<main class="page"><p class="lead mt">${t('Laisse vide ce que tu ne veux pas suivre.', 'Leave blank whatever you do not want to track.')}</p>
    <div class="form mt"><div class="grid2">${GOAL_FIELDS().map(([k, l, s, u, ty]) => field(l + ' ' + s, valIn('g-' + k, p.draft ? p.draft[k] : g[k] ? C.round(g[k] / u) : '', '—', ty))).join('')}</div></div>
    <h2 class="sec">${t('Charge à atteindre', 'Weight to reach')}</h2>${p.lifts.length ? `<div class="form">${p.lifts.map((l, j) => `<div class="liftgoal">${field(exName(l.i) + ' (kg)', valIn('gl-' + j, l.kg || '', 'kg'))}<button class="pill icon" data-a="goalLiftDel" data-x="${j}" aria-label="${t('Retirer', 'Remove')}">${ic('trash', 20)}</button></div>`).join('')}</div>` : ''}
    ${known.length && p.lifts.length < 5 ? `<div class="form mt">${field(t('Ajouter un exercice déjà pratiqué', 'Add an exercise you already do'), `<select class="inp" data-in="goalLift"><option value="">${t('Choisir…', 'Choose…')}</option>${known.map(i => `<option value="${i}">${exName(i)}</option>`).join('')}</select>`)}</div>` : known.length || p.lifts.length ? '' : `<p class="note">${t('Disponible après ta première séance de musculation.', 'Available after your first strength workout.')}</p>`}
    <p class="note mt">${t('Ces objectifs sont les tiens : FAABTRACK n’en propose pas et ne juge pas s’ils te conviennent.', 'These goals are yours: FAABTRACK does not suggest any, nor judge whether they suit you.')}</p></main>`;
};
/* Garde ce qui est tapé quand l’écran est redessiné (ajout ou retrait d’un exercice). */
function goalKeep() { const L = topL(), v = id => { const e = $('#' + id, L.el); return e ? C.parseNum(e.value) : ''; }; L.p.draft = Object.fromEntries(GOAL_FIELDS().map(f => [f[0], v('g-' + f[0])])); L.p.lifts.forEach((l, j) => { l.kg = v('gl-' + j); }); return L; }
A_.goalLift = () => {};
A_.goalLiftChange = v => { if (v === '') return; const L = goalKeep(); L.p.lifts.push({ i: +v, kg: '' }); paint(L); };
A_.goalLiftDel = x => { const L = goalKeep(); L.p.lifts.splice(+x, 1); paint(L); };
A_.goalSave = () => {
  const out = {}; let bad = false;
  for (const [k, , , u, ty] of GOAL_FIELDS()) { const v = readNum('g-' + k, MT.GOAL_MAX[k] / u); if (Number.isNaN(v) || ty === 'int' && v !== '' && !Number.isInteger(v)) bad = true; else if (v) out[k] = Math.round(v * u * 100) / 100; }
  const L = topL(); out.lifts = L.p.lifts.map((l, j) => ({ i: l.i, kg: readNum('gl-' + j, 1000) })); if (out.lifts.some(l => Number.isNaN(l.kg))) bad = true;
  if (bad) return toast(t('Vérifie les champs en rouge.', 'Check the fields in red.'));
  db.profile.goals = MT.cleanGoals(out); if (!persist()) return; back(); toast(t('Objectifs enregistrés', 'Goals saved'));
};
