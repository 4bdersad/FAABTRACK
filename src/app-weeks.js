/* FAABTRACK : historique par semaine : liste de toutes les semaines, puis détail d’une semaine
   (jours, comparaison avec la semaine d’avant, récupération, séances). Vaut aussi pour le binôme, en lecture seule. */
'use strict';
const weekRange = w => {
  const a = C.parseDay(w), b = C.parseDay(C.addDays(w, 6)), L = C.L.en ? 'en-GB' : 'fr-FR', f = (d, o) => d.toLocaleDateString(L, o);
  const y = b.getFullYear() !== C.parseDay(C.iso(0)).getFullYear() ? { year: 'numeric' } : {};
  return f(a, a.getMonth() === b.getMonth() ? { day: 'numeric' } : { day: 'numeric', month: 'short' }) + ' – ' + f(b, { day: 'numeric', month: 'short', ...y });
};
const weekLabel = w => { const now = C.weekStart(C.iso(0)); return w === now ? t('Cette semaine', 'This week') : w === C.addDays(now, -7) ? t('Semaine dernière', 'Last week') : ''; };
const weekTotals = items => ({ n: items.length, min: C.sum(items, C.duration), kg: C.sum(items.filter(a => !a.s), C.volume), km: C.sum(items.filter(a => a.s === 1), C.volume), m: C.sum(items.filter(a => a.s === 2), C.volume) });
const itemsOfWeek = w => C.ordered(db).filter(a => C.weekStart(a.day) === w);
const viewAs = (partner, fn) => (partner ? asPartner(fn) : fn());
const weekWho = p => (partnerData() ? `<div class="seg-wrap">${seg([[0, t('Moi', 'Me')], [1, esc(partnerName())]], p.partner ? 1 : 0, 'weeksWho')}</div>` : '');

SCREENS.weeks = p => {
  if (p.partner && !partnerData()) p.partner = false;
  const body = viewAs(p.partner, () => {
    const rows = C.weekHistory(db), shown = p.shown || 20;
    if (!rows.length) return emptyState('calendar', t('Aucune semaine à afficher', 'No weeks to show'), p.partner ? t('Aucune séance partagée.', 'No shared workouts.') : t('Dès ta première séance, chaque semaine apparaîtra ici.', 'Every week will appear here from your first workout.'));
    const line = r => {
      if (r.gap) return `<div class="srow card-row weekgap"><span class="m">${plural(r.gap, 'semaine sans séance', 'semaines sans séance', 'week without a workout', 'weeks without a workout')}</span></div>`;
      const T = weekTotals(r.items), tag = weekLabel(r.w), dist = [T.kg ? bigVol(T.kg).join(' ') : '', T.km ? C.num(T.km, 1) + ' km' : '', T.m ? C.num(T.m, 0) + ' m' : ''].filter(Boolean);
      return `<button class="card srow" data-a="week" data-x="${r.w}"><span class="m"><h3>${esc(tag || weekRange(r.w))}</h3><small>${tag ? esc(weekRange(r.w)) + '<br>' : ''}${T.n ? plural(T.n, 'séance', 'séances', 'workout', 'workouts') + ' · ' + fmtDur(T.min) : t('Pas encore de séance', 'No workouts yet')}</small></span><em>${dist.join('<br>')}</em>${ic('right', 18, 'faint')}</button>`;
    };
    const active = rows.filter(r => r.items && r.items.length).length, W = C.weekly(db, 12, 'duration');
    return `${hero(t('Avec au moins une séance', 'With at least one workout'), active, active > 1 ? t('semaines', 'weeks') : t('semaine', 'week'))}
      <h2 class="sec">${t('Heures par semaine', 'Hours per week')}</h2>${barChart(W.map(x => x.v), W.map(x => C.shortDate(x.w)), (h, full) => (full ? C.hm(h * 60) : C.num(h, 1) + ' h'), { label: t('Heures d’entraînement, 12 dernières semaines', 'Training hours, last 12 weeks'), tap: { a: 'week', keys: W.map(x => x.w) } })}
      <button class="btn ghost" data-a="daysOpen">${t('Voir jour par jour', 'See day by day')}</button>
      <h2 class="sec">${t('Toutes les semaines', 'All weeks')}</h2><div class="feed rows">${rows.slice(0, shown).map(line).join('')}</div>
      ${rows.length > shown ? `<button class="btn mt" data-a="weeksMore">${t('Afficher plus', 'Show more')}</button>` : ''}`;
  });
  return navBar(backBtn(), t('Historique par semaine', 'Weekly history'), '', true) + `<main class="page">${weekWho(p)}${body}</main>`;
};
A_.weeksWho = x => { const L = topL(); L.p.partner = x === '1'; L.p.shown = 20; paint(L); };
A_.weeksMore = () => { const L = topL(); L.p.shown = (L.p.shown || 20) + 20; paint(L); };
A_.week = x => push('week', { w: x, partner: !!topL().p.partner });
A_.weekMove = x => { const L = topL(); L.p.w = C.addDays(L.p.w, 7 * +x); paint(L); };

SCREENS.week = p => {
  if (p.partner && !partnerData()) p.partner = false;
  return viewAs(p.partner, () => {
    const w = p.w, items = itemsOfWeek(w), T = weekTotals(items), B = weekTotals(itemsOfWeek(C.addDays(w, -7))), now = C.weekStart(C.iso(0));
    const first = db.items.reduce((m, a) => (a.day < m ? a.day : m), w), last = db.items.reduce((m, a) => (a.day > m ? a.day : m), C.iso(0));
    const days = Array.from({ length: 7 }, (_, k) => C.addDays(w, k)), mins = days.map(d => C.sum(items.filter(a => a.day === d), C.duration));
    const cmp = [
      [t('Séances', 'Workouts'), T.n, B.n, v => C.num(v, 0)],
      [t('Durée', 'Duration'), T.min, B.min, fmtDur],
      [t('Volume muscu', 'Strength volume'), T.kg, B.kg, v => bigVol(v).join(' ').replace(/tonnes$/, 't')],
      [t('Course', 'Running'), T.km, B.km, v => C.num(v, 1) + ' km'],
      [t('Natation', 'Swimming'), T.m, B.m, v => C.num(v, 0) + ' m']].filter(r => r[1] || r[2]).map(([k, a, b, f]) => { const M = Math.max(a, b) || 1; return `<div class="cmp"><div class="cmp-k">${k}</div><div class="cmp-r"><span>${t('Semaine', 'Week')}</span><i style="--w:${a / M * 100}%"></i><b>${f(a)}</b></div><div class="cmp-r her"><span>${t('Avant', 'Before')}</span><i style="--w:${b / M * 100}%"></i><b>${f(b)}</b></div></div>`; }).join('');
    const D = days.map(d => db.days[d] || {}), nights = D.map(y => y[7]).filter(v => v != null), food = D.map(y => y[6]).filter(Boolean).map(C.kcal), form = D.map(y => y[9]).filter(v => v != null), avg = l => l.reduce((s, v) => s + +v, 0) / l.length;
    const rec = [nights.length ? [t('Sommeil moyen', 'Average sleep'), C.hm(avg(nights)) + ' · ' + plural(nights.length, 'nuit', 'nuits', 'night', 'nights')] : 0, food.length ? [t('Calories moyennes', 'Average calories'), C.num(avg(food), 0) + ' kcal · ' + plural(food.length, 'jour', 'jours', 'day', 'days')] : 0, form.length ? [t('État de forme moyen', 'Average readiness'), C.num(avg(form), 1) + '/5'] : 0].filter(Boolean);
    let feed = items.map(sessionCard).join(''); if (p.partner) feed = feed.replace(/data-a="session"/g, 'data-a="duoSession"');
    return navBar(backBtn(), p.partner ? esc(partnerName()) : t('Semaine', 'Week'), '', true) + `<main class="page">
      <div class="headline"><div class="k">${esc(weekRange(w))}</div><div style="display:flex;gap:8px"><button class="pill icon" data-a="weekMove" data-x="-1" ${w <= C.weekStart(first) ? 'disabled' : ''} aria-label="${t('Semaine précédente', 'Previous week')}">${ic('left')}</button><button class="pill icon" data-a="weekMove" data-x="1" ${w >= C.weekStart(last) ? 'disabled' : ''} aria-label="${t('Semaine suivante', 'Next week')}">${ic('right')}</button></div></div>
      ${hero(weekLabel(w) || t('Cette semaine-là', 'That week'), T.n, T.n > 1 ? t('séances', 'workouts') : t('séance', 'workout'))}
      ${weekBars([mins], t('Minutes d’entraînement par jour', 'Training minutes per day'), w === now ? undefined : -1, { a: 'day', keys: days })}
      <h2 class="sec">${t('Séances', 'Workouts')}</h2>${feed ? `<div class="feed rows">${feed}</div>` : `<p class="note">${t('Aucune séance cette semaine-là.', 'No workouts that week.')}</p>`}
      ${cmp ? `<h2 class="sec">${t('Par rapport à la semaine d’avant', 'Compared with the week before')}</h2><div class="card">${cmp}</div>` : ''}
      ${rec.length ? `<h2 class="sec">${t('Récupération', 'Recovery')}</h2>${facts(rec)}` : ''}</main>`;
  });
};
