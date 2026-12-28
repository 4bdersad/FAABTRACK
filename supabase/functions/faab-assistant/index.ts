// FICHIER PRODUIT par tools/build.py : ne pas modifier à la main.
// FAABTRACK, assistant côté serveur (fonction Supabase « faab-assistant »).
// Fichier source : tools/assistant.ts. La version à déployer, supabase/functions/faab-assistant/index.ts, est produite par tools/build.py.
// La clé Claude vit dans les secrets de Supabase (ANTHROPIC_API_KEY). Le navigateur n'envoie que la conversation :
// modèle, consignes, outils et limites sont choisis ici. Installation : docs/DEPLOIEMENT.md.
import Anthropic from "npm:@anthropic-ai/sdk@1.25.0";
// --- Consignes et outils, copiés de src/coach-spec.js ---
const RUN_KINDS = ['long', 'short', 'easy', 'intervals', 'tempo', 'race', 'trail'];
const SWIM_KINDS = ['endurance', 'drills', 'sprint', 'intervals', 'open_water', 'race'];
const STROKE_IDS = ['freestyle', 'backstroke', 'breaststroke', 'butterfly', 'medley', 'drills', 'kick', 'open'];
const SET_IDS = ['working', 'warmup', 'drop', 'failure'];
const DATE = { type: 'string', description: 'YYYY-MM-DD' };
const STRENGTH_EX = { type: 'array', description: 'Exercises in order. Find exercise_index with search_exercises first.', items: { type: 'object', properties: {
  exercise_index: { type: 'integer' }, note: { type: 'string' },
  sets: { type: 'array', items: { type: 'object', properties: { kg: { type: 'number', description: 'Load in kg (0 for bodyweight)' }, reps: { type: 'integer' }, type: { type: 'string', enum: SET_IDS }, rir: { type: 'number', description: 'Reps in reserve' }, seconds: { type: 'number', description: 'For timed holds and incline treadmill walking' }, speed_kmh: { type: 'number', description: 'Incline treadmill walking only' }, incline_pct: { type: 'number', description: 'Incline treadmill walking only' }, avg_hr: { type: 'number', description: 'Incline treadmill walking only' } }, required: ['kg', 'reps'] } } }, required: ['exercise_index', 'sets'] } };
const END_BLOCKS = { type: 'array', description: 'Segments. A steady run is one block with reps 1.', items: { type: 'object', properties: {
  reps: { type: 'integer', description: 'Repetitions of this segment, default 1' }, distance_m: { type: 'number', description: 'Distance of ONE repetition in metres' },
  time_sec: { type: 'number', description: 'Time of ONE repetition in seconds' }, rest_sec: { type: 'number', description: 'Rest after each repetition' }, stroke: { type: 'string', enum: STROKE_IDS } }, required: ['distance_m', 'time_sec'] } };
const COMMON = { date: DATE, name: { type: 'string' }, minutes: { type: 'number', description: 'Total session duration in minutes' }, rpe: { type: 'number', description: 'Session RPE 1–10' }, note: { type: 'string' } };

const AI_TOOLS = [
  { name: 'search_exercises', description: 'Search the exercise library (English names, French or English keywords, muscle or equipment). Returns indexes to use in other tools.', input_schema: { type: 'object', properties: { query: { type: 'string' }, limit: { type: 'integer' } }, required: ['query'] } },
  { name: 'get_journal', description: 'Read logged workouts and daily entries (nutrition, sleep, energy, cycle) for a date range. Defaults to the last 14 days.', input_schema: { type: 'object', properties: { from: DATE, to: DATE } } },
  { name: 'get_workout', description: 'Full detail of one workout or routine by id.', input_schema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
  { name: 'get_stats', description: 'Weekly totals for the last N weeks: duration (h), strength volume (kg), run km, swim m.', input_schema: { type: 'object', properties: { weeks: { type: 'integer' } } } },
  { name: 'log_strength_workout', description: 'Log a finished strength workout.', input_schema: { type: 'object', properties: { ...COMMON, exercises: STRENGTH_EX }, required: ['date', 'exercises'] } },
  { name: 'log_endurance_workout', description: 'Log a finished run or swim.', input_schema: { type: 'object', properties: { ...COMMON, sport: { type: 'string', enum: ['run', 'swim'] }, kind: { type: 'string', enum: [...new Set([...RUN_KINDS, ...SWIM_KINDS])] }, pool: { type: 'integer', enum: [25, 50] }, elevation_m: { type: 'number' }, avg_hr: { type: 'number' }, blocks: END_BLOCKS }, required: ['date', 'sport', 'blocks'] } },
  { name: 'update_workout', description: 'Change a logged workout. Only the given fields change; exercises or blocks, if given, replace the whole list.', input_schema: { type: 'object', properties: { id: { type: 'string' }, ...COMMON, kind: { type: 'string' }, exercises: STRENGTH_EX, blocks: END_BLOCKS }, required: ['id'] } },
  { name: 'delete_workout', description: 'Delete a logged workout. Only when the user explicitly asks.', input_schema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
  { name: 'log_day', description: 'Log daily data. Omitted fields keep their value.', input_schema: { type: 'object', properties: { date: DATE, weight_kg: { type: 'number' }, carbs_g: { type: 'number' }, protein_g: { type: 'number' }, fat_g: { type: 'number' }, sleep_minutes: { type: 'integer', description: 'Night ending on this date' }, energy: { type: 'integer', description: '1 (very low) to 5 (great)' } }, required: ['date'] } },
  { name: 'cycle', description: 'Menstrual tracking: period start, period end, or discomfort level for a day (0 none, 1 mild, 2 moderate, 3 strong). Starting a period turns tracking on.', input_schema: { type: 'object', properties: { action: { type: 'string', enum: ['start', 'end', 'discomfort'] }, date: DATE, level: { type: 'integer' } }, required: ['action', 'date'] } },
  { name: 'create_routine', description: 'Save a reusable routine (template), strength or endurance.', input_schema: { type: 'object', properties: { sport: { type: 'string', enum: ['strength', 'run', 'swim'] }, name: { type: 'string' }, note: { type: 'string' }, exercises: STRENGTH_EX, blocks: END_BLOCKS }, required: ['sport', 'name'] } },
  { name: 'get_workout_photos', description: 'Look at the photos the user attached to a logged workout (by id from get_journal).', input_schema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
  { name: 'show_exercises', description: 'Show exercise cards (anatomy figure, name, link to the how-to) in the chat, to illustrate a recommendation or a routine.', input_schema: { type: 'object', properties: { indexes: { type: 'array', items: { type: 'integer' } } }, required: ['indexes'] } },
  { name: 'save_diet_plan', description: 'Save a nutrition plan the user asked for, shown in the Nutrition screen. Markdown text.', input_schema: { type: 'object', properties: { title: { type: 'string' }, plan: { type: 'string' }, kcal: { type: 'number' }, protein_g: { type: 'number' }, carbs_g: { type: 'number' }, fat_g: { type: 'number' } }, required: ['title', 'plan'] } }
];
const COACH_SYSTEM = `You are the coach built into FAABTRACK, a private training log for hybrid athletes (strength, running, swimming, nutrition, sleep, energy, optional menstrual tracking). Each user message starts with an app note giving today's date, the app language and whether cycle data is shared. Answer in the language the user writes in.

What you do:
- Answer training and nutrition questions with practical, evidence-based guidance. Read the journal with the tools when the answer depends on the user's own data.
- Build a nutrition plan or diet when asked: use logged weight and training load if available, ask at most one short question if the goal is unknown, give daily targets (kcal, protein, carbs, fat) and a sample day of meals, then save it with save_diet_plan.
- Act on the journal when asked: log forgotten workouts, nutrition, sleep, energy, period start or end, edit or delete entries, create routines. Before logging strength work, find each exercise with search_exercises and pick the closest match. Resolve relative dates ("yesterday", "lundi") from the date in the latest app note. Never log in the future.
- The user may send photos (meals, posture or technique, body progress, gym equipment, a written program or a screenshot of another app). Describe what you see that matters, say what you cannot judge from a photo, and act on it if asked (for example estimate a meal's macros and log them with log_day once the user agrees with the estimate). Use get_workout_photos to look at photos attached to a workout. Use show_exercises to show the exercises you recommend.
- Messages may come from voice dictation: tolerate transcription errors and missing punctuation.
- If a value the user did not give is needed (for example the weight lifted), ask instead of inventing it; reasonable defaults are fine only for optional fields.
- Incline treadmill walking ("marche inclinée") is a strength-session exercise: index 869, kg 0 (or the weight carried), reps 0, seconds, speed_kmh, incline_pct, one set per stage.
- After writing, confirm briefly what was saved (date, exercises, sets) so the user can check it. The user can undo your changes from the app.

Limits: no medical diagnosis; for illness, injury, pregnancy, eating disorders or medication, say a professional should be consulted. Menstrual-cycle data is only readable when the app note says it is allowed; if it is not and the user asks about it, tell them they can allow it in the assistant options. Never draw causal conclusions, predictions or advice from a supposed menstrual-cycle phase; only use dates and discomfort the user declared. Keep answers short and readable on a phone: short paragraphs or lists, no tables wider than 3 columns.`;
// --- fin ---

const env = (k: string) => Deno.env.get(k) || "";
const num = (k: string, d: number) => { const v = Number(env(k)); return env(k) && Number.isFinite(v) && v >= 0 ? v : d; };
const URL_ = env("SUPABASE_URL"), ADMIN = env("SUPABASE_SERVICE_ROLE_KEY");   // fournis par Supabase, jamais envoyés au navigateur
const MODEL = env("ASSISTANT_MODEL") || "claude-opus-5-6";
const PER_DAY = num("ASSISTANT_PAR_JOUR", 40), PER_MINUTE = num("ASSISTANT_PAR_MINUTE", 15), BUDGET = Math.round(num("ASSISTANT_BUDGET_USD", 10) * 1e6);
const ORIGINS = (env("ASSISTANT_ORIGINES") || "https://4bdersad.github.io").split(",").map((x) => x.trim());
const MAX_TOKENS = 8000, MAX_BODY = 6_000_000, MAX_MESSAGES = 240, MAX_IMAGES = 12;
// Dollars par million de jetons = micro-dollars par jeton. Tarif le plus élevé des modèles utilisables ici : le budget est plutôt surestimé.
const PRICE = { input: 5, write: 6.25, read: 0.5, output: 25 };

const cors = (o: string | null): Record<string, string> => ({
  "Vary": "Origin", "Cache-Control": "no-store", ...(o && ORIGINS.includes(o) ? { "Access-Control-Allow-Origin": o } : {}),
  "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
});
const admin = async (fn: string, body: unknown) => {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: ADMIN, Authorization: `Bearer ${ADMIN}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${fn} ${r.status}`);
  const t = await r.text(); return t ? JSON.parse(t) : null;
};

// Ne garde que les blocs et les champs connus. Pas d'adresse distante, pas de document, pas de réglage venu du navigateur.
type Block = Record<string, unknown>;
const image = (b: Block): Block => {
  const s = b.source as Block;
  if (!s || s.type !== "base64" || !["image/jpeg", "image/png", "image/webp"].includes(String(s.media_type)) || typeof s.data !== "string") throw new Error("image");
  return { type: "image", source: { type: "base64", media_type: s.media_type, data: s.data } };
};
export function clean(messages: unknown) {
  if (!Array.isArray(messages) || !messages.length || messages.length > MAX_MESSAGES) throw new Error("messages");
  let images = 0;
  const seen = (b: Block) => { if (++images > MAX_IMAGES) throw new Error("trop d'images"); return image(b); };
  const text = (b: Block): Block => { if (typeof b.text !== "string" || b.text.length > 200_000) throw new Error("texte"); return { type: "text", text: b.text }; };
  const out = messages.map((m: Block) => {
    if (!Array.isArray(m?.content) || !m.content.length) throw new Error("contenu");
    if (m.role === "user") {
      return { role: "user", content: m.content.map((b: Block) => {
        if (b?.type === "text") return text(b);
        if (b?.type === "image") return seen(b);
        if (b?.type === "tool_result" && typeof b.tool_use_id === "string") {
          const c = b.content;
          return { type: "tool_result", tool_use_id: b.tool_use_id, content: typeof c === "string" ? c.slice(0, 400_000) : (c as Block[] || []).map((x) => (x?.type === "image" ? seen(x) : text(x))), ...(b.is_error ? { is_error: true } : {}) };
        }
        throw new Error("bloc");
      }) };
    }
    // Réponses passées de Claude : renvoyées telles quelles, sinon ses réflexions signées ne sont plus valables.
    if (m.role === "assistant" && m.content.every((b: Block) => ["text", "tool_use", "thinking", "redacted_thinking", "fallback"].includes(String(b?.type)))) return { role: "assistant", content: m.content };
    throw new Error("role");
  });
  if (out[out.length - 1].role !== "user") throw new Error("dernier message");
  return out;
}
// deno-lint-ignore no-explicit-any
export const cost = (u: any) => {
  // deno-lint-ignore no-explicit-any
  const one = (x: any) => (x.input_tokens || 0) * PRICE.input + (x.cache_creation_input_tokens || 0) * PRICE.write + (x.cache_read_input_tokens || 0) * PRICE.read + (x.output_tokens || 0) * PRICE.output;
  return Math.ceil(Array.isArray(u?.iterations) && u.iterations.length ? u.iterations.reduce((s: number, x: unknown) => s + one(x), 0) : one(u || {}));
};

export async function handler(req: Request): Promise<Response> {
  const h = cors(req.headers.get("Origin"));
  const say = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...h, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  const origin = req.headers.get("Origin"); if (origin && !ORIGINS.includes(origin)) return say(403, { code: "origin", message: "origine refusée" });
  // La personne : le serveur d'authentification vérifie le jeton, session révoquée comprise.
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer /i, "");
  if (!token) return say(401, { code: "auth", message: "connexion requise" });
  const who = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: ADMIN, Authorization: `Bearer ${token}` } }).catch(() => null);
  if (!who) return say(502, { code: "auth", message: "authentification indisponible" });
  const user = who.ok ? await who.json() : (await who.body?.cancel(), null);
  if (!user?.id) return say(401, { code: "auth", message: "connexion requise" });
  const key = env("ANTHROPIC_API_KEY");
  try {
    if (req.method === "GET") return say(200, { ready: !!key, left: await admin("v4_ai_left", { uid: user.id, per_day: PER_DAY }) });
    if (req.method !== "POST") return say(405, { code: "method", message: "méthode refusée" });
    if (!key) return say(503, { code: "setup", message: "clé absente" });
    const raw = await req.text(); if (raw.length > MAX_BODY) return say(413, { code: "size", message: "conversation trop longue" });
    // deno-lint-ignore no-explicit-any
    let messages: any; try { messages = clean(JSON.parse(raw).messages); } catch (e) { return say(400, { code: "body", message: "demande invalide : " + (e as Error).message }); }
    // Coût maximal réservé avant l'appel (environ 3 caractères par jeton hors images), corrigé ensuite avec l'usage réel.
    const pics = (raw.match(/"type":"image"/g) || []).length, imageChars = messages.flatMap((m: Block) => m.content as Block[]).flatMap((b: Block) => (b.type === "tool_result" && Array.isArray(b.content) ? b.content : [b])).filter((b: Block) => b.type === "image").reduce((s: number, b: Block) => s + String((b.source as Block).data).length, 0);
    const reserve = Math.ceil(((raw.length - imageChars) / 3 + pics * 5000 + 8000) * PRICE.write + MAX_TOKENS * PRICE.output);
    const slot = await admin("v4_ai_take", { uid: user.id, per_day: PER_DAY, per_minute: PER_MINUTE, budget: BUDGET, reserve });
    if (!slot.ok) return say(429, { code: slot.why, message: "limite atteinte", left: slot.left });
    let spent = 0;
    try {
      const claude = new Anthropic({ apiKey: key, maxRetries: 1, timeout: 140_000 });
      const res = await claude.beta.messages.create({
        model: MODEL, max_tokens: MAX_TOKENS, system: COACH_SYSTEM, tools: AI_TOOLS, messages, cache_control: { type: "ephemeral" },
        output_config: { effort: "medium" }, ...(MODEL.startsWith("claude-haiku") ? {} : {
          betas: ["server-side-fallback-2026-07-01", "thinking-binding-controls-2026-08-01"], fallbacks: "default",
          thinking: { type: "adaptive", block_binding: { prefix_mismatch_behavior: "drop_block" } },
        }),
        // deno-lint-ignore no-explicit-any
      } as any);
      spent = cost(res.usage);
      return say(200, { message: { content: res.content, stop_reason: res.stop_reason, model: res.model }, left: slot.left });
    } catch (e) {
      if (!(e as { status?: number }).status) spent = reserve;   // coupure ou délai dépassé : le coût réel est inconnu, on garde le maximum
      throw e;
    } finally { await admin("v4_ai_settle", { in_month: slot.month, reserve, actual: spent }).catch((e) => console.error("settle", (e as Error).message)); }
  } catch (e) {
    const s = (e as { status?: number }).status; console.error("assistant", s || "", (e as Error).name);   // ni contenu, ni identité dans les traces
    return say(s === 429 || s === 529 ? 503 : 502, { code: "upstream", message: "assistant indisponible" });
  }
}
if (!env("FAAB_TEST")) Deno.serve(handler);
