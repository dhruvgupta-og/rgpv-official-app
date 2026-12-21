import { branchPath, subjectPath, importantQuestionsPath, predictedPaperPath } from "@shared/web-links";
import type { Express, Request, Response } from "express";
import { createServer, type Server } from "node:http";
import multer from "multer";
import path from "path";
import fs from "fs";
import { storage } from "./storage";
import { getAdminSession, createAdminSession, clearAdminSession, ensureBootstrapAdmin } from "./auth";
import { getStorageBucket, verifyFirebaseIdToken } from "./firebase";
import { getOfficialSyllabusUnits } from "./official-syllabus";

const uploadsDir = path.resolve(process.cwd(), "uploads");
// Serverless hosts (Vercel) have a read-only filesystem; uploads go to Firebase Storage anyway.
try {
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
} catch {}

const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === "application/pdf") {
      cb(null, true);
    } else {
      cb(new Error("Only PDF files are allowed"));
    }
  },
  limits: { fileSize: 20 * 1024 * 1024 },
});

async function uploadPdfToFirebase(file: Express.Multer.File) {
  const safeName = file.originalname.replace(/[^a-zA-Z0-9_.-]/g, "_");
  const fileName = `papers/${Date.now()}-${safeName}`;
  const bucket = getStorageBucket();
  const fileRef = bucket.file(fileName);
  await fileRef.save(file.buffer, {
    contentType: file.mimetype,
    resumable: false,
  });
  const [url] = await fileRef.getSignedUrl({
    action: "read",
    expires: "2036-01-01",
  });
  return url;
}

const imageUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only images are allowed"));
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
});

async function uploadImageToFirebase(file: Express.Multer.File) {
  const safeName = file.originalname.replace(/[^a-zA-Z0-9_.-]/g, "_");
  const fileName = `posters/${Date.now()}-${safeName}`;
  const { getStorage } = require("firebase-admin/storage");
  
  const project = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || "rgpv-01";
  const bucketNames = [
    process.env.FIREBASE_STORAGE_BUCKET,
    `${project}.firebasestorage.app`,
    `${project}.appspot.com`,
  ].filter(Boolean) as string[];

  let lastErr: any;
  for (const name of [...new Set(bucketNames)]) {
    try {
      console.log(`Attempting upload to bucket: ${name}`);
      const bucket = getStorage().bucket(name);
      await bucket.file(fileName).save(file.buffer, {
        contentType: file.mimetype,
        resumable: false,
      });
      const [url] = await bucket.file(fileName).getSignedUrl({
        action: "read",
        expires: "2036-01-01",
      });
      return url;
    } catch (e: any) {
      lastErr = e;
      if (e.message?.includes("bucket does not exist")) continue;
      throw e;
    }
  }
  throw lastErr;
}

function normalizePdfLink(raw?: string) {
  if (!raw) return raw;
  const url = raw.trim();
  if (!url) return url;
  if (!url.includes("drive.google.com")) return url;

  const fileIdMatch = url.match(/\/file\/d\/([^/]+)/);
  if (fileIdMatch?.[1]) {
    return `https://drive.google.com/uc?export=download&id=${fileIdMatch[1]}`;
  }
  const idMatch = url.match(/[?&]id=([^&]+)/);
  if (idMatch?.[1]) {
    return `https://drive.google.com/uc?export=download&id=${idMatch[1]}`;
  }
  return url;
}

function parseTopics(raw?: string) {
  if (!raw) return [];
  return raw
    .split(/\r?\n|\||;/)
    .map((t) => t.trim())
    .filter(Boolean);
}

function csvEscape(value: unknown) {
  const text = String(value ?? "");
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function htmlEscape(value: unknown) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatProfileTime(profile: Record<string, any>) {
  return profile.updatedAt || profile.createdAt || "";
}

function formatProfileDateTime(value: unknown) {
  if (!value) return "";
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) {
    return String(value);
  }
  return date.toLocaleString("en-IN");
}

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buffer: Buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createZip(entries: Array<{ name: string; content: string }>) {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuffer = Buffer.from(entry.name, "utf8");
    const contentBuffer = Buffer.from(entry.content, "utf8");
    const entryCrc = crc32(contentBuffer);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(entryCrc, 14);
    localHeader.writeUInt32LE(contentBuffer.length, 18);
    localHeader.writeUInt32LE(contentBuffer.length, 22);
    localHeader.writeUInt16LE(nameBuffer.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuffer, contentBuffer);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(entryCrc, 16);
    centralHeader.writeUInt32LE(contentBuffer.length, 20);
    centralHeader.writeUInt32LE(contentBuffer.length, 24);
    centralHeader.writeUInt16LE(nameBuffer.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuffer);
    offset += localHeader.length + nameBuffer.length + contentBuffer.length;
  }

  const centralDirectory = Buffer.concat(centralParts);
  const localDirectory = Buffer.concat(localParts);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(0, 4);
  endRecord.writeUInt16LE(0, 6);
  endRecord.writeUInt16LE(entries.length, 8);
  endRecord.writeUInt16LE(entries.length, 10);
  endRecord.writeUInt32LE(centralDirectory.length, 12);
  endRecord.writeUInt32LE(localDirectory.length, 16);
  endRecord.writeUInt16LE(0, 20);

  return Buffer.concat([localDirectory, centralDirectory, endRecord]);
}

function excelColumnName(index: number) {
  let value = "";
  let current = index;
  while (current > 0) {
    const remainder = (current - 1) % 26;
    value = String.fromCharCode(65 + remainder) + value;
    current = Math.floor((current - 1) / 26);
  }
  return value;
}

function createProfilesWorkbook(header: string[], rows: string[][]) {
  const allRows = [header, ...rows];
  const sheetRows = allRows
    .map((row, rowIndex) => {
      const cells = row
        .map((cell, cellIndex) => {
          const ref = `${excelColumnName(cellIndex + 1)}${rowIndex + 1}`;
          return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${htmlEscape(cell)}</t></is></c>`;
        })
        .join("");
      return `<row r="${rowIndex + 1}">${cells}</row>`;
    })
    .join("");

  const sheetXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetData>${sheetRows}</sheetData>` +
    `</worksheet>`;

  const workbookXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheets><sheet name="Profiles" sheetId="1" r:id="rId1"/></sheets>` +
    `</workbook>`;

  const workbookRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
    `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    `</Relationships>`;

  const rootRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
    `</Relationships>`;

  const stylesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>` +
    `<fills count="1"><fill><patternFill patternType="none"/></fill></fills>` +
    `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs>` +
    `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
    `</styleSheet>`;

  const contentTypesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
    `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
    `</Types>`;

  return createZip([
    { name: "[Content_Types].xml", content: contentTypesXml },
    { name: "_rels/.rels", content: rootRelsXml },
    { name: "xl/workbook.xml", content: workbookXml },
    { name: "xl/_rels/workbook.xml.rels", content: workbookRelsXml },
    { name: "xl/styles.xml", content: stylesXml },
    { name: "xl/worksheets/sheet1.xml", content: sheetXml },
  ]);
}

// Multi-sheet workbook: sheets = [{ name, header, rows }]
function createMultiSheetWorkbook(sheets: { name: string; header: string[]; rows: string[][] }[]) {
  const safeSheetName = (name: string, idx: number) =>
    (name || `Sheet${idx + 1}`).replace(/[\\/*?:[\]]/g, "").slice(0, 31);

  const filesArr: { name: string; content: string }[] = [];

  // Build each sheet XML
  const sheetEntries = sheets.map((sheet, idx) => {
    const allRows = [sheet.header, ...sheet.rows];
    const sheetRows = allRows.map((row, rowIdx) => {
      const cells = row.map((cell, cellIdx) => {
        const ref = `${excelColumnName(cellIdx + 1)}${rowIdx + 1}`;
        return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${htmlEscape(String(cell ?? ""))}</t></is></c>`;
      }).join("");
      return `<row r="${rowIdx + 1}">${cells}</row>`;
    }).join("");
    const sheetXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      `<sheetData>${sheetRows}</sheetData></worksheet>`;
    filesArr.push({ name: `xl/worksheets/sheet${idx + 1}.xml`, content: sheetXml });
    return { safeName: safeSheetName(sheet.name, idx), id: idx + 1 };
  });

  // workbook.xml — lists all sheets
  const sheetsXml = sheetEntries.map(s => `<sheet name="${htmlEscape(s.safeName)}" sheetId="${s.id}" r:id="rId${s.id}"/>`).join("");
  const workbookXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheets>${sheetsXml}</sheets></workbook>`;

  // workbook.xml.rels — references each sheet + styles
  const relEntries = sheetEntries.map(s =>
    `<Relationship Id="rId${s.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${s.id}.xml"/>`
  ).join("") +
    `<Relationship Id="rId${sheetEntries.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`;
  const workbookRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${relEntries}</Relationships>`;

  const rootRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
    `</Relationships>`;

  const stylesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>` +
    `<fills count="1"><fill><patternFill patternType="none"/></fill></fills>` +
    `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs>` +
    `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
    `</styleSheet>`;

  const sheetOverrides = sheetEntries.map(s =>
    `<Override PartName="/xl/worksheets/sheet${s.id}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
  ).join("");
  const contentTypesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    `${sheetOverrides}` +
    `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
    `</Types>`;

  return createZip([
    { name: "[Content_Types].xml", content: contentTypesXml },
    { name: "_rels/.rels", content: rootRelsXml },
    { name: "xl/workbook.xml", content: workbookXml },
    { name: "xl/_rels/workbook.xml.rels", content: workbookRelsXml },
    { name: "xl/styles.xml", content: stylesXml },
    ...filesArr,
  ]);
}


function normalizeBranchId(raw?: string) {
  return (raw || "").trim().toLowerCase();
}

const PYQ_ANALYZER_MODEL = process.env.OPENAI_PYQ_MODEL || "gpt-4o-mini";
// Google Gemini (free key from aistudio.google.com) is used first when GEMINI_API_KEY is set;
// OpenAI is the fallback when OPENAI_API_KEY is set.
const GEMINI_PYQ_MODELS = Array.from(
  new Set([process.env.GEMINI_PYQ_MODEL || "gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"]),
);
// Vercel stops the function at 60 s; answer with a clear reason before that.
const ANALYZER_TIME_BUDGET_MS = Number(process.env.PYQ_ANALYZER_BUDGET_MS || 52000);

function hasAnalyzerKey() {
  return !!(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY);
}
// Bump when the analyzer output shape changes, so cached analyses are rebuilt.
const PYQ_ANALYZER_VERSION = 2;
// How many PYQ PDFs to send in one analysis, and their combined size limit
// (OpenAI accepts up to ~32 MB of files per request).
const PYQ_MAX_PAPERS = Math.max(1, Number(process.env.PYQ_MAX_PAPERS || 20));
const PYQ_MAX_TOTAL_BYTES = 28 * 1024 * 1024;
const analyticsGenerationLocks = new Map<string, Promise<any>>();

type AnalyticsGenerationResult = {
  analytics: any | null;
  progress?: { done: number; total: number };
  status:
    | "ready"
    | "missing_api_key"
    | "subject_not_found"
    | "missing_syllabus"
    | "missing_papers"
    | "pdf_fetch_failed"
    | "generation_failed"
    | "not_generated"
    | "in_progress";
  reason?: string;
};

function getRequestBaseUrl(req: Request) {
  const protocol = req.header("x-forwarded-proto") || req.protocol || "http";
  const host = req.header("x-forwarded-host") || req.get("host");
  return `${protocol}://${host}`;
}

function resolvePaperUrl(req: Request, pdfPath?: string | null) {
  if (!pdfPath) return "";
  if (/^https?:\/\//i.test(pdfPath)) {
    return pdfPath;
  }
  return new URL(pdfPath.replace(/^\//, ""), getRequestBaseUrl(req) + "/").toString();
}

// Syllabus saved by an admin wins; otherwise fall back to the official RGPV syllabus for the subject code.
async function getSubjectSyllabus(subject: any) {
  const saved = await storage.getSyllabusUnits(subject.id);
  return saved.length ? saved : getOfficialSyllabusUnits(subject);
}

function buildSyllabusText(units: any[]) {
  return units
    .sort((a, b) => Number(a.unitNumber || 0) - Number(b.unitNumber || 0))
    .map((unit) => {
      const topics = Array.isArray(unit.topics) ? unit.topics.map((topic: string) => `- ${topic}`).join("\n") : "";
      return `Unit ${unit.unitNumber}: ${unit.title}\n${topics}`.trim();
    })
    .join("\n\n");
}

async function fetchPdfInput(req: Request, pdfPath: string, fallbackName: string) {
  const url = resolvePaperUrl(req, pdfPath);
  if (!url) return null;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch PDF: ${response.status}`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  return {
    filename: fallbackName,
    size: buffer.length,
    file_data: `data:application/pdf;base64,${buffer.toString("base64")}`,
  };
}

function paperSortKey(paper: any) {
  const year = Number(String(paper.year || "").match(/\d{4}/)?.[0] || 0);
  const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const monthIndex = months.indexOf(String(paper.month || "").trim().slice(0, 3).toLowerCase());
  return year * 100 + (monthIndex >= 0 ? monthIndex + 1 : 0);
}

// Identifies the set of PYQs an analysis was built from, so a new or removed
// paper triggers a fresh analysis.
function buildPaperSignature(papers: any[]) {
  return papers
    .filter((paper) => !!paper.pdfPath)
    .map((paper) => `${paper.id ?? ""}:${paper.pdfPath}`)
    .sort()
    .join("|");
}

function paperLabel(paper: any) {
  return [paper.month, paper.year, paper.examType && paper.examType !== "Main" ? `(${paper.examType})` : ""]
    .filter(Boolean)
    .join(" ")
    .trim();
}

type AnalyzerPdf = { filename: string; file_data: string; label: string };
type AnalyzerCall = { system: string; userText: string; pdfs: AnalyzerPdf[]; schema: any; deadline: number };
type AnalyzerResult = { parsed: any; provider: string; model: string };

// Gemini's responseSchema is an OpenAPI subset: it does not accept additionalProperties.
function toGeminiSchema(schema: any): any {
  if (Array.isArray(schema)) return schema.map(toGeminiSchema);
  if (!schema || typeof schema !== "object") return schema;
  const out: any = {};
  for (const [key, value] of Object.entries(schema)) {
    if (key === "additionalProperties") continue;
    out[key] = toGeminiSchema(value);
  }
  return out;
}

async function postGemini(model: string, body: any, deadline: number) {
  const remaining = deadline - Date.now();
  if (remaining < 3000) return null;
  try {
    return await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": String(process.env.GEMINI_API_KEY) },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(remaining),
      },
    );
  } catch (error: any) {
    if (error?.name === "TimeoutError" || error?.name === "AbortError") return null;
    throw error;
  }
}

async function callGemini({ system, userText, pdfs, schema, deadline }: AnalyzerCall): Promise<AnalyzerResult> {
  const baseBody = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [
      {
        role: "user",
        parts: [
          ...pdfs.map((pdf) => ({
            inline_data: { mime_type: "application/pdf", data: pdf.file_data.replace(/^data:[^,]*,/, "") },
          })),
          { text: userText },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: "application/json",
      responseSchema: toGeminiSchema(schema),
    },
  };
  // Low thinking keeps the answer inside Vercel's time limit.
  const withLowThinking = {
    ...baseBody,
    generationConfig: { ...baseBody.generationConfig, thinkingConfig: { thinkingLevel: "low" } },
  };

  const errors: string[] = [];
  let timedOut = false;
  for (const model of GEMINI_PYQ_MODELS) {
    let response = await postGemini(model, withLowThinking, deadline);
    // A model that rejects the thinking setting gets the request without it.
    if (response && response.status === 400) {
      response = await postGemini(model, baseBody, deadline);
    }
    // 503 = model overloaded right now: one quick retry before moving on.
    if (response && response.status === 503) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      response = await postGemini(model, withLowThinking, deadline);
    }
    if (!response) {
      timedOut = true;
      break;
    }

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      errors.push(`${model}: ${response.status}`);
      console.error(`Gemini analyzer error (${model}): ${response.status} ${detail.slice(0, 300)}`);
      // A bad key won't work on any model; anything else (404 model not offered, 429 free-tier
      // limit, 5xx overloaded, 400 unsupported option) may work on the next one.
      if (response.status === 401 || response.status === 403) break;
      continue;
    }

    const payload = await response.json();
    const text = (payload?.candidates?.[0]?.content?.parts || [])
      .filter((part: any) => !part?.thought)
      .map((part: any) => (typeof part?.text === "string" ? part.text : ""))
      .join("");
    if (text) return { parsed: JSON.parse(text), provider: "gemini", model };
    errors.push(`${model}: empty response (${payload?.candidates?.[0]?.finishReason || "unknown"})`);
  }
  if (timedOut) {
    throw new Error("The AI took too long to read all the papers. Please try again in a minute.");
  }
  const busy = errors.length > 0 && errors.every((e) => / (429|500|503)$/.test(e));
  throw new Error(
    busy
      ? "Google's free AI is busy or its limit is used up right now. Please try again in a few minutes."
      : `Gemini error: ${errors.join(", ")}`,
  );
}

async function callOpenAI({ system, userText, pdfs, schema, deadline }: AnalyzerCall): Promise<AnalyzerResult> {
  const openAiResponse = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    signal: AbortSignal.timeout(Math.max(1000, deadline - Date.now())),
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: PYQ_ANALYZER_MODEL,
      input: [
        { role: "system", content: [{ type: "input_text", text: system }] },
        {
          role: "user",
          content: [
            { type: "input_text", text: userText },
            ...pdfs.map((pdf) => ({ type: "input_file", filename: pdf.filename, file_data: pdf.file_data })),
          ],
        },
      ],
      text: { format: { type: "json_schema", name: "pyq_subject_analysis", strict: true, schema } },
    }),
  });

  if (!openAiResponse.ok) {
    throw new Error(`OpenAI error: ${openAiResponse.status}`);
  }

  const payload = await openAiResponse.json();
  const outputText =
    payload.output_text ||
    (Array.isArray(payload.output)
      ? payload.output
          .flatMap((item: any) => (Array.isArray(item?.content) ? item.content : []))
          .map((part: any) => (typeof part?.text === "string" ? part.text : ""))
          .join("")
      : "");
  return { parsed: JSON.parse(outputText || "{}"), provider: "openai", model: PYQ_ANALYZER_MODEL };
}

// Gemini first (free), then OpenAI if its key is set.
async function runAnalyzerModel(call: AnalyzerCall): Promise<AnalyzerResult> {
  const errors: string[] = [];
  if (process.env.GEMINI_API_KEY) {
    try {
      return await callGemini(call);
    } catch (error: any) {
      errors.push(error?.message || "Gemini failed");
    }
  }
  if (process.env.OPENAI_API_KEY && call.deadline - Date.now() > 10000) {
    try {
      return await callOpenAI(call);
    } catch (error: any) {
      errors.push(error?.message || "OpenAI failed");
    }
  }
  throw new Error(errors.join(" ") || "No AI key is configured on the server.");
}

// Papers read at the same time (Gemini's free tier allows only a few requests a minute),
// and the time a request must have left to start reading a paper / to build the summary.
const PYQ_PAPER_CONCURRENCY = Math.max(1, Number(process.env.PYQ_PAPER_CONCURRENCY || 3));
const PYQ_PAPER_MIN_MS = 15000;
const PYQ_SUMMARY_MIN_MS = 25000;

class PdfUnavailableError extends Error {}

const PAPER_EXTRACT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          number: { type: "string" },
          unit: { type: "string" },
          topic: { type: "string" },
          text: { type: "string" },
        },
        required: ["number", "unit", "topic", "text"],
      },
    },
  },
  required: ["questions"],
};

async function extractPaperQuestions(
  req: Request,
  subject: any,
  paper: any,
  label: string,
  syllabusText: string,
  deadline: number,
) {
  let pdf: Awaited<ReturnType<typeof fetchPdfInput>>;
  try {
    pdf = await fetchPdfInput(req, paper.pdfPath, `${subject.code || "paper"}-${label}.pdf`.replace(/\s+/g, "-"));
  } catch (error: any) {
    throw new PdfUnavailableError(error?.message || "PDF could not be downloaded");
  }
  if (!pdf || pdf.size > PYQ_MAX_TOTAL_BYTES) throw new PdfUnavailableError("PDF missing or too large");

  const result = await runAnalyzerModel({
    system:
      "You read one scanned RGPV question paper. List every question and sub-question (e.g. 1a, 1b, 2a). " +
      "For each give: number; unit (\"Unit N\" using the syllabus, or the question number when the syllabus does not settle it, since RGPV papers usually have one question per unit); " +
      "topic (a short syllabus topic name); text (the question, shortened to at most 25 words, formulas in plain text). " +
      "Ignore instructions, marks and headers. Do not invent questions.",
    userText: `Subject: ${subject.code} - ${subject.name}\nPaper: ${label}\n\nSyllabus:\n${syllabusText}`,
    pdfs: [{ ...pdf, label }],
    schema: PAPER_EXTRACT_SCHEMA,
    deadline,
  });
  const questions = (Array.isArray(result.parsed?.questions) ? result.parsed.questions : [])
    .map((q: any) => ({
      number: String(q.number || "").trim(),
      unit: String(q.unit || "").trim(),
      topic: String(q.topic || "").trim(),
      text: String(q.text || "").trim(),
    }))
    .filter((q: any) => q.text);
  return { pdfPath: paper.pdfPath, label, questions, model: result.model };
}

async function generateAnalyticsWithAI(req: Request, subjectId: string) {
  const deadline = Date.now() + ANALYZER_TIME_BUDGET_MS;
  if (!hasAnalyzerKey()) {
    return {
      analytics: null,
      status: "missing_api_key",
      reason: "GEMINI_API_KEY is not configured on the server.",
    } satisfies AnalyticsGenerationResult;
  }

  const subject = await storage.getSubject(subjectId);
  if (!subject) {
    return {
      analytics: null,
      status: "subject_not_found",
      reason: "Subject not found.",
    } satisfies AnalyticsGenerationResult;
  }

  const syllabus = await getSubjectSyllabus(subject);
  const papers = await storage.getPapers(subjectId);
  // Every uploaded PYQ for the subject, newest first (capped to what fits in one request).
  const pdfPapers = papers
    .filter((paper: any) => !!paper.pdfPath)
    .sort((a: any, b: any) => paperSortKey(b) - paperSortKey(a))
    .slice(0, PYQ_MAX_PAPERS);

  if (!pdfPapers.length) {
    return {
      analytics: null,
      status: "missing_papers",
      reason: "At least one uploaded PYQ PDF is required before analyzer can be generated.",
    } satisfies AnalyticsGenerationResult;
  }

  // Without a syllabus the model works out units and topics from the papers alone
  // (RGPV papers usually have one question per unit).
  const syllabusText = syllabus.length
    ? buildSyllabusText(syllabus as any[])
    : "Not available. Infer the units from the papers: RGPV papers usually have one question per unit (Q1 = Unit 1 ... Q5 = Unit 5). Name each unit as \"Unit N: <main theme>\".";
  // Stage 1: read each paper on its own (one short AI call per paper, a few at a time) and
  // save its questions. Reading many scanned PDFs in one call took longer than Vercel allows,
  // so whatever is not done in this request is picked up by the next one.
  const extracts = new Map<string, any>();
  const failedAttempts = new Map<string, number>();
  await Promise.all(
    pdfPapers.map(async (paper: any) => {
      const saved = await storage.getPaperExtract(subjectId, String(paper.id));
      if (!saved || saved.pdfPath !== paper.pdfPath) return;
      if (saved.skipped || Array.isArray(saved.questions)) extracts.set(String(paper.id), saved);
      else failedAttempts.set(String(paper.id), Number(saved.failedAttempts || 0));
    }),
  );
  const pending = pdfPapers.filter((paper: any) => !extracts.has(String(paper.id)));
  const doneBefore = pdfPapers.length - pending.length;
  const extractErrors: string[] = [];
  const queue = [...pending];
  const worker = async () => {
    while (queue.length && deadline - Date.now() > PYQ_PAPER_MIN_MS) {
      const paper: any = queue.shift();
      const label = paperLabel(paper) || "Paper";
      try {
        const extract = await extractPaperQuestions(req, subject, paper, label, syllabusText, deadline);
        await storage.savePaperExtract(subjectId, String(paper.id), extract);
        extracts.set(String(paper.id), extract);
      } catch (error: any) {
        if (error instanceof PdfUnavailableError) {
          // A broken link is skipped for good instead of blocking every later request.
          const skipped = { pdfPath: paper.pdfPath, label, questions: [], skipped: true };
          await storage.savePaperExtract(subjectId, String(paper.id), skipped);
          extracts.set(String(paper.id), skipped);
        } else {
          extractErrors.push(error?.message || "AI error");
          // A paper the AI fails on three times is left out so it can't block the analysis.
          // Busy / rate-limited / out-of-time errors say nothing about the paper, so they don't count.
          const transient = /busy|too long|limit/i.test(String(error?.message || ""));
          const attempts = (failedAttempts.get(String(paper.id)) || 0) + (transient ? 0 : 1);
          const record =
            attempts >= 3
              ? { pdfPath: paper.pdfPath, label, questions: [], skipped: true, failedAttempts: attempts }
              : { pdfPath: paper.pdfPath, label, failedAttempts: attempts };
          await storage.savePaperExtract(subjectId, String(paper.id), record).catch(() => {});
          if (record.skipped) extracts.set(String(paper.id), record);
        }
      }
    }
  };
  await Promise.all(Array.from({ length: PYQ_PAPER_CONCURRENCY }, worker));

  const done = pdfPapers.filter((paper: any) => extracts.has(String(paper.id))).length;
  const progress = { done, total: pdfPapers.length };
  if (done < pdfPapers.length) {
    // Keep going on the next request while papers are being read; stop with the AI's error
    // only when this request read nothing at all because every attempt failed.
    if (done > doneBefore || !extractErrors.length) {
      return {
        analytics: null,
        status: "in_progress",
        progress,
        reason: `Reading question papers: ${done} of ${pdfPapers.length} done.`,
      } satisfies AnalyticsGenerationResult;
    }
    return {
      analytics: null,
      status: "generation_failed",
      progress,
      reason: extractErrors[0],
    } satisfies AnalyticsGenerationResult;
  }
  // Stage 2 needs one more AI call; if this request is nearly out of time, the next one does it.
  if (deadline - Date.now() < PYQ_SUMMARY_MIN_MS) {
    return {
      analytics: null,
      status: "in_progress",
      progress,
      reason: "All papers read. Building the topic list…",
    } satisfies AnalyticsGenerationResult;
  }

  const readPapers = pdfPapers
    .map((paper: any) => extracts.get(String(paper.id)))
    .filter((extract: any) => extract && !extract.skipped && Array.isArray(extract.questions) && extract.questions.length);
  if (!readPapers.length) {
    return {
      analytics: null,
      status: "pdf_fetch_failed",
      reason: "None of the uploaded PDFs could be read.",
    } satisfies AnalyticsGenerationResult;
  }
  const questionsText = readPapers
    .map(
      (extract: any) =>
        `### Paper: ${extract.label}\n` +
        extract.questions
          .map((q: any) => `${q.number || "-"} [${q.unit || "?"}] ${q.topic ? `(${q.topic}) ` : ""}${q.text}`)
          .join("\n"),
    )
    .join("\n\n");

  const schema = {
    type: "object",
    additionalProperties: false,
    properties: {
      summary: { type: "string" },
      importantTopics: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            topic: { type: "string" },
            unit: { type: "string" },
            timesAsked: { type: "number" },
            years: { type: "array", items: { type: "string" } },
            priority: { type: "string", enum: ["high", "medium", "low"] },
            sampleQuestion: { type: "string" },
          },
          required: ["topic", "unit", "timesAsked", "years", "priority", "sampleQuestion"],
        },
      },
      units: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            unit: { type: "string" },
            percentage: { type: "number" },
            topics: { type: "array", items: { type: "string" } },
            repeated: { type: "array", items: { type: "string" } },
            trend: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                properties: {
                  year: { type: "string" },
                  count: { type: "number" },
                },
                required: ["year", "count"],
              },
            },
          },
          required: ["unit", "percentage", "topics", "repeated", "trend"],
        },
      },
    },
    required: ["summary", "importantTopics", "units"],
  };

  const system =
    "You analyze RGPV previous year question papers (PYQs) for one subject. The questions of every paper are given below as text, grouped by paper. " +
    "Map each question to a syllabus unit, estimate unit weightage percentages, list repeated questions and produce a year-wise trend per unit. " +
    "Then build importantTopics: the topics students must prepare, ranked by how many papers asked about them (timesAsked = number of papers containing a question on that topic; years = the paper labels it appeared in). " +
    "Return 10 to 25 topics, most asked first. priority is high when the topic was asked in at least half of the papers, medium when asked in two or more papers, low otherwise. " +
    "sampleQuestion is one short question as it was asked. Use syllabus topic names where possible. " +
    "Return only grounded results from the provided inputs. If something is unclear, stay conservative and do not invent details.";
  const userText =
    `Subject: ${subject.code} - ${subject.name}\nBranch: ${subject.branchId}\nSemester: ${subject.semester}\n\nSyllabus:\n${syllabusText}\n\n` +
    `Questions from ${readPapers.length} papers (format: number [unit] (topic) question):\n\n${questionsText}`;

  let result: { parsed: any; provider: string; model: string };
  try {
    result = await runAnalyzerModel({ system, userText, pdfs: [], schema, deadline });
  } catch (error: any) {
    return {
      analytics: null,
      status: "generation_failed",
      reason: error?.message || "Analyzer generation failed.",
    } satisfies AnalyticsGenerationResult;
  }
  const parsed = result.parsed || {};
  if (!Array.isArray(parsed.units) || !parsed.units.length) {
    return {
      analytics: null,
      status: "generation_failed",
      reason: "AI did not return usable analyzer units.",
    } satisfies AnalyticsGenerationResult;
  }

  const priorities = ["high", "medium", "low"];
  const importantTopics = (Array.isArray(parsed.importantTopics) ? parsed.importantTopics : [])
    .map((entry: any) => ({
      topic: String(entry.topic || "").trim(),
      unit: String(entry.unit || "").trim(),
      timesAsked: Math.max(0, Math.round(Number(entry.timesAsked || 0))),
      years: Array.isArray(entry.years) ? entry.years.map((y: any) => String(y).trim()).filter(Boolean) : [],
      priority: priorities.includes(entry.priority) ? entry.priority : "low",
      sampleQuestion: String(entry.sampleQuestion || "").trim(),
    }))
    .filter((entry: any) => entry.topic)
    .sort((a: any, b: any) => b.timesAsked - a.timesAsked);

  const normalized = {
    summary: String(parsed.summary || "").trim(),
    importantTopics,
    units: parsed.units.map((unit: any) => ({
      unit: String(unit.unit || "").trim(),
      percentage: Number(unit.percentage || 0),
      topics: Array.isArray(unit.topics) ? unit.topics.map((topic: any) => String(topic).trim()).filter(Boolean) : [],
      repeated: Array.isArray(unit.repeated) ? unit.repeated.map((entry: any) => String(entry).trim()).filter(Boolean) : [],
      trend: Array.isArray(unit.trend)
        ? unit.trend.map((entry: any) => ({
            year: String(entry.year || "").trim(),
            count: Number(entry.count || 0),
          }))
        : [],
    })),
    generatedBy: result.provider,
    model: result.model,
    analyzerVersion: PYQ_ANALYZER_VERSION,
    sourcePaperCount: readPapers.length,
    usedSyllabus: syllabus.length > 0,
    sourcePapers: readPapers.map((extract: any) => extract.label),
    totalPaperCount: papers.filter((paper: any) => !!paper.pdfPath).length,
    paperSignature: buildPaperSignature(papers),
  };

  const saved = await storage.upsertAnalytics(subjectId, normalized);
  return {
    analytics: saved,
    status: "ready",
  } satisfies AnalyticsGenerationResult;
}

// A cached AI analysis is stale when it predates important topics or when the
// subject's PYQs changed since it was built. Analyses saved by an admin by hand
// (generatedBy other than "openai"/"gemini") are never replaced automatically.
async function isAnalyticsStale(subjectId: string, existing: any) {
  if (!existing || !["openai", "gemini"].includes(existing.generatedBy)) return false;
  if (Number(existing.analyzerVersion || 1) < PYQ_ANALYZER_VERSION) return true;
  const papers = await storage.getPapers(subjectId);
  if (buildPaperSignature(papers) !== String(existing.paperSignature || "")) return true;
  // Built from PYQs alone, and a syllabus has been added since: redo it against the syllabus.
  if (existing.usedSyllabus === false) {
    const subject = await storage.getSubject(subjectId);
    const syllabus = subject ? await getSubjectSyllabus(subject) : [];
    if (syllabus.length) return true;
  }
  return false;
}

async function getOrGenerateAnalytics(req: Request, subjectId: string, shouldGenerate: boolean) {
  const existing = await storage.getAnalytics(subjectId);
  const stale = shouldGenerate && hasAnalyzerKey() && (await isAnalyticsStale(subjectId, existing));
  if ((existing && !stale) || !shouldGenerate) {
    return existing
      ? ({ analytics: existing, status: "ready" } satisfies AnalyticsGenerationResult)
      : ({ analytics: null, status: "not_generated" } satisfies AnalyticsGenerationResult);
  }

  if (analyticsGenerationLocks.has(subjectId)) {
    return analyticsGenerationLocks.get(subjectId)!;
  }

  const pending = generateAnalyticsWithAI(req, subjectId)
    .catch((error: any) => ({
      analytics: null,
      status: "generation_failed",
      reason: error?.message || "Analyzer generation failed.",
    }))
    // If a refresh fails, keep showing the older analysis instead of nothing.
    .then((result: any) =>
      result?.analytics || !existing ? result : ({ analytics: existing, status: "ready" } satisfies AnalyticsGenerationResult),
    )
    .finally(() => {
      analyticsGenerationLocks.delete(subjectId);
    });

  analyticsGenerationLocks.set(subjectId, pending);
  return pending;
}

const unitNotesLocks = new Map<string, Promise<any>>();

const UNIT_NOTES_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    summary: { type: "string" },
    sections: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          heading: { type: "string" },
          points: { type: "array", items: { type: "string" } },
        },
        required: ["heading", "points"],
      },
    },
    keyTerms: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: { term: { type: "string" }, meaning: { type: "string" } },
        required: ["term", "meaning"],
      },
    },
    examTips: { type: "array", items: { type: "string" } },
  },
  required: ["summary", "sections", "keyTerms", "examTips"],
};

// Writes exam-focused short notes for one unit from its official syllabus topics.
async function generateUnitNotes(subjectId: string, unitNumber: number) {
  const subject = await storage.getSubject(subjectId);
  if (!subject) return { notes: null, status: "subject_not_found" };
  const syllabus = await getSubjectSyllabus(subject);
  const unit = (syllabus as any[]).find((u: any) => Number(u.unitNumber) === unitNumber);
  if (!unit) return { notes: null, status: "missing_syllabus" };

  const result = await runAnalyzerModel({
    system:
      "You write short revision notes for an RGPV B.Tech exam. Cover every syllabus topic given, in order, " +
      "as sections with 3 to 6 crisp bullet points each (definitions, key points, formulas in plain text, small examples). " +
      "Add a 2-sentence summary, up to 8 key terms with one-line meanings, and 3 to 5 exam tips. " +
      "Write for students, in simple English. Do not invent topics outside the syllabus.",
    userText:
      `Subject: ${subject.code} - ${subject.name}\nUnit ${unitNumber}: ${unit.title || ""}\n` +
      `Topics:\n${(unit.topics || []).map((t: string) => `- ${t}`).join("\n")}`,
    pdfs: [],
    schema: UNIT_NOTES_SCHEMA,
    deadline: Date.now() + ANALYZER_TIME_BUDGET_MS,
  });
  const parsed = result.parsed || {};
  const notes = await storage.saveUnitNotes(subjectId, unitNumber, {
    unitTitle: unit.title || `Unit ${unitNumber}`,
    summary: String(parsed.summary || ""),
    sections: Array.isArray(parsed.sections) ? parsed.sections : [],
    keyTerms: Array.isArray(parsed.keyTerms) ? parsed.keyTerms : [],
    examTips: Array.isArray(parsed.examTips) ? parsed.examTips : [],
    generatedBy: result.provider,
    model: result.model,
  });
  return { notes, status: "ready" };
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

function normalizeSubjectId(rawId: string, branchId: string, semester: number, code: string, name: string) {
  const trimmed = (rawId || "").trim().toLowerCase();
  if (trimmed && !/^\d+$/.test(trimmed)) return trimmed;
  const base = slugify(code || name || "subject");
  return `${branchId}-${semester}-${base}`.replace(/--+/g, "-");
}

function generateSubjectCode(name: string) {
  const words = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (!words.length) return "SUBJECT";

  const initials = words.map((word) => word[0]).join("").toUpperCase();
  if (initials.length >= 2 && initials.length <= 12) return initials;

  const compact = words.join("").replace(/[^a-z0-9]/gi, "").toUpperCase();
  return (compact || "SUBJECT").slice(0, 20);
}

function buildSubjectLookup(subjects: any[]) {
  const byId = new Map<string, any>();
  const byCode = new Map<string, any>();
  const byName = new Map<string, any>();
  subjects.forEach((s) => {
    const id = String(s.id || "").trim();
    if (id) byId.set(id, s);
    const code = String(s.code || "").trim().toLowerCase();
    if (code) byCode.set(code, s);
    const name = String(s.name || "").trim().toLowerCase();
    if (name) byName.set(name, s);
  });
  return { byId, byCode, byName };
}

function resolveSubjectId(raw: any, lookup: ReturnType<typeof buildSubjectLookup>) {
  const rawStr = String(raw || "").trim();
  if (!rawStr) return "";
  if (lookup.byId.has(rawStr)) return rawStr;
  const lower = rawStr.toLowerCase();
  if (lookup.byCode.has(lower)) return lookup.byCode.get(lower).id;
  if (lookup.byName.has(lower)) return lookup.byName.get(lower).id;
  return "";
}

function parseSubjectIdsInput(raw: any) {
  if (Array.isArray(raw)) {
    return raw.map((value) => String(value || "").trim()).filter(Boolean);
  }

  const value = String(raw || "").trim();
  if (!value) return [];

  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) {
      return parsed.map((item) => String(item || "").trim()).filter(Boolean);
    }
  } catch {}

  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizeExamType(raw?: string) {
  const value = String(raw || "").trim().toLowerCase();
  if (!value) return "Main";
  if (value === "main") return "Main";
  if (value === "back" || value === "backpaper") {
    return null; // Skip back papers entirely
  }
  if (value === "mid sem" || value === "midsem" || value === "mid-sem" || value === "supply" || value === "supplementary") {
    return "Mid Sem";
  }
  return value
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

const csvUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === "text/csv" || file.originalname.endsWith(".csv")) {
      cb(null, true);
    } else {
      cb(new Error("Only CSV files are allowed"));
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 },
});

export async function registerRoutes(app: Express): Promise<Server> {
  // A failure here (e.g. the database is unreachable) must not stop the whole API from starting.
  await ensureBootstrapAdmin().catch((err) => console.error("Could not create the bootstrap admin:", err));

  const requireAdmin = (req: Request, res: Response, next: () => void) => {
    getAdminSession(req)
      .then((session) => {
        if (!session) return res.status(401).json({ error: "Unauthorized" });
        (req as any).adminUser = session.user;
        next();
      })
      .catch(() => res.status(401).json({ error: "Unauthorized" }));
  };

  // ---- ADMIN AUTH ----
  app.get("/api/admin/session", (req: Request, res: Response) => {
    getAdminSession(req)
      .then((session) => {
        if (!session) return res.json({ authenticated: false });
        res.json({ authenticated: true, username: session.user.username, role: session.user.role });
      })
      .catch(() => res.json({ authenticated: false }));
  });

  app.post("/api/admin/login", (req: Request, res: Response) => {
    const { username, password } = req.body || {};
    createAdminSession(res, String(username || ""), String(password || ""))
      .then(async (user) => {
        if (!user) return res.status(401).json({ error: "Invalid credentials" });
        await storage.createAuditLog({
          userId: user.id,
          action: "login",
          entity: "admin",
          entityId: user.username,
          ip: req.ip,
        });
        res.json({ success: true });
      })
      .catch(() => res.status(500).json({ error: "Login failed" }));
  });

  app.post("/api/admin/logout", (req: Request, res: Response) => {
    getAdminSession(req)
      .then(async (session) => {
        await clearAdminSession(req, res);
        if (session?.user) {
          await storage.createAuditLog({
            userId: session.user.id,
            action: "logout",
            entity: "admin",
            entityId: session.user.username,
            ip: req.ip,
          });
        }
        res.json({ success: true });
      })
      .catch(() => res.json({ success: true }));
  });

  app.get("/api/admin/audit", requireAdmin, async (req: Request, res: Response) => {
    try {
      const limit = Number(req.query.limit || 100);
      const logs = await storage.getAuditLogs(Math.min(limit, 500));
      res.json(logs);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });
  // ---- EVENTS (public read, admin write) ----
  app.get("/api/events", async (_req: Request, res: Response) => {
    try {
      const data = await storage.getAllEvents();
      res.json(data);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get("/api/events/:id", async (req: Request, res: Response) => {
    try {
      const event = await storage.getEvent(req.params.id);
      if (!event) return res.status(404).json({ error: "Not found" });
      res.json(event);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post("/api/events", requireAdmin, async (req: Request, res: Response) => {
    try {
      const event = await storage.createEvent(req.body);
      await storage.createAuditLog({ userId: (req as any).adminUser?.id, action: "create", entity: "event", entityId: event.id, details: req.body, ip: req.ip });
      res.status(201).json(event);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.put("/api/events/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const event = await storage.updateEvent(req.params.id, req.body);
      if (!event) return res.status(404).json({ error: "Not found" });
      await storage.createAuditLog({ userId: (req as any).adminUser?.id, action: "update", entity: "event", entityId: req.params.id, details: req.body, ip: req.ip });
      res.json(event);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.delete("/api/events/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      await storage.deleteEvent(req.params.id);
      await storage.createAuditLog({ userId: (req as any).adminUser?.id, action: "delete", entity: "event", entityId: req.params.id, ip: req.ip });
      res.json({ success: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post("/api/admin/upload-image", requireAdmin, imageUpload.single("image"), async (req: Request, res: Response) => {
    try {
      if (!req.file) return res.status(400).json({ error: "No image provided" });
      console.log("Uploading image to bucket:", process.env.FIREBASE_STORAGE_BUCKET);
      const url = await uploadImageToFirebase(req.file);
      res.json({ url });
    } catch (e: any) {
      console.error("Upload error:", e);
      res.status(500).json({ error: e.message }); 
    }
  });

  // ---- EVENT REGISTRATIONS ----
  app.get("/api/events/:eventId/registrations", requireAdmin, async (req: Request, res: Response) => {
    try {
      const data = await storage.getEventRegistrations(req.params.eventId);
      res.json(data);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get("/api/events/:eventId/registrations/export.csv", requireAdmin, async (req: Request, res: Response) => {
    try {
      const event = await storage.getEvent(req.params.eventId) as any;
      const regs = await storage.getEventRegistrations(req.params.eventId) as any[];
      if (!regs.length) return res.status(204).send();
      const fields = event?.registrationFields?.map((f: any) => f.label) || [];
      const header = ["#", "Registered At", ...fields];
      const rows = regs.map((r, i) => [
        i + 1,
        r.createdAt ? new Date(r.createdAt).toLocaleString("en-IN") : "",
        ...fields.map((f: string) => r.fields?.[f] ?? ""),
      ]);
      const csv = "\uFEFF" + [header, ...rows].map(row => row.map(csvEscape).join(",")).join("\n");
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="registrations-${req.params.eventId}.csv"`);
      res.send(csv);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get("/api/events/:eventId/registrations/export.xlsx", requireAdmin, async (req: Request, res: Response) => {
    try {
      const event = await storage.getEvent(req.params.eventId) as any;
      const regs = await storage.getEventRegistrations(req.params.eventId) as any[];
      if (!regs.length) return res.status(204).send();
      const fields = event?.registrationFields?.map((f: any) => f.label) || [];
      const header = ["#", "Registered At", ...fields];
      const rows = regs.map((r, i) => [
        String(i + 1),
        r.createdAt ? new Date(r.createdAt).toLocaleString("en-IN") : "",
        ...fields.map((f: string) => String(r.fields?.[f] ?? "")),
      ]);
      const workbook = createProfilesWorkbook(header, rows);
      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition", `attachment; filename="registrations-${req.params.eventId}.xlsx"`);
      res.send(workbook);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post("/api/events/:eventId/register", async (req: Request, res: Response) => {
    try {
      const event = await storage.getEvent(req.params.eventId) as any;
      if (!event) return res.status(404).json({ error: "Event not found" });
      if (event.maxRegistrations && event.registrationCount >= event.maxRegistrations) {
        return res.status(400).json({ error: "Event is full" });
      }
      let identifier = req.body.identifier || "";
      if (!identifier && req.body.fields) {
        const fields = req.body.fields;
        const entry = Object.entries(fields).find(([k]) => 
          /email|phone|mobile|whatsapp|contact|enrollment|username/i.test(k)
        );
        if (entry && entry[1]) identifier = String(entry[1]).trim().toLowerCase();
      }

      if (identifier) {
        const already = await storage.checkEventRegistration(req.params.eventId, identifier);
        if (already) return res.status(409).json({ error: "Already registered" });
      }
      const reg = await storage.createEventRegistration(req.params.eventId, { ...req.body, identifier });
      res.status(201).json(reg);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.delete("/api/events/:eventId/registrations/:regId", requireAdmin, async (req: Request, res: Response) => {
    try {
      await storage.deleteEventRegistration(req.params.regId);
      res.json({ success: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // ---- ANALYTICS ----
  app.post("/api/analytics/session-start", async (req: Request, res: Response) => {
    try {
      const { deviceId, sessionId, appVersion, osVersion, deviceModel } = req.body || {};
      if (!deviceId || !sessionId) return res.status(400).json({ error: "deviceId and sessionId required" });
      const saved = await storage.trackSessionStart({
        deviceId,
        sessionId,
        appVersion,
        osVersion,
        deviceModel,
      });
      res.json({ success: true, id: saved.id });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/analytics/session-end", async (req: Request, res: Response) => {
    try {
      const { sessionId, totalDurationMs } = req.body || {};
      if (!sessionId) return res.status(400).json({ error: "sessionId required" });
      const updated = await storage.trackSessionEnd(sessionId, totalDurationMs || 0);
      res.json({ success: true, updated });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/analytics/page-view", async (req: Request, res: Response) => {
    try {
      const { deviceId, sessionId, page, screen, durationMs, metadata } = req.body || {};
      if (!deviceId || !sessionId || !screen) return res.status(400).json({ error: "deviceId, sessionId, and screen required" });
      const saved = await storage.trackPageView({
        deviceId,
        sessionId,
        page: page || screen,
        screen,
        durationMs: durationMs || 0,
        metadata: metadata || {},
      });
      res.json({ success: true, id: saved.id });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/analytics/interaction", async (req: Request, res: Response) => {
    try {
      const { deviceId, sessionId, interactionType, screen, targetId, targetType, metadata } = req.body || {};
      if (!deviceId || !sessionId || !interactionType || !screen) {
        return res.status(400).json({ error: "deviceId, sessionId, interactionType, and screen required" });
      }
      const saved = await storage.trackInteraction({
        deviceId,
        sessionId,
        interactionType,
        screen,
        targetId,
        targetType,
        metadata: metadata || {},
      });
      res.json({ success: true, id: saved.id });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/analytics/content-view", async (req: Request, res: Response) => {
    try {
      const { deviceId, sessionId, contentType, contentId, contentName, durationMs, metadata } = req.body || {};
      if (!deviceId || !sessionId || !contentType || !contentId) {
        return res.status(400).json({ error: "deviceId, sessionId, contentType, and contentId required" });
      }
      const saved = await storage.trackContentView({
        deviceId,
        sessionId,
        contentType,
        contentId,
        contentName,
        durationMs: durationMs || 0,
        metadata: metadata || {},
      });
      res.json({ success: true, id: saved.id });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/admin/analytics/overview", requireAdmin, async (req: Request, res: Response) => {
    try {
      const overview = await storage.getAnalyticsOverview();
      res.json(overview);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/admin/analytics/users", requireAdmin, async (req: Request, res: Response) => {
    try {
      const limit = Number(req.query.limit || 100);
      const users = await storage.getAllUserAnalytics(Math.min(limit, 500));
      res.json(users);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/admin/analytics/users/:deviceId", requireAdmin, async (req: Request, res: Response) => {
    try {
      const analytics = await storage.getUserAnalytics(req.params.deviceId);
      res.json(analytics);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/admin/analytics/screen-time", requireAdmin, async (req: Request, res: Response) => {
    try {
      const analytics = await storage.getScreenTimeAnalytics();
      res.json(analytics);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ---- PUSH TOKENS ----
  app.post("/api/push/register", async (req: Request, res: Response) => {
    try {
      const { token, platform, deviceId } = req.body || {};
      if (!token) return res.status(400).json({ error: "Token required" });
      const saved = await storage.upsertPushToken({ token, platform, deviceId });
      res.json({ success: true, id: saved.id });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/notifications", async (req: Request, res: Response) => {
    try {
      const limit = Number(req.query.limit || 50);
      const data = await storage.getNotifications(Math.min(limit, 200));
      res.json(data);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/notifications/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      await storage.deleteNotification(req.params.id);
      await storage.createAuditLog({
        userId: req.user?.id,
        action: "delete",
        entity: "notification",
        entityId: req.params.id,
        ip: req.ip,
      });
      res.json({ ok: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/admin/notify", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { title, body, data } = req.body || {};
      if (!title || !body) return res.status(400).json({ error: "Title and body required" });

      const notification = await storage.createNotification({
        title,
        body,
        data: data || {},
        audience: "all",
      });

      const tokens = await storage.getAllPushTokens();
      const messages = tokens.map((t) => ({
        to: t.token,
        sound: "default",
        title,
        body,
        data: { ...(data || {}), notificationId: notification.id },
      }));

      const chunks: any[] = [];
      while (messages.length) {
        chunks.push(messages.splice(0, 100));
      }

      const results: any[] = [];
      for (const chunk of chunks) {
        const response = await fetch("https://exp.host/--/api/v2/push/send", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(chunk),
        });
        const json = await response.json();
        results.push(json);
      }

      await storage.createAuditLog({
        userId: (req as any).adminUser?.id,
        action: "notify",
        entity: "push",
        entityId: String(notification.id),
        details: { count: tokens.length },
        ip: req.ip,
      });

      res.json({ success: true, sent: tokens.length, results });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ---- PROFILES ----
  // The signed-in user's own profile. The app sends its Firebase ID token (Google sign-in).
  app.get("/api/profile/me", async (req: Request, res: Response) => {
    try {
      const header = String(req.header("authorization") || "");
      const token = header.startsWith("Bearer ") ? header.slice(7) : "";
      if (!token) return res.status(401).json({ error: "Sign-in required" });
      let uid: string;
      try {
        uid = (await verifyFirebaseIdToken(token)).uid;
      } catch {
        return res.status(401).json({ error: "Invalid sign-in token" });
      }
      const profile = await storage.getProfileByFirebaseUid(uid);
      res.json(profile || null);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/profile", async (req: Request, res: Response) => {
    try {
      const { deviceId, name, branchId, year, collegeName, email, firebaseUid } = req.body || {};
      if (!deviceId || !name || !branchId || !year || !collegeName || !email) {
        return res.status(400).json({ error: "All fields are required" });
      }
      const profile = await storage.upsertProfile({
        deviceId,
        name,
        branchId,
        year,
        collegeName,
        email: email || null,
        firebaseUid: firebaseUid || null,
      });
      res.json(profile);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  const handleProfileDelete = async (req: Request, res: Response) => {
    try {
      const deviceId = String(req.body?.deviceId || req.query?.deviceId || "").trim();
      const firebaseUid = String(req.body?.firebaseUid || req.query?.firebaseUid || "").trim();
      if (!deviceId && !firebaseUid) {
        return res.status(400).json({ error: "deviceId or firebaseUid is required" });
      }
      const deleted = await storage.deleteProfile({ deviceId, firebaseUid });
      res.json({ success: true, deleted });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  };

  app.delete("/api/profile", handleProfileDelete);
  app.post("/api/profile/delete", handleProfileDelete);

  app.get("/api/admin/profiles", requireAdmin, async (_req: Request, res: Response) => {
    try {
      const data = await storage.getProfiles();
      res.json(data);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/admin/profiles/export.csv", requireAdmin, async (_req: Request, res: Response) => {
    try {
      const data = await storage.getProfiles();
      const branches = await storage.getAllBranches();
      const branchMap = new Map(branches.map((branch: any) => [branch.id, `${branch.shortName} - ${branch.name}`]));
      const header = [
        "Name",
        "Email",
        "Branch",
        "Year",
        "College",
        "Device ID",
        "Firebase UID",
        "Saved At",
        "Created At",
      ];
      const rows = data.map((profile: any) => [
        profile.name,
        profile.email,
        branchMap.get(profile.branchId) || profile.branchId,
        profile.year,
        profile.collegeName,
        profile.deviceId,
        profile.firebaseUid,
        formatProfileTime(profile),
        profile.createdAt,
      ]);
      const csv = "\uFEFF" + [header, ...rows].map((row) => row.map(csvEscape).join(",")).join("\n");
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="profiles-export.csv"');
      res.send(csv);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/admin/profiles/export.xlsx", requireAdmin, async (_req: Request, res: Response) => {
    try {
      const data = await storage.getProfiles();
      const branches = await storage.getAllBranches();
      const branchMap = new Map(branches.map((branch: any) => [branch.id, `${branch.shortName} - ${branch.name}`]));
      const header = [
        "Name",
        "Email",
        "Branch",
        "Year",
        "College",
        "Device ID",
        "Firebase UID",
        "Saved At",
        "Created At",
      ];

      const rows = data.map((profile: any) => [
        profile.name,
        profile.email,
        branchMap.get(profile.branchId) || profile.branchId,
        profile.year,
        profile.collegeName,
        profile.deviceId,
        profile.firebaseUid,
        formatProfileDateTime(formatProfileTime(profile)),
        formatProfileDateTime(profile.createdAt),
      ]);

      const workbook = createProfilesWorkbook(
        header,
        rows.map((row) => row.map((cell) => String(cell ?? ""))),
      );

      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
      res.setHeader("Content-Disposition", 'attachment; filename="profiles-export.xlsx"');
      res.send(workbook);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.use("/uploads", (req, res, next) => {
    res.setHeader("Content-Type", "application/pdf");
    next();
  }, require("express").static(uploadsDir));

  // ---- BRANCHES ----
  app.get("/api/branches", async (_req: Request, res: Response) => {
    try {
      const data = await storage.getAllBranches();
      res.json(data);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/branches/:id", async (req: Request, res: Response) => {
    try {
      const branch = await storage.getBranch(req.params.id);
      if (!branch) return res.status(404).json({ error: "Not found" });
      res.json(branch);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/branches", requireAdmin, async (req: Request, res: Response) => {
    try {
      const branch = await storage.createBranch(req.body);
      await storage.createAuditLog({
        userId: (req as any).adminUser?.id,
        action: "create",
        entity: "branch",
        entityId: branch.id,
        details: branch,
        ip: req.ip,
      });
      res.status(201).json(branch);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/branches/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const branch = await storage.updateBranch(req.params.id, req.body);
      if (!branch) return res.status(404).json({ error: "Not found" });
      await storage.createAuditLog({
        userId: (req as any).adminUser?.id,
        action: "update",
        entity: "branch",
        entityId: branch.id,
        details: req.body,
        ip: req.ip,
      });
      res.json(branch);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/branches/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      await storage.deleteBranch(req.params.id);
      await storage.createAuditLog({
        userId: (req as any).adminUser?.id,
        action: "delete",
        entity: "branch",
        entityId: req.params.id,
        ip: req.ip,
      });
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ---- SUBJECTS ----
  app.get("/api/subjects", async (req: Request, res: Response) => {
    try {
      const { branch, semester } = req.query;
      if (branch && semester) {
        const data = await storage.getSubjectsByBranchAndSemester(branch as string, Number(semester));
        return res.json(data);
      }
      if (branch) {
        const data = await storage.getSubjectsByBranch(branch as string);
        return res.json(data);
      }
      const data = await storage.getAllSubjects();
      res.json(data);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/subjects/:id", async (req: Request, res: Response) => {
    try {
      const subject = await storage.getSubject(req.params.id);
      if (!subject) return res.status(404).json({ error: "Not found" });
      const syllabus = await getSubjectSyllabus(subject);
      const papers = await storage.getPapers(req.params.id);
      const videos = await storage.getVideos(req.params.id);
      res.json({ ...subject, syllabus, papers, videos });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/subjects", requireAdmin, async (req: Request, res: Response) => {
    try {
      const subject = await storage.createSubject(req.body);
      await storage.createAuditLog({
        userId: (req as any).adminUser?.id,
        action: "create",
        entity: "subject",
        entityId: subject.id,
        details: subject,
        ip: req.ip,
      });
      res.status(201).json(subject);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/subjects/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const subject = await storage.updateSubject(req.params.id, req.body);
      if (!subject) return res.status(404).json({ error: "Not found" });
      await storage.createAuditLog({
        userId: (req as any).adminUser?.id,
        action: "update",
        entity: "subject",
        entityId: subject.id,
        details: req.body,
        ip: req.ip,
      });
      res.json(subject);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/subjects/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      await storage.deleteSubject(req.params.id);
      await storage.createAuditLog({
        userId: (req as any).adminUser?.id,
        action: "delete",
        entity: "subject",
        entityId: req.params.id,
        ip: req.ip,
      });
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ---- SYLLABUS UNITS ----
  app.get("/api/subjects/:subjectId/syllabus", async (req: Request, res: Response) => {
    try {
      const data = await storage.getSyllabusUnits(req.params.subjectId);
      if (data.length) return res.json(data);
      const subject = await storage.getSubject(String(req.params.subjectId));
      res.json(subject ? getOfficialSyllabusUnits(subject) : []);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/subjects/:subjectId/syllabus", requireAdmin, async (req: Request, res: Response) => {
    try {
      const subjectId = req.params.subjectId;
      const subject = await storage.getSubject(subjectId);
      if (!subject) return res.status(404).json({ error: "Subject not found" });

      const units = Array.isArray(req.body?.units) ? req.body.units : [];
      const normalizedUnits = units
        .map((unit: any, index: number) => ({
          unitNumber: Number(unit?.unitNumber) || index + 1,
          title: String(unit?.title || "").trim(),
          topics: Array.isArray(unit?.topics)
            ? unit.topics.map((topic: any) => String(topic || "").trim()).filter(Boolean)
            : [],
        }))
        .filter((unit: any) => unit.title);

      const updatedUnits = await storage.replaceSyllabusUnits(subjectId, normalizedUnits);
      await storage.createAuditLog({
        userId: (req as any).adminUser?.id,
        action: "update",
        entity: "syllabus",
        entityId: subjectId,
        details: { subjectId, units: normalizedUnits },
        ip: req.ip,
      });
      res.json(updatedUnits);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/admin/syllabus/apply-multiple", requireAdmin, async (req: Request, res: Response) => {
    try {
      const subjectIds = Array.from(new Set(parseSubjectIdsInput(req.body?.subjectIds)));
      if (!subjectIds.length) {
        return res.status(400).json({ error: "At least one subject is required" });
      }

      const units = Array.isArray(req.body?.units) ? req.body.units : [];
      const normalizedUnits = units
        .map((unit: any, index: number) => ({
          unitNumber: Number(unit?.unitNumber) || index + 1,
          title: String(unit?.title || "").trim(),
          topics: Array.isArray(unit?.topics)
            ? unit.topics.map((topic: any) => String(topic || "").trim()).filter(Boolean)
            : [],
        }))
        .filter((unit: any) => unit.title);

      for (const subjectId of subjectIds) {
        const subject = await storage.getSubject(subjectId);
        if (!subject) {
          return res.status(404).json({ error: `Subject not found: ${subjectId}` });
        }
      }

      for (const subjectId of subjectIds) {
        await storage.replaceSyllabusUnits(subjectId, normalizedUnits);
      }

      await storage.createAuditLog({
        userId: (req as any).adminUser?.id,
        action: "update",
        entity: "syllabus_bulk_apply",
        entityId: subjectIds.join(","),
        details: { subjectIds, units: normalizedUnits, subjectCount: subjectIds.length },
        ip: req.ip,
      });

      res.json({ updatedSubjects: subjectIds.length, unitsPerSubject: normalizedUnits.length });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/syllabus", requireAdmin, async (req: Request, res: Response) => {
    try {
      const unit = await storage.createSyllabusUnit(req.body);
      await storage.createAuditLog({
        userId: (req as any).adminUser?.id,
        action: "create",
        entity: "syllabus",
        entityId: String(unit.id),
        details: unit,
        ip: req.ip,
      });
      res.status(201).json(unit);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/syllabus/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const unit = await storage.updateSyllabusUnit(Number(req.params.id), req.body);
      if (!unit) return res.status(404).json({ error: "Not found" });
      await storage.createAuditLog({
        userId: (req as any).adminUser?.id,
        action: "update",
        entity: "syllabus",
        entityId: String(unit.id),
        details: req.body,
        ip: req.ip,
      });
      res.json(unit);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/syllabus/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      await storage.deleteSyllabusUnit(Number(req.params.id));
      await storage.createAuditLog({
        userId: (req as any).adminUser?.id,
        action: "delete",
        entity: "syllabus",
        entityId: req.params.id,
        ip: req.ip,
      });
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ---- PAPERS ----
  app.get("/api/subjects/:subjectId/papers", async (req: Request, res: Response) => {
    try {
      const data = await storage.getPapers(req.params.subjectId);
      res.json(data);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/subjects/:subjectId/videos", async (req: Request, res: Response) => {
    try {
      const data = await storage.getVideos(req.params.subjectId);
      res.json(data);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/subjects/:subjectId/analytics", async (req: Request, res: Response) => {
    try {
      const shouldGenerate = String(req.query.generate || "") === "1";
      const data = await getOrGenerateAnalytics(req, req.params.subjectId, shouldGenerate);
      res.json(data || null);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Every question read from this subject's papers (by the PYQ analyzer), grouped by paper.
  app.get("/api/subjects/:subjectId/questions", async (req: Request, res: Response) => {
    try {
      const subjectId = String(req.params.subjectId);
      const extracts = await storage.getPaperExtractsForSubject(subjectId);
      res.json(
        extracts
          .filter((e: any) => !e.skipped && Array.isArray(e.questions) && e.questions.length)
          .map((e: any) => ({ paperId: String(e.paperId), label: e.label, questions: e.questions })),
      );
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Short notes for one syllabus unit. Read-only unless ?generate=1, which writes them once with the AI.
  app.get("/api/subjects/:subjectId/units/:unit/notes", async (req: Request, res: Response) => {
    try {
      const subjectId = String(req.params.subjectId);
      const unitNumber = Number(req.params.unit);
      if (!Number.isInteger(unitNumber) || unitNumber < 1 || unitNumber > 12) {
        return res.status(400).json({ error: "Bad unit number" });
      }
      const existing = await storage.getUnitNotes(subjectId, unitNumber);
      if (existing) return res.json({ notes: existing, status: "ready" });
      if (String(req.query.generate || "") !== "1") return res.json({ notes: null, status: "not_generated" });
      if (!hasAnalyzerKey()) return res.json({ notes: null, status: "missing_api_key" });

      const key = `${subjectId}__${unitNumber}`;
      if (!unitNotesLocks.has(key)) {
        unitNotesLocks.set(
          key,
          generateUnitNotes(subjectId, unitNumber).finally(() => unitNotesLocks.delete(key)),
        );
      }
      res.json(await unitNotesLocks.get(key));
    } catch (e: any) {
      res.status(500).json({ notes: null, status: "generation_failed", reason: e.message });
    }
  });

  // Search engines: a list of every website page, built from the live data.
  app.get("/sitemap.xml", async (req: Request, res: Response) => {
    try {
      const base = getRequestBaseUrl(req);
      const [branches, subjects] = await Promise.all([storage.getAllBranches(), storage.getAllSubjects()]);
      const urls = new Set<string>(["/", "/rgpv/subjects", "/rgpv/semesters"]);
      for (const b of branches as any[]) {
        urls.add(branchPath(b.id));
        for (let sem = 1; sem <= 8; sem++) urls.add(branchPath(b.id, sem));
      }
      for (const s of subjects as any[]) {
        if (!s?.code || !s?.branchId || !s?.semester) continue;
        urls.add(subjectPath(s));
        urls.add(importantQuestionsPath(s));
        urls.add(predictedPaperPath(s));
      }
      const body = Array.from(urls)
        .map((u) => `  <url><loc>${htmlEscape(base + u)}</loc></url>`)
        .join("\n");
      res
        .type("application/xml")
        .set("Cache-Control", "public, max-age=3600")
        .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`);
    } catch (e: any) {
      res.status(500).type("text/plain").send(e.message);
    }
  });

  app.get("/robots.txt", (req: Request, res: Response) => {
    res
      .type("text/plain")
      .send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${getRequestBaseUrl(req)}/sitemap.xml\n`);
  });

  app.get("/api/papers", async (req: Request, res: Response) => {
    try {
      if (req.query.sort === "views") {
        const data = await storage.getMostViewedPapers(Number(req.query.limit || 20));
        return res.json(data);
      }
      const data = await storage.getAllPapers();
      res.json(data);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/papers", requireAdmin, upload.single("pdf"), async (req: Request, res: Response) => {
    try {
      const examType = normalizeExamType(req.body.examType);
      if (!examType) {
        return res.status(400).json({ error: "Invalid exam type. 'Back' papers are not allowed." });
      }
      const pdfLink = normalizePdfLink(req.body.pdfUrl);
      const pdfPath = req.file ? await uploadPdfToFirebase(req.file) : (pdfLink || null);
      const paper = await storage.createPaper({
        subjectId: req.body.subjectId,
        year: req.body.year,
        month: req.body.month,
        examType,
        pdfPath,
      });
      await storage.createAuditLog({
        userId: (req as any).adminUser?.id,
        action: "create",
        entity: "paper",
        entityId: String(paper.id),
        details: paper,
        ip: req.ip,
      });
      res.status(201).json(paper);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/admin/papers/apply-multiple", requireAdmin, upload.single("pdf"), async (req: Request, res: Response) => {
    try {
      const subjectIds = Array.from(new Set(parseSubjectIdsInput(req.body?.subjectIds || req.body?.subjectId)));
      if (!subjectIds.length) {
        return res.status(400).json({ error: "At least one subject is required" });
      }

      for (const subjectId of subjectIds) {
        const subject = await storage.getSubject(subjectId);
        if (!subject) {
          return res.status(404).json({ error: `Subject not found: ${subjectId}` });
        }
      }

      const pdfLink = normalizePdfLink(req.body.pdfUrl);
      const pdfPath = req.file ? await uploadPdfToFirebase(req.file) : (pdfLink || null);
      const year = String(req.body.year || "").trim();
      const month = String(req.body.month || "").trim();
      const examType = normalizeExamType(req.body.examType);

      if (!year || !month) {
        return res.status(400).json({ error: "Year and month are required" });
      }

      const created = [];
      for (const subjectId of subjectIds) {
        created.push(await storage.createPaper({ subjectId, year, month, examType, pdfPath }));
      }

      await storage.createAuditLog({
        userId: (req as any).adminUser?.id,
        action: "create",
        entity: "paper_bulk_apply",
        entityId: subjectIds.join(","),
        details: { subjectIds, year, month, examType, pdfPath, created: created.length },
        ip: req.ip,
      });

      res.status(201).json({ created: created.length, subjectIds });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/papers/:id", requireAdmin, upload.single("pdf"), async (req: Request, res: Response) => {
    try {
      const updateData: any = {};
      if (req.body.year) updateData.year = req.body.year;
      if (req.body.month) updateData.month = req.body.month;
      if (req.body.examType) {
        const examType = normalizeExamType(req.body.examType);
        if (!examType) {
          return res.status(400).json({ error: "Invalid exam type. 'Back' papers are not allowed." });
        }
        updateData.examType = examType;
      }
      if (req.body.subjectId) updateData.subjectId = req.body.subjectId;
      if (req.file) {
        updateData.pdfPath = await uploadPdfToFirebase(req.file);
      } else if (req.body.pdfUrl) {
        updateData.pdfPath = normalizePdfLink(req.body.pdfUrl);
      }
      const paper = await storage.updatePaper(Number(req.params.id), updateData);
      if (!paper) return res.status(404).json({ error: "Not found" });
      await storage.createAuditLog({
        userId: (req as any).adminUser?.id,
        action: "update",
        entity: "paper",
        entityId: String(paper.id),
        details: updateData,
        ip: req.ip,
      });
      res.json(paper);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/papers/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const paper = await storage.getPaper(Number(req.params.id));
      if (paper?.pdfPath) {
        const allPapers = await storage.getAllPapers();
        const isSharedPdf = allPapers.some((entry: any) => String(entry.id) !== String(req.params.id) && entry.pdfPath === paper.pdfPath);
        const filePath = path.resolve(process.cwd(), paper.pdfPath.replace(/^\//, ""));
        const isLocalPath = !/^https?:\/\//i.test(paper.pdfPath);
        if (!isSharedPdf && isLocalPath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
      }
      await storage.deletePaper(Number(req.params.id));
      await storage.createAuditLog({
        userId: (req as any).adminUser?.id,
        action: "delete",
        entity: "paper",
        entityId: req.params.id,
        ip: req.ip,
      });
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/papers/:id/view", async (req: Request, res: Response) => {
    try {
      const paper = await storage.incrementPaperViews(Number(req.params.id));
      if (!paper) return res.status(404).json({ error: "Not found" });
      res.json({ success: true, views: paper.views });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ---- VIDEOS ----
  app.post("/api/videos", requireAdmin, async (req: Request, res: Response) => {
    try {
      const video = await storage.createVideo(req.body);
      await storage.createAuditLog({
        userId: (req as any).adminUser?.id,
        action: "create",
        entity: "video",
        entityId: String(video.id),
        details: video,
        ip: req.ip,
      });
      res.status(201).json(video);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/videos/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const video = await storage.updateVideo(Number(req.params.id), req.body);
      if (!video) return res.status(404).json({ error: "Not found" });
      await storage.createAuditLog({
        userId: (req as any).adminUser?.id,
        action: "update",
        entity: "video",
        entityId: req.params.id,
        details: req.body,
        ip: req.ip,
      });
      res.json(video);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/videos/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      await storage.deleteVideo(Number(req.params.id));
      await storage.createAuditLog({
        userId: (req as any).adminUser?.id,
        action: "delete",
        entity: "video",
        entityId: req.params.id,
        ip: req.ip,
      });
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ---- PYQ ANALYTICS ----
  app.post("/api/analytics/:subjectId", requireAdmin, async (req: Request, res: Response) => {
    try {
      const analytics = await storage.upsertAnalytics(req.params.subjectId, req.body);
      await storage.createAuditLog({
        userId: (req as any).adminUser?.id,
        action: "update",
        entity: "pyq_analytics",
        entityId: req.params.subjectId,
        details: req.body,
        ip: req.ip,
      });
      res.json(analytics);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ---- SEED DATA ----
  app.post("/api/seed", requireAdmin, async (_req: Request, res: Response) => {
    try {
      const existingBranches = await storage.getAllBranches();
      if (existingBranches.length > 0) {
        return res.json({ message: "Data already seeded", count: existingBranches.length });
      }
      await seedDatabase();
      await storage.createAuditLog({
        userId: (_req as any).adminUser?.id,
        action: "seed",
        entity: "database",
        entityId: "seed",
        ip: _req.ip,
      });
      res.json({ success: true, message: "Database seeded successfully" });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ---- CSV IMPORT ----
  app.post("/api/admin/import/subjects", requireAdmin, csvUpload.single("file"), async (req: Request, res: Response) => {
    try {
      if (!req.file) return res.status(400).json({ error: "CSV file required" });
      const content = req.file.buffer.toString("utf-8");
      const rows = parseCsv(content);
      if (rows.length < 2) return res.status(400).json({ error: "CSV must include header + data" });
      const header = rows[0].map(h => h.toLowerCase());
      const idx = {
        id: header.indexOf("id"),
        name: header.indexOf("name"),
        code: header.indexOf("code"),
        branchId: header.indexOf("branchid"),
        semester: header.indexOf("semester"),
      };
      const unitTitleIdx: Record<number, number> = {};
      const unitTopicsIdx: Record<number, number> = {};
      for (let i = 1; i <= 8; i++) {
        unitTitleIdx[i] = header.indexOf(`unit${i}_title`);
        unitTopicsIdx[i] = header.indexOf(`unit${i}_topics`);
      }
      const results = { created: 0, skipped: 0, errors: 0 };
      for (const row of rows.slice(1)) {
        try {
          const name = (row[idx.name] || "").trim();
          const code = ((idx.code >= 0 ? row[idx.code] : "") || "").trim() || generateSubjectCode(name);
          const branchId = normalizeBranchId(row[idx.branchId]);
          const semester = Number(row[idx.semester]);
          const id = normalizeSubjectId(row[idx.id], branchId, semester, code, name);
          const data = {
            id,
            name,
            code,
            branchId,
            semester,
          };
          if (!data.id || !data.name || !data.code || !data.branchId || !data.semester) {
            results.skipped++;
            continue;
          }
          await storage.createSubject(data);
          for (let i = 1; i <= 8; i++) {
            const titleIdx = unitTitleIdx[i];
            const topicsIdx = unitTopicsIdx[i];
            if (titleIdx < 0) continue;
            const title = row[titleIdx];
            if (!title) continue;
            const topics = topicsIdx >= 0 ? parseTopics(row[topicsIdx]) : [];
            await storage.createSyllabusUnit({
              subjectId: data.id,
              unitNumber: i,
              title,
              topics,
            });
          }
          results.created++;
        } catch {
          results.errors++;
        }
      }
      await storage.createAuditLog({
        userId: (req as any).adminUser?.id,
        action: "import",
        entity: "subjects",
        entityId: "csv",
        details: results,
        ip: req.ip,
      });
      res.json(results);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/admin/import/papers", requireAdmin, csvUpload.single("file"), async (req: Request, res: Response) => {
    try {
      if (!req.file) return res.status(400).json({ error: "CSV file required" });
      const content = req.file.buffer.toString("utf-8");
      const rows = parseCsv(content);
      if (rows.length < 2) return res.status(400).json({ error: "CSV must include header + data" });
      const header = rows[0].map(h => h.toLowerCase());
      const idx = {
        subject: header.indexOf("subject"),
        subjectId: header.indexOf("subjectid"),
        subjectCode: header.indexOf("subjectcode"),
        subjectName: header.indexOf("subjectname"),
        year: header.indexOf("year"),
        month: header.indexOf("month"),
        examType: header.indexOf("examtype"),
        pdfPath: header.indexOf("pdfpath"),
      };
      const subjects = await storage.getAllSubjects();
      const lookup = buildSubjectLookup(subjects as any[]);
      const defaultSubjectId = req.body?.subjectId || req.query?.subjectId; // Support default subject from form/query
      const results = { created: 0, skipped: 0, errors: 0 };
      for (const row of rows.slice(1)) {
        try {
          const rawPath = idx.pdfPath >= 0 ? row[idx.pdfPath] : undefined;
          const subjectLookupValue =
            idx.subject >= 0
              ? row[idx.subject]
              : (idx.subjectName >= 0
                  ? row[idx.subjectName]
                  : (idx.subjectCode >= 0 ? row[idx.subjectCode] : row[idx.subjectId]));
          let subjectId = resolveSubjectId(
            subjectLookupValue,
            lookup
          );
          // Fall back to default subject if provided and no subject found in row
          if (!subjectId && defaultSubjectId) {
            subjectId = defaultSubjectId;
          }
          const examType = normalizeExamType(row[idx.examType]);
          if (!examType) {
            results.skipped++;
            continue;
          }
          const data = {
            subjectId,
            year: row[idx.year],
            month: row[idx.month],
            examType,
            pdfPath: rawPath ? normalizePdfLink(rawPath) : undefined,
          };
          if (!data.subjectId || !data.year || !data.month) {
            results.skipped++;
            continue;
          }
          await storage.createPaper(data);
          results.created++;
        } catch {
          results.errors++;
        }
      }
      await storage.createAuditLog({
        userId: (req as any).adminUser?.id,
        action: "import",
        entity: "papers",
        entityId: "csv",
        details: results,
        ip: req.ip,
      });
      res.json(results);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/admin/papers/bulk", requireAdmin, async (req: Request, res: Response) => {
    try {
      const items = Array.isArray(req.body?.items) ? req.body.items : [];
      const results = { created: 0, skipped: 0, errors: 0 };
      const subjects = await storage.getAllSubjects();
      const lookup = buildSubjectLookup(subjects as any[]);
      for (const item of items) {
        try {
          const subjectId = resolveSubjectId(item.subjectId || item.subjectCode || item.subjectName, lookup);
          const year = String(item.year || "").trim();
          const month = String(item.month || "").trim();
          const examType = normalizeExamType(item.examType);
          const pdfPath = normalizePdfLink(String(item.pdfPath || "").trim());
          if (!subjectId || !year || !month || !pdfPath || !examType) {
            results.skipped++;
            continue;
          }
          await storage.createPaper({ subjectId, year, month, examType, pdfPath });
          results.created++;
        } catch {
          results.errors++;
        }
      }
      await storage.createAuditLog({
        userId: (req as any).adminUser?.id,
        action: "import",
        entity: "papers_bulk",
        entityId: "manual",
        details: results,
        ip: req.ip,
      });
      res.json(results);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/admin/papers/reassign", requireAdmin, async (req: Request, res: Response) => {
    try {
      const fromSubjectId = String(req.body?.fromSubjectId || "").trim();
      const toSubjectId = String(req.body?.toSubjectId || "").trim();
      if (!fromSubjectId || !toSubjectId) {
        return res.status(400).json({ error: "fromSubjectId and toSubjectId are required" });
      }
      const updated = await storage.reassignPapers(fromSubjectId, toSubjectId);
      await storage.createAuditLog({
        userId: (req as any).adminUser?.id,
        action: "update",
        entity: "papers_reassign",
        entityId: `${fromSubjectId}=>${toSubjectId}`,
        ip: req.ip,
      });
      res.json({ updated });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ---- COLLEGES + MID SEM PAPERS ----
  const audit = (req: Request, action: string, entity: string, entityId: string, details?: any) =>
    storage.createAuditLog({ userId: (req as any).adminUser?.id, action, entity, entityId, details, ip: req.ip });

  const cleanCollege = (body: any) => {
    const out: any = {};
    for (const key of ["name", "shortName", "city", "logoUrl"]) {
      if (body?.[key] !== undefined) out[key] = String(body[key] ?? "").trim();
    }
    if (body?.visible !== undefined) out.visible = body.visible === true || body.visible === "true";
    return out;
  };

  app.get("/api/colleges", async (req: Request, res: Response) => {
    try {
      const [colleges, papers] = await Promise.all([storage.getAllColleges(), storage.getMidSemPapers()]);
      const counts = new Map<string, number>();
      for (const p of papers) counts.set(p.collegeId, (counts.get(p.collegeId) || 0) + 1);
      const all = req.query.all === "1";
      res.json(
        colleges
          .filter((c: any) => all || c.visible !== false)
          .map((c: any) => ({ ...c, paperCount: counts.get(c.id) || 0 })),
      );
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/colleges/:id", async (req: Request, res: Response) => {
    try {
      const college = await storage.getCollege(String(req.params.id));
      if (!college) return res.status(404).json({ error: "Not found" });
      res.json(college);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/colleges", requireAdmin, async (req: Request, res: Response) => {
    try {
      const data = cleanCollege(req.body);
      if (!data.name) return res.status(400).json({ error: "College name is required" });
      const base = slugify(String(data.shortName || data.name)) || slugify(data.name);
      if (!base) return res.status(400).json({ error: "Could not make an id for this college" });
      let id = base;
      if (await storage.getCollege(id)) id = slugify(data.name) || base;
      for (let n = 2; await storage.getCollege(id); n++) id = `${base}-${n}`;
      const college = await storage.createCollege({ visible: true, ...data, id });
      await audit(req, "create", "college", id, college);
      res.status(201).json(college);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/colleges/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const data = cleanCollege(req.body);
      const college = await storage.updateCollege(String(req.params.id), data);
      if (!college) return res.status(404).json({ error: "Not found" });
      await audit(req, "update", "college", String(req.params.id), data);
      res.json(college);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/colleges/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const papers = await storage.getMidSemPapers({ collegeId: String(req.params.id) });
      if (papers.length && req.query.force !== "1") {
        return res.status(409).json({ error: `This college still has ${papers.length} mid sem paper(s). Delete or move them first.` });
      }
      for (const p of papers) await storage.deleteMidSemPaper(Number(p.id));
      await storage.deleteCollege(String(req.params.id));
      await audit(req, "delete", "college", String(req.params.id), { papersDeleted: papers.length });
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/midsem", async (req: Request, res: Response) => {
    try {
      const papers = await storage.getMidSemPapers({
        collegeId: req.query.collegeId ? String(req.query.collegeId) : undefined,
        branchId: req.query.branchId ? String(req.query.branchId) : undefined,
        semester: req.query.semester ? Number(req.query.semester) : undefined,
        subjectId: req.query.subjectId ? String(req.query.subjectId) : undefined,
      });
      res.json(papers);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  const readMidSemFields = async (body: any, partial: boolean) => {
    const out: any = {};
    const str = (k: string) => (body?.[k] !== undefined ? String(body[k] ?? "").trim() : undefined);
    const collegeId = str("collegeId");
    const branchId = str("branchId");
    const subjectId = str("subjectId");
    const year = str("year");
    const title = str("title");
    const semester = body?.semester !== undefined && body.semester !== "" ? Number(body.semester) : undefined;
    const midNo = body?.midNo !== undefined && body.midNo !== "" ? Number(body.midNo) : undefined;

    if (collegeId !== undefined) {
      if (!(await storage.getCollege(collegeId))) throw Object.assign(new Error(`College not found: ${collegeId}`), { status: 400 });
      out.collegeId = collegeId;
    }
    if (subjectId !== undefined) {
      const subject: any = subjectId ? await storage.getSubject(subjectId) : undefined;
      if (subjectId && !subject) throw Object.assign(new Error(`Subject not found: ${subjectId}`), { status: 400 });
      out.subjectId = subjectId;
      if (subject) {
        out.subjectName = subject.name || "";
        out.subjectCode = subject.code || "";
        if (!branchId && subject.branchId) out.branchId = subject.branchId;
        if (semester === undefined && subject.semester) out.semester = Number(subject.semester);
      }
    }
    if (branchId) out.branchId = branchId;
    if (semester !== undefined) {
      if (!Number.isInteger(semester) || semester < 1 || semester > 8) throw Object.assign(new Error("Semester must be 1 to 8"), { status: 400 });
      out.semester = semester;
    }
    if (midNo !== undefined) {
      if (![1, 2, 3].includes(midNo)) throw Object.assign(new Error("Mid sem number must be 1, 2 or 3"), { status: 400 });
      out.midNo = midNo;
    }
    if (year !== undefined) out.year = year;
    if (title !== undefined) out.title = title;

    if (!partial) {
      for (const k of ["collegeId", "branchId", "semester", "subjectId", "midNo", "year"]) {
        if (out[k] === undefined || out[k] === "") throw Object.assign(new Error(`${k} is required`), { status: 400 });
      }
    }
    return out;
  };

  app.post("/api/midsem", requireAdmin, upload.single("pdf"), async (req: Request, res: Response) => {
    try {
      const data = await readMidSemFields(req.body, false);
      const pdfLink = normalizePdfLink(req.body.pdfUrl);
      const pdfPath = req.file ? await uploadPdfToFirebase(req.file) : pdfLink || null;
      if (!pdfPath) return res.status(400).json({ error: "Attach a PDF or paste a PDF link" });
      const paper = await storage.createMidSemPaper({ ...data, pdfPath });
      await audit(req, "create", "midsem_paper", String(paper.id), paper);
      res.status(201).json(paper);
    } catch (e: any) {
      res.status(e.status || 500).json({ error: e.message });
    }
  });

  app.put("/api/midsem/:id", requireAdmin, upload.single("pdf"), async (req: Request, res: Response) => {
    try {
      const data = await readMidSemFields(req.body, true);
      if (req.file) data.pdfPath = await uploadPdfToFirebase(req.file);
      else if (req.body.pdfUrl) data.pdfPath = normalizePdfLink(req.body.pdfUrl);
      const paper = await storage.updateMidSemPaper(Number(String(req.params.id)), data);
      if (!paper) return res.status(404).json({ error: "Not found" });
      await audit(req, "update", "midsem_paper", String(req.params.id), data);
      res.json(paper);
    } catch (e: any) {
      res.status(e.status || 500).json({ error: e.message });
    }
  });

  app.delete("/api/midsem/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      await storage.deleteMidSemPaper(Number(String(req.params.id)));
      await audit(req, "delete", "midsem_paper", String(req.params.id));
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/midsem/:id/view", async (req: Request, res: Response) => {
    try {
      const paper = await storage.incrementMidSemViews(Number(String(req.params.id)));
      if (!paper) return res.status(404).json({ error: "Not found" });
      res.json({ success: true, views: paper.views });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ---- ADMIN PAGE ----
  app.get("/admin", (_req: Request, res: Response) => {
    const templatePath = path.resolve(process.cwd(), "server", "templates", "admin.html");
    if (fs.existsSync(templatePath)) {
      res.sendFile(templatePath);
    } else {
      res.status(404).send("Admin page not found");
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}

function parseCsv(content: string): string[][] {
  const rows: string[][] = [];
  let current = "";
  let inQuotes = false;
  const row: string[] = [];
  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    const next = content[i + 1];
    if (ch === '"' && inQuotes && next === '"') {
      current += '"';
      i++;
      continue;
    }
    if (ch === '"') {
      inQuotes = !inQuotes;
      continue;
    }
    if (ch === "," && !inQuotes) {
      row.push(current.trim());
      current = "";
      continue;
    }
    if ((ch === "\n" || ch === "\r") && !inQuotes) {
      if (current.length || row.length) {
        row.push(current.trim());
        rows.push([...row]);
        row.length = 0;
        current = "";
      }
      continue;
    }
    current += ch;
  }
  if (current.length || row.length) {
    row.push(current.trim());
    rows.push([...row]);
  }
  return rows.filter(r => r.some(c => c.length));
}

async function seedDatabase() {
  const branchData = [
    { id: "cse", name: "Computer Science & Engineering", shortName: "CSE", icon: "monitor", color: "#0EA5E9" },
    { id: "ece", name: "Electronics & Communication", shortName: "ECE", icon: "cpu", color: "#8B5CF6" },
    { id: "me", name: "Mechanical Engineering", shortName: "ME", icon: "settings", color: "#F59E0B" },
    { id: "ee", name: "Electrical Engineering", shortName: "EE", icon: "zap", color: "#EF4444" },
    { id: "ce", name: "Civil Engineering", shortName: "CE", icon: "home", color: "#10B981" },
    { id: "it", name: "Information Technology", shortName: "IT", icon: "globe", color: "#06B6D4" },
    { id: "ei", name: "Electronics & Instrumentation", shortName: "EI", icon: "activity", color: "#EC4899" },
    { id: "ch", name: "Chemical Engineering", shortName: "CH", icon: "droplet", color: "#14B8A6" },
  ];
  for (const b of branchData) {
    await storage.createBranch(b);
  }

  const subjectsData = [
    { id: "cse-3-ds", name: "Data Structures", code: "CS-304", branchId: "cse", semester: 3 },
    { id: "cse-3-dm", name: "Discrete Mathematics", code: "CS-303", branchId: "cse", semester: 3 },
    { id: "cse-3-oop", name: "Object Oriented Programming", code: "CS-305", branchId: "cse", semester: 3 },
    { id: "cse-4-daa", name: "Design & Analysis of Algorithms", code: "CS-404", branchId: "cse", semester: 4 },
    { id: "cse-4-os", name: "Operating Systems", code: "CS-405", branchId: "cse", semester: 4 },
    { id: "cse-4-dbms", name: "Database Management Systems", code: "CS-403", branchId: "cse", semester: 4 },
    { id: "cse-5-cn", name: "Computer Networks", code: "CS-501", branchId: "cse", semester: 5 },
    { id: "cse-5-se", name: "Software Engineering", code: "CS-504", branchId: "cse", semester: 5 },
    { id: "cse-6-cd", name: "Compiler Design", code: "CS-602", branchId: "cse", semester: 6 },
    { id: "cse-6-ai", name: "Artificial Intelligence", code: "CS-601", branchId: "cse", semester: 6 },
    { id: "cse-7-ml", name: "Machine Learning", code: "CS-701", branchId: "cse", semester: 7 },
    { id: "ece-3-ss", name: "Signals & Systems", code: "EC-301", branchId: "ece", semester: 3 },
    { id: "ece-3-an", name: "Analog Electronics", code: "EC-302", branchId: "ece", semester: 3 },
    { id: "ece-4-dc", name: "Digital Communication", code: "EC-401", branchId: "ece", semester: 4 },
    { id: "ece-5-dsp", name: "Digital Signal Processing", code: "EC-501", branchId: "ece", semester: 5 },
    { id: "me-3-tom", name: "Theory of Machines", code: "ME-301", branchId: "me", semester: 3 },
    { id: "me-3-td", name: "Thermodynamics", code: "ME-302", branchId: "me", semester: 3 },
    { id: "me-4-fm", name: "Fluid Mechanics", code: "ME-401", branchId: "me", semester: 4 },
    { id: "ee-3-em", name: "Electrical Machines - I", code: "EE-301", branchId: "ee", semester: 3 },
    { id: "ee-4-pe", name: "Power Electronics", code: "EE-401", branchId: "ee", semester: 4 },
    { id: "ce-3-sm", name: "Strength of Materials", code: "CE-301", branchId: "ce", semester: 3 },
    { id: "it-3-ds", name: "Data Structures", code: "IT-303", branchId: "it", semester: 3 },
    { id: "it-4-wt", name: "Web Technology", code: "IT-402", branchId: "it", semester: 4 },
  ];
  for (const s of subjectsData) {
    await storage.createSubject(s);
  }

  const syllabusData: { subjectId: string; unitNumber: number; title: string; topics: string[] }[] = [
    { subjectId: "cse-3-ds", unitNumber: 1, title: "Introduction & Arrays", topics: ["Algorithms", "Time & Space Complexity", "Arrays", "Sparse Matrix", "Polynomials"] },
    { subjectId: "cse-3-ds", unitNumber: 2, title: "Stacks & Queues", topics: ["Stack Operations", "Polish Notation", "Infix to Postfix", "Queue", "Circular Queue", "Deque", "Priority Queue"] },
    { subjectId: "cse-3-ds", unitNumber: 3, title: "Linked Lists", topics: ["Singly Linked List", "Doubly Linked List", "Circular Linked List", "Polynomial Addition", "Garbage Collection"] },
    { subjectId: "cse-3-ds", unitNumber: 4, title: "Trees", topics: ["Binary Trees", "Tree Traversals", "BST", "AVL Trees", "B-Trees", "Heap", "Huffman Coding"] },
    { subjectId: "cse-3-ds", unitNumber: 5, title: "Graphs & Sorting", topics: ["Graph Representations", "BFS", "DFS", "Minimum Spanning Tree", "Shortest Path", "Bubble Sort", "Quick Sort", "Merge Sort", "Hashing"] },
    { subjectId: "cse-4-os", unitNumber: 1, title: "Introduction to OS", topics: ["OS Types", "System Calls", "OS Structure", "Virtual Machines"] },
    { subjectId: "cse-4-os", unitNumber: 2, title: "Process Management", topics: ["Process States", "Threads", "CPU Scheduling", "FCFS", "SJF", "Round Robin", "Priority Scheduling"] },
    { subjectId: "cse-4-os", unitNumber: 3, title: "Synchronization & Deadlock", topics: ["Critical Section", "Semaphores", "Monitors", "Deadlock Prevention", "Detection", "Recovery", "Banker's Algorithm"] },
    { subjectId: "cse-4-os", unitNumber: 4, title: "Memory Management", topics: ["Paging", "Segmentation", "Virtual Memory", "Page Replacement", "Thrashing"] },
    { subjectId: "cse-4-os", unitNumber: 5, title: "File & I/O Systems", topics: ["File System", "Directory Structure", "Allocation Methods", "Disk Scheduling", "RAID"] },
    { subjectId: "cse-4-dbms", unitNumber: 1, title: "Introduction & ER Model", topics: ["DBMS Architecture", "Data Models", "ER Model", "Keys", "Generalization", "Specialization"] },
    { subjectId: "cse-4-dbms", unitNumber: 2, title: "Relational Model & SQL", topics: ["Relational Algebra", "Tuple Calculus", "SQL Queries", "Joins", "Subqueries", "Views"] },
    { subjectId: "cse-4-dbms", unitNumber: 3, title: "Normalization", topics: ["Functional Dependencies", "1NF", "2NF", "3NF", "BCNF", "Multivalued Dependencies", "4NF", "5NF"] },
    { subjectId: "cse-4-dbms", unitNumber: 4, title: "Transaction Management", topics: ["ACID Properties", "Serializability", "Concurrency Control", "Two Phase Locking", "Timestamp Ordering"] },
    { subjectId: "cse-4-dbms", unitNumber: 5, title: "File Organization & Indexing", topics: ["File Organization", "B-Tree", "B+ Tree", "Hashing", "Recovery Techniques"] },
    { subjectId: "cse-5-cn", unitNumber: 1, title: "Introduction & Physical Layer", topics: ["Network Types", "OSI Model", "TCP/IP Model", "Transmission Media", "Multiplexing"] },
    { subjectId: "cse-5-cn", unitNumber: 2, title: "Data Link Layer", topics: ["Framing", "Error Detection", "CRC", "Flow Control", "Sliding Window", "MAC Protocols", "Ethernet"] },
    { subjectId: "cse-5-cn", unitNumber: 3, title: "Network Layer", topics: ["IP Addressing", "Subnetting", "Routing Algorithms", "OSPF", "BGP", "IPv6"] },
    { subjectId: "cse-5-cn", unitNumber: 4, title: "Transport Layer", topics: ["TCP", "UDP", "Congestion Control", "Flow Control", "Connection Management"] },
    { subjectId: "cse-5-cn", unitNumber: 5, title: "Application Layer", topics: ["DNS", "HTTP", "FTP", "SMTP", "Network Security", "Firewalls", "Cryptography"] },
  ];
  for (const u of syllabusData) {
    await storage.createSyllabusUnit(u);
  }

  const papersData = [
    { subjectId: "cse-3-ds", year: "2024", month: "Dec", examType: "Main" },
    { subjectId: "cse-3-ds", year: "2024", month: "Jun", examType: "Mid Sem" },
    { subjectId: "cse-3-ds", year: "2023", month: "Dec", examType: "Main" },
    { subjectId: "cse-4-os", year: "2024", month: "Dec", examType: "Main" },
    { subjectId: "cse-4-os", year: "2023", month: "Dec", examType: "Main" },
    { subjectId: "cse-4-dbms", year: "2024", month: "Dec", examType: "Main" },
    { subjectId: "cse-4-dbms", year: "2023", month: "Dec", examType: "Main" },
    { subjectId: "cse-5-cn", year: "2024", month: "Dec", examType: "Main" },
    { subjectId: "cse-5-cn", year: "2023", month: "Dec", examType: "Main" },
  ];
  for (const p of papersData) {
    await storage.createPaper(p);
  }
}
