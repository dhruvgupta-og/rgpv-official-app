/**
 * Imports a folder of RGPV PYQ PDFs (named like "RGPV CS-302 Discrete Structure Dec-2023.pdf")
 * into a branch. The PDFs are copied into a static folder laid out as
 * <branch>/sem<N>/<year>/<file>.pdf, which is deployed as the rgpv-pyq Worker (cloudflare/pyq) (PYQ_BASE_URL),
 * and a paper record pointing at that URL is added for each one.
 * Writes the record to Firestore and to Cloudflare D1 with the same id, so the site
 * shows it before and after the D1 switch.
 *
 *   npx tsx scripts/import-pyq-folder.ts <folder> <branchId>            dry run (writes nothing)
 *   npx tsx scripts/import-pyq-folder.ts <folder> <branchId> --stage    copy PDFs into pyq-site/
 *   cd cloudflare/pyq && npx wrangler deploy
 *   npx tsx scripts/import-pyq-folder.ts <folder> <branchId> --apply    add the paper records
 */
import "dotenv/config";
import fs from "fs";
import path from "path";
import { getFirestore } from "../server/firebase";
import { DocDB } from "../server/docdb";
import { getSqlExecutor } from "../server/datastore";

const [folder, branchId] = process.argv.slice(2);
const apply = process.argv.includes("--apply");
const stage = process.argv.includes("--stage");
const SITE_DIR = path.resolve(process.cwd(), "pyq-site");
const BASE_URL = (process.env.PYQ_BASE_URL || "https://rgpv-pyq.zappit-backend-edge.workers.dev").replace(/\/$/, "");
if (!folder || !branchId) throw new Error("usage: <folder> <branchId> [--apply]");

const MONTHS: Record<string, string> = {
  jan: "January", feb: "February", mar: "March", apr: "April", may: "May", june: "June", jun: "June",
  july: "July", jul: "July", aug: "August", sep: "September", oct: "October", nov: "November", dec: "December",
};

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.toLowerCase().endsWith(".pdf") ? [path.join(dir, e.name)] : [],
  );
}
const norm = (s: string) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

async function main() {
  const fsdb = getFirestore();
  const d1 = new DocDB(getSqlExecutor());
  const subjects = (await fsdb.collection("subjects").where("branchId", "==", branchId).get()).docs.map((d) => d.data());
  const papers = (await fsdb.collection("papers").get()).docs.map((d) => d.data());
  const byCode = new Map<string, any[]>();
  for (const s of subjects) {
    const k = norm(s.code);
    byCode.set(k, [...(byCode.get(k) || []), s]);
  }
  const existing = new Set(papers.map((p) => `${p.subjectId}|${p.year}|${String(p.month).toLowerCase()}`));

  const plan: any[] = [];
  const unmatched: string[] = [];
  for (const file of walk(folder)) {
    const name = path.basename(file, ".pdf");
    const m = name.match(/^RGPV\s+([A-Z]{2,3}-\d{3}[A-Z]?)\s+(.*)\s+([A-Za-z]+)-(\d{4})$/i);
    if (!m) { unmatched.push(`${path.relative(folder, file)}  (no exam month/year in name)`); continue; }
    const [, code, title, mon, year] = m;
    const month = MONTHS[mon.toLowerCase()];
    const cands = byCode.get(norm(code)) || [];
    if (!month || cands.length !== 1) {
      unmatched.push(`${path.relative(folder, file)}  (${cands.length ? cands.length + " subjects share code " + code : "no subject " + code})`);
      continue;
    }
    const s = cands[0];
    const key = `${s.id}|${year}|${month.toLowerCase()}`;
    plan.push({ file, code, title, subject: s, year, month, dup: existing.has(key) });
    existing.add(key);
  }
  plan.sort((a, b) => a.subject.semester - b.subject.semester || a.year.localeCompare(b.year) || a.code.localeCompare(b.code));
  for (const p of plan)
    console.log(`Sem ${p.subject.semester} | ${p.year} ${p.month.padEnd(9)} | ${p.code} -> ${p.subject.code} ${p.subject.name}${p.dup ? "  [already on site, skip]" : ""}`);
  console.log(`\nUNMATCHED (${unmatched.length}):\n  ` + unmatched.join("\n  "));
  const todo = plan.filter((p) => !p.dup);
  console.log(`\nmatched ${plan.length}, duplicates ${plan.length - todo.length}, to add ${todo.length}`);
  const sitePath = (p: any) =>
    `${branchId}/sem${p.subject.semester}/${p.year}/${path.basename(p.file).replace(/[^a-zA-Z0-9_.-]/g, "_")}`;
  if (stage) {
    for (const p of todo) {
      const dest = path.join(SITE_DIR, sitePath(p));
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(p.file, dest);
    }
    console.log(`staged ${todo.length} files in ${SITE_DIR}`);
  }
  if (!apply) return;

  let id = Date.now();
  let done = 0;
  for (const p of todo) {
    const url = `${BASE_URL}/${sitePath(p)}`;
    const check = await fetch(url, { method: "HEAD" });
    if (!check.ok) throw new Error(`not deployed yet: ${url} (${check.status})`);
    const paper = { id: ++id, subjectId: p.subject.id, year: p.year, month: p.month, examType: "Main", pdfPath: url, views: 0, createdAt: new Date().toISOString() };
    await fsdb.collection("papers").doc(String(paper.id)).set(paper);
    await d1.collection("papers").doc(String(paper.id)).set(paper);
    console.log(`added ${++done}/${todo.length}: ${path.basename(p.file)}`);
  }
}
main().then(() => process.exit(0), (e) => { console.error(e.message); process.exit(1); });
