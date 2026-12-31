import React, { useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import type { Branch, PyqImportantTopic } from "@/lib/rgpv-data";
import { branchPath, importantQuestionsPath, subjectPath } from "@shared/web-links";
import { Breadcrumbs, PageHead, ShareButtons, WebPage, useWebStyles } from "./ui";
import { visiblePapers, type SubjectDetail } from "./subject-data";
import { AnalysisStatus, askedText, unitNumberOf, useImportantTopics } from "./WebImportantQuestions";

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
      <h1>{subject.code} {subject.name}: predicted paper for {exam}</h1>
      <p className="rr-sub">
        Made from the topics asked most in {sourceCount} past {sourceCount === 1 ? "paper" : "papers"}. The real paper can be different, so study the full syllabus too.
      </p>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
        <Pressable onPress={() => router.push(importantQuestionsPath(subject) as any)} style={({ hovered }: any) => [s.btn, hovered && s.btnHover]}>
          <Text style={s.btnText}>All important questions</Text>
        </Pressable>
        <Pressable onPress={() => typeof window !== "undefined" && window.print()} style={({ hovered }: any) => [s.btn, hovered && s.btnHover]}>
          <Text style={s.btnText}>Print</Text>
        </Pressable>
        <ShareButtons title={`${subject.code} ${subject.name} predicted paper ${exam}`} />
      </View>

      {!analytics || !questions.length ? (
        <AnalysisStatus loading={loading} progress={progress} problem={problem} paperCount={paperCount} />
      ) : (
        <article className="rr-exam">
          <header>
            <p>B.Tech, semester {subject.semester}, {branch?.name || branchLabel}</p>
            <h2>{subject.code} {subject.name}</h2>
            <p>Predicted for {exam}. Attempt all questions, one from each unit.</p>
          </header>
          {questions.map((q, qi) => (
            <section key={qi}>
              <h3>{qi + 1}. {q.unit ? `Unit ${q.unit}` : "Other topics"}</h3>
              {q.parts.map((part, pi) => (
                <React.Fragment key={pi}>
                  <QuestionLine label={`${String.fromCharCode(97 + pi)})`} topic={part.topic} paperCount={sourceCount} />
                  {part.alternative ? (
                    <>
                      <p className="rr-or">OR</p>
                      <QuestionLine label="" topic={part.alternative} paperCount={sourceCount} />
                    </>
                  ) : null}
                </React.Fragment>
              ))}
            </section>
          ))}
        </article>
      )}
    </WebPage>
  );
}

function QuestionLine({ label, topic, paperCount }: { label: string; topic: PyqImportantTopic; paperCount: number }) {
  return (
    <div className="rr-q">
      <span>{label}</span>
      <div>
        {topic.sampleQuestion || `Explain ${topic.topic}.`}
        <span className="rr-where">{askedText(topic, paperCount)}</span>
      </div>
    </div>
  );
}
