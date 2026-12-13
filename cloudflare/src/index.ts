/**
 * rgpv-data Worker
 *
 *   POST /query           { batch: [{ sql, params }] }  -> { results: rows[][] }   (secret required)
 *
 * The secret is sent as "Authorization: Bearer <DATA_API_SECRET>".
 */

interface Env {
  DB: D1Database;
  DATA_API_SECRET: string;
}

type Statement = { sql: string; params?: unknown[] };

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function authorized(request: Request, env: Env) {
  const header = request.headers.get("authorization") || "";
  return !!env.DATA_API_SECRET && header === `Bearer ${env.DATA_API_SECRET}`;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/query" && request.method === "POST") {
      if (!authorized(request, env)) return json({ error: "unauthorized" }, 401);
      const body = (await request.json()) as { batch?: Statement[] };
      const batch = Array.isArray(body.batch) ? body.batch : [];
      if (!batch.length) return json({ results: [] });
      try {
        const prepared = batch.map((s) => env.DB.prepare(s.sql).bind(...(s.params || [])));
        const out = await env.DB.batch(prepared);
        return json({ results: out.map((r) => r.results || []) });
      } catch (e: any) {
        return json({ error: String(e?.message || e) }, 500);
      }
    }

    return json({ error: "not found" }, 404);
  },
};
