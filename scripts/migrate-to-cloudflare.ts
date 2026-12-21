/**
 * One-time copy of every Firestore collection into Cloudflare D1.
 * Files (paper PDFs, posters) stay in Firebase Storage; their links are copied unchanged.
 *
 *   npm run migrate:cloudflare            copy all data
 *   npm run migrate:cloudflare -- --dry   count what would be copied, write nothing
 *
 * Needs, in .env:
 *   FIREBASE_ADMIN_CREDENTIALS_JSON (or FIREBASE_ADMIN_CREDENTIALS)   (source)
 *   DATA_API_URL, DATA_API_SECRET                                     (destination Worker)
 *
 * Safe to re-run: documents are upserted by id.
 */
import "dotenv/config";
import { getFirestore } from "../server/firebase";
import { DocDB } from "../server/docdb";
import { getSqlExecutor, dataBackend } from "../server/datastore";

const COLLECTIONS = [
  "branches",
  "subjects",
  "syllabusUnits",
  "papers",
  "videos",
  "pyqAnalytics",
  "pyqPaperExtracts",
  "events",
  "colleges",
  "midSemPapers",
  "eventRegistrations",
  "notifications",
  "pushTokens",
  "profiles",
  "users",
  "adminSessions",
  "auditLogs",
  "userSessions",
  "pageViews",
  "userInteractions",
  "contentViews",
];

const dry = process.argv.includes("--dry");

/** Converts Firestore Timestamps, GeoPoints and references to plain JSON. */
function convert(value: any): any {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return value;
  if (value instanceof Date) return value.toISOString();
  if (typeof value?.toDate === "function") return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map((v) => convert(v));
  if (typeof value === "object") {
    // GeoPoint / DocumentReference: keep something readable
    if (typeof value.latitude === "number" && typeof value.longitude === "number" && Object.keys(value).length === 2) {
      return { latitude: value.latitude, longitude: value.longitude };
    }
    if (typeof value.path === "string" && typeof value.id === "string" && value.firestore) return value.path;
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) out[k] = convert(v);
    return out;
  }
  return value;
}

async function copyCollections() {
  const firestore = getFirestore();
  const target = new DocDB(getSqlExecutor());
  const known = new Set(COLLECTIONS);
  const all = (await firestore.listCollections()).map((c) => c.id);
  const extra = all.filter((c) => !known.has(c));
  if (extra.length) console.log(`Also copying collections not used by the API: ${extra.join(", ")}`);

  for (const name of [...COLLECTIONS, ...extra]) {
    const snap = await firestore.collection(name).get();
    console.log(`${name}: ${snap.size} documents`);
    if (dry || snap.empty) continue;
    let batch = target.batch();
    let count = 0;
    for (const doc of snap.docs) {
      batch.set(target.collection(name).doc(doc.id), convert(doc.data()));
      count++;
      if (count % 100 === 0) {
        await batch.commit();
        batch = target.batch();
      }
    }
    await batch.commit();
  }
}

async function main() {
  const backend = dataBackend();
  if (backend !== "worker" && backend !== "d1-rest" && backend !== "sqlite") {
    throw new Error("Set DATA_API_URL and DATA_API_SECRET (the rgpv-data Worker) before migrating.");
  }
  console.log(`Destination: ${backend}${dry ? " (dry run)" : ""}`);
  await copyCollections();
  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
