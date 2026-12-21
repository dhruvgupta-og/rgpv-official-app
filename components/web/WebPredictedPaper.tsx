import React, { useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useTheme } from "@/lib/theme";
import type { Branch, PyqImportantTopic } from "@/lib/rgpv-data";
import { branchPath, importantQuestionsPath, subjectPath } from "@shared/web-links";
import { Breadcrumbs, PageHead, Pill, ShareButtons, WebPage, useWebStyles } from "./ui";
import { visiblePapers, type SubjectDetail } from "./subject-data";
import { AnalysisStatus, askedText, priorityTone, unitNumberOf, useImportantTopics } from "./WebImportantQuestions";

/** RGPV holds main exams around May–June and Nov–Dec. */
function nextExamLabel(now = new Date()) {
  const m = now.getMonth() + 1;
  const y = now.getFullYear();
  if (m <= 6) return `May–Jun ${y}`;
  return m <= 12 ? `Nov–Dec ${y}` : `May–Jun ${y + 1}`;
}

type Slot = { topic: PyqImportantTopic; alternative?: PyqImportantTopic };
type PaperQuestion = { unit: number | null; parts: Slot[] };

/**
 * One question per syllabus unit, as in RGPV papers. Each question has two parts from that unit's most
 * repeated topics, and the next topic as the "OR" choice.
 */
function buildPredictedPaper(topics: PyqImportantTopic[], unitCount: number): PaperQuestion[] {
  const byUnit = new Map<number | null, PyqImportantTopic[]>();
  for (const t of topics) {
    const n = unitNumberOf(t.unit);
    if (!byUnit.has(n)) byUnit.set(n, []);
    byUnit.get(n)!.push(t);
  }
  const units = Array.from(new Set([...Array.from({ length: unitCount }, (_, i) => i + 1), ...Array.from(byUnit.keys()).filter((n): n is number => n != null)])).sort((a, b) => a - b);
  const questions: PaperQuestion[] = [];
  for (const unit of units) {
    const list = byUnit.get(unit) || [];
    if (!list.length) continue;
    const parts: Slot[] = [{ topic: list[0], alternative: list[2] }];
    if (list[1]) parts.push({ topic: list[1], alternative: list[3] });
    questions.push({ unit, parts });
  }
  const unplaced = byUnit.get(null) || [];
  if (unplaced.length) questions.push({ unit: null, parts: unplaced.slice(0, 2).map((t) => ({ topic: t })) });
  return questions;
}

export function WebPredictedPaper({ subject, branch }: { subject: SubjectDetail; branch?: Branch }) {
  const { colors } = useTheme();
  const s = useWebStyles();
  const branchLabel = branch?.shortName || subject.branchId.toUpperCase();
  const paperCount = visiblePapers(subject.papers).length;
  const { analytics, topics, loading, progress, problem } = useImportantTopics(subject);
  const exam = nextExamLabel();
  const questions = useMemo(() => buildPredictedPaper(topics, (subject.syllabus || []).length), [topics, subject.syllabus]);
  const sourceCount = analytics?.sourcePaperCount || paperCount;

  return (
    <WebPage>
      <PageHead
        title={`${subject.code} ${subject.name} predicted paper ${exam} – RGPV ${branchLabel}`}
        description={`Predicted RGPV ${exam} paper for ${subject.code} ${subject.name}, built from the questions that repeat most in ${paperCount} previous year papers.`}
      />
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: branchLabel, href: branchPath(subject.branchId) },
          { label: `Semester ${subject.semester}`, href: branchPath(subject.branchId, subject.semester) },
          { label: subject.code, href: subjectPath(subject) },
          { label: "Predicted paper" },
        ]}
      />
      <Text style={s.h1}>Predicted paper · {exam}</Text>
      <Text style={[s.lead, { marginTop: 8 }]}>
        {subject.code} {subject.name}. Built from the topics that repeat most in {sourceCount} past {sourceCount === 1 ? "paper" : "papers"}. It is a prediction, not a guarantee, so study the full syllabus too.
      </Text>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
        <Pressable onPress={() => router.push(importantQuestionsPath(subject) as any)} style={({ hovered }: any) => [s.btn, hovered && s.btnHover]}>
          <Feather name="star" size={15} color={colors.text} />
          <Text style={s.btnText}>All important questions</Text>
        </Pressable>
        <Pressable onPress={() => typeof window !== "undefined" && window.print()} style={({ hovered }: any) => [s.btn, hovered && s.btnHover]}>
          <Feather name="printer" size={15} color={colors.text} />
          <Text style={s.btnText}>Print</Text>
        </Pressable>
        <ShareButtons title={`${subject.code} ${subject.name} predicted paper ${exam}`} />
      </View>

      <View style={{ marginTop: 28 }}>
        {!analytics || !questions.length ? (
          <AnalysisStatus loading={loading} progress={progress} problem={problem} paperCount={paperCount} />
        ) : (
          <View style={[s.card, { padding: 24, gap: 22 }]}>
            <View style={{ alignItems: "center", gap: 4, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.cardBorder }}>
              <Text style={s.muted}>B.Tech · Semester {subject.semester} · {branch?.name || branchLabel}</Text>
              <Text style={[s.strong, { fontSize: 18, textAlign: "center" }]}>
                {subject.code} {subject.name}
              </Text>
              <Text style={s.muted}>Predicted for the {exam} exam · Attempt all questions, one per unit</Text>
            </View>
            {questions.map((q, qi) => (
              <View key={qi} style={{ gap: 10 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Text style={[s.strong, { fontSize: 16 }]}>Q{qi + 1}.</Text>
                  {q.unit ? <Pill label={`UNIT ${q.unit}`} /> : <Pill label="OTHER TOPICS" tone="muted" />}
                </View>
                {q.parts.map((part, pi) => (
                  <View key={pi} style={{ gap: 6, paddingLeft: 14 }}>
                    <QuestionLine label={`${String.fromCharCode(97 + pi)})`} topic={part.topic} paperCount={sourceCount} />
                    {part.alternative ? (
                      <>
                        <Text style={[s.muted, { paddingLeft: 26, fontFamily: "Inter_600SemiBold" }]}>OR</Text>
                        <QuestionLine label="" topic={part.alternative} paperCount={sourceCount} />
                      </>
                    ) : null}
                  </View>
                ))}
              </View>
            ))}
          </View>
        )}
      </View>
    </WebPage>
  );
}

function QuestionLine({ label, topic, paperCount }: { label: string; topic: PyqImportantTopic; paperCount: number }) {
  const s = useWebStyles();
  return (
    <View style={{ flexDirection: "row", gap: 10 }}>
      <Text style={[s.strong, { width: 16 }]}>{label}</Text>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={s.body}>{topic.sampleQuestion || `Explain ${topic.topic}.`}</Text>
        <View style={{ flexDirection: "row", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          {topic.priority ? <Pill label={topic.priority.toUpperCase()} tone={priorityTone(topic.priority) as any} /> : null}
          <Text style={s.muted}>{askedText(topic, paperCount)}</Text>
        </View>
      </View>
    </View>
  );
}
