import { OFFICIAL_SYLLABUS } from "./official-syllabus-data";

// Site subject codes that point at one elective of an official code
// (the IT branch lists e.g. "IT-504 Java Programming", which is IT-504 (C)).
const CODE_ALIASES: Record<string, string> = {
  "IT-503": "IT-503A",
  "IT-504": "IT-504C",
  "IT-603": "IT-603A",
  "IT-604": "IT-604B",
  "IT-702": "IT-702B",
  "IT-703": "IT-703B",
  "IT-802": "IT-802A",
  "IT-803": "IT-803A",
};

export function normalizeSubjectCode(code: unknown): string | null {
  const compact = String(code || "").toUpperCase().replace(/\s+/g, "");
  const match = compact.match(/^([A-Z]{2,4})-?(\d{3})\(?([A-D])?\)?$/);
  return match ? `${match[1]}-${match[2]}${match[3] || ""}` : null;
}

export function officialSyllabusKey(subject: { code?: unknown; branchId?: unknown }): string | null {
  let key = normalizeSubjectCode(subject?.code);
  if (!key) return null;
  // The IT branch reuses CS-3xx/CS-4xx codes on the site; RGPV publishes them as IT-3xx/IT-4xx.
  if (String(subject?.branchId || "").toLowerCase() === "it" && key.startsWith("CS-")) {
    key = `IT-${key.slice(3)}`;
  }
  key = CODE_ALIASES[key] || key;
  return OFFICIAL_SYLLABUS[key] ? key : null;
}

/** Official RGPV units for a subject, shaped like stored syllabus units. Empty if none is known. */
export function getOfficialSyllabusUnits(subject: { id?: unknown; code?: unknown; branchId?: unknown }) {
  const key = officialSyllabusKey(subject);
  if (!key) return [];
  return OFFICIAL_SYLLABUS[key].map((unit, index) => ({
    id: -(index + 1),
    subjectId: String(subject?.id || ""),
    unitNumber: index + 1,
    title: unit.title,
    topics: unit.topics,
    source: "rgpv-official",
  }));
}
