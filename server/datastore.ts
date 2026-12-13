/**
 * Picks where the API keeps its data.
 *
 *   DATA_API_URL + DATA_API_SECRET        -> Cloudflare D1 through the rgpv-data Worker (recommended)
 *   CF_ACCOUNT_ID + CF_D1_DATABASE_ID +
 *   CF_API_TOKEN                          -> Cloudflare D1 through Cloudflare's REST API
 *   SQLITE_PATH                           -> a local SQLite file (development and tests)
 *   none of the above                     -> Firestore (the old setup), so nothing breaks before the switch
 */
import fs from "fs";
import path from "path";
import { DocDB, FieldValue as DocFieldValue, type SqlExecutor } from "./docdb";
import { getFirestore as getRealFirestore, FieldValue as FirestoreFieldValue } from "./firebase";

export type DataBackend = "worker" | "d1-rest" | "sqlite" | "firestore";

export function dataBackend(): DataBackend {
  if (process.env.DATA_API_URL && process.env.DATA_API_SECRET) return "worker";
  if (process.env.CF_ACCOUNT_ID && process.env.CF_D1_DATABASE_ID && process.env.CF_API_TOKEN) return "d1-rest";
  if (process.env.SQLITE_PATH) return "sqlite";
  return "firestore";
}

function workerExecutor(): SqlExecutor {
  const base = process.env.DATA_API_URL!.replace(/\/$/, "");
  return async (statements) => {
    const res = await fetch(`${base}/query`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${process.env.DATA_API_SECRET}`,
      },
      body: JSON.stringify({ batch: statements }),
    });
    const body: any = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`D1 query failed (${res.status}): ${body.error || res.statusText}`);
    return body.results;
  };
}

function d1RestExecutor(): SqlExecutor {
  const url =
    `https://api.cloudflare.com/client/v4/accounts/${process.env.CF_ACCOUNT_ID}` +
    `/d1/database/${process.env.CF_D1_DATABASE_ID}/query`;
  return async (statements) => {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${process.env.CF_API_TOKEN}`,
      },
      body: JSON.stringify({ batch: statements }),
    });
    const body: any = await res.json().catch(() => ({}));
    if (!res.ok || body.success === false) {
      const message = body.errors?.map((e: any) => e.message).join("; ") || res.statusText;
      throw new Error(`D1 query failed (${res.status}): ${message}`);
    }
    return (body.result || []).map((r: any) => r.results || []);
  };
}

function sqliteExecutor(): SqlExecutor {
  // node:sqlite ships with Node 22+. Loaded lazily so production bundles never need it.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { DatabaseSync } = require("node:sqlite");
  const file = path.resolve(process.cwd(), process.env.SQLITE_PATH!);
  const db = new DatabaseSync(file);
  db.exec(fs.readFileSync(path.resolve(process.cwd(), "cloudflare", "schema.sql"), "utf-8"));
  return async (statements) => {
    db.exec("BEGIN");
    try {
      const out = statements.map((s) => {
        const stmt = db.prepare(s.sql);
        return /^\s*select/i.test(s.sql) ? stmt.all(...s.params) : (stmt.run(...s.params), []);
      });
      db.exec("COMMIT");
      return out;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  };
}

let cached: any = null;

/** Returns a Firestore-compatible database for the configured backend. */
export function getDatabase(): DocDB {
  if (cached) return cached;
  const backend = dataBackend();
  if (backend === "firestore") {
    cached = getRealFirestore();
  } else {
    const exec = backend === "worker" ? workerExecutor() : backend === "d1-rest" ? d1RestExecutor() : sqliteExecutor();
    cached = new DocDB(exec);
  }
  console.log(`Data backend: ${backend}`);
  return cached;
}

/** FieldValue that matches the configured backend. */
export const FieldValue: any = new Proxy(
  {},
  {
    get(_t, prop) {
      const source: any = dataBackend() === "firestore" ? FirestoreFieldValue : DocFieldValue;
      return source[prop];
    },
  },
);

/** Same executor, for scripts that need to talk to D1 directly (e.g. the migration). */
export function getSqlExecutor(): SqlExecutor {
  const backend = dataBackend();
  if (backend === "worker") return workerExecutor();
  if (backend === "d1-rest") return d1RestExecutor();
  if (backend === "sqlite") return sqliteExecutor();
  throw new Error("No Cloudflare D1 (or SQLite) settings found");
}
