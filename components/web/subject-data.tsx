import React from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useTheme } from "@/lib/theme";
import type { Branch, Paper, PyqAnalyticsResponse, Subject } from "@/lib/rgpv-data";
import { codeSlug, parseSemSlug } from "@shared/web-links";
import { StateBox, WebPage } from "./ui";

export type SubjectDetail = Subject & { papers: Paper[] };

export type PaperQuestions = {
  paperId: string;
  label: string;
  questions: { number: string; unit: string; topic: string; text: string }[];
};

const MONTHS: Record<string, number> = {
  Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12,
};

/** Newest exam first. */
export function sortPapersNewest(papers: Paper[]) {
  return [...papers].sort(
    (a, b) => Number(b.year) - Number(a.year) || (MONTHS[b.month] || 0) - (MONTHS[a.month] || 0),
  );
}

export function visiblePapers(papers: Paper[] = []) {
  return papers.filter((p) => p.examType?.toLowerCase() !== "back");
}

export function useBranch(branchId?: string) {
  return useQuery<Branch>({ queryKey: ["/api/branches", branchId], enabled: !!branchId });
}

export function useSubjectDetail(subjectId?: string) {
  return useQuery<SubjectDetail>({ queryKey: ["/api/subjects", subjectId], enabled: !!subjectId });
}

export function useBranchSubjects(branchId?: string) {
  return useQuery<Subject[]>({ queryKey: ["/api/subjects?branch=" + branchId], enabled: !!branchId });
}

/** The PYQ analysis (important topics, unit weightage). generate=true builds it when missing. */
export function useAnalytics(subjectId?: string, generate = false) {
  return useQuery<PyqAnalyticsResponse>({
    queryKey: ["/api/subjects/" + subjectId + "/analytics" + (generate ? "?generate=1" : "")],
    enabled: !!subjectId,
    refetchInterval: (query) => (query.state.data?.status === "in_progress" ? 1500 : false),
  });
}

export function usePaperQuestions(subjectId?: string) {
  return useQuery<PaperQuestions[]>({ queryKey: ["/api/subjects/" + subjectId + "/questions"], enabled: !!subjectId });
}

/**
 * Resolves a clean link (/rgpv/:branch/:sem/:code) to its subject, then renders the page.
 * Shows loading and "not found" states itself.
 */
export function SubjectFromLink({ children }: { children: (subject: SubjectDetail, branch?: Branch) => React.ReactNode }) {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ branch: string; sem: string; code: string }>();
  const sem = parseSemSlug(params.sem);
  const { data: subjects, isLoading } = useBranchSubjects(params.branch);
  const match = (subjects || []).find(
    (s) => codeSlug(s.code) === String(params.code || "").toLowerCase() && (!sem || Number(s.semester) === sem),
  );
  const { data: detail, isLoading: detailLoading } = useSubjectDetail(match?.id);
  const { data: branch } = useBranch(params.branch);

  if (isLoading || (match && detailLoading)) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }
  if (!match || !detail) {
    return (
      <WebPage>
        <StateBox
          title="Subject not found"
          body="This link may be old. Pick your branch and semester on the home page to find the subject."
          action={
            <Pressable onPress={() => router.replace("/")} style={{ marginTop: 8 }}>
              <Text style={{ fontFamily: "Inter_600SemiBold", fontSize: 16, color: colors.primary, textDecorationLine: "underline" }}>Go to the home page</Text>
            </Pressable>
          }
        />
      </WebPage>
    );
  }
  return <>{children(detail, branch)}</>;
}

export function goTo(href: string) {
  router.push(href as any);
}
