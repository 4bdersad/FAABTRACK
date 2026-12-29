/* FAABTRACK : saisie après l’effort, sélection d’exercices, filtres et fiche d’exercice. */
'use strict';

/* ================= Saisie ================= */
function startDraft(s, plan = false, item = null, fresh = false) {
  if (draft && layers.some(l => l.type === 'editor')) return toast(t('Termine d’abord la saisie en cours.', 'Finish the current entry first.'));
  isPlan = plan; draft = item ? C.copy(item) : C.newDraft(s); dirty = !!fresh; S.open = {}; S.segMode = false;
  push('editor', {}, true);
}
A_.log = x => startDraft(x === undefined || x === '' ? S.sport : +x);

const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
function setPath(o, p, v) { const ks = p.split('.'), last = ks.pop(); const tgt = ks.reduce((a, k) => a[k], o); tgt[last] = v; }
function parseVal(v, type) {
  if (type === 'text' || type === 'date') return v;
  if (type === 'clock') return C.parseClock(v);
  if (type === 'mins') return String(v).includes(':') ? C.parseClock(v) : (z => (z === '' || Number.isNaN(z) || z < 0 ? (z === '' ? '' : NaN) : Math.round(z * 60)))(C.parseNum(v));
  const n = C.parseNum(v);
  if (n === '' || Number.isNaN(n)) return n;
  if (n < 0) return NaN;
  if (type === 'int' && !Number.isInteger(n)) return NaN;
  return n;
}
const numIn = (path, v, type = 'num', ph = '', cls = 'cellin', extra = '') => `<input class="${cls}" data-f="${path}" data-t="${type}" inputmode="${type === 'int' ? 'numeric' : 'decimal'}" autocomplete="off" enterkeyhint="next" value="${v === '' || v == null || Number.isNaN(v) ? '' : String(v).replace('.', C.L.en ? '.' : ',')}" placeholder="${esc(ph)}" ${extra}>`;
const clockIn = (path, v, ph = 'm:ss', cls = 'cellin', extra = '') => `<input class="${cls}" data-f="${path}" data-t="clock" inputmode="decimal" autocomplete="off" value="${v === '' || v == null || Number.isNaN(v) ? '' : C.pace(v)}" placeholder="${ph}" ${extra}>`;

function totalsHTML() {
  const a = draft;
  if (a.s === 0) return [[t('Volume', 'Volume'), C.num(C.round(C.volume(a))) + ' kg'], [t('Séries', 'Sets'), C.totalSets(a)], [isPlan ? t('Exercices', 'Exercises') : t('Charge', 'Load'), isPlan ? a.blocks.length : (a.rpe !== '' && a.minutes !== '' ? C.num(C.load(a), 0) + ' ' + t('UA', 'AU') : '—')]].map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('');
  const v = C.volume(a);
  return [['Distance', a.s === 1 ? C.num(v, 2) + ' km' : C.num(v, 0) + ' m'], [t('Allure', 'Pace'), v ? C.pace(C.paceSec(a)) + (a.s === 1 ? ' /km' : ' /100 m') : '—'], [t('Temps actif', 'Moving time'), C.clock(C.moving(a))], [t('Durée totale', 'Elapsed time'), C.clock(C.duration(a) * 60)]].map(([k, vv]) => `<div><small>${k}</small><b>${vv}</b></div>`).join('');
}
function blockSum(b) {
  const a = draft, mv = C.blockMoving(b), per = b.n ? mv / b.n : 0;
  return `${C.num((+b.n || 0) * (+b.m || 0), 0)} m · ${C.clock(per)} / ${t('rép.', 'rep')}${b.m ? ' · ' + C.pace(per / b.m * (a.s === 1 ? 1000 : 100)) + (a.s === 1 ? ' /km' : ' /100 m') : ''}${a.s === 2 && a.kind !== 4 && a.pool ? ' · ' + C.num((+b.n || 0) * (+b.m || 0) / a.pool, 1) + ' ' + t('longueurs', 'lengths') : ''}${b.rest && b.n > 1 ? ' · ' + t('repos', 'rest') + ' ' + C.clock((b.n - 1) * b.rest) : ''}`;
}
function updateTotals() {
  const L = topL(); if (!L || L.type !== 'editor') return;
  const box = L.el.querySelector('#totals'); if (box) box.innerHTML = totalsHTML();
  if (draft.s) draft.blocks.forEach((b, j) => { const el = L.el.querySelector('#sum-' + j); if (el) el.textContent = blockSum(b); });
  else draft.blocks.forEach((b, j) => { const w = L.el.querySelector('#walk-' + j); if (w) w.innerHTML = walkLine(b); b.sets.forEach((x, k) => { const el = L.el.querySelector(`#var-${j}-${k}`); if (el) el.textContent = C.isVariable(x) ? t('Variable', 'Variable') : C.num(x.per[0] || 0); }); });
}

SCREENS.editor = () => {
  const a = draft; if (!a) return '';
  const s = a.s, head = isPlan ? t('Routine', 'Routine') + ' · ' + sportName(a) : sportName(a);
  const meta = isPlan
    ? `<div class="grid2">${field(t('Durée prévue (min)', 'Planned time (min)'), numIn('minutes', a.minutes, 'num', t('Facultatif', 'Optional'), 'inp'))}</div>`
    : `<div class="grid3 meta">${field('Date', `<input class="inp" type="date" data-f="day" data-t="date" required min="1900-01-01" max="${C.iso(0)}" value="${a.day}">`)}${field(s ? t('Durée totale', 'Elapsed') : t('Durée (min)', 'Time (min)'), numIn('minutes', a.minutes, 'num', s ? t('auto', 'auto') : 'min', 'inp'))}${field(t('Effort /10', 'Effort /10'), numIn('rpe', a.rpe, 'num', '0–10', 'inp'))}</div>`;
  /* En direct, les séries passent d’abord ; durée, effort et date se remplissent à la fin. */
  const late = !!a._live && s === 0, sums = `<div class="mt">${meta}</div>
    <div class="totals ${s ? 'four' : ''}" id="totals" aria-live="polite">${totalsHTML()}</div>`;
  let body = '';
  if (s === 0) {
    body = a.blocks.map((b, j) => strengthBlock(b, j)).join('') + `<button class="btn mt" data-a="openPicker">${ic('plus')}${t('Ajouter des exercices', 'Add exercises')}</button>${a.blocks.some(b => b.i === C.WALK) ? '' : `<button class="btn mt ghost" data-a="addWalk">${ic('run', 20)}${t('Ajouter une marche inclinée', 'Add an incline walk')}</button>`}`;
    if (!a.blocks.length) body = `<div class="empty" style="padding:24px 0 8px">${ic('workout', 34)}<b>${t('Aucun exercice', 'No exercises yet')}</b><span>${t('Ajoute les exercices réalisés, puis tes séries.', 'Add the exercises you did, then your sets.')}</span></div>` + body;
  } else body = enduranceBody(a);
  return navBar(`<button class="pill" data-a="back">${t('Annuler', 'Cancel')}</button>`, esc(head), `<button class="pill solid" data-a="saveDraft">${isPlan ? t('Enregistrer', 'Save') : t('Enregistrer', 'Save')}</button>`, true) + `<main class="page">
    <input class="title-input" data-f="name" data-t="text" maxlength="80" value="${esc(a.name)}" placeholder="${isPlan ? t('Nom de la routine', 'Routine name') : s ? C.KINDS(s)[a.kind] : t('Titre de la séance', 'Workout title')}" aria-label="${t('Titre', 'Title')}">
    ${s ? '' : `<div class="seg-row" role="group" aria-label="Type">${chip(t('Musculation', 'Strength'), !a.prep, 'prep', 0)}${chip(t('Préparation physique', 'Conditioning'), a.prep, 'prep', 1)}</div>`}
    ${s ? `<div class="seg-row" role="group" aria-label="Type">${C.KINDS(s).map((k, j) => chip(k, a.kind === j, 'kind', j)).join('')}</div>` : ''}
    ${s === 2 && a.kind !== 4 ? `<div class="mt" style="max-width:320px">${seg([[25, t('Bassin 25 m', '25 m pool')], [50, t('Bassin 50 m', '50 m pool')]], a.pool, 'pool')}</div>` : ''}
    ${late ? '' : sums}
    ${!isPlan && s === 0 ? `<p class="note" style="margin-top:8px">${t('Saisie après la séance. RIR = répétitions en réserve. Poids du corps : 0 kg. Gainage : 0 rep et une durée.', 'Logged after training. RIR = reps in reserve. Bodyweight: 0 kg. Holds: 0 reps plus a duration.')}</p>` : ''}
    ${isPlan ? `<p class="note" style="margin-top:8px">${t('Modèle : ces valeurs seront proposées, jamais enregistrées comme résultat sans confirmation.', 'Template: these values are only suggestions and never become results without confirmation.')}</p>` : ''}
    ${body}
    ${late ? `<h2 class="sec">${t('Fin de séance', 'Wrap up')}</h2>${sums}` : ''}
    ${isPlan ? '' : `<h2 class="sec">${t('Photos de la séance', 'Workout photos')}</h2><div class="gallery">${(a.pics || []).map(id => `<span class="ph"><img alt="" data-media="${esc(id)}"><button class="x" data-a="delPic" data-x="${esc(id)}" aria-label="${t('Retirer la photo', 'Remove photo')}">${ic('close', 16)}</button></span>`).join('')}<label class="add">${ic('image', 24)}<span>${t('Ajouter', 'Add')}</span><input class="sr" type="file" accept="image/*" multiple data-in="addPics"></label></div><p class="note" style="margin-top:8px">${t('Photos réduites, incluses dans la sauvegarde JSON. Avec un compte, elles sont aussi envoyées dans ton espace privé en ligne.', 'Photos are resized and included in the JSON backup. With an account, they are also sent to your private online space.')}</p>`}
    <label class="field mt2"><span>${t('Note de séance', 'Workout note')}</span><textarea data-f="note" data-t="text" maxlength="500" placeholder="${t('Ressenti, terrain, matériel…', 'How it felt, terrain, gear…')}">${esc(a.note)}</textarea></label>
  </main>`;
};

/* ---------- Marche inclinée : durée, vitesse, inclinaison ; distance, dénivelé et calories en découlent ---------- */
function walkLine(b) {
  const w = C.walkSum(b.sets, C.bodyWeight(db)), f = walkFacts(w);
  return f ? `<b>${f}</b>${w.kcal ? '' : w.kmh > 7 ? '' : `<br>${t('Note ton poids dans Nutrition pour estimer les calories.', 'Log your body weight in Nutrition to estimate calories.')}`}` : t('Distance, dénivelé et calories se calculent tout seuls.', 'Distance, climb and calories are worked out for you.');
}
function walkBlock(b, j) {
  const prev = isPlan ? null : C.previousFor(db, b.i, draft); let warm = 0;
  const mins = (k, x) => `<input class="cellin" data-f="blocks.${j}.sets.${k}.sec" data-t="mins" inputmode="decimal" autocomplete="off" enterkeyhint="next" value="${x.sec ? (x.sec % 60 ? C.pace(x.sec) : x.sec / 60) : ''}" placeholder="30" aria-label="${t('Durée en minutes', 'Time in minutes')} · ${t('palier', 'stage')} ${k + 1}">`;
  const rows = b.sets.map((x, k) => {
    const key = j + '.' + k, open = !!S.open[key], mark = x.kind === 1 ? (C.L.en ? C.SET_MARK_EN : C.SET_MARK)[1] : String(k + 1 - warm);
    if (x.kind === 1) warm++;
    return `<tr class="${x.todo ? 'todo' : ''} ${open ? 'open' : ''}" id="row-${j}-${k}">
      <td><button class="idx k${x.kind}" data-a="setOpen" data-x="${key}" aria-expanded="${open}" aria-label="${t('Palier', 'Stage')} ${k + 1} · ${t('options', 'options')}">${mark}</button></td>
      <td>${mins(k, x)}</td>
      <td>${numIn(`blocks.${j}.sets.${k}.kmh`, x.kmh, 'num', C.L.en ? '5.0' : '5,0', 'cellin', `aria-label="${t('Vitesse en km/h', 'Speed in km/h')} · ${t('palier', 'stage')} ${k + 1}"`)}</td>
      <td>${numIn(`blocks.${j}.sets.${k}.inc`, x.inc, 'num', '12', 'cellin', `aria-label="${t('Inclinaison en %', 'Incline in %')} · ${t('palier', 'stage')} ${k + 1}"`)}</td>
      <td><button class="okbtn ${x.todo ? 'todo' : 'done'}" data-a="okSet" data-x="${key}" aria-label="${x.todo ? t('Valider le palier', 'Confirm stage') : t('Palier validé', 'Stage confirmed')}" aria-pressed="${!x.todo}">${ic('check', 20)}</button></td></tr>
      ${open ? `<tr class="setmore"><td colspan="5"><div class="inner">
        ${seg([[key + '.0', t('Marche', 'Walk')], [key + '.1', t('Échauffement', 'Warm-up')]], key + '.' + (x.kind === 1 ? 1 : 0), 'setKind')}
        <div class="grid2">${field(t('FC moyenne (bpm)', 'Avg HR (bpm)'), numIn(`blocks.${j}.sets.${k}.hr`, x.hr, 'int', '—', 'inp'))}${field(t('Lest porté (kg)', 'Weight carried (kg)'), numIn(`blocks.${j}.sets.${k}.kg`, x.kg || '', 'num', '0', 'inp'))}</div>
        <div class="actions"><button class="btn" data-a="dupSet" data-x="${key}">${ic('copy', 18)}${t('Dupliquer', 'Duplicate')}</button><button class="btn danger" data-a="delSet" data-x="${key}">${ic('trash', 18)}${t('Supprimer', 'Delete')}</button></div>
      </div></td></tr>` : ''}`;
  }).join('');
  return `<section class="block" aria-label="${exName(b.i)}">
    <div class="block-head"><button data-a="exInfo" data-x="${b.i}" aria-label="${t('Fiche', 'Details')} ${exName(b.i)}">${thumbFor(b.i, 44)}</button><button class="name" data-a="exInfo" data-x="${b.i}">${exName(b.i)}</button><button class="more-btn" data-a="blockMenu" data-x="${j}" aria-label="${t('Actions de l’exercice', 'Exercise actions')}">${ic('more')}</button></div>
    <p class="prevline">${prev ? t('Dernière fois', 'Last time') + ' · ' + esc(C.shortDate(prev.a.day)) + ' · ' + prev.block.sets.map(x => esc(shortSet(x))).join(' / ') : isPlan ? t('Valeurs proposées', 'Suggested values') : t('Première fois sur cet exercice', 'First time on this exercise')}</p>
    ${prev && prev.block.sets.some(C.isWalkSet) ? `<button class="btn ghost small" style="padding:0" data-a="walkPrev" data-x="${j}">${ic('copy', 18)}${t('Reprendre ces réglages', 'Use these settings')}</button>` : ''}
    <input class="note-inp" data-f="blocks.${j}.note" data-t="text" maxlength="180" value="${esc(b.note)}" placeholder="${t('Ajouter une note…', 'Add a note…')}" aria-label="${t('Note de l’exercice', 'Exercise note')}">
    <table class="sets"><thead><tr><th style="width:52px">${t('Palier', 'Stage')}</th><th style="text-align:center">${t('Durée (min)', 'Time (min)')}</th><th>km/h</th><th>${t('Pente %', 'Incline %')}</th><th style="width:52px"><span class="sr">${t('Validé', 'Confirmed')}</span>${ic('check', 16)}</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="note walkline" id="walk-${j}" aria-live="polite">${walkLine(b)}</p>
    <button class="btn addset" data-a="addSet" data-x="${j}">${ic('plus', 18)}${t('Ajouter un palier', 'Add stage')}</button>
  </section>`;
}
A_.addWalk = () => addToDraft([C.WALK]);
A_.walkPrev = x => {
  const b = draft.blocks[+x], prev = C.previousFor(db, b.i, draft); if (!prev) return;
  b.sets = C.copy(prev.block.sets.filter(C.isWalkSet)).map(s => ({ ...s, hr: '', ...(draft._live ? { todo: true } : {}) })); S.open = {}; repaint();
};

function strengthBlock(b, j) {
  if (b.i === C.WALK) return walkBlock(b, j);
  const prev = isPlan ? null : C.previousFor(db, b.i, draft), ps = prev ? prev.block.sets : [];
  let warm = 0;
  const rows = b.sets.map((x, k) => {
    const key = j + '.' + k, open = !!S.open[key], mark = x.kind ? (C.L.en ? C.SET_MARK_EN : C.SET_MARK)[x.kind] : String(k + 1 - warm);
    if (x.kind === 1) warm++;
    const p = ps[k], per = x.per && x.per.length;
    return `<tr class="${x.todo ? 'todo' : ''} ${open ? 'open' : ''}" id="row-${j}-${k}">
      <td><button class="idx k${x.kind}" data-a="setOpen" data-x="${key}" aria-expanded="${open}" aria-label="${t('Série', 'Set')} ${k + 1} · ${C.SET_TYPES()[x.kind]} · ${t('options', 'options')}">${mark}</button></td>
      <td class="prev">${p ? `<button data-a="usePrev" data-x="${key}" aria-label="${t('Reprendre', 'Copy')} ${esc(shortSet(p))}">${esc(shortSet(p))}</button>` : '<span class="faint">—</span>'}</td>
      <td>${per ? `<button class="cellin var" data-a="setOpen" data-x="${key}" id="var-${j}-${k}">${C.isVariable(x) ? t('Variable', 'Variable') : C.num(x.per[0])}</button>` : numIn(`blocks.${j}.sets.${k}.kg`, x.kg, 'num', '0', 'cellin', `aria-label="kg · ${t('série', 'set')} ${k + 1}"`)}</td>
      <td>${per ? `<span class="cellin var" style="display:grid;place-items:center">${x.per.length}</span>` : numIn(`blocks.${j}.sets.${k}.reps`, x.reps, 'int', '0', 'cellin', `aria-label="reps · ${t('série', 'set')} ${k + 1}"`)}</td>
      <td><button class="okbtn ${x.todo ? 'todo' : 'done'}" data-a="okSet" data-x="${key}" aria-label="${x.todo ? t('Confirmer la série proposée', 'Confirm suggested set') : t('Série confirmée', 'Set confirmed')}" aria-pressed="${!x.todo}">${ic('check', 20)}</button></td></tr>
      ${open ? `<tr class="setmore"><td colspan="5"><div class="inner">
        ${seg(C.t(['Travail', 'Échauff.', 'Dégressive', 'Échec'], ['Working', 'Warm-up', 'Drop', 'Failure']).map((l, v) => [key + '.' + v, l]), key + '.' + x.kind, 'setKind')}
        <div class="grid3">${field('RIR', numIn(`blocks.${j}.sets.${k}.rir`, x.rir, 'int', '—', 'inp'))}${field(t('Durée (s)', 'Time (s)'), numIn(`blocks.${j}.sets.${k}.sec`, x.sec || '', 'int', '0', 'inp'))}${field(t('Total série', 'Set total'), `<div class="inp" style="display:flex;align-items:center" id="tot-${j}-${k}">${C.num(C.setKg(x))} kg</div>`)}</div>
        ${per ? `<div class="perrep">${x.per.map((v, r) => `<label>Rep ${r + 1} · kg${numIn(`blocks.${j}.sets.${k}.per.${r}`, v, 'num', '0', 'cellin')}</label>`).join('')}</div>` : ''}
        <div class="actions"><button class="btn" data-a="perRep" data-x="${key}">${per ? t('Charge unique', 'Single weight') : t('Détail par répétition', 'Per-rep weights')}</button><button class="btn" data-a="dupSet" data-x="${key}">${ic('copy', 18)}${t('Dupliquer', 'Duplicate')}</button><button class="btn danger" data-a="delSet" data-x="${key}">${ic('trash', 18)}${t('Supprimer', 'Delete')}</button></div>
      </div></td></tr>` : ''}`;
  }).join('');
  return `<section class="block" aria-label="${exName(b.i)}">
    <div class="block-head"><button data-a="exInfo" data-x="${b.i}" aria-label="${t('Fiche', 'Details')} ${exName(b.i)}">${thumbFor(b.i, 44)}</button><button class="name" data-a="exInfo" data-x="${b.i}">${exName(b.i)}</button><button class="more-btn" data-a="blockMenu" data-x="${j}" aria-label="${t('Actions de l’exercice', 'Exercise actions')}">${ic('more')}</button></div>
    <p class="prevline">${prev ? t('Dernière fois', 'Last time') + ' · ' + esc(C.shortDate(prev.a.day)) + ' · ' + prev.block.sets.map(x => esc(shortSet(x))).join(' / ') : isPlan ? t('Valeurs proposées', 'Suggested values') : t('Première fois sur cet exercice', 'First time on this exercise')}</p>
    <input class="note-inp" data-f="blocks.${j}.note" data-t="text" maxlength="180" value="${esc(b.note)}" placeholder="${t('Ajouter une note…', 'Add a note…')}" aria-label="${t('Note de l’exercice', 'Exercise note')}">
    ${recordLine(b)}<table class="sets"><thead><tr><th style="width:52px">${t('Série', 'Set')}</th><th>${t('Précédent', 'Previous')}</th><th style="width:22%">kg</th><th style="width:19%">Reps</th><th style="width:52px"><span class="sr">${t('Confirmée', 'Confirmed')}</span>${ic('check', 16)}</th></tr></thead><tbody>${rows}</tbody></table>
    <button class="btn addset" data-a="addSet" data-x="${j}">${ic('plus', 18)}${t('Ajouter une série', 'Add set')}</button>
  </section>`;
}

function enduranceBody(a) {
  const s = a.s, b0 = a.blocks[0];
  const quick = s === 1 && !S.segMode && a.blocks.length === 1 && b0.n === 1 && !b0.rest && !(b0.times && b0.times.length) && !b0.todo;
  let out = '';
  if (quick) {
    const sec = +b0.sec || 0, h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), r = Math.round(sec % 60);
    out += `<div class="grid2 mt" style="grid-template-columns:minmax(0,.75fr) minmax(0,1.5fr)">${field('Distance (km)', `<input class="inp" data-f="blocks.0.m" data-t="km" inputmode="decimal" autocomplete="off" value="${b0.m ? String(C.round(b0.m / 1000)).replace('.', C.L.en ? '.' : ',') : ''}" placeholder="0${C.L.en ? '.' : ','}0">`)}${field(t('Temps', 'Time'), `<div class="hms" data-hms="blocks.0.sec">${[['h', h, 'h'], ['m', m, 'min'], ['s', r, 's']].map(([k, v, u]) => `<label><input class="inp" data-part="${k}" inputmode="numeric" autocomplete="off" value="${v || (k !== 'h' && sec ? 0 : '')}" aria-label="${u}" placeholder="0"><i>${u}</i></label>`).join('')}</div>`)}</div>
      <p class="note" style="margin-top:8px">${t('Une sortie complète tient en une ligne. Découpe en segments pour le fractionné ou des temps différents.', 'A whole run fits on one line. Split it into segments for intervals or different times.')}</p>`;
  } else {
    out += a.blocks.map((b, j) => `<div class="split ${b.todo ? 'todo' : ''}" id="split-${j}">
      <div class="head"><span>${s === 1 ? t('Segment', 'Segment') : t('Bloc', 'Block')} ${j + 1}${b.todo ? ` <span class="muted" style="font-weight:400;font-size:var(--t-cap)">· ${t('proposé', 'suggested')}</span>` : ''}</span><div class="actions">${b.todo ? `<button data-a="okBlock" data-x="${j}" aria-label="${t('Confirmer le bloc', 'Confirm block')}" style="color:var(--link)">${ic('check')}</button>` : ''}<button data-a="dupBlock" data-x="${j}" aria-label="${t('Dupliquer', 'Duplicate')}">${ic('copy', 20)}</button><button data-a="delBlock" data-x="${j}" aria-label="${t('Supprimer', 'Delete')}">${ic('trash', 20)}</button></div></div>
      <div class="grid2">
        ${s === 2 ? field(t('Nage', 'Stroke'), `<select data-f="blocks.${j}.stroke" data-t="int">${C.STROKES().map((l, v) => `<option value="${v}" ${b.stroke === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`) : ''}
        ${field(t('Répétitions', 'Repeats'), numIn(`blocks.${j}.n`, b.n, 'int', '1', 'inp', b.times && b.times.length ? 'data-rerender="1"' : ''))}
        ${field(t('Distance / rép. (m)', 'Distance / rep (m)'), numIn(`blocks.${j}.m`, b.m, 'num', '0', 'inp'))}
        ${b.times && b.times.length ? '' : field(t('Temps / rép. (m:ss)', 'Time / rep (m:ss)'), clockIn(`blocks.${j}.sec`, b.sec, 'm:ss', 'inp'))}
        ${field(t('Repos entre rép. (s)', 'Rest between reps (s)'), numIn(`blocks.${j}.rest`, b.rest, 'int', '0', 'inp'))}
      </div>
      ${b.times && b.times.length ? `<div class="times">${b.times.map((v, r) => `<label class="field"><span>${t('Rép.', 'Rep')} ${r + 1}</span>${clockIn(`blocks.${j}.times.${r}`, v, 'm:ss', 'inp')}</label>`).join('')}</div>` : ''}
      <button class="btn ghost small" style="padding:0;margin-top:0" data-a="toggleTimes" data-x="${j}">${b.times && b.times.length ? t('Même temps pour chaque répétition', 'Same time for every rep') : t('Saisir chaque chrono séparément', 'Enter each split time')}</button>
      <p class="sum" id="sum-${j}">${blockSum(b)}</p></div>`).join('');
    out += `<button class="btn mt" data-a="addBlock">${ic('plus')}${s === 1 ? t('Ajouter un segment', 'Add segment') : t('Ajouter un bloc', 'Add block')}</button>`;
  }
  out += `<details class="more" ${S.detailsOpen ? 'open' : ''} data-details><summary>${s === 1 ? t('Segments, dénivelé, fréquence cardiaque', 'Segments, elevation, heart rate') : t('Fréquence cardiaque', 'Heart rate')}${ic('down', 18)}</summary><div class="form" style="padding-bottom:8px">
    ${s === 1 && quick ? `<button class="btn" data-a="segMode">${t('Découper en segments', 'Split into segments')}</button>` : ''}
    <div class="grid2">${s === 1 ? field(t('Dénivelé positif (m)', 'Elevation gain (m)'), numIn('gain', a.gain, 'num', '—', 'inp')) : ''}${field(t('FC moyenne (bpm)', 'Avg HR (bpm)'), numIn('hr', a.hr, 'num', '—', 'inp'))}</div>
    <p class="note">${t('Durée totale vide = temps actif + repos entre répétitions. Ajoute les pauses entre blocs dans la durée totale.', 'Blank elapsed time = moving time + rest between reps. Add breaks between blocks to the elapsed time.')}</p></div></details>`;
  return out;
}

/* Saisie : chaque frappe met à jour le brouillon sans redessiner l’écran. */
document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.in && A_[el.dataset.in]) return A_[el.dataset.in](el.value, el);
  if (!draft) return;
  const hms = el.closest('[data-hms]');
  if (hms) {
    const parts = {}; let bad = false;
    hms.querySelectorAll('input').forEach(i => { const v = C.parseNum(i.value); parts[i.dataset.part] = v === '' ? 0 : v; i.classList.toggle('bad', Number.isNaN(v) || v < 0); if (Number.isNaN(v) || v < 0) bad = true; });
    setPath(draft, hms.dataset.hms, bad ? NaN : parts.h * 3600 + parts.m * 60 + parts.s);
  } else if (el.dataset.f) {
    const type = el.dataset.t; let v = parseVal(el.value, type);
    if (type === 'km') { v = C.parseNum(el.value); v = v === '' ? '' : Number.isNaN(v) || v < 0 ? NaN : Math.round(v * 1000 * 100) / 100; }
    if (type === 'text' && el.dataset.f === 'day' && !v) return;
    el.classList.toggle('bad', Number.isNaN(v));
    if ((el.dataset.f === 'rpe') && v !== '' && v > 10) el.classList.add('bad');
    setPath(draft, el.dataset.f, v);
    const m = el.dataset.f.match(/^blocks\.(\d+)\.sets\.(\d+)/);
    if (m) {
      const x = draft.blocks[+m[1]].sets[+m[2]];
      if (x.todo) { delete x.todo; const row = $('#row-' + m[1] + '-' + m[2], topL().el); if (row) { row.classList.remove('todo'); const ok = row.querySelector('.okbtn'); ok.className = 'okbtn done'; ok.setAttribute('aria-pressed', 'true'); } }
      const tot = $(`#tot-${m[1]}-${m[2]}`, topL().el); if (tot) tot.textContent = C.num(C.setKg(x)) + ' kg';
    }
    const bm = el.dataset.f.match(/^blocks\.(\d+)\./);
    if (bm && draft.s && draft.blocks[+bm[1]].todo) { delete draft.blocks[+bm[1]].todo; }
  } else return;
  dirty = true; updateTotals();
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.in && A_[el.dataset.in + 'Change']) return A_[el.dataset.in + 'Change'](el.value, el);
  if (!draft) return;
  if (el.tagName === 'SELECT' && el.dataset.f) { setPath(draft, el.dataset.f, +el.value); dirty = true; updateTotals(); return; }
  if (!el.dataset.rerender) return;
  const m = el.dataset.f && el.dataset.f.match(/^blocks\.(\d+)\.n$/);
  if (m) { const b = draft.blocks[+m[1]]; if (b.times && b.times.length && Number.isInteger(b.n) && b.n > 0 && b.n <= 200) { while (b.times.length < b.n) b.times.push(b.times[b.times.length - 1] || b.sec); b.times.length = b.n; } }
  setTimeout(() => paint(topL()), 0);
});
document.addEventListener('toggle', e => { if (e.target.dataset && 'details' in e.target.dataset) S.detailsOpen = e.target.open; }, true);

const parseKey = x => x.split('.').map(Number);
const setOf = x => { const [j, k] = parseKey(x); return draft.blocks[j].sets[k]; };
const repaint = () => { dirty = true; paint(topL()); };
A_.setOpen = x => { S.open[x] = !S.open[x]; paint(topL()); };
A_.setKind = x => { const [j, k, v] = parseKey(x); const s = draft.blocks[j].sets[k]; s.kind = v; delete s.todo; repaint(); };
A_.okSet = x => { const s = setOf(x); if (s.todo) { delete s.todo; repaint(); } };
A_.usePrev = x => {
  const [j, k] = parseKey(x), b = draft.blocks[j], prev = C.previousFor(db, b.i, draft); if (!prev || !prev.block.sets[k]) return;
  const p = prev.block.sets[k]; Object.assign(b.sets[k], { kg: p.kg, reps: p.reps, per: (p.per || []).slice(), sec: p.sec || 0, kind: p.kind }); delete b.sets[k].todo; repaint();
};
A_.perRep = async x => {
  const s = setOf(x);
  if (s.per && s.per.length) { if (await ask(t('Revenir à une charge unique ?', 'Use a single weight again?'), t('Le détail par répétition sera remplacé par la première charge.', 'Per-rep weights will be replaced by the first weight.'), [[t('Annuler', 'Cancel'), ''], [t('Confirmer', 'Confirm'), 'primary']]) !== 1) return; s.kg = s.per[0] || 0; s.reps = s.per.length; s.per = []; }
  else { if (!Number.isInteger(s.reps) || s.reps < 1 || s.reps > 200) return toast(t('Indique d’abord 1 à 200 répétitions.', 'Enter 1–200 reps first.')); s.per = Array(s.reps).fill(+s.kg || 0); }
  delete s.todo; repaint();
};
A_.dupSet = x => { const [j, k] = parseKey(x), arr = draft.blocks[j].sets, c = C.copy(arr[k]); delete c.todo; arr.splice(k + 1, 0, c); S.open = {}; repaint(); };
A_.delSet = x => { const [j, k] = parseKey(x); draft.blocks[j].sets.splice(k, 1); S.open = {}; repaint(); };
A_.addSet = x => { const arr = draft.blocks[+x].sets, last = arr[arr.length - 1], s = draft.blocks[+x].i === C.WALK ? { ...C.newWalk(), ...(last ? { sec: last.sec, kmh: last.kmh ?? '', inc: last.inc ?? '', kg: last.kg } : {}) } : last ? { ...C.newSet(), kg: last.per && last.per.length ? last.per[last.per.length - 1] : last.kg, reps: last.per && last.per.length ? last.per.length : last.reps } : C.newSet(); arr.push(s); repaint(); };
A_.blockMenu = x => {
  const j = +x, n = draft.blocks.length, i = draft.blocks[j].i;
  const mv = d => { const arr = draft.blocks; [arr[j], arr[j + d]] = [arr[j + d], arr[j]]; S.open = {}; repaint(); };
  const items = [[t('Voir la fiche', 'View details'), 'info', () => A_.exInfo(i)]];
  if (j > 0) items.push([t('Monter', 'Move up'), 'up', () => mv(-1)]);
  if (j < n - 1) items.push([t('Descendre', 'Move down'), 'down', () => mv(1)]);
  items.push([t('Retirer l’exercice', 'Remove exercise'), 'trash', () => { draft.blocks.splice(j, 1); S.open = {}; repaint(); }, 'danger']);
  menu(exName(i), items);
};
A_.prep = x => { if (+x) draft.prep = true; else delete draft.prep; repaint(); };
A_.kind = x => { draft.kind = +x; repaint(); };
A_.pool = x => { draft.pool = +x; repaint(); };
A_.segMode = () => { S.segMode = true; S.detailsOpen = true; paint(topL()); };
A_.addBlock = () => { const last = draft.blocks[draft.blocks.length - 1]; const b = last ? C.copy(last) : C.rowFor(draft.s); delete b.todo; draft.blocks.push(b); S.segMode = true; repaint(); };
A_.dupBlock = x => { const c = C.copy(draft.blocks[+x]); delete c.todo; draft.blocks.splice(+x + 1, 0, c); S.segMode = true; repaint(); };
A_.delBlock = x => { draft.blocks.splice(+x, 1); repaint(); };
A_.okBlock = x => { delete draft.blocks[+x].todo; repaint(); };
A_.toggleTimes = x => {
  const b = draft.blocks[+x];
  if (b.times && b.times.length) { b.sec = C.blockMoving(b) / b.n; delete b.times; }
  else { if (!Number.isInteger(b.n) || b.n < 1 || b.n > 200) return toast(t('1 à 200 répétitions pour les chronos séparés.', '1–200 reps for separate split times.')); b.times = Array(b.n).fill(+b.sec || 0); }
  delete b.todo; repaint();
};

/* Validation reprise de la V2 + garde sur les valeurs proposées. */
async function saveDraft() {
  const a = draft;
  if (a.s === 0) a.blocks.forEach(b => b.sets.forEach(x => { if (x.kg === '') x.kg = 0; if (x.reps === '') x.reps = 0; if (x.sec === '' || x.sec == null) x.sec = 0; }));
  else a.blocks.forEach(b => { if (b.rest === '') b.rest = 0; });
  /* Marche : toujours une durée, jamais de répétitions. */
  if (a.s === 0) a.blocks.forEach(b => { if (b.i === C.WALK) b.sets.forEach(x => { if (x.kmh == null) x.kmh = ''; if (x.inc == null) x.inc = ''; if (x.sec) { x.reps = 0; x.per = []; } }); });
  const todo = a.s === 0 ? C.sum(a.blocks, b => b.sets.filter(x => x.todo).length) : a.blocks.filter(b => b.todo).length;
  if (todo && !isPlan) {
    const r = await ask(t('Valeurs proposées non confirmées', 'Unconfirmed suggestions'), `${todo} ${a.s === 0 ? t('série(s) viennent de la routine sans confirmation.', 'set(s) come from the routine and are not confirmed.') : t('bloc(s) viennent de la routine sans confirmation.', 'block(s) come from the routine and are not confirmed.')} ${t('Une routine ne devient un résultat qu’après validation.', 'A routine only becomes a result once you confirm it.')}`, [[t('Tout confirmer et enregistrer', 'Confirm all and save'), 'primary'], [t('Enregistrer sans elles', 'Save without them'), ''], [t('Revenir à la saisie', 'Back to editing'), '']]);
    if (r === 0) a.blocks.forEach(b => { delete b.todo; (b.sets || []).forEach(x => delete x.todo); });
    else if (r === 1) { if (a.s === 0) { a.blocks.forEach(b => { b.sets = b.sets.filter(x => !x.todo); }); a.blocks = a.blocks.filter(b => b.sets.length); } else a.blocks = a.blocks.filter(b => !b.todo); }
    else return paint(topL());
  }
  const fin = x => typeof x === 'number' && Number.isFinite(x) && x >= 0, opt = x => x === '' || fin(x);
  const err = m => { toast(m, 3600); paint(topL()); return false; };
  if (!a.blocks.length) return err(a.s ? t('Ajoute au moins un bloc.', 'Add at least one block.') : t('Ajoute au moins un exercice.', 'Add at least one exercise.'));
  if (!isPlan && !/^\d{4}-\d\d-\d\d$/.test(a.day) || !isPlan && (a.day > C.iso(0) || a.day < '1900-01-01')) return err(t('Date invalide : la saisie se fait après la séance.', 'Invalid date: workouts are logged after they happen.'));
  if (![a.minutes, a.rpe, a.gain, a.hr].every(opt)) return err(t('Vérifie les champs en rouge.', 'Check the fields in red.'));
  if (!isPlan && (a.rpe === '' || a.rpe > 10)) return err(t('Indique l’effort global de 0 à 10.', 'Enter overall effort from 0 to 10.'));
  if (a.s === 0) {
    if (!isPlan && a.minutes === '') return err(t('Indique la durée de la séance en minutes.', 'Enter the workout duration in minutes.'));
    for (const b of a.blocks) {
      if (!b.sets.length) return err(t('Chaque exercice doit avoir au moins une série.', 'Each exercise needs at least one set.'));
      for (const x of b.sets) {
        if (b.i === C.WALK && !isPlan && !x.sec) return err(t('Indique la durée de la marche en minutes.', 'Enter the walking time in minutes.'));
        if (b.i === C.WALK && !([x.kmh, x.inc, x.hr ?? ''].every(opt) && x.kmh <= 25 && x.inc <= 40)) return err(t('Vérifie la vitesse (25 km/h max) et l’inclinaison (40 % max).', 'Check the speed (25 km/h max) and incline (40% max).'));
        if (![x.kg, x.reps, x.sec].every(fin) || !Number.isInteger(x.reps) || !opt(x.rir) || !(x.per || []).every(fin)) return err(t('Vérifie les charges et répétitions.', 'Check weights and reps.'));
        if (b.i !== C.WALK && !x.reps && !x.sec && !(x.per && x.per.length)) return err(t('Chaque série a besoin de répétitions ou d’une durée.', 'Each set needs reps or a duration.'));
      }
    }
  } else {
    for (const b of a.blocks) {
      if (!Number.isInteger(b.n) || b.n < 1 || !(b.m > 0) || !fin(b.rest) || (b.times && b.times.length ? !b.times.every(v => v > 0) : !(b.sec > 0))) return err(t('Chaque bloc doit avoir des répétitions, une distance et un temps.', 'Each block needs repeats, a distance and a time.'));
      if (b.times && b.times.length) b.sec = C.round(C.blockMoving(b) / b.n);
    }
    if (a.minutes !== '' && a.minutes * 60 + 0.001 < C.moving(a) + C.rested(a)) return err(t('Durée totale trop courte pour les blocs. Laisse-la vide pour la calculer.', 'Elapsed time too short for the blocks. Leave it blank to compute it.'));
    if (a.s === 2 && a.kind !== 4 && a.blocks.some(b => b.m % a.pool)) return err(t('Les distances doivent être des multiples de la longueur du bassin (ou choisis Eau libre).', 'Distances must be multiples of the pool length (or choose Open water).'));
  }
  a.blocks.forEach(b => { delete b.todo; (b.sets || []).forEach(x => delete x.todo); });
  if (isPlan) delete a.todo;
  (a._del || []).forEach(id => Media.del(id).catch(() => {})); delete a._del; delete a._new;
  if (a.pics && !a.pics.length) delete a.pics;
  const arr = isPlan ? db.plans : db.items, k = arr.findIndex(x => x.id === a.id);
  arr[k < 0 ? arr.length : k] = a;
  if (!persist()) return;
  const was = isPlan, share = !was && k < 0 && a.day === C.iso(0) && !a.pics; draft = null; dirty = false;
  closeAll(() => { if (!was) S.sport = a.s; refresh(); if (share) return sharePrompt(a.id); toast(was ? t('Routine enregistrée', 'Routine saved') : t('Séance enregistrée', 'Workout saved') + (C.sessionRecords(db, a).length ? t(' · nouveau record !', ' · new record!') : '')); });
}
A_.saveDraft = () => saveDraft();

/* ================= Sélection d’exercices (IMG 2443) ================= */
let hay = null;
const haystack = () => { if (!hay || hay.length !== cat.length) hay = cat.map(x => { const ms = x[1].concat(x[2]); return C.norm([x[0], C.alias(x[0]), ...ms, ...ms.map(m => (C.GROUPS[m] || []).join(' ')), x[3], (C.EQUIP[x[3]] || []).join(' ')].join(' ')); }); return hay; };
function pickIds(q, muscles, gear) {
  const qs = C.norm(q).trim().split(/\s+/).filter(Boolean), h = haystack();
  return cat.map((x, i) => i).filter(i => { const x = cat[i]; if (muscles.length && !muscles.includes(x[1][0] || 'other')) return false; if (gear.length && !gear.includes(x[3])) return false; return qs.every(k => h[i].includes(k)); });
}
const pickMode = () => (layers.find(l => l.type === 'picker') || {}).p?.mode || 'browse';
A_.openPicker = () => { S.pick.sel = []; push('picker', { mode: 'add' }); };
A_.catalog = () => push('picker', { mode: 'browse' });
SCREENS.picker = p => navBar(`<button class="pill" data-a="pickCancel">${p.mode === 'add' ? t('Annuler', 'Cancel') : t('Retour', 'Back')}</button>`, p.mode === 'add' ? t('Ajouter', 'Add exercise') : t('Exercices', 'Exercises'), `<button class="pill" data-a="create">${t('Créer', 'Create')}</button>`) + `<main class="page has-foot">
  <label class="search">${ic('search', 20)}<input type="search" data-in="pickSearch" value="${esc(S.pick.q)}" placeholder="${t('Rechercher un exercice', 'Search exercise')}" aria-label="${t('Rechercher un exercice', 'Search exercise')}" autocomplete="off" enterkeyhint="search"></label>
  <div class="duo filters" id="pickFilters"></div>
  <div id="pickRes"></div></main><div class="foot" id="pickFoot"></div>`;
AFTER.picker = L => paintPicker(L);
function paintPicker(L) {
  const P = S.pick, el = L.el, ids = pickIds(P.q, P.muscles, P.gear), recent = C.recentExercises(db).filter(i => ids.includes(i));
  const rs = new Set(recent), rest = ids.filter(i => !rs.has(i)).sort((a, b) => exLabel(a).localeCompare(exLabel(b), 'en', { sensitivity: 'base' }));
  const lab = (arr, all, f) => (arr.length ? f(arr[0]) + (arr.length > 1 ? ' +' + (arr.length - 1) : '') : all);
  el.querySelector('#pickFilters').innerHTML = `<button class="btn ${P.gear.length ? 'on' : ''}" data-a="filter" data-x="gear">${lab(P.gear, t('Tout le matériel', 'All equipment'), C.equipment)}</button><button class="btn ${P.muscles.length ? 'on' : ''}" data-a="filter" data-x="muscles">${lab(P.muscles, t('Tous les muscles', 'All muscles'), C.group)}</button>`;
  const row = i => { const on = P.sel.includes(i); return `<div class="ex ${on ? 'on' : ''}"><button class="pick" data-a="pickRow" data-x="${i}" aria-pressed="${pickMode() === 'add' ? on : 'false'}">${thumbFor(i, 56)}${on ? `<span class="tick" aria-hidden="true">${ic('check', 14)}</span>` : ''}<span><b>${exName(i)}</b><em>${esc(exGroup(i))}</em></span></button><button class="info" data-a="exInfo" data-x="${i}" aria-label="${t('Fiche de', 'Details for')} ${exName(i)}">${ic('info')}</button></div>`; };
  const filtered = P.q.trim() || P.muscles.length || P.gear.length;
  el.querySelector('#pickRes').innerHTML = (filtered ? `<p class="note" style="margin:8px 0">${ids.length} ${ids.length === 1 ? t('résultat', 'result') : t('résultats', 'results')}</p>` : '')
    + (!ids.length ? emptyState('search', t('Aucun exercice trouvé', 'No exercise found'), t('Essaie un autre mot, retire un filtre ou crée l’exercice.', 'Try another word, clear a filter or create the exercise.'), `<button class="btn small" data-a="create">${ic('plus', 20)}${t('Créer un exercice', 'Create exercise')}</button>`) : '')
    + (recent.length ? `<h2 class="sec">${t('Exercices récents', 'Recent exercises')}</h2>${recent.map(row).join('')}` : '')
    + (rest.length ? `${recent.length || !filtered ? `<h2 class="sec">${t('Tous les exercices', 'All exercises')}</h2>` : ''}${rest.map(row).join('')}` : '');
  el.querySelector('#pickFoot').innerHTML = pickMode() === 'add' && P.sel.length ? `<button class="btn primary" data-a="pickAdd">${t('Ajouter', 'Add')} (${P.sel.length})</button>` : '';
}
A_.pickSearch = v => { S.pick.q = v; const L = layers.find(l => l.type === 'picker'); if (L) paintPicker(L); };
A_.pickRow = x => {
  const i = +x; if (pickMode() !== 'add') return A_.exInfo(i);
  const s = S.pick.sel, k = s.indexOf(i); k < 0 ? s.push(i) : s.splice(k, 1);
  const L = layers.find(l => l.type === 'picker'); paintPicker(L);
};
A_.pickCancel = () => { if (pickMode() === 'add') S.pick.sel = []; back(); };
A_.pickAdd = () => { addToDraft(S.pick.sel.slice()); S.pick.sel = []; back(); };
/* Un exercice déjà fait arrive avec les séries de la dernière fois, à valider ; sinon une série vide. */
function firstSets(i) {
  const prev = isPlan ? null : C.previousFor(db, i, draft); if (!prev || !prev.block.sets.length) return [C.setFor(i)];
  return C.copy(prev.block.sets).map(s => ({ ...s, ...(s.per && s.per.length ? { kg: C.heaviest(s), reps: s.per.length } : {}), per: [], rir: '', ...(s.hr != null ? { hr: '' } : {}), todo: true }));
}
function addToDraft(ids) {
  const again = ids.map(i => { const sets = firstSets(i); draft.blocks.push({ i, sets, note: '' }); return sets[0].todo; }).some(Boolean); dirty = true;
  if (again) setTimeout(() => toast(t('Repris de ta dernière séance : ajuste, puis touche ✓', 'Taken from your last workout: adjust, then tap ✓'), 3600), 400);
  setTimeout(() => { const L = layers.find(l => l.type === 'editor'); if (L) { paint(L); L.el.scrollTo({ top: L.el.scrollHeight, behavior: 'smooth' }); } }, 260);
}

/* ---------- Panneau de filtres (IMG 2441 / 2442) ---------- */
A_.filter = kind => {
  const P = S.pick, pend = { muscles: P.muscles.slice(), gear: P.gear.slice() };
  const present = kind === 'muscles' ? new Set(BASE.concat(db.extra).map(x => x[1][0] || 'other')) : new Set(cat.map(x => x[3]));
  const cell = (k, on) => `<button class="cell" data-a="fToggle" data-x="${esc(k)}" aria-pressed="${on}">${kind === 'muscles' ? muscleThumb(k, 48) : A.eqThumb(k, 48)}<span>${kind === 'muscles' ? C.group(k) : C.equipment(k)}</span></button>`;
  const grid = (title, keys) => { const ks = keys.filter(k => present.has(k)).sort((a, b) => (kind === 'muscles' ? C.group(a).localeCompare(C.group(b)) : C.equipment(a).localeCompare(C.equipment(b)))); return ks.length ? `<h3>${title}</h3><div class="duo">${ks.map(k => cell(k, pend[kind].includes(k))).join('')}</div>` : ''; };
  openSheet({
    kind, pend,
    render: () => {
      const n = pickIds(P.q, pend.muscles, pend.gear).length;
      const body = kind === 'muscles' ? grid(t('Haut du corps', 'Upper body'), C.UPPER) + grid(t('Bas du corps', 'Lower body'), C.LOWER) + grid(t('Autres', 'Other'), [...present].filter(k => !C.UPPER.includes(k) && !C.LOWER.includes(k)))
        : grid(t('Matériel', 'Equipment'), [...present]);
      return { title: kind === 'muscles' ? t('Groupe musculaire', 'Muscle group') : t('Matériel', 'Equipment'), body, foot: `<button class="btn" data-a="fClear">${t('Effacer', 'Clear')}</button><button class="btn primary" data-a="fApply">${t('Voir les', 'Show')} ${n} ${n === 1 ? t('résultat', 'result') : t('résultats', 'results')}</button>` };
    }
  });
};
A_.fToggle = x => { const sh = topSheet(), a = sh.spec.pend[sh.spec.kind], k = a.indexOf(x); k < 0 ? a.push(x) : a.splice(k, 1); paintSheet(sh); const b = $$('.cell', sh.el).find(c => c.dataset.x === x); b && b.focus({ preventScroll: true }); };
A_.fClear = () => { const sh = topSheet(); sh.spec.pend[sh.spec.kind] = []; paintSheet(sh); };
A_.fApply = () => { const sh = topSheet(); S.pick.muscles = sh.spec.pend.muscles; S.pick.gear = sh.spec.pend.gear; closeSheet(false); const L = layers.find(l => l.type === 'picker'); if (L) { paintPicker(L); L.el.scrollTop = 0; } };

/* ---------- Création d’exercice ---------- */
A_.create = () => push('create', { name: S.pick.q.trim() });
SCREENS.create = p => navBar(cancelBtn(), t('Nouvel exercice', 'New exercise'), `<button class="pill solid" data-a="createEx">${t('Créer', 'Create')}</button>`, true) + `<main class="page"><div class="form mt">
  ${field(t('Nom', 'Name'), `<input id="cxName" maxlength="90" value="${esc(p.name || '')}" autocomplete="off" autofocus>`)}
  ${field(t('Muscle principal', 'Primary muscle'), `<select id="cxM">${Object.keys(C.GROUPS).map(k => `<option value="${esc(k)}" ${S.pick.muscles[0] === k ? 'selected' : ''}>${C.group(k)}</option>`).join('')}</select>`)}
  ${field(t('Matériel', 'Equipment'), `<select id="cxG">${Object.keys(C.EQUIP).map(k => `<option value="${esc(k)}" ${S.pick.gear[0] === k ? 'selected' : ''}>${C.equipment(k)}</option>`).join('')}</select>`)}
  <p class="note">${t('L’exercice est ajouté à la suite du catalogue, sans modifier l’ordre ni les identifiants des 897 fiches de départ.', 'The exercise is appended to the library without changing the order or IDs of the original 897 entries.')}</p></div></main>`;
A_.createEx = () => {
  const n = $('#cxName', topL().el).value.trim(); if (!n) return toast(t('Donne un nom à l’exercice.', 'Name the exercise.'));
  db.extra.push([n, [$('#cxM', topL().el).value], [], $('#cxG', topL().el).value, []]); persist();
  const i = cat.length - 1; S.pick.q = n; S.pick.muscles = []; S.pick.gear = [];
  if (pickMode() === 'add' && !S.pick.sel.includes(i)) S.pick.sel.push(i);
  back(); toast(t('Exercice créé', 'Exercise created'));
};

/* ================= Fiche d’exercice (IMG 2444) ================= */
A_.exInfo = x => { S.ex.tab = 0; push('exercise', { i: +x, from: topL() ? topL().type : '' }); };
const METRICS = () => [
  ['heaviest', t('Charge max', 'Heaviest weight'), t('Charge la plus lourde réellement soulevée sur une répétition, hors échauffement.', 'Heaviest weight actually lifted for one rep, excluding warm-ups.')],
  ['e1rm', t('1RM estimé', 'Est. 1RM'), t('Estimation Epley : charge × (1 + reps / 30), séries de travail de 1 à 10 reps à charge unique. Calcul, pas une répétition réalisée.', 'Epley estimate: weight × (1 + reps / 30), working sets of 1–10 reps at one weight. A calculation, not a lifted rep.')],
  ['bestSet', t('Meilleure série', 'Best set'), t('Série de travail au plus fort tonnage (charge × reps) de la séance.', 'Working set with the highest weight × reps in the session.')],
  ['volume', t('Volume', 'Volume'), t('Somme charge × répétitions de toutes les séries de l’exercice dans la séance.', 'Sum of weight × reps across all sets of the exercise in the session.')],
  ['reps', t('Répétitions', 'Reps'), t('Total des répétitions de l’exercice dans la séance.', 'Total reps of the exercise in the session.')]];
const WALK_METRICS = () => [
  ['w.sec', t('Durée', 'Time'), t('Temps de marche total de la séance.', 'Total walking time in the session.')],
  ['w.km', 'Distance', t('Vitesse × durée, additionnée sur tous les paliers.', 'Speed × time, added up across all stages.')],
  ['w.up', t('Dénivelé', 'Climb'), t('Hauteur montée : distance × inclinaison.', 'Height climbed: distance × incline.')],
  ['w.kmh', t('Vitesse max', 'Top speed'), t('Palier le plus rapide de la séance.', 'Fastest stage of the session.')],
  ['w.inc', t('Inclinaison max', 'Top incline'), t('Palier le plus incliné de la séance.', 'Steepest stage of the session.')]];
const WALK_UNIT = { 'w.sec': [v => C.num(v / 60, 1), 'min'], 'w.km': [v => C.num(v, 2), 'km'], 'w.up': [v => C.num(v, 0), 'm'], 'w.kmh': [v => C.num(v, 1), 'km/h'], 'w.inc': [v => C.num(v, 1), '%'] };
const metricsOf = i => (i === C.WALK ? WALK_METRICS() : METRICS());
const metricVal = (h, k) => (k.startsWith('w.') ? h.walk[k.slice(2)] : k === 'bestSet' ? h.bestSetKg : h[k]);
SCREENS.exercise = p => {
  const i = p.i, x = cat[i]; if (!x) return '';
  const tabs = [t('Résumé', 'Summary'), t('Historique', 'History'), t('Technique', 'How to')];
  const canAdd = draft && layers.some(l => l.type === 'editor') && p.from === 'picker';
  const foot = canAdd ? `<button class="btn primary" data-a="exAdd" data-x="${i}">${t('Ajouter à la séance', 'Add to workout')}</button>` : !draft ? `<button class="btn primary" data-a="exStart" data-x="${i}">${t('Saisir une séance avec cet exercice', 'Log a workout with this exercise')}</button>` : '';
  const tab = S.ex.tab;
  return navBar(backBtn(), exName(i), `<button class="pill icon" data-a="exMenu" data-x="${i}" aria-label="${t('Actions', 'Actions')}">${ic('more')}</button>`) + `<main class="page ${foot ? 'has-foot' : ''}">
    <div class="tabs" role="tablist">${tabs.map((l, k) => `<button role="tab" aria-selected="${tab === k}" data-a="exTab" data-x="${k}">${l}</button>`).join('')}</div>
    ${[exSummary, exHistory, exHowTo][tab](i)}</main>${foot ? `<div class="foot">${foot}</div>` : ''}`;
};
function exHeader(i) {
  const x = cat[i];
  /* Le dessin animé d’abord ; les deux photos (départ et arrivée) seulement à la demande. */
  const src = i < BASE.length && x[4] && x[4].length;
  return `<div class="visual">${db.photos[i] ? `<img alt="${exName(i)}" src="${db.photos[i]}">` : window.FIG && FIG.forName(x[0]) ? `<div class="visual-fig" data-fig="${FIG.forName(x[0])}">${FIG.svg(FIG.forName(x[0]))}</div>` : A.plate(x[1], x[2])}</div>
    ${src && !S.photos ? `<button class="btn ghost small" style="padding:0" data-a="showPhotos">${ic('image', 18)}${t('Voir les photos du mouvement', 'Show movement photos')}</button>` : ''}
    ${src && S.photos ? `<button class="visual-photo" data-a="photoBig" aria-label="${t('Agrandir les photos', 'Enlarge photos')}">${x[4].slice(0, 2).map((pth, k) => `<span><img alt="${exName(i)} · ${k ? t('arrivée', 'end') : t('départ', 'start')}" decoding="async" referrerpolicy="no-referrer" src="${srcUrl(pth)}" data-fallback="<span hidden></span>"><small>${k ? t('Arrivée', 'End') : t('Départ', 'Start')}</small></span>`).join('')}</button>` : ''}
    <button class="btn ghost small" style="padding:0" data-a="exMyPhoto" data-x="${i}">${ic('image', 18)}${db.photos[i] ? t('Changer ma photo', 'Change my photo') : t('Ajouter ma photo de cet exercice', 'Add my photo of this exercise')}</button>
    <h1 class="big" style="margin-top:16px">${exName(i)}</h1>
    <p class="lead">${t('Principal', 'Primary')} : ${x[1].map(C.group).join(', ') || '—'}${x[2].length ? ` · ${t('Secondaires', 'Secondary')} : ${x[2].map(C.group).join(', ')}` : ''}</p>
    <p class="lead">${t('Matériel', 'Equipment')} : ${C.equipment(x[3])}${!C.L.en && C.alias(x[0]) ? ' · ' + esc(C.alias(x[0])) : ''}</p>`;
}
function exSummary(i) {
  const all = C.exerciseHistory(db, i), walk = i === C.WALK, m = (metricsOf(i).find(z => z[0] === S.ex.metric) || metricsOf(i)[0])[0], M = metricsOf(i).find(z => z[0] === m), from = S.ex.days ? C.iso(-S.ex.days) : '0000';
  const hs = all.filter(h => h.day >= from && metricVal(h, m) > 0);
  const fmt = (v, f) => (walk ? WALK_UNIT[m][0](v) + ' ' + WALK_UNIT[m][1] : m === 'reps' ? C.num(v, 0) : C.num(v, f ? 1 : 0) + ' kg');
  const periods = [[30, t('Dernier mois', 'Last month')], [90, t('3 derniers mois', 'Last 3 months')], [365, t('Dernière année', 'Last year')], [0, t('Tout', 'All time')]];
  let chart;
  if (!all.length) chart = emptyState('chart', t('Aucune donnée', 'No data yet'), t('Enregistre une séance avec cet exercice pour voir ta progression.', 'Log a workout with this exercise to see your progress.'));
  else if (!hs.length) chart = emptyState('chart', t('Rien sur cette période', 'Nothing in this period'), t('Élargis la période pour voir les séances plus anciennes.', 'Widen the period to see older workouts.'));
  else { const last = hs[hs.length - 1]; chart = `${hero(M[1], ...(z => [z[0], z[1] + ' · ' + esc(C.shortDate(last.day))])(walk ? [WALK_UNIT[m][0](metricVal(last, m)), WALK_UNIT[m][1]] : m === 'reps' ? [C.num(metricVal(last, m), 0), 'reps'] : m === 'volume' ? bigVol(metricVal(last, m)) : [C.num(metricVal(last, m), 1), 'kg']))}<div class="headline"><h2 class="sec" style="margin:0">${t('Progression', 'Progress')}</h2><button class="select-link" data-a="exPeriod">${periods.find(z => z[0] === S.ex.days)[1]}${ic('down', 18)}</button></div>${lineChart(hs.map(h => ({ y: metricVal(h, m), id: h.a.id, label: C.shortDate(h.day) })), fmt, { label: M[1] })}`; }
  const best = k => all.reduce((b, h) => (metricVal(h, k) > (b ? metricVal(b, k) : 0) ? h : b), null);
  const prs = all.length ? (walk ? WALK_METRICS().map(([k, l]) => [k, l, h => WALK_UNIT[k][0](metricVal(h, k)) + ' ' + WALK_UNIT[k][1], '']) : [['heaviest', t('Charge maximale', 'Heaviest weight'), h => C.num(h.heaviest) + ' kg', ''], ['bestSet', t('Meilleure série', 'Best set'), h => esc(setLabel(h.bestSet)), ''], ['volume', t('Volume max sur une séance', 'Best session volume'), h => C.num(h.volume) + ' kg', ''], ['reps', t('Répétitions max sur une séance', 'Most reps in a session'), h => C.num(h.reps, 0), ''], ['e1rm', t('1RM estimé (Epley)', 'Est. 1RM (Epley)'), h => C.num(h.e1rm, 1) + ' kg', t('Estimation', 'Estimate')]]).map(([k, l, f, tag]) => { const h = best(k); return h ? `<button class="pr" data-a="session" data-x="${esc(h.a.id)}" style="width:100%;text-align:left"><span>${l}${tag ? `<span class="tag">${tag}</span>` : ''}<br><small>${esc(C.fmtDate(h.day, { day: 'numeric', month: 'long', year: 'numeric' }))}</small></span><b>${f(h)}</b></button>` : ''; }).join('') : '';
  return exHeader(i) + `${all.length && hs.length ? '' : `<div class="headline"><span></span><button class="select-link" data-a="exPeriod">${periods.find(z => z[0] === S.ex.days)[1]}${ic('down', 18)}</button></div>`}${chart}
    <div class="chips" role="group" aria-label="${t('Mesure', 'Measure')}">${metricsOf(i).map(([k, l]) => chip(l, m === k, 'exMetric', k)).join('')}</div>
    <p class="metrics-def">${M[2]}</p>
    <h2 class="sec">${t('Records personnels', 'Personal records')}</h2>${prs || `<p class="note">${t('Aucun record pour l’instant.', 'No records yet.')}</p>`}`;
}
function exHistory(i) {
  const all = C.exerciseHistory(db, i).reverse();
  if (!all.length) return `<div class="mt2">${emptyState('clock', t('Aucun historique', 'No history'), t('Les séries enregistrées pour cet exercice apparaîtront ici, avec le détail par répétition.', 'Logged sets for this exercise will appear here, including per-rep detail.'))}</div>`;
  return all.map(h => `<div class="hist"><div class="h"><b>${esc(C.fmtDate(h.day, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))}</b><button data-a="session" data-x="${esc(h.a.id)}">${sessionName(h.a)}</button></div>
    <table>${h.sets.map((x, k) => `<tr><td>${x.kind ? (C.L.en ? C.SET_MARK_EN : C.SET_MARK)[x.kind] : k + 1}</td><td>${C.isWalkSet(x) && !x.kind ? t('Palier', 'Stage') : C.SET_TYPES()[x.kind]}${x.rir !== '' ? ' · RIR ' + x.rir : ''}${x.per && x.per.length ? '<br>' + x.per.map((v, r) => `R${r + 1} ${C.num(v)}`).join(' · ') : ''}</td><td>${esc(setLabel(x))}</td></tr>`).join('')}</table>
    <p class="note">${h.walk.n ? walkFacts(h.walk) : `${t('Volume', 'Volume')} ${C.num(h.volume)} kg · ${h.reps} reps`}</p></div>`).join('');
}
function exHowTo(i) {
  const x = cat[i], g = (window.STINT_GUIDES || [])[i];
  const lv = { beginner: t('Débutant', 'Beginner'), intermediate: t('Intermédiaire', 'Intermediate'), expert: t('Expert', 'Expert') }, mech = { compound: t('Polyarticulaire', 'Compound'), isolation: t('Isolation', 'Isolation') }, frc = { push: t('Poussée', 'Push'), pull: t('Tirage', 'Pull'), static: t('Statique', 'Static') };
  const guide = g && g[4] && g[4].length
    ? `<div class="mt">${facts([[t('Niveau', 'Level'), lv[g[0]] || '—'], [t('Mouvement', 'Movement'), mech[g[1]] || '—'], [t('Force', 'Force'), frc[g[2]] || '—']])}</div>
      <h2 class="sec">${t('Exécution', 'How to')}</h2><ol class="steps">${g[4].map(st => `<li>${esc(st)}</li>`).join('')}</ol>
      <p class="note mt">${t('Consignes de Free Exercise DB (domaine public), en anglais. Indicatives : adapte la charge et demande conseil en cas de douleur.', 'Instructions from Free Exercise DB (public domain). Indicative: adjust the load and seek advice if anything hurts.')}</p>`
    : `<div class="mt">${emptyState('book', t('Guide indisponible', 'Guide unavailable'), t('Aucune consigne vérifiée n’est jointe à cette fiche. FAABTRACK n’invente pas de technique.', 'No verified instructions are attached to this entry. STINT does not make up technique.'))}</div>`;
  return `<div class="visual" style="margin-top:0">${A.plate(x[1], x[2])}</div><p class="note mt">${t('Muscles principaux en doré vif, secondaires en doré sombre.', 'Primary muscles in bright gold, secondary in dark gold.')}</p>${guide}`;
}
A_.showPhotos = () => { S.photos = true; paint(topL()); };
A_.photoBig = (x, el) => el.classList.toggle('big');
A_.exTab = x => { S.ex.tab = +x; const L = topL(); paint(L); L.el.scrollTop = 0; };
A_.exMetric = x => { S.ex.metric = x; paint(topL()); };
A_.exPeriod = () => menu(t('Période', 'Period'), [[30, t('Dernier mois', 'Last month')], [90, t('3 derniers mois', 'Last 3 months')], [365, t('Dernière année', 'Last year')], [0, t('Tout', 'All time')]].map(([d, l]) => [l, null, () => { S.ex.days = d; paint(topL()); }, '', S.ex.days === d]));
A_.exMenu = x => {
  const i = +x, items = [[db.photos[i] ? t('Remplacer ma photo', 'Replace my photo') : t('Ajouter ma photo', 'Add my photo'), 'image', () => pickImage(d => { db.photos[i] = d; persist(); refresh(); })]];
  if (db.photos[i]) items.push([t('Retirer ma photo', 'Remove my photo'), 'trash', () => { delete db.photos[i]; persist(); refresh(); }, 'danger']);
  items.push([t('Technique et photos source', 'How-to and source photos'), 'book', () => { S.ex.tab = 2; paint(topL()); }]);
  menu(exName(i), items);
};
A_.exAdd = x => { const i = +x; S.pick.sel = []; addToDraft([i]); const n = layers.length - layers.findIndex(l => l.type === 'editor') - 1; layers.slice(-n).forEach(l => { l.force = true; }); history.go(-n); };
A_.exStart = x => { startDraft(0, false, null, true); if (!draft) return; draft.blocks.push({ i: +x, sets: firstSets(+x), note: '' }); paint(topL()); };

/* ---------- Photos dans la saisie ---------- */
A_.addPics = async (v, el) => {
  const files = [...el.files]; el.value = '';
  for (const f of files.slice(0, 12)) {
    try { const data = await compressImage(f), id = 'pic-' + C.uid(); await Media.put(id, data); (draft.pics = draft.pics || []).push(id); (draft._new = draft._new || []).push(id); }
    catch (e) { toast(t('Photo illisible ou stockage plein.', 'Unreadable photo or storage full.')); }
  }
  repaint();
};
A_.delPic = x => { draft.pics = (draft.pics || []).filter(id => id !== x); if ((draft._new || []).includes(x)) { draft._new = draft._new.filter(id => id !== x); Media.del(x).catch(() => {}); } else (draft._del = draft._del || []).push(x); repaint(); };
function discardDraftMedia() { if (draft && draft._new) draft._new.forEach(id => Media.del(id).catch(() => {})); }

A_.exMyPhoto = x => pickImage(d => { db.photos[+x] = d; persist(); refresh(); toast(t('Photo enregistrée pour cet exercice', 'Photo saved for this exercise')); });
