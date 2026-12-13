/**
 * rgpv-data Worker
 *
 *   POST /query           { batch: [{ sql, params }] }  -> { results: rows[][] }   (secret required)
 *   PUT  /files/<key>     raw file body, Content-Type     -> { key, url }          (secret required)
 *   GET  /files/<key>     public read of an uploaded file (PDFs, posters)
 *
 * The secret is sent as "Authorization: Bearer <DATA_API_SECRET>".
 */

interface Env {
  DB: D1Database;
  FILES: R2Bucket;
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

    if (url.pathname.startsWith("/files/")) {
      const key = decodeURIComponent(url.pathname.slice("/files/".length));
      if (!key || key.includes("..")) return json({ error: "bad key" }, 400);

      if (request.method === "PUT") {
        if (!authorized(request, env)) return json({ error: "unauthorized" }, 401);
        await env.FILES.put(key, request.body, {
          httpMetadata: { contentType: request.headers.get("content-type") || "application/octet-stream" },
        });
        return json({ key, url: `${url.origin}/files/${encodeURIComponent(key).replace(/%2F/g, "/")}` });
      }

      if (request.method === "GET" || request.method === "HEAD") {
        const object = await env.FILES.get(key);
        if (!object) return new Response("Not found", { status: 404 });
        const headers = new Headers();
        object.writeHttpMetadata(headers);
        headers.set("etag", object.httpEtag);
        headers.set("cache-control", "public, max-age=31536000, immutable");
        headers.set("access-control-allow-origin", "*");
        return new Response(request.method === "HEAD" ? null : object.body, { headers });
      }
    }

    return json({ error: "not found" }, 404);
  },
};
