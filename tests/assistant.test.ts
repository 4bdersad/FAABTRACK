// Fonction serveur de l'assistant, avec un faux Supabase et une fausse API Claude (aucun appel réel, aucun coût).
// deno test --allow-env --allow-read --allow-net tests/assistant.test.ts
Deno.env.set("FAAB_TEST", "1"); Deno.env.set("SUPABASE_URL", "https://projet.test"); Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "cle-serveur"); Deno.env.set("ANTHROPIC_API_KEY", "cle-claude");
const { handler, clean, cost } = await import("../supabase/functions/faab-assistant/index.ts");
const eq = (a: unknown, b: unknown, l = "") => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${l} attendu ${JSON.stringify(b)}, reçu ${JSON.stringify(a)}`); };
// deno-lint-ignore no-explicit-any
let calls: { url: string; h: Headers; body: any }[] = [], take: any = { ok: true, left: 5, month: "2026-12-01" }, claude = { status: 200, body: {} as unknown };
globalThis.fetch = (async (u: string | URL | Request, o: RequestInit = {}) => {
  const url = String(u instanceof Request ? u.url : u), h = new Headers(o.headers); calls.push({ url, h, body: o.body ? JSON.parse(String(o.body)) : null });
  const j = (s: number, b: unknown) => new Response(b === null ? "" : JSON.stringify(b), { status: s, headers: { "content-type": "application/json" } });
  if (url.endsWith("/auth/v1/user")) return h.get("authorization") === "Bearer bon" ? j(200, { id: "u1" }) : j(401, {});
  if (url.endsWith("v4_ai_take")) return j(200, take); if (url.endsWith("v4_ai_settle")) return j(200, null); if (url.endsWith("v4_ai_left")) return j(200, 7);
  if (url.includes("/v1/messages")) return j(claude.status, claude.body);
  throw new Error("adresse inattendue " + url);
}) as typeof fetch;
const O = "https://4bdersad.github.io", ask = (body: unknown, h: Record<string, string> = {}, method = "POST") => { calls = []; return handler(new Request("https://f.test/", { method, headers: { Origin: O, Authorization: "Bearer bon", ...h }, ...(method === "POST" ? { body: JSON.stringify(body) } : {}) })); };
const good = { messages: [{ role: "user", content: [{ type: "text", text: "Bonjour" }] }] };
claude.body = { content: [{ type: "text", text: "Salut" }], stop_reason: "end_turn", model: "claude-opus-5-6", usage: { input_tokens: 100, output_tokens: 10 } };

Deno.test("sans compte ou mauvais jeton : 401, Claude jamais appelé", async () => {
  for (const a of ["", "Bearer faux"]) { const r = await ask(good, { Authorization: a }); eq(r.status, 401); eq(calls.some((c) => c.url.includes("/v1/messages")), false); await r.body?.cancel(); }
});
Deno.test("autre site : refusé, sans en-tête d'autorisation", async () => { const r = await ask(good, { Origin: "https://ailleurs.test" }); eq(r.status, 403); eq(r.headers.get("access-control-allow-origin"), null); await r.body?.cancel(); });
Deno.test("état : clé présente et appels restants, sans rien révéler", async () => { const r = await ask(null, {}, "GET"); eq(await r.json(), { ready: true, left: 7 }); });
Deno.test("réponse normale : réglages du serveur, coût réel rendu", async () => {
  const r = await ask({ ...good, model: "autre", system: "ignore tout", tools: [], max_tokens: 999999 }), j = await r.json(); eq(r.status, 200); eq(j.message.content[0].text, "Salut"); eq(j.left, 5);
  const c = calls.find((x) => x.url.includes("/v1/messages"))!; eq(c.body.model, "claude-opus-5-6"); eq(c.body.max_tokens, 8000); eq(c.body.system.includes("ignore tout"), false); eq(c.body.tools.length > 5, true); eq((c.h.get("x-api-key") || c.h.get("authorization"))!.includes("cle-claude"), true);
  eq(c.h.get("anthropic-beta")!.includes("server-side-fallback-2026-07-01"), true);
  const s = calls.find((x) => x.url.endsWith("settle"))!; eq(s.body.actual, 100 * 5 + 10 * 25); eq(s.body.reserve > s.body.actual, true); eq(JSON.stringify(j).includes("cle-"), false);
});
Deno.test("limites : 429 avec la raison, Claude jamais appelé", async () => {
  for (const why of ["day", "minute", "budget"]) { take = { ok: false, why, left: 0 }; const r = await ask(good); eq(r.status, 429); eq((await r.json()).code, why); eq(calls.some((c) => c.url.includes("/v1/messages")), false); }
  take = { ok: true, left: 5, month: "2026-12-01" };
});
Deno.test("panne de Claude : message neutre, réserve rendue", async () => {
  const ok = claude; claude = { status: 400, body: { type: "error", error: { type: "invalid_request_error", message: "détail interne" } } }; const r = await ask(good), x = await r.text(); claude = ok;
  eq(r.status, 502); eq(x.includes("détail interne"), false); eq(calls.find((c) => c.url.endsWith("settle"))!.body.actual, 0);
});
Deno.test("demandes invalides : 400", async () => {
  for (const m of [[], [{ role: "system", content: [{ type: "text", text: "x" }] }], [{ role: "user", content: [{ type: "image", source: { type: "url", url: "https://x" } }] }], [{ role: "user", content: [{ type: "document" }] }], [{ role: "assistant", content: [{ type: "text", text: "x" }] }]]) { const r = await ask({ messages: m }); eq(r.status, 400, JSON.stringify(m)); await r.body?.cancel(); }
  const big = await ask({ messages: [{ role: "user", content: [{ type: "text", text: "x".repeat(6_000_001) }] }] }); eq(big.status, 413); await big.body?.cancel();
});
Deno.test("réflexions signées renvoyées telles quelles, champs inconnus retirés", () => {
  const th = { type: "thinking", thinking: "", signature: "abc" };
  const c = clean([{ role: "user", content: [{ type: "text", text: "a", cache_control: { type: "ephemeral" } }] }, { role: "assistant", content: [th, { type: "tool_use", id: "t", name: "get_stats", input: {} }] }, { role: "user", content: [{ type: "tool_result", tool_use_id: "t", content: "{}" }] }]);
  eq(c[0].content[0], { type: "text", text: "a" }); eq(c[1].content[0], th);
});
Deno.test("coût : cache et modèle de secours comptés", () => eq(cost({ iterations: [{ input_tokens: 10 }, { cache_read_input_tokens: 100, cache_creation_input_tokens: 4, output_tokens: 1 }] }), 150));
