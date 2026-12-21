import React, { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { useTheme } from "@/lib/theme";
import type { Branch, PyqImportantTopic } from "@/lib/rgpv-data";
import { branchPath, predictedPaperPath, subjectPath } from "@shared/web-links";
import { Breadcrumbs, PageHead, Pill, SectionHeading, ShareButtons, StateBox, WebPage, useWebStyles } from "./ui";
import { useAnalytics, usePaperQuestions, visiblePapers, type SubjectDetail } from "./subject-data";

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 } as const;

export function priorityTone(p?: string) {
  return p === "high" ? "danger" : p === "medium" ? "warning" : "muted";
}

/** "Unit 3", "3", "unit-3" → 3 */
export function unitNumberOf(unit?: string) {
  const m = /(\d+)/.exec(String(unit || ""));
  return m ? Number(m[1]) : null;
}

export function rankTopics(topics: PyqImportantTopic[]) {
  return [...topics].sort(
    (a, b) =>
      (PRIORITY_RANK[a.priority || "low"] ?? 3) - (PRIORITY_RANK[b.priority || "low"] ?? 3) ||
      (b.timesAsked || 0) - (a.timesAsked || 0),
  );
}

export function askedText(t: PyqImportantTopic, paperCount: number) {
  const n = t.timesAsked || t.years?.length || 0;
  if (!n) return "";
  const years = t.years?.length ? ` (${t.years.join(", ")})` : "";
  return n === 1 ? `Asked once${years}` : `Asked in ${n}${paperCount ? ` of ${paperCount}` : ""} papers${years}`;
}

/** Hook used by the important-questions and predicted-paper pages: builds the analysis if needed. */
export function useImportantTopics(subject: SubjectDetail) {
  const { data, isLoading, error } = useAnalytics(subject.id, true);
  const analytics = data?.analytics || null;
  return {
    analytics,
    topics: rankTopics(analytics?.importantTopics || []),
    loading: isLoading || data?.status === "in_progress",
    progress: data?.progress,
    problem: !analytics ? data?.reason || (error ? "The analysis could not be loaded right now. Please try again later." : "") : "",
  };
}

export function AnalysisStatus({ loading, progress, problem, paperCount }: { loading: boolean; progress?: { done: number; total: number }; problem: string; paperCount: number }) {
  const { colors } = useTheme();
  if (loading) {
    return (
      <StateBox
        icon="loader"
        title="Reading the past papers…"
        body={progress ? `${progress.done} of ${progress.total} papers read. This takes a minute the first time.` : "This takes a minute the first time."}
        action={<ActivityIndicator color={colors.primary} style={{ marginTop: 8 }} />}
      />
    );
  }
  if (!paperCount) return <StateBox icon="file-text" title="No past papers yet" body="Important questions appear once papers for this subject are added." />;
  return <StateBox icon="alert-circle" title="Not ready yet" body={problem || "Important questions for this subject aren't ready yet. Please check back later."} />;
}

export function WebImportantQuestions({ subject, branch }: { subject: SubjectDetail; branch?: Branch }) {
  const { colors } = useTheme();
  const s = useWebStyles();
  const branchLabel = branch?.shortName || subject.branchId.toUpperCase();
  const paperCount = visiblePapers(subject.papers).length;
  const { analytics, topics, loading, progress, problem } = useImportantTopics(subject);
  const { data: paperQuestions = [] } = usePaperQuestions(analytics ? subject.id : undefined);
  const [unitFilter, setUnitFilter] = useState<number | null>(null);

  const unitsInTopics = useMemo(
    () => Array.from(new Set(topics.map((t) => unitNumberOf(t.unit)).filter((n): n is number => n != null))).sort((a, b) => a - b),
    [topics],
  );
  const shown = unitFilter == null ? topics : topics.filter((t) => unitNumberOf(t.unit) === unitFilter);

  const questionsByUnit = useMemo(() => {
    const map = new Map<string, { text: string; paper: string; number: string }[]>();
    for (const paper of paperQuestions) {
      for (const q of paper.questions) {
        const n = unitNumberOf(q.unit);
        const key = n ? `Unit ${n}` : "Other";
        if (!map.has(key)) map.set(key, []);
        map.get(key)!.push({ text: q.text, paper: paper.label, number: q.number });
      }
    }
    return Array.from(map.entries()).sort(([a], [b]) => (unitNumberOf(a) ?? 99) - (unitNumberOf(b) ?? 99));
  }, [paperQuestions]);

  return (
    <WebPage>
      <PageHead
        title={`${subject.code} ${subject.name} important questions – RGPV ${branchLabel} Sem ${subject.semester}`}
        description={`Most repeated RGPV questions for ${subject.code} ${subject.name}, ranked by how often they were asked in ${paperCount} previous year papers, with the years each was asked.`}
      />
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: branchLabel, href: branchPath(subject.branchId) },
          { label: `Semester ${subject.semester}`, href: branchPath(subject.branchId, subject.semester) },
          { label: subject.code, href: subjectPath(subject) },
          { label: "Important questions" },
        ]}
      />
      <Text style={s.h1}>{subject.name} important questions</Text>
      <Text style={[s.lead, { marginTop: 8 }]}>
        Repeated questions first, ranked by how often they were asked in {paperCount} past {paperCount === 1 ? "paper" : "papers"}.
      </Text>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
        <Pressable onPress={() => router.push(predictedPaperPath(subject) as any)} style={({ hovered }: any) => [s.primaryBtn, hovered && { opacity: 0.9 }]}>
          <Text style={s.primaryBtnText}>See the predicted paper →</Text>
        </Pressable>
        <ShareButtons title={`${subject.code} ${subject.name} important questions`} />
      </View>

      {!analytics ? (
        <View style={{ marginTop: 28 }}>
          <AnalysisStatus loading={loading} progress={progress} problem={problem} paperCount={paperCount} />
        </View>
      ) : (
        <>
          {(analytics as any).summary ? (
            <View style={[s.card, { padding: 18, marginTop: 24, borderLeftWidth: 4, borderLeftColor: colors.primary }]}>
              <Text style={s.body}>{(analytics as any).summary}</Text>
            </View>
          ) : null}
          <SectionHeading title="Most repeated" subtitle={`${topics.length} topics`} />
          {unitsInTopics.length > 1 && (
            <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
              {[null, ...unitsInTopics].map((u) => {
                const active = unitFilter === u;
                return (
                  <Pressable
                    key={String(u)}
                    onPress={() => setUnitFilter(u)}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: active ? colors.primary : colors.cardBorder,
                      backgroundColor: active ? colors.primary + "1F" : colors.card,
                    }}
                  >
                    <Text style={{ fontFamily: "Inter_600SemiBold", fontSize: 13, color: active ? colors.primary : colors.text }}>
                      {u == null ? "All units" : `Unit ${u}`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
          <View style={[s.card, { overflow: "hidden" }]}>
            {shown.map((t, i) => (
              <View key={`${t.topic}-${i}`} style={[s.row, { alignItems: "flex-start" }, i === shown.length - 1 && { borderBottomWidth: 0 }]}>
                <Text style={{ fontFamily: "Inter_700Bold", fontSize: 15, color: colors.textMuted, width: 26 }}>{i + 1}.</Text>
                <View style={{ flex: 1, gap: 6 }}>
                  <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                    {t.priority ? <Pill label={t.priority.toUpperCase()} tone={priorityTone(t.priority) as any} /> : null}
                    {t.unit ? <Pill label={t.unit.toUpperCase()} /> : null}
                  </View>
                  <Text style={s.strong}>{t.sampleQuestion || t.topic}</Text>
                  <Text style={s.muted}>
                    {t.sampleQuestion ? `${t.topic} · ` : ""}
                    {askedText(t, analytics.sourcePaperCount || paperCount)}
                  </Text>
                </View>
              </View>
            ))}
          </View>

          {(analytics.units || []).length > 0 && (
            <>
              <SectionHeading title="Marks by unit" subtitle="Share of past questions from each unit" />
              <View style={[s.card, { padding: 18, gap: 14 }]}>
                {(analytics.units || []).map((u) => (
                  <View key={u.unit} style={{ gap: 6 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                      <Text style={s.strong}>{u.unit}</Text>
                      <Text style={s.muted}>{Math.round(u.percentage || 0)}%</Text>
                    </View>
                    <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.cardLight, overflow: "hidden" }}>
                      <View style={{ height: 8, width: `${Math.min(100, Math.max(2, u.percentage || 0))}%`, backgroundColor: colors.primary, borderRadius: 4 }} />
                    </View>
                  </View>
                ))}
              </View>
            </>
          )}

          {questionsByUnit.length > 0 && (
            <>
              <SectionHeading title="Every question, unit by unit" subtitle="As asked in the past papers" />
              <View style={{ gap: 12 }}>
                {questionsByUnit.map(([unit, qs]) => (
                  <View key={unit} style={[s.card, { padding: 18, gap: 10 }]}>
                    <Text style={s.strong}>{unit}</Text>
                    {qs.map((q, i) => (
                      <View key={i} style={{ flexDirection: "row", gap: 10 }}>
                        <Text style={[s.muted, { width: 96 }]}>{q.paper}</Text>
                        <Text style={[s.body, { flex: 1 }]}>{q.text}</Text>
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            </>
          )}
        </>
      )}
    </WebPage>
  );
}
