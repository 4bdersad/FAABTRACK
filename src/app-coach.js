/* FAABTRACK : assistant IA (Claude), avec la clé API de l’utilisateur gardée sur cet appareil.
   Appel direct à api.anthropic.com seulement quand l’utilisateur envoie un message. */
'use strict';

const AI_KEY = 'faabtrack-4-ai', CHAT_KEY = 'faabtrack-4-chat';
const AI_URL = 'https://api.anthropic.com/v1/messages';
const AI_MODELS = [['claude-opus-5-6', 'Claude Opus 5.6'], ['claude-sonnet-5-6', 'Claude Sonnet 5.6'], ['claude-haiku-5-5', 'Claude Haiku 5.5']];
/* Assistant du serveur (app-assistant.js) : la clé reste côté serveur. Utilisé quand il répond et que la personne n’a pas mis sa propre clé. */
const aiFree = () => !AI.cfg.key && !AI.sample && !!(window.AI_SERVER && window.AI_SERVER.ready());
const aiOn = () => !!(AI.cfg.key || AI.sample || aiFree());
const AI = { cfg: {}, chat: { msgs: [] }, busy: false, err: '', text: '', undo: null, step: '', pics: [], listening: false };
/* Réglages et conversation de la version d’avant, repris une fois. */
try { if (!localStorage.getItem('faabtrack-4-vide')) for (const [a, b] of [['stint-v3-ai', AI_KEY], ['stint-v3-chat', CHAT_KEY]]) { const v = localStorage.getItem(a); if (v && !localStorage.getItem(b)) localStorage.setItem(b, v.replace(/"model":"claude-(opus|sonnet)-5-5"/, '"model":"claude-$1-5-6"')); } } catch (e) { }
try { AI.cfg = JSON.parse(localStorage.getItem(AI_KEY) || '{}') || {}; } catch (e) { AI.cfg = {}; }
try { AI.chat = JSON.parse(localStorage.getItem(CHAT_KEY) || '{"msgs":[]}'); if (!Array.isArray(AI.chat.msgs)) AI.chat = { msgs: [] }; } catch (e) { AI.chat = { msgs: [] }; }
const aiSaveCfg = () => { try { localStorage.setItem(AI_KEY, JSON.stringify(AI.cfg)); } catch (e) { } };
const aiSaveChat = () => { try { localStorage.setItem(CHAT_KEY, JSON.stringify(AI.chat)); } catch (e) { } };

/* ---------- Outils mis à disposition de l’assistant ---------- */
const WRITES = new Set(['log_strength_workout', 'log_endurance_workout', 'update_workout', 'delete_workout', 'log_day', 'cycle', 'create_routine', 'save_diet_plan']);

const isDate = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && Number.isFinite(Date.parse(d));
const posNum = (v, max) => v != null && v !== '' && Number.isFinite(+v) && +v >= 0 && (max == null || +v <= max);
const rawName = a => (a.name || (a.s ? C.KINDS(a.s)[a.kind] : '') || sportName(a));

function summarize(a) {
  const o = { id: a.id, date: a.day, sport: ['strength', 'run', 'swim'][a.s], name: rawName(a), minutes: a.minutes, rpe: a.rpe, note: a.note || undefined };
  if (a.s === 0) { o.volume_kg = C.round(C.volume(a)); o.exercises = a.blocks.map(b => ({ index: b.i, name: cat[b.i] ? cat[b.i][0] : '?', sets: b.sets.map(x => C.isWalkSet(x) ? setLabel(x) : `${C.setKg(x)}kg×${C.setReps(x)}${x.kind ? ' (' + SET_IDS[x.kind] + ')' : ''}`).join(', ') })); }
  else { o.kind = (a.s === 1 ? RUN_KINDS : SWIM_KINDS)[a.kind]; o[a.s === 1 ? 'distance_km' : 'distance_m'] = C.round(C.volume(a)); o.moving = C.clock(C.moving(a)); o.pace = C.volume(a) ? C.pace(C.paceSec(a)) + (a.s === 1 ? '/km' : '/100m') : undefined; o.blocks = a.blocks.map(b => `${b.n}×${b.m}m in ${C.pace(b.sec)}${b.rest ? ' rest ' + b.rest + 's' : ''}`).join('; '); }
  return o;
}
function buildSets(list) {
  if (!Array.isArray(list) || !list.length) throw Error('exercises must be a non-empty list');
  return list.map(e => {
    const i = +e.exercise_index; if (!Number.isInteger(i) || i < 0 || i >= cat.length) throw Error('unknown exercise_index ' + e.exercise_index);
    if (!Array.isArray(e.sets) || !e.sets.length) throw Error('each exercise needs sets');
    return { i, note: e.note || '', sets: e.sets.map(x => { if (!posNum(x.kg, 1000) || !Number.isInteger(+x.reps) || +x.reps < 0 || +x.reps > 1000) throw Error('invalid set'); if (i === C.WALK && (!posNum(x.seconds, 36000) || !+x.seconds)) throw Error('incline walking needs seconds'); return { ...C.setFor(i), ...(i === C.WALK ? { kmh: posNum(x.speed_kmh, 25) ? +x.speed_kmh : '', inc: posNum(x.incline_pct, 40) ? +x.incline_pct : '', hr: posNum(x.avg_hr, 250) ? +x.avg_hr : '' } : {}), kg: +x.kg, reps: i === C.WALK ? 0 : +x.reps, kind: Math.max(0, SET_IDS.indexOf(x.type)), rir: posNum(x.rir, 10) ? +x.rir : '', sec: posNum(x.seconds, 36000) ? +x.seconds : 0 }; }) };
  });
}
function buildBlocks(list) {
  if (!Array.isArray(list) || !list.length) throw Error('blocks must be a non-empty list');
  return list.map(b => { if (!posNum(b.distance_m, 1e6) || !posNum(b.time_sec, 1e6)) throw Error('invalid block'); const n = b.reps == null ? 1 : +b.reps; if (!Number.isInteger(n) || n < 1 || n > 200) throw Error('invalid reps'); return { n, m: +b.distance_m, sec: +b.time_sec, rest: posNum(b.rest_sec, 36000) ? +b.rest_sec : 0, stroke: Math.max(0, STROKE_IDS.indexOf(b.stroke)) }; });
}
function applyCommon(a, x) {
  if (x.date != null) { if (!isDate(x.date) || x.date > C.iso(0)) throw Error('date must be YYYY-MM-DD and not in the future'); a.day = x.date; }
  if (x.name != null) a.name = String(x.name).slice(0, 80);
  if (x.minutes != null) { if (!posNum(x.minutes, 1440)) throw Error('invalid minutes'); a.minutes = +x.minutes; }
  if (x.rpe != null) { if (!posNum(x.rpe, 10)) throw Error('rpe must be 0–10'); a.rpe = +x.rpe; }
  if (x.note != null) a.note = String(x.note).slice(0, 2000);
}
function findAny(id) { return db.items.find(a => a.id === id) || db.plans.find(a => a.id === id); }

/* Chaque écriture est validée avec la même règle que la sauvegarde ; en cas d’échec, rien ne change. */
function guarded(fn) {
  const before = C.copy(db);
  try { const out = fn(); if (!C.valid(db, BASE.length)) throw Error('result failed FAABTRACK validation'); persist(); return out; }
  catch (e) { Object.keys(db).forEach(k => delete db[k]); Object.assign(db, before); throw e; }
}

const TOOL_RUN = {
  search_exercises: ({ query, limit }) => {
    let ids = pickIds(String(query || ''), [], []);
    if (!ids.length) { const ks = C.norm(String(query || '')).split(/\s+/).filter(k => k.length > 2), h = haystack(); ids = cat.map((x, i) => [i, ks.filter(k => h[i].includes(k)).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).map(x => x[0]); }
    return ids.slice(0, Math.min(+limit || 12, 30)).map(i => ({ index: i, name: cat[i][0], muscles: cat[i][1].concat(cat[i][2]).join(', '), equipment: cat[i][3] }));
  },
  get_journal: ({ from, to }) => {
    const end = isDate(to) ? to : C.iso(0), start = isDate(from) ? from : C.addDays(end, -13);
    const items = C.ordered(db).filter(a => a.day >= start && a.day <= end).slice(0, 80).map(summarize);
    const days = {}; Object.keys(db.days).filter(d => d >= start && d <= end).sort().forEach(d => { const y = db.days[d], o = {}; if (y[6]) Object.assign(o, { weight_kg: y[6][0] || undefined, carbs_g: y[6][1], protein_g: y[6][2], fat_g: y[6][3], kcal: C.kcal(y[6]) }); if (y[7] != null) o.sleep_minutes = y[7]; if (y[9] != null) o.energy = y[9]; if (AI.cfg.cycle && db.cycle.on && y[8] != null) o.cycle_discomfort = y[8]; days[d] = o; });
    return { from: start, to: end, workouts: items, days, routines: db.plans.map(a => ({ id: a.id, name: rawName(a), sport: ['strength', 'run', 'swim'][a.s] })), cycle: !AI.cfg.cycle ? 'not shared by the user' : db.cycle.on ? db.cycle.periods.slice(-6) : 'off', diet_plan: db.profile.diet ? db.profile.diet.title : undefined };
  },
  get_workout: ({ id }) => { const a = findAny(id); if (!a) throw Error('not found'); return summarize(a); },
  get_stats: ({ weeks }) => { const w = Math.min(Math.max(+weeks || 8, 1), 52), m = k => C.weekly(db, w, k).map(x => C.round(x.v ?? x)); return { weeks: w, duration_h: m('duration'), strength_volume_kg: m('volume'), run_km: m('run'), swim_m: m('swim'), total_workouts: db.items.length }; },
  log_strength_workout: x => guarded(() => { const a = C.newDraft(0); applyCommon(a, x); a.blocks = buildSets(x.exercises); db.items.push(a); return { ok: true, id: a.id, summary: summarize(a) }; }),
  log_endurance_workout: x => guarded(() => {
    const s = x.sport === 'swim' ? 2 : 1, a = C.newDraft(s); applyCommon(a, x); a.blocks = buildBlocks(x.blocks);
    a.kind = Math.max(0, (s === 1 ? RUN_KINDS : SWIM_KINDS).indexOf(x.kind)); if (s === 2 && [25, 50].includes(+x.pool)) a.pool = +x.pool;
    if (posNum(x.elevation_m, 10000)) a.gain = +x.elevation_m; if (posNum(x.avg_hr, 250)) a.hr = +x.avg_hr;
    db.items.push(a); return { ok: true, id: a.id, summary: summarize(a) };
  }),
  update_workout: x => guarded(() => {
    const a = findAny(x.id); if (!a) throw Error('not found'); applyCommon(a, x);
    if (x.kind != null && a.s) { const k = (a.s === 1 ? RUN_KINDS : SWIM_KINDS).indexOf(x.kind); if (k >= 0) a.kind = k; }
    if (x.exercises && a.s === 0) a.blocks = buildSets(x.exercises);
    if (x.blocks && a.s) { a.blocks = buildBlocks(x.blocks); }
    return { ok: true, summary: summarize(a) };
  }),
  delete_workout: ({ id }) => guarded(() => { const k = db.items.findIndex(a => a.id === id); if (k < 0) throw Error('not found'); const [a] = db.items.splice(k, 1); Trash.add(C.copy(a)).catch(() => {}); return { ok: true, deleted: rawName(a) + ' ' + a.day }; }),
  log_day: x => guarded(() => {
    if (!isDate(x.date) || x.date > C.iso(0)) throw Error('invalid date');
    const y = { ...db.days[x.date] };
    const food = ['weight_kg', 'carbs_g', 'protein_g', 'fat_g'];
    if (food.some(k => x[k] != null)) { const cur = y[6] || [0, 0, 0, 0]; y[6] = food.map((k, j) => { if (x[k] == null) return cur[j]; if (!posNum(x[k], j ? 5000 : 500)) throw Error('invalid ' + k); return +x[k]; }); }
    if (x.sleep_minutes != null) { if (!Number.isInteger(+x.sleep_minutes) || +x.sleep_minutes < 0 || +x.sleep_minutes > 1440) throw Error('invalid sleep'); y[7] = +x.sleep_minutes; }
    if (x.energy != null) { if (![1, 2, 3, 4, 5].includes(+x.energy)) throw Error('energy must be 1–5'); y[9] = +x.energy; }
    db.days[x.date] = y; return { ok: true, date: x.date, kcal: y[6] ? C.kcal(y[6]) : undefined };
  }),
  cycle: ({ action, date, level }) => guarded(() => {
    if (!isDate(date) || date > C.iso(0)) throw Error('invalid date');
    if (action === 'start') { db.cycle.on = true; if (!db.cycle.periods.some(p => p.start === date)) { db.cycle.periods.forEach(p => { if (!p.end && p.start < date) p.end = C.addDays(date, -1); }); db.cycle.periods.push({ start: date, end: '' }); db.cycle.periods.sort((a, b) => (a.start < b.start ? -1 : 1)); } return { ok: true, period_start: date }; }
    if (!db.cycle.on) throw Error('cycle tracking is off');
    if (action === 'end') { const c = C.cycleInfo(db, C.iso(0)); if (!c.last || date < c.last.start) throw Error('end must follow the last start'); c.last.end = date; return { ok: true, period_end: date }; }
    if (![0, 1, 2, 3].includes(+level)) throw Error('level must be 0–3'); db.days[date] = { ...db.days[date], 8: +level }; return { ok: true, date, discomfort: +level };
  }),
  create_routine: x => guarded(() => {
    const s = ['strength', 'run', 'swim'].indexOf(x.sport); if (s < 0) throw Error('invalid sport');
    const a = C.newDraft(s); a.name = String(x.name || '').slice(0, 80); a.note = x.note ? String(x.note).slice(0, 2000) : '';
    a.blocks = s ? buildBlocks(x.blocks) : buildSets(x.exercises); db.plans.push(a); return { ok: true, id: a.id, summary: summarize(a) };
  }),
  get_workout_photos: async ({ id }) => {
    const a = findAny(id); if (!a) throw Error('not found');
    const ids = (a.pics || []).slice(0, 6); if (!ids.length) return { photos: 0, note: 'This workout has no photos.' };
    return { __content: [{ type: 'text', text: `${ids.length} photo(s) of ${rawName(a)} on ${a.day}:` }, ...ids.map(p => ({ type: 'image', _pic: p }))] };
  },
  show_exercises: ({ indexes }) => { const ok = (indexes || []).filter(i => Number.isInteger(i) && i >= 0 && i < cat.length).slice(0, 8); if (!ok.length) throw Error('no valid index'); return { ok: true, shown: ok.map(i => cat[i][0]) }; },
  save_diet_plan: x => guarded(() => {
    if (!x.title || !x.plan) throw Error('title and plan required');
    db.profile.diet = { title: String(x.title).slice(0, 120), plan: String(x.plan).slice(0, 20000), date: C.iso(0), kcal: posNum(x.kcal, 10000) ? +x.kcal : undefined, p: posNum(x.protein_g, 1000) ? +x.protein_g : undefined, c: posNum(x.carbs_g, 2000) ? +x.carbs_g : undefined, f: posNum(x.fat_g, 1000) ? +x.fat_g : undefined };
    return { ok: true };
  })
};

const TOOL_LABEL = {
  search_exercises: ['Recherche d’exercices', 'Exercise search'], get_journal: ['Lecture du journal', 'Read journal'], get_workout: ['Lecture d’une séance', 'Read workout'], get_stats: ['Lecture des statistiques', 'Read stats'],
  log_strength_workout: ['Séance de musculation ajoutée', 'Strength workout added'], log_endurance_workout: ['Séance d’endurance ajoutée', 'Endurance workout added'], update_workout: ['Séance modifiée', 'Workout updated'], delete_workout: ['Séance supprimée', 'Workout deleted'],
  get_workout_photos: ['Analyse des photos de la séance', 'Looking at workout photos'], show_exercises: ['Exercices', 'Exercises'], log_day: ['Journée enregistrée', 'Day logged'], cycle: ['Cycle mis à jour', 'Cycle updated'], create_routine: ['Routine créée', 'Routine created'], save_diet_plan: ['Plan alimentaire enregistré', 'Nutrition plan saved']
};

/* Ce qui change d’un jour à l’autre (date, langue, cycle) voyage avec le message, jamais dans les consignes : elles restent identiques
   d’un appel à l’autre, condition pour que Claude relise ses propres réflexions et que le cache serve. */
const contextNote = () => `[App note: today is ${C.iso(0)} (${new Date().toLocaleDateString('en-US', { weekday: 'long' })}). App language: ${C.L.en ? 'English' : 'French'}. Cycle data: ${AI.cfg.cycle ? 'allowed by the user' : 'not shared with you by the user'}.]`;

/* Les images restent dans IndexedDB ; elles ne sont mises dans la requête qu’au moment de l’envoi. */
async function resolveBlocks(blocks) {
  return Promise.all(blocks.map(async b => {
    if (b.type === 'image' && b._pic) { const d = Media.cached(b._pic) || await Media.get(b._pic).catch(() => null); if (!d) return { type: 'text', text: '[image no longer available]' }; const m = d.match(/^data:(image\/[a-z]+);base64,(.*)$/); return { type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } }; }
    if (b.type === 'tool_result' && Array.isArray(b.content)) return { ...b, content: await resolveBlocks(b.content) };
    return b;
  }));
}
const apiMessages = msgs => Promise.all(msgs.map(async m => (Array.isArray(m.content) && m.role === 'user' ? { role: 'user', content: await resolveBlocks(m.content) } : m)));

/* ---------- Appel de l’API Messages ---------- */
async function callClaude(messages) {
  if (aiFree()) return window.AI_SERVER.call(messages);
  const model = AI.cfg.model || AI_MODELS[0][0], fallback = model !== 'claude-haiku-5-5';
  const headers = { 'content-type': 'application/json', 'x-api-key': AI.cfg.key, 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true' };
  if (fallback) headers['anthropic-beta'] = 'server-side-fallback-2026-07-01,thinking-binding-controls-2026-08-01';
  const body = { model, max_tokens: 16000, system: COACH_SYSTEM, tools: AI_TOOLS, messages, output_config: { effort: AI.cfg.effort || 'medium' }, cache_control: { type: 'ephemeral' } };
  /* drop_block : si l’historique a changé (photo effacée, nouvelle version de l’appli), Claude perd ses anciennes réflexions au lieu de refuser la conversation. */
  if (fallback) { body.fallbacks = 'default'; body.thinking = { type: 'adaptive', block_binding: { prefix_mismatch_behavior: 'drop_block' } }; }
  let r;
  try { r = await fetch(AI_URL, { method: 'POST', headers, body: JSON.stringify(body) }); }
  catch (e) { throw Error(t('Connexion impossible. Vérifie le réseau.', 'Could not connect. Check your network.')); }
  let j = null; try { j = await r.json(); } catch (e) { }
  if (!r.ok) {
    const m = j && j.error && j.error.message ? j.error.message : 'HTTP ' + r.status;
    if (r.status === 401) throw Error(t('Clé API refusée. Vérifie-la dans les réglages de l’assistant.', 'API key rejected. Check it in the assistant settings.'));
    if (r.status === 429) throw Error(t('Limite de requêtes atteinte. Réessaie dans un instant.', 'Rate limit reached. Try again shortly.'));
    if (r.status === 529 || r.status >= 500) throw Error(t('Service momentanément surchargé. Réessaie.', 'Service temporarily overloaded. Try again.'));
    throw Error(m);
  }
  return j;
}

async function aiSend(text) {
  text = String(text || '').trim(); const pics = AI.pics.slice();
  if ((!text && !pics.length) || AI.busy) return;
  if (!text) text = t('Analyse cette image.', 'Analyse this image.');
  if (AI.listening) stopListening();
  if (AI.sample) return aiSendSample(text, pics);
  if (!aiOn()) return push('coachKey');
  const last = AI.chat.msgs[AI.chat.msgs.length - 1];
  if (last && last.role === 'assistant') { const open = (last.content || []).filter(b => b.type === 'tool_use'); if (open.length) AI.chat.msgs.push({ role: 'user', content: open.map(b => ({ type: 'tool_result', tool_use_id: b.id, content: 'Interrupted before running.', is_error: true })) }); }
  const snapshot = C.copy(db); let wrote = false;
  AI.chat.msgs.push({ role: 'user', content: [{ type: 'text', text: contextNote() }, ...pics.map(id => ({ type: 'image', _pic: id })), { type: 'text', text }] }); AI.pics = []; AI.text = ''; AI.err = ''; AI.busy = true; AI.step = ''; coachPaint(true);
  try {
    for (let turn = 0; turn < 12; turn++) {
      const res = await callClaude(await apiMessages(AI.chat.msgs));
      AI.chat.msgs.push({ role: 'assistant', content: res.content || [] }); aiSaveChat();
      if (res.stop_reason === 'refusal') { AI.err = t('L’assistant a décliné cette demande.', 'The assistant declined this request.'); break; }
      if (res.stop_reason === 'max_tokens') { AI.err = t('Réponse coupée (trop longue). Demande une version plus courte.', 'Reply cut off (too long). Ask for a shorter version.'); break; }
      if (res.stop_reason !== 'tool_use') break;
      const results = [];
      for (const b of res.content.filter(x => x.type === 'tool_use')) {
        AI.step = t(...(TOOL_LABEL[b.name] || ['Action', 'Action'])); coachPaint(true);
        let out, err = false;
        try { if (!TOOL_RUN[b.name]) throw Error('unknown tool'); out = await TOOL_RUN[b.name](b.input || {}); if (WRITES.has(b.name)) wrote = true; }
        catch (e) { out = { error: e.message }; err = true; }
        results.push({ type: 'tool_result', tool_use_id: b.id, content: out && out.__content ? out.__content : JSON.stringify(out), ...(err ? { is_error: true } : {}) });
      }
      AI.chat.msgs.push({ role: 'user', content: results }); aiSaveChat();
    }
  } catch (e) { AI.err = e.message; const l = AI.chat.msgs[AI.chat.msgs.length - 1]; if (l && l.role === 'user' && l.content.some(b => b.type === 'text')) { AI.text = text; AI.pics = l.content.filter(b => b._pic).map(b => b._pic); AI.chat.msgs.pop(); } }
  AI.busy = false; AI.step = '';
  if (wrote) AI.undo = { before: snapshot, after: C.copy(db) };
  aiSaveChat(); refresh(); coachPaint(true);
  if (AI.cfg.speak && !AI.err) { const last = AI.chat.msgs[AI.chat.msgs.length - 1]; if (last && last.role === 'assistant') speak(last.content.filter(b => b.type === 'text').map(b => b.text).join('\n')); }
}

/* ---------- Page Claude : l’assistant passe par Claude du compte de l’utilisateur (sans clé). ---------- */
const dataBlob = d => { const m = d.match(/^data:([^;]+);base64,(.*)$/), b = atob(m[2]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Blob([u], { type: m[1] }); };
async function aiSendSample(text, pics) {
  const snapshot = C.copy(db); let wrote = false; const log = [];
  AI.chat.msgs.push({ role: 'user', content: [...pics.map(id => ({ type: 'image', _pic: id })), { type: 'text', text }] }); AI.pics = []; AI.text = ''; AI.err = ''; AI.busy = true; AI.step = ''; AI.live = ''; coachPaint(true);
  const hist = [];
  for (const m of AI.chat.msgs) {
    let c = (m.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n');
    if (m.role === 'user' && (m.content || []).some(b => b._pic)) c += '\n' + t('[photo jointe]', '[photo attached]');
    if (!c.trim()) continue;
    if (hist.length && hist[hist.length - 1].role === m.role) hist[hist.length - 1].content += '\n\n' + c; else hist.push({ role: m.role, content: c });
  }
  while (hist.length && hist[0].role !== 'user') hist.shift();
  if (hist.length) hist[0] = { role: 'user', content: COACH_SYSTEM + '\n\n---\n\n' + hist[0].content };
  const tools = AI_TOOLS.filter(x => x.name !== 'get_workout_photos').map(x => ({ name: x.name, description: x.description, inputSchema: x.input_schema, execute: async input => {
    const id = 'tu_' + C.uid(); AI.step = t(...(TOOL_LABEL[x.name] || ['Action', 'Action'])); coachPaint(true);
    log.push({ type: 'tool_use', id, name: x.name, input });
    try { const out = await TOOL_RUN[x.name](input || {}); if (WRITES.has(x.name)) wrote = true; log.push({ type: 'tool_result', tool_use_id: id, content: JSON.stringify(out) }); return out; }
    catch (e) { log.push({ type: 'tool_result', tool_use_id: id, content: JSON.stringify({ error: e.message }), is_error: true }); throw e; }
  } }));
  try {
    const opts = { tools, modelTier: 'complex', cache: false, onText: ({ text: tx }) => { AI.live = tx; coachPaint(true); } };
    if (pics.length) { let lim = {}; try { lim = await AI.sample.limits(); } catch (e) { } if (lim.images) opts.images = (await Promise.all(pics.map(id => Media.get(id)))).filter(Boolean).map(dataBlob); }
    const res = await AI.sample(hist, opts);
    AI.chat.msgs.push({ role: 'assistant', content: [...log, { type: 'text', text: res.text || '' }] });
    if (res.truncated) AI.err = t('Réponse coupée (trop longue). Demande une version plus courte.', 'Reply cut off (too long). Ask for a shorter version.');
  } catch (e) {
    if (log.length) AI.chat.msgs.push({ role: 'assistant', content: [...log, { type: 'text', text: (e && e.text) || '' }] });
    else { AI.chat.msgs.pop(); AI.text = text; AI.pics = pics; }
    AI.err = e && e.code === 'not_granted' ? t('L’assistant n’est pas autorisé dans cette page. Accepte la demande d’accès à Claude pour l’utiliser.', 'The assistant is not allowed in this page. Accept the Claude access request to use it.')
      : e && e.code === 'rate_limited' ? t('Limite d’utilisation atteinte. Réessaie un peu plus tard.', 'Usage limit reached. Try again later.') : (e && e.message) || t('L’assistant n’a pas pu répondre.', 'The assistant could not answer.');
  }
  AI.busy = false; AI.step = ''; AI.live = '';
  if (wrote) AI.undo = { before: snapshot, after: C.copy(db) };
  aiSaveChat(); refresh(); coachPaint(true);
  if (AI.cfg.speak && !AI.err) { const last = AI.chat.msgs[AI.chat.msgs.length - 1]; if (last && last.role === 'assistant') speak(last.content.filter(b => b.type === 'text').map(b => b.text).join('\n')); }
}

/* ---------- Voix : dictée (reconnaissance vocale du système) et lecture à voix haute ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, recBase = '';
function stopListening() { AI.listening = false; try { rec && rec.stop(); } catch (e) { } }
function listen() {
  if (AI.dict) {
    const d = AI.dict;
    if (AI.listening) { d.stop().catch(() => {}); return; }
    const base = AI.text ? AI.text.replace(/\s*$/, ' ') : ''; let fin = '';
    const show = x => { AI.text = base + fin + x; const ta = $('textarea[data-in=coachText]', coachRoot()); if (ta) { ta.value = AI.text; A_.coachText(AI.text); } };
    if (!AI.dictBound) { AI.dictBound = true;
      d.onPartial(({ text: x }) => AI.dictCb && AI.dictCb.partial(x)); d.onFinal(({ text: x }) => AI.dictCb && AI.dictCb.final(x));
      d.onState(({ state }) => { if (state === 'listening') { AI.listening = true; coachPaint(); } else if (state === 'idle') { const was = AI.listening; AI.listening = false; coachPaint(); if (was && AI.cfg.voice && AI.text.trim()) aiSend(AI.text); } }); }
    AI.dictCb = { partial: x => show(x), final: x => { fin += x + ' '; show(''); } };
    d.start().catch(e => { AI.listening = false; coachPaint(); if (e && e.code === 'not_granted') toast(t('Micro refusé : utilise le micro du clavier.', 'Microphone declined: use the keyboard mic.'), 3600); });
    return;
  }
  if (!SR) return toast(t('Dictée indisponible ici : utilise le micro du clavier de l’iPhone.', 'Dictation unavailable here: use the iPhone keyboard mic.'), 3600);
  if (AI.listening) { stopListening(); return; }
  try { speechSynthesis.cancel(); } catch (e) { }
  rec = new SR(); rec.lang = C.L.en ? 'en-US' : 'fr-FR'; rec.interimResults = true; rec.continuous = false;
  recBase = AI.text ? AI.text.replace(/\s*$/, ' ') : '';
  rec.onresult = e => { let s = ''; for (const r of e.results) s += r[0].transcript; AI.text = recBase + s; const ta = $('textarea[data-in=coachText]', coachRoot()); if (ta) { ta.value = AI.text; A_.coachText(AI.text); } };
  rec.onerror = e => { AI.listening = false; if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast(t('Autorise le micro pour FAABTRACK dans les réglages.', 'Allow the microphone for FAABTRACK in Settings.'), 3600); coachPaint(); };
  rec.onend = () => { const was = AI.listening; AI.listening = false; coachPaint(); if (was && AI.cfg.voice && AI.text.trim()) aiSend(AI.text); };
  AI.listening = true; coachPaint();
  try { rec.start(); } catch (e) { AI.listening = false; coachPaint(); }
}
function plain(s) { return String(s).replace(/[#*`|>]/g, '').replace(/^\s*[-•]\s+/gm, '').replace(/\n{2,}/g, '. ').replace(/\s+/g, ' ').trim(); }
function speak(text) {
  if (!('speechSynthesis' in window) || !text) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(plain(text)); u.lang = C.L.en ? 'en-US' : 'fr-FR'; u.rate = 1.02;
  const v = speechSynthesis.getVoices().filter(x => x.lang && x.lang.startsWith(u.lang.slice(0, 2))); if (v.length) u.voice = v.find(x => /premium|enhanced|amélioré/i.test(x.name)) || v[0];
  speechSynthesis.speak(u);
}
const coachRoot = () => { const L = layers.find(l => l.type === 'coach'); return L ? L.el : $('#root'); };

/* ---------- Mise en forme ---------- */
function md(s) {
  const inline = x => esc(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, '$1<i>$2</i>').replace(/`([^`]+)`/g, '<code>$1</code>');
  const out = []; let list = null;
  const close = () => { if (list) { out.push(`</${list}>`); list = null; } };
  for (const line of String(s).split('\n')) {
    const h = line.match(/^#{1,4}\s+(.*)/), ul = line.match(/^\s*[-*•]\s+(.*)/), ol = line.match(/^\s*\d+[.)]\s+(.*)/);
    if (h) { close(); out.push(`<h4>${inline(h[1])}</h4>`); }
    else if (ul || ol) { const k = ul ? 'ul' : 'ol'; if (list !== k) { close(); out.push(`<${k}>`); list = k; } out.push(`<li>${inline((ul || ol)[1])}</li>`); }
    else if (/^\s*\|/.test(line)) { close(); if (!/^\s*\|[\s:|-]+\|\s*$/.test(line)) out.push(`<p class="trow">${line.split('|').slice(1, -1).map(c => `<span>${inline(c.trim())}</span>`).join('')}</p>`); }
    else if (!line.trim()) close();
    else { close(); out.push(`<p>${inline(line)}</p>`); }
  }
  close(); return out.join('');
}
function bubbleList() {
  const m = AI.chat.msgs, html = [];
  const results = {}; m.forEach(x => Array.isArray(x.content) && x.content.forEach(b => { if (b.type === 'tool_result') results[b.tool_use_id] = b; }));
  m.forEach(x => {
    if (!Array.isArray(x.content)) return;
    x.content.forEach(b => {
      if (x.role === 'user' && b.type === 'image' && b._pic) html.push(`<button class="bub-pic" data-a="coachPic" data-x="${esc(b._pic)}" aria-label="${t('Voir la photo', 'View photo')}"><img alt="" data-media="${esc(b._pic)}"></button>`);
      if (x.role === 'user' && b.type === 'text' && !/^\[(Note de l’app|App note)/.test(b.text)) html.push(`<div class="bub me">${esc(b.text).replace(/\n/g, '<br>')}</div>`);
      if (x.role === 'assistant' && b.type === 'text' && b.text.trim()) html.push(`<div class="bub ai">${md(b.text)}<button class="say" data-a="coachSay" data-x="${AI.chat.msgs.indexOf(x)}" aria-label="${t('Écouter', 'Listen')}">${ic('speaker', 16)}</button></div>`);
      if (x.role === 'assistant' && b.type === 'tool_use' && b.name === 'show_exercises') { const ids = ((b.input || {}).indexes || []).filter(i => Number.isInteger(i) && cat[i]).slice(0, 8); if (ids.length) html.push(`<div class="excards">${ids.map(i => `<button class="excard" data-a="exInfo" data-x="${i}">${thumbFor(i, 64)}<span><b>${exName(i)}</b><small>${esc(exGroup(i))}</small></span>${ic('right', 16, 'chev')}</button>`).join('')}</div>`); return; }
      if (x.role === 'assistant' && b.type === 'tool_use') {
        const r = results[b.id], bad = r && r.is_error, w = WRITES.has(b.name);
        if (b.name === 'get_workout_photos' && !bad) { html.push(`<div class="act">${ic('image', 16)}<span><b>${t(...TOOL_LABEL[b.name])}</b></span></div>`); return; }
        if (!w && !bad) return;
        let extra = ''; try { const o = r && typeof r.content === 'string' && JSON.parse(r.content); if (bad) extra = o.error; else if (o.summary) extra = o.summary.date + ' · ' + o.summary.name; else if (o.date) extra = o.date; } catch (e) { }
        html.push(`<div class="act ${bad ? 'bad' : ''}">${ic(bad ? 'info' : 'check', 16)}<span><b>${bad ? t('Action refusée', 'Action rejected') : t(...TOOL_LABEL[b.name])}</b>${extra ? `<small>${esc(extra)}</small>` : ''}</span></div>`);
      }
    });
  });
  return html.join('');
}
const SUGGEST = () => t(
  ['J’ai oublié de noter ma séance d’hier : squat 4×8 à 100 kg et développé couché 4×6 à 80 kg', 'Fais-moi un régime pour perdre 3 kg en gardant ma force', 'Combien de protéines par jour pour moi ?', 'Résume ma semaine d’entraînement', 'Mes règles ont commencé aujourd’hui', 'Crée une routine haut du corps de 45 minutes'],
  ['I forgot to log yesterday’s workout: squat 4×8 at 100 kg and bench press 4×6 at 80 kg', 'Build me a diet to lose 3 kg while keeping my strength', 'How much protein per day for me?', 'Summarise my training week', 'My period started today', 'Create a 45-minute upper-body routine']);

function coachView(tab) {
  const empty = !AI.chat.msgs.length, model = (AI_MODELS.find(m => m[0] === (AI.cfg.model || AI_MODELS[0][0])) || AI_MODELS[0])[1];
  const menuBtn = `<button class="pill icon" data-a="coachMenu" aria-label="${t('Options de l’assistant', 'Assistant options')}">${ic('more')}</button>`;
  return (tab ? `<main class="page has-foot coach in-tab${AI.pics.length || AI.listening ? ' tall' : ''}"><div class="bar"><h1><span>${t('Assistant', 'Assistant')}</span></h1>${menuBtn}</div>` : navBar(backBtn(), `<span class="coach-title">${ic('sparkle', 18)} ${t('Assistant', 'Assistant')}</span>`, menuBtn, true) + `<main class="page has-foot coach${AI.pics.length || AI.listening ? ' tall' : ''}">`) + `
    ${!aiOn() ? `<div class="card coach-hero"><span class="spark">${ic('sparkle', 28)}</span><h3>${t('Ton coach personnel', 'Your personal coach')}</h3><p>${t('Pose tes questions sur l’entraînement et la nutrition, demande un plan alimentaire, ou dis-lui ce que tu as oublié de noter : il l’ajoute à ton journal.', 'Ask about training and nutrition, request a meal plan, or tell it what you forgot to log: it adds it to your journal.')}</p>${AI_SERVER.available() ? `<button class="btn primary" data-a="cloud">${t('Me connecter pour l’utiliser', 'Sign in to use it')}</button><button class="btn ghost" data-a="coachKey">${t('Ou utiliser ma clé Claude', 'Or use my Claude key')}</button>` : `<button class="btn primary" data-a="coachKey">${t('Connecter ma clé API', 'Connect my API key')}</button>`}</div>` : ''}
    ${empty && aiOn() ? `<div class="coach-hero plain"><span class="spark">${ic('sparkle', 28)}</span><h3>${t('Que puis-je faire pour toi ?', 'How can I help?')}</h3><p class="note">${AI.sample ? 'Claude' : aiFree() ? 'Claude' : esc(model)} · ${t('peut lire et modifier ton journal', 'can read and edit your journal')}</p>${aiFree() ? `<p class="note">${AI_SERVER.notice()}</p>` : ''}</div><div class="suggest">${SUGGEST().map((s, k) => `<button data-a="coachSuggest" data-x="${k}">${esc(s)}</button>`).join('')}</div>` : ''}
    <div class="chat" aria-live="polite">${bubbleList()}${AI.busy && AI.live ? `<div class="bub ai">${md(AI.live)}</div>` : ''}${AI.busy ? `<div class="bub ai typing"><i></i><i></i><i></i>${AI.step ? `<small>${esc(AI.step)}…</small>` : ''}</div>` : ''}</div>
    ${AI.err ? `<div class="banner warn">${esc(AI.err)}</div>` : ''}
    ${AI.undo && !AI.busy ? `<button class="btn ghost" data-a="coachUndo">${ic('back', 18)} ${t('Annuler les changements de l’assistant', 'Undo the assistant’s changes')}</button>` : ''}
    </main><div class="foot${tab ? ' tabfoot' : ''}">${AI.pics.length ? `<div class="pending">${AI.pics.map(id => `<span class="ph"><img alt="" data-media="${esc(id)}"><button data-a="coachUnpic" data-x="${esc(id)}" aria-label="${t('Retirer', 'Remove')}">${ic('close', 14)}</button></span>`).join('')}</div>` : ''}${AI.listening ? `<div class="listening"><i></i>${t('Je t’écoute… touche le micro pour arrêter', 'Listening… tap the mic to stop')}</div>` : ''}<div class="composer"><label class="cbtn" aria-label="${t('Ajouter une photo', 'Add a photo')}">${ic('image', 20)}<input type="file" accept="image/*" multiple data-in="coachPics" hidden ${AI.busy ? 'disabled' : ''}></label><textarea data-in="coachText" rows="1" placeholder="${t('Écris à ton coach…', 'Message your coach…')}" aria-label="${t('Message', 'Message')}" enterkeyhint="send" ${AI.busy ? 'disabled' : ''}>${esc(AI.text)}</textarea><button class="cbtn mic ${AI.listening ? 'on' : ''}" data-a="coachMic" aria-pressed="${AI.listening}" aria-label="${t('Parler', 'Speak')}" ${AI.busy ? 'disabled' : ''}>${ic('mic', 20)}</button><button class="send" data-a="coachSend" aria-label="${t('Envoyer', 'Send')}" ${AI.busy ? 'disabled' : ''}>${ic('up', 20)}</button></div></div>`;
};
SCREENS.coach = () => coachView(false);
TABS.coach = () => coachView(true);
AFTER.coach = L => { const ta = $('textarea[data-in=coachText]', L.el); if (ta) { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 140) + 'px'; } };
function coachPaint(bottom) {
  const L = layers.find(l => l.type === 'coach');
  if (L) { paint(L); if (bottom) L.el.scrollTop = L.el.scrollHeight; return; }
  if (S.tab !== 'coach') return;
  const act = document.activeElement, typing = act && act.dataset && act.dataset.in === 'coachText';
  renderRoot(); AFTER.coach({ el: $('#root') });
  if (typing) { const ta = $('#root textarea[data-in=coachText]'); ta && ta.focus({ preventScroll: true }); }
  if (bottom) NAV.toEnd();
}

SCREENS.coachKey = () => navBar(backBtn(), t('Clé API', 'API key'), '', true) + `<main class="page">
  <p class="lead mt">${t('L’assistant utilise Claude avec ta propre clé. Elle est enregistrée sur cet appareil sans chiffrement, jamais dans tes sauvegardes, et n’est envoyée qu’à api.anthropic.com. À réserver à ton usage personnel.', 'The assistant uses Claude with your own key. It is stored unencrypted on this device, never in your backups, and only sent to api.anthropic.com. For personal use only.')}</p>
  <div class="form mt">${field(t('Clé API Anthropic', 'Anthropic API key'), `<input class="inp" id="aiKey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="sk-ant-…" value="${esc(AI.cfg.key || '')}">`)}
  <button class="btn primary" data-a="coachKeySave">${t('Enregistrer', 'Save')}</button>${AI.cfg.key ? `<button class="btn ghost danger" data-a="coachKeyDel">${t('Retirer la clé', 'Remove key')}</button>` : ''}</div>
  <h2 class="sec">${t('Obtenir une clé', 'Get a key')}</h2>
  <ol class="steps"><li>${t('Ouvre <b>platform.claude.com</b> et connecte-toi (compte distinct de claude.ai).', 'Open <b>platform.claude.com</b> and sign in (separate from claude.ai).')}</li><li>${t('Ajoute un moyen de paiement ou des crédits dans <b>Billing</b>.', 'Add a payment method or credits in <b>Billing</b>.')}</li><li>${t('Dans <b>API Keys</b>, crée une clé, copie-la et colle-la ici.', 'In <b>API Keys</b>, create a key, copy it and paste it here.')}</li></ol>
  <p class="note mt">${t('Chaque message est facturé sur ton compte Anthropic. Fixe une limite de dépense dans la console pour garder le contrôle. Ne partage pas ta clé et retire-la si l’iPhone change de mains.', 'Each message is billed to your Anthropic account. Set a spend limit in the console to stay in control. Do not share your key, and remove it if the phone changes hands.')}</p></main>`;

A_.coach = () => { if (layers.length) push('coach'); else { A_.tab('coach'); NAV.toEnd(); } };
A_.coachKey = () => push('coachKey');
A_.coachText = v => { AI.text = v; const ta = $('textarea[data-in=coachText]', topL() ? topL().el : $('#root')); if (ta) { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 140) + 'px'; } };
A_.coachSend = () => aiSend(AI.text);
A_.coachMic = () => listen();
A_.coachSay = x => { const m = AI.chat.msgs[+x]; if (m) speak(m.content.filter(b => b.type === 'text').map(b => b.text).join('\n')); };
A_.coachPic = x => push('viewer', { id: x, list: [x] }, true);
A_.coachUnpic = x => { AI.pics = AI.pics.filter(id => id !== x); Media.del(x).catch(() => {}); coachPaint(); };
A_.coachPics = () => {};
A_.coachPicsChange = async (v, el) => {
  const files = [...el.files].slice(0, Math.max(0, 4 - AI.pics.length)); el.value = '';
  for (const f of files) { try { const d = await compressImage(f, 1568, .85), id = 'chat-' + C.uid(); await Media.put(id, d); AI.pics.push(id); } catch (e) { toast(t('Photo illisible ou stockage plein.', 'Unreadable photo or storage full.')); } }
  if (files.length) coachPaint(true);
};
A_.coachSuggest = x => aiSend(SUGGEST()[+x]);
A_.coachKeySave = () => {
  const v = ($('#aiKey', topL().el) || {}).value || ''; const k = v.trim();
  if (!/^sk-ant-[\w-]{20,}$/.test(k)) return toast(t('Cette clé ne ressemble pas à une clé Anthropic (sk-ant-…).', 'This doesn’t look like an Anthropic key (sk-ant-…).'));
  AI.cfg.key = k; aiSaveCfg(); toast(t('Clé enregistrée sur cet appareil', 'Key saved on this device')); back();
};
A_.coachKeyDel = () => { delete AI.cfg.key; aiSaveCfg(); toast(t('Clé retirée', 'Key removed')); back(); };
A_.coachUndo = async () => {
  if (await ask(t('Annuler les changements ?', 'Undo the changes?'), t('Ce que l’assistant vient de faire est défait. Ce que tu as noté toi-même depuis est gardé.', 'What the assistant just did is undone. Anything you logged yourself since then is kept.'), [[t('Garder', 'Keep'), ''], [t('Annuler les changements', 'Undo changes'), 'danger']]) !== 1) return;
  adopt(C.normalize(Merge.revert(AI.undo.before, AI.undo.after, db, BASE.length))); AI.undo = null; persist();
  AI.chat.msgs.push({ role: 'user', content: [{ type: 'text', text: t('[Note de l’app : l’utilisateur a annulé tes dernières modifications du journal.]', '[App note: the user undid your last journal changes.]') }] });
  AI.chat.msgs.push({ role: 'assistant', content: [{ type: 'text', text: t('C’est noté, les dernières modifications ont été annulées.', 'Noted, the last changes were undone.') }] });
  aiSaveChat(); refresh(); toast(t('Changements annulés', 'Changes undone'));
};
A_.coachMenu = () => menu(t('Assistant', 'Assistant'), [
  [t('Nouvelle conversation', 'New conversation'), 'plus', () => { AI.chat.msgs.forEach(m => Array.isArray(m.content) && m.content.forEach(b => b._pic && b._pic.startsWith('chat-') && Media.del(b._pic).catch(() => {}))); AI.chat = { msgs: [] }; AI.undo = null; AI.err = ''; aiSaveChat(); coachPaint(); }],
  ...(AI.sample || aiFree() ? [] : AI_MODELS).map(([id, label]) => [(id === (AI.cfg.model || AI_MODELS[0][0]) ? '✓ ' : '') + label + (id === 'claude-opus-5-6' ? t(' · recommandé', ' · recommended') : id === 'claude-haiku-5-5' ? t(' · le plus économique', ' · cheapest') : ''), 'sparkle', () => { AI.cfg.model = id; aiSaveCfg(); coachPaint(); }]),
  ...(AI.sample || aiFree() ? [] : [[t('Réflexion : ', 'Thinking: ') + ({ low: t('rapide', 'fast'), medium: t('équilibrée', 'balanced'), high: t('approfondie', 'deep') })[AI.cfg.effort || 'medium'], 'pulse', () => { const o = ['low', 'medium', 'high']; AI.cfg.effort = o[(o.indexOf(AI.cfg.effort || 'medium') + 1) % 3]; aiSaveCfg(); toast(t('Réflexion : ', 'Thinking: ') + ({ low: t('rapide', 'fast'), medium: t('équilibrée', 'balanced'), high: t('approfondie', 'deep') })[AI.cfg.effort]); }]]),
  [(AI.cfg.cycle ? '✓ ' : '') + t('Autoriser la lecture de mon cycle', 'Allow reading my cycle data'), 'drop', () => { AI.cfg.cycle = !AI.cfg.cycle; aiSaveCfg(); toast(AI.cfg.cycle ? t('L’assistant peut lire ton cycle.', 'The assistant can read your cycle data.') : t('L’assistant ne lit plus ton cycle.', 'The assistant no longer reads your cycle data.')); }],
  [(AI.cfg.speak ? '✓ ' : '') + t('Lire les réponses à voix haute', 'Read replies aloud'), 'speaker', () => { AI.cfg.speak = !AI.cfg.speak; aiSaveCfg(); if (!AI.cfg.speak) try { speechSynthesis.cancel(); } catch (e) { } }],
  [(AI.cfg.voice ? '✓ ' : '') + t('Mode vocal : envoyer dès que je finis de parler', 'Voice mode: send when I stop talking'), 'mic', () => { AI.cfg.voice = !AI.cfg.voice; if (AI.cfg.voice) AI.cfg.speak = true; aiSaveCfg(); }],
  ...(AI.sample ? [] : [[aiFree() ? t('Utiliser ma clé Claude à la place', 'Use my Claude key instead') : t('Clé API', 'API key'), 'gear', () => push('coachKey')]])
]);
document.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && e.target.matches && e.target.matches('textarea[data-in=coachText]') && !e.isComposing && matchMedia('(hover: hover)').matches) { e.preventDefault(); aiSend(AI.text); } });
