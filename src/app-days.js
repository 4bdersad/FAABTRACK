/* FAABTRACK : historique jour par jour. Un écran avec deux graphiques qu’on fait défiler (sommeil, entraînement),
   puis le détail d’une journée : nuit, séances complètes, nutrition, énergie. Vaut aussi pour le binôme, en lecture seule. */
'use strict';
const daySpan = (end, n) => Array.from({ length: n }, (_, k) => C.addDays(end, k - n + 1));
const nightOf = d => (db.days[d] || {})[7];
const minsOf = d => C.sum(db.items.filter(a => a.day === d), C.duration);
const cap = s => s.replace(/^./, x => x.toUpperCase());
const hTick = (h, f) => (f ? C.hm(h * 60) : C.num(h, h % 1 ? 1 : 0) + ' h');
const fold = p => { if (p.partner && !partnerData()) p.partner = false; };
const whoSeg = (p, a) => (partnerData() ? `<div class="seg-wrap">${seg([[0, t('Moi', 'Me')], [1, esc(partnerName())]], p.partner ? 1 : 0, a)}</div>` : '');
const theyHide = p => p.partner && !(DUO.view.share || {}).sleep;
const movers = (a, prevOff, nextOff, l1, l2) => `<div style="display:flex;gap:8px"><button class="pill icon" data-a="${a}" data-x="-1" ${prevOff ? 'disabled' : ''} aria-label="${l1}">${ic('left')}</button><button class="pill icon" data-a="${a}" data-x="1" ${nextOff ? 'disabled' : ''} aria-label="${l2}">${ic('right')}</button></div>`;
/* Première date qui contient quelque chose : on ne remonte pas dans le vide. */
const firstLogged = () => [...db.items.map(a => a.day), ...Object.keys(db.days)].reduce((m, d) => (d < m ? d : m), C.iso(0));

SCREENS.days = p => {
  fold(p); const n = p.n || 7, end = p.end || C.iso(0);
  const body = viewAs(p.partner, () => {
    const D = daySpan(end, n), S7 = D.map(nightOf), M = D.map(minsOf), known = S7.filter(v => v != null), y = D.map(d => db.items.filter(a => a.day === d));
    const lab = D.map(d => (n === 7 ? C.fmtDate(d, { weekday: 'short' }).replace('.', '') : C.shortDate(d))), f = d => C.shortDate(d);
    const row = (d, k) => { const its = y[k]; return `<button class="srow card-row" data-a="day" data-x="${d}"><span class="m">${esc(cap(C.fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long' })))}<small>${its.length ? its.map(sessionName).join(', ') + ' · ' + fmtDur(M[k]) : t('Pas de séance', 'No workout')}</small></span><em>${S7[k] != null ? ic('moon', 14) + C.hm(S7[k]) : ''}</em>${ic('right', 18, 'faint')}</button>`; };
    return `<div class="headline"><div class="k">${esc(f(D[0]) + ' – ' + f(end))}</div>${movers('daysMove', D[0] <= firstLogged(), end >= C.iso(0), t('Période précédente', 'Previous period'), t('Période suivante', 'Next period'))}</div>
      <h2 class="sec">${t('Sommeil', 'Sleep')}</h2>${theyHide(p) && !known.length ? `<p class="note">${esc(partnerName())} ${t('ne partage pas son sommeil.', 'does not share their sleep.')}</p>` : `<p class="note">${known.length ? `<b>${C.hm(C.sum(known, v => v) / known.length)}</b> ${t('en moyenne', 'on average')} · ${plural(known.length, 'nuit notée', 'nuits notées', 'night logged', 'nights logged')}` : t('Aucune nuit notée sur cette période.', 'No nights logged in this period.')}</p>${barChart(S7.map(v => (v || 0) / 60), lab, hTick, { label: t('Sommeil par jour', 'Sleep per day'), tap: { a: 'day', keys: D, none: t('nuit non notée', 'not logged') } })}`}
      <h2 class="sec">${t('Entraînement', 'Training')}</h2><p class="note">${(c => (c ? `<b>${fmtDur(C.sum(M, v => v))}</b> · ${plural(c, 'séance', 'séances', 'workout', 'workouts')}` : t('Aucune séance sur cette période.', 'No workouts in this period.')))(C.sum(y, l => l.length))}</p>${barChart(M, lab, (v, full) => (full ? fmtDur(v) : C.num(v, 0) + ' min'), { label: t('Minutes d’entraînement par jour', 'Training minutes per day'), tap: { a: 'day', keys: D, none: t('pas de séance', 'no workout') } })}
      <h2 class="sec">${t('Chaque jour', 'Each day')}</h2><div class="feed rows">${D.map(row).reverse().join('')}</div>`;
  });
  return navBar(backBtn(), t('Jour par jour', 'Day by day'), '', true) + `<main class="page">${whoSeg(p, 'daysWho')}<div class="seg-wrap mt">${seg([[7, t('7 jours', '7 days')], [14, t('14 jours', '14 days')], [30, t('30 jours', '30 days')]], n, 'daysN')}</div><p class="note mt">${t('Touche une barre pour ouvrir la journée.', 'Tap a bar to open that day.')}</p>${body}</main>`;
};
A_.daysOpen = () => push('days', { partner: !!(topL() && topL().p.partner) });
A_.duoDays = () => push('days', { partner: true });
A_.daysWho = x => { const L = topL(); L.p.partner = x === '1'; paint(L); };
A_.daysN = x => { const L = topL(); L.p.n = +x; paint(L); };
A_.daysMove = x => { const L = topL(), e = C.addDays(L.p.end || C.iso(0), +x * (L.p.n || 7)); L.p.end = e > C.iso(0) ? C.iso(0) : e; paint(L); };

/* Séries identiques qui se suivent regroupées : 80 × 8 (4 fois) · 85 × 6 */
const setRuns = l => l.map(shortSet).reduce((r, s) => { const z = r[r.length - 1]; if (z && z[0] === s) z[1]++; else r.push([s, 1]); return r; }, []).map(([s, n]) => s + (n > 1 ? t(` (${n} fois)`, ` (${n} times)`) : '')).join(' · ');
/* Une séance en entier : photo, chiffres, puis chaque exercice et ses séries. */
function dayWorkout(a, partner) {
  const lines = a.s ? a.blocks.map(b => `<li><span>${b.n > 1 ? b.n + ' × ' : ''}${C.num(b.m, 0)} m</span><em>${C.clock(C.blockMoving(b))}</em></li>`)
    : a.blocks.map(b => `<li><span>${exName(b.i)}<small>${setRuns(b.sets)}</small></span><em>${plural(b.sets.length, 'série', 'séries', 'set', 'sets')}</em></li>`);
  const st = [...postStats(a), ...(a.rpe !== '' && a.rpe != null ? [[t('Effort', 'Effort'), C.num(a.rpe, 1) + '/10']] : [])];
  return `<button class="theirs" data-a="${partner ? 'duoSession' : 'session'}" data-x="${esc(a.id)}">${a.pics && a.pics.length ? `<span class="ph wide"><img alt="" data-media="${esc(a.pics[0])}"></span>` : ''}<span class="h">${ic(sportIcon(a.s), 24)}<span><b>${sessionName(a)}</b><small>${sportName(a)}</small></span>${ic('right', 18, 'faint')}</span><span class="nums">${st.map(([k, v]) => `<span><small>${k}</small><b>${v}</b></span>`).join('')}</span><ul>${lines.join('')}</ul></button>`;
}
SCREENS.day = p => {
  fold(p); const d = p.d, today = C.iso(0);
  const body = viewAs(p.partner, () => {
    const v = nightOf(d), y = db.days[d] || {}, its = C.ordered(db).filter(a => a.day === d).reverse(), week = daySpan(d, 7), prev = daySpan(C.addDays(d, -1), 7).map(nightOf).filter(x => x != null), avg = prev.length >= 3 ? C.sum(prev, x => x) / prev.length : null;
    const gap = avg == null || v == null ? 0 : Math.round(v - avg), vs = avg == null || v == null ? '' : Math.abs(gap) < 5 ? t('Comme la moyenne des 7 nuits d’avant', 'Same as the 7 nights before') : t(`${fmtDur(Math.abs(gap))} de ${gap > 0 ? 'plus' : 'moins'} que la moyenne des 7 nuits d’avant`, `${fmtDur(Math.abs(gap))} ${gap > 0 ? 'more' : 'less'} than the average of the 7 nights before`);
    const other = [...(y[6] ? [[t('Calories', 'Calories'), C.num(C.kcal(y[6]), 0) + ' kcal'], [t('Protéines', 'Protein'), C.num(y[6][2], 0) + ' g']] : []), ...(y[6] && y[6][0] ? [[t('Poids', 'Weight'), C.num(y[6][0], 1) + ' kg']] : []), ...(y[9] != null ? [[t('Énergie', 'Energy'), y[9] + '/5']] : [])];
    const sleep = v != null ? `<div class="night"><strong>${C.hm(v)}</strong>${vs ? `<small>${vs}</small>` : ''}</div>` : `<p class="note">${theyHide(p) ? esc(partnerName()) + ' ' + t('ne partage pas son sommeil.', 'does not share their sleep.') : t('Nuit non notée.', 'Night not logged.')}</p>`;
    return `<div class="headline"><div class="k">${esc(cap(C.fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long' })))}</div>${movers('dayMove', d <= firstLogged(), d >= today, t('Jour précédent', 'Previous day'), t('Jour suivant', 'Next day'))}</div>
      <h2 class="sec">${t('Sommeil', 'Sleep')}${p.partner ? '' : `<button class="link blue" data-a="dayNight" data-x="${d}">${v != null ? t('Corriger', 'Edit') : t('Noter', 'Log')}</button>`}</h2>${sleep}
      ${week.some(x => nightOf(x) != null) ? barChart(week.map(x => (nightOf(x) || 0) / 60), week.map(x => C.fmtDate(x, { weekday: 'short' }).replace('.', '')), hTick, { h: 150, label: t('Les 7 nuits jusqu’à ce jour', 'The 7 nights up to this day'), tap: { a: 'dayGo', keys: week, cur: d, none: t('nuit non notée', 'not logged') } }) : ''}
      <h2 class="sec">${its.length > 1 ? t('Séances', 'Workouts') : t('Séance', 'Workout')}</h2>${its.length ? `<div class="feed">${its.map(a => dayWorkout(a, p.partner)).join('')}</div>` : `<p class="note">${t('Pas de séance ce jour-là.', 'No workout that day.')}</p>`}
      ${other.length ? `<h2 class="sec">${t('Aussi noté', 'Also logged')}</h2>${facts(other)}` : ''}`;
  });
  return navBar(backBtn(), t('Journée', 'Day'), '', true) + `<main class="page">${whoSeg(p, 'dayWho')}${body}</main>`;
};
A_.day = x => push('day', { d: x, partner: !!(topL() && topL().p.partner) });
A_.duoDay = x => push('day', { d: x, partner: true });
A_.duoWeek = x => push('week', { w: x, partner: true });
A_.dayWho = x => { const L = topL(); L.p.partner = x === '1'; paint(L); };
A_.dayGo = x => { const L = topL(); L.p.d = x; paint(L); };
A_.dayMove = x => A_.dayGo(C.addDays(topL().p.d, +x));
A_.dayNight = x => { S.rec.day = x; push('sleep'); };
