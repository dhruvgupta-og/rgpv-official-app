import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiRequest, getApiUrl } from "@/lib/query-client";
import { getViewerUrl } from "@/lib/pdf-viewer";
import { ensureProfileComplete } from "@/lib/profile-guard";
import type { Paper, Subject } from "@/lib/rgpv-data";

export function paperTitle(paper: Paper, subject?: Pick<Subject, "code" | "name">) {
  return subject ? `${subject.code} ${subject.name} · ${paper.month} ${paper.year}` : `${paper.month} ${paper.year}`;
}

/** Opens a paper the same way the app does: the PDF viewer, or its subject when there is no PDF yet. */
export async function openPaper(paper: Paper, subject?: Subject) {
  const ok = await ensureProfileComplete(() => router.replace("/profile"));
  if (!ok) return;
  if (paper.pdfPath) {
    const pdfUrl = paper.pdfPath.startsWith("http") ? paper.pdfPath : getApiUrl() + paper.pdfPath.replace(/^\//, "");
    apiRequest("POST", `/api/papers/${paper.id}/view`).catch(() => {});
    router.push({
      pathname: "/pdf-viewer",
      params: {
        url: encodeURIComponent(getViewerUrl(pdfUrl)),
        title: encodeURIComponent(paperTitle(paper, subject)),
        ...(subject ? { subjectId: subject.id, paperId: String(paper.id) } : {}),
      },
    });
    return;
  }
  if (subject) router.push({ pathname: "/subject/[id]", params: { id: subject.id } });
}

export function examLabel(examType?: string) {
  if (examType === "Supply" || examType === "Supplementary") return "Mid Sem";
  return examType || "Paper";
}

// "Continue where you left off": the last paper opened on the website.
const LAST_READ_KEY = "rgpv_last_read_paper";

export type LastRead = { url: string; title: string; subjectId?: string; paperId?: string; at: number };

export async function saveLastRead(entry: LastRead) {
  await AsyncStorage.setItem(LAST_READ_KEY, JSON.stringify(entry)).catch(() => {});
}

export async function getLastRead(): Promise<LastRead | null> {
  try {
    const raw = await AsyncStorage.getItem(LAST_READ_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && parsed.url ? parsed : null;
  } catch {
    return null;
  }
}

export function reopenLastRead(entry: LastRead) {
  router.push({
    pathname: "/pdf-viewer",
    params: {
      url: entry.url,
      title: encodeURIComponent(entry.title),
      ...(entry.subjectId ? { subjectId: entry.subjectId } : {}),
      ...(entry.paperId ? { paperId: entry.paperId } : {}),
    },
  });
}
