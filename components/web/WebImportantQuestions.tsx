import React, { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { useTheme } from "@/lib/theme";
import type { Branch, PyqImportantTopic } from "@/lib/rgpv-data";
import { branchPath, predictedPaperPath, subjectPath } from "@shared/web-links";
import { Breadcrumbs, Choices, PageHead, SectionHeading, ShareButtons, StateBox, WebPage, useWebStyles } from "./ui";
import { useAnalytics, usePaperQuestions, visiblePapers, type SubjectDetail } from "./subject-data";

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 } as const;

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
        title="Reading the past papers"
        body={progress ? `${progress.done} of ${progress.total} papers read. This takes a minute the first time.` : "This takes a minute the first time."}
        action={<ActivityIndicator color={colors.primary} style={{ marginTop: 8 }} />}
      />
    );
  }
  if (!paperCount) return <StateBox title="No past papers yet" body="Important questions appear once papers for this subject are added." />;
  return <StateBox title="Not ready yet" body={problem || "Important questions for this subject aren't ready yet. Please check back later."} />;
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
      <h1>{subject.code} {subject.name}: important questions</h1>
      <p className="rr-sub">Most asked first, counted from {paperCount} past {paperCount === 1 ? "paper" : "papers"}.</p>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
        <Pressable onPress={() => router.push(predictedPaperPath(subject) as any)} style={({ hovered }: any) => [s.primaryBtn, hovered && { opacity: 0.9 }]}>
          <Text style={s.primaryBtnText}>Predicted paper</Text>
        </Pressable>
        <ShareButtons title={`${subject.code} ${subject.name} important questions`} />
      </View>

      {!analytics ? (
        <AnalysisStatus loading={loading} progress={progress} problem={problem} paperCount={paperCount} />
      ) : (
        <>
          {(analytics as any).summary ? <p className="rr-sub" style={{ paddingTop: 16 }}>{(analytics as any).summary}</p> : null}
          <SectionHeading title="Most asked" subtitle={`${topics.length} topics`} />
          {unitsInTopics.length > 1 && (
            <div className="rr-noprint" style={{ marginTop: 14 }}>
              <Choices
                value={unitFilter}
                onChange={setUnitFilter}
                options={[{ value: null, label: "All units" }, ...unitsInTopics.map((u) => ({ value: u as number | null, label: `Unit ${u}` }))]}
              />
            </div>
          )}
          <table>
            <tbody>
              {shown.map((t, i) => (
                <tr key={`${t.topic}-${i}`}>
                  <td className="rr-muted" style={{ width: 40 }}>{i + 1}</td>
                  <td>
                    <strong>{t.sampleQuestion || t.topic}</strong>
                    <span className="rr-where">
                      {[t.unit, t.sampleQuestion && t.topic, askedText(t, analytics.sourcePaperCount || paperCount), t.priority === "high" && "high priority"].filter(Boolean).join(", ")}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {(analytics.units || []).length > 0 && (
            <>
              <SectionHeading title="Which units come up most" subtitle="Share of past questions" />
              <table>
                <tbody>
                  {(analytics.units || []).map((u) => (
                    <tr key={u.unit}>
                      <td style={{ width: 90 }}>{u.unit}</td>
                      <td style={{ verticalAlign: "middle" }}>
                        <div style={{ height: 14, width: `${Math.min(100, Math.max(1, u.percentage || 0))}%`, background: colors.primary }} />
                      </td>
                      <td className="rr-num" style={{ width: 56 }}>{Math.round(u.percentage || 0)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          {questionsByUnit.map(([unit, qs]) => (
            <section key={unit}>
              <SectionHeading title={`${unit === "Other" ? "Other questions" : `${unit} questions`}`} subtitle="As asked in past papers" />
              <table>
                <tbody>
                  {qs.map((q, i) => (
                    <tr key={i}>
                      <td className="rr-muted" style={{ width: 104 }}>{q.paper}</td>
                      <td>{q.text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </>
      )}
    </WebPage>
  );
}
