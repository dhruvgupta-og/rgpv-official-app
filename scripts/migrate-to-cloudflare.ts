/**
 * One-time copy of everything in Firestore + Firebase Storage into Cloudflare D1 + R2.
 *
 *   npm run migrate:cloudflare            copy files, then data
 *   npm run migrate:cloudflare -- --dry   count what would be copied, write nothing
 *
 * Needs, in .env:
 *   FIREBASE_ADMIN_CREDENTIALS_JSON (or FIREBASE_ADMIN_CREDENTIALS), FIREBASE_STORAGE_BUCKET   (source)
 *   DATA_API_URL, DATA_API_SECRET                                                             (destination Worker)
 *
 * Safe to re-run: documents are upserted by id, files are overwritten with the same key.
 * Links to Firebase Storage files inside documents (paper PDFs, event posters) are rewritten
 * to their new R2 address.
 */
import "dotenv/config";
import { getFirestore, getStorageBucket } from "../server/firebase";
import { DocDB } from "../server/docdb";
import { getSqlExecutor, dataBackend } from "../server/datastore";
import { useR2, uploadToR2 } from "../server/files";

const COLLECTIONS = [
  "branches",
  "subjects",
  "syllabusUnits",
  "papers",
  "videos",
  "pyqAnalytics",
  "events",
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

/** Converts Firestore Timestamps to ISO strings and rewrites Storage links. */
function convert(value: any, fileMap: Map<string, string>): any {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return rewriteLink(value, fileMap);
  if (value instanceof Date) return value.toISOString();
  if (typeof value?.toDate === "function") return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map((v) => convert(v, fileMap));
  if (typeof value === "object") {
    // GeoPoint / DocumentReference: keep something readable
    if (typeof value.latitude === "number" && typeof value.longitude === "number" && Object.keys(value).length === 2) {
      return { latitude: value.latitude, longitude: value.longitude };
    }
    if (typeof value.path === "string" && typeof value.id === "string" && value.firestore) return value.path;
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) out[k] = convert(v, fileMap);
    return out;
  }
  return value;
}

/** Finds a Firebase Storage object name inside a URL (signed, download or gs:// links). */
function storageObjectName(url: string): string | null {
  try {
    if (url.startsWith("gs://")) return url.replace(/^gs:\/\/[^/]+\//, "");
    const u = new URL(url);
    if (u.hostname === "firebasestorage.googleapis.com") {
      const m = u.pathname.match(/\/o\/(.+)$/);
      return m ? decodeURIComponent(m[1]) : null;
    }
    if (u.hostname === "storage.googleapis.com") {
      const parts = u.pathname.split("/").filter(Boolean); // [bucket, ...object]
      return parts.length > 1 ? decodeURIComponent(parts.slice(1).join("/")) : null;
    }
    if (u.hostname.endsWith(".storage.googleapis.com")) {
      return decodeURIComponent(u.pathname.replace(/^\//, ""));
    }
  } catch {}
  return null;
}

function rewriteLink(value: string, fileMap: Map<string, string>) {
  if (!fileMap.size || !/^(https?|gs):\/\//.test(value)) return value;
  const name = storageObjectName(value);
  return (name && fileMap.get(name)) || value;
}

async function copyFiles(): Promise<Map<string, string>> {
  const fileMap = new Map<string, string>();
  const bucket = getStorageBucket();
  const [files] = await bucket.getFiles();
  console.log(`Firebase Storage: ${files.length} files`);
  let done = 0;
  for (const file of files) {
    if (file.name.endsWith("/")) continue;
    if (dry) {
      fileMap.set(file.name, `(r2)/${file.name}`);
      continue;
    }
    const [buffer] = await file.download();
    const contentType = (file.metadata?.contentType as string) || "application/octet-stream";
    const url = await uploadToR2(file.name, buffer, contentType);
    fileMap.set(file.name, url);
    done++;
    if (done % 25 === 0) console.log(`  copied ${done}/${files.length}`);
  }
  console.log(`Files ${dry ? "found" : "copied"}: ${fileMap.size}`);
  return fileMap;
}

async function copyCollections(fileMap: Map<string, string>) {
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
      batch.set(target.collection(name).doc(doc.id), convert(doc.data(), fileMap));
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
  const fileMap = useR2() || dry ? await copyFiles() : new Map<string, string>();
  if (!useR2() && !dry) console.log("DATA_API_URL not set: skipping file copy, links stay on Firebase Storage.");
  await copyCollections(fileMap);
  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
