// Clean website links, shared by the website and the server's sitemap:
//   /rgpv/cse                                   branch
//   /rgpv/cse/sem-4                             branch, one semester
//   /rgpv/cse/sem-4/cs-402                      subject
//   /rgpv/cse/sem-4/cs-402/important-questions  important questions
//   /rgpv/cse/sem-4/cs-402/predicted-paper      predicted paper
//   /rgpv/cse/sem-4/cs-402/mid-sem              college-wise mid sem papers
//   /rgpv/cse/sem-4/cs-402/unit-1               unit short notes

type SubjectLike = { branchId: string; semester: number | string; code: string };

export function codeSlug(code: string) {
  return String(code || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function branchPath(branchId: string, semester?: number | string | null) {
  const base = `/rgpv/${encodeURIComponent(branchId)}`;
  return semester ? `${base}/sem-${semester}` : base;
}

export function subjectPath(subject: SubjectLike) {
  return `${branchPath(subject.branchId, subject.semester)}/${codeSlug(subject.code)}`;
}

export function importantQuestionsPath(subject: SubjectLike) {
  return `${subjectPath(subject)}/important-questions`;
}

export function predictedPaperPath(subject: SubjectLike) {
  return `${subjectPath(subject)}/predicted-paper`;
}

export function midSemPath(subject: SubjectLike, collegeId?: string) {
  return `${subjectPath(subject)}/mid-sem${collegeId ? `?college=${encodeURIComponent(collegeId)}` : ""}`;
}

export function unitNotesPath(subject: SubjectLike, unitNumber: number) {
  return `${subjectPath(subject)}/unit-${unitNumber}`;
}

/** "sem-4" → 4 */
export function parseSemSlug(slug?: string | null) {
  const match = /^sem-(\d)$/.exec(String(slug || ""));
  return match ? Number(match[1]) : null;
}

/** "unit-3" → 3 */
export function parseUnitSlug(slug?: string | null) {
  const match = /^unit-(\d{1,2})$/.exec(String(slug || ""));
  return match ? Number(match[1]) : null;
}
