import { router } from "expo-router";
import { getApiUrl } from "@/lib/query-client";
import { getViewerUrl } from "@/lib/pdf-viewer";
import { ensureProfileComplete } from "@/lib/profile-guard";
import type { Paper, Subject } from "@/lib/rgpv-data";

/** Opens a paper the same way the app does: the PDF viewer, or its subject when there is no PDF yet. */
export async function openPaper(paper: Paper, subject?: Subject) {
  const ok = await ensureProfileComplete(() => router.replace("/profile"));
  if (!ok) return;
  if (paper.pdfPath) {
    const pdfUrl = paper.pdfPath.startsWith("http") ? paper.pdfPath : getApiUrl() + paper.pdfPath.replace(/^\//, "");
    const title = subject ? `${subject.code} · ${paper.month} ${paper.year}` : `${paper.month} ${paper.year}`;
    router.push({
      pathname: "/pdf-viewer",
      params: { url: encodeURIComponent(getViewerUrl(pdfUrl)), title: encodeURIComponent(title) },
    });
    return;
  }
  if (subject) router.push({ pathname: "/subject/[id]", params: { id: subject.id } });
}

export function examLabel(examType?: string) {
  if (examType === "Supply" || examType === "Supplementary") return "Mid Sem";
  return examType || "Paper";
}
