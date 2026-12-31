import React from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useTheme } from "@/lib/theme";
import type { Branch } from "@/lib/rgpv-data";
import { branchPath, importantQuestionsPath, parseUnitSlug, subjectPath, unitNotesPath } from "@shared/web-links";
import { Breadcrumbs, PageHead, SectionHeading, ShareButtons, SiteLink, StateBox, WebPage, useWebStyles } from "./ui";
import type { SubjectDetail } from "./subject-data";

type UnitNotes = {
  unitTitle?: string;
  summary?: string;
  sections?: { heading: string; points: string[] }[];
  keyTerms?: { term: string; meaning: string }[];
  examTips?: string[];
  updatedAt?: string;
};

type UnitNotesResponse = { notes: UnitNotes | null; status: string; reason?: string };

export function WebUnitNotes({ subject, branch }: { subject: SubjectDetail; branch?: Branch }) {
  const { colors } = useTheme();
  const s = useWebStyles();
  const params = useLocalSearchParams<{ unit: string }>();
  const unitNumber = parseUnitSlug(params.unit);
  const units = [...(subject.syllabus || [])].sort((a, b) => a.unitNumber - b.unitNumber);
  const unit = units.find((u) => u.unitNumber === unitNumber);
  const index = unit ? units.indexOf(unit) : -1;
  const prev = index > 0 ? units[index - 1] : undefined;
  const next = index >= 0 && index < units.length - 1 ? units[index + 1] : undefined;
  const branchLabel = branch?.shortName || subject.branchId.toUpperCase();

  const { data, isLoading, error } = useQuery<UnitNotesResponse>({
    queryKey: [`/api/subjects/${subject.id}/units/${unitNumber}/notes?generate=1`],
    enabled: !!unit,
  });
  const notes = data?.notes;

  const crumbs = [
    { label: "Home", href: "/" },
    { label: branchLabel, href: branchPath(subject.branchId) },
    { label: `Semester ${subject.semester}`, href: branchPath(subject.branchId, subject.semester) },
    { label: subject.code, href: subjectPath(subject) },
    { label: `Unit ${unitNumber ?? "?"} notes` },
  ];

  if (!unit) {
    return (
      <WebPage>
        <Breadcrumbs items={crumbs} />
        <StateBox title="Unit not found" body="This subject doesn't have that unit in its syllabus." />
      </WebPage>
    );
  }

  return (
    <WebPage>
      <PageHead
        title={`${subject.code} Unit ${unit.unitNumber} notes: ${unit.title} – RGPV ${branchLabel}`}
        description={`Short notes for ${subject.code} ${subject.name} Unit ${unit.unitNumber} (${unit.title}): ${(unit.topics || []).slice(0, 6).join(", ")}.`}
      />
      <Breadcrumbs items={crumbs} />
      <h1>{subject.code} unit {unit.unitNumber}: {unit.title}</h1>
      <p className="rr-sub">Short notes for {subject.name}, following the official RGPV syllabus.</p>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
        <Pressable onPress={() => router.push(importantQuestionsPath(subject) as any)} style={({ hovered }: any) => [s.btn, hovered && s.btnHover]}>
          <Text style={s.btnText}>Important questions</Text>
        </Pressable>
        <ShareButtons title={`${subject.code} Unit ${unit.unitNumber} notes: ${unit.title}`} />
      </View>

      <SectionHeading title="Topics in this unit" />
      <p className="rr-sub" style={{ paddingTop: 8 }}>{(unit.topics || []).join(", ")}</p>

      <SectionHeading title="Notes" />
      {isLoading ? (
        <StateBox
          title="Writing the notes"
          body="Notes for a unit are prepared the first time someone opens it. This takes a few seconds."
          action={<ActivityIndicator color={colors.primary} style={{ marginTop: 8 }} />}
        />
      ) : !notes ? (
        <StateBox
          title="Notes coming soon"
          body={
            error || data?.status === "generation_failed"
              ? "The notes couldn't be prepared right now. Please try again in a little while."
              : "Notes for this unit aren't ready yet. Use the topic list above with the past papers in the meantime."
          }
        />
      ) : (
        <article className="rr-notes">
          {notes.summary ? <p style={{ paddingTop: 16 }}>{notes.summary}</p> : null}
          {(notes.sections || []).map((sec, i) => (
            <section key={i}>
              <h3>{sec.heading}</h3>
              <ul>{(sec.points || []).map((p, j) => <li key={j}>{p}</li>)}</ul>
            </section>
          ))}
          {(notes.keyTerms || []).length > 0 && (
            <section>
              <h3>Key terms</h3>
              <dl>
                {(notes.keyTerms || []).map((k, i) => (
                  <React.Fragment key={i}><dt>{k.term}</dt><dd>{k.meaning}</dd></React.Fragment>
                ))}
              </dl>
            </section>
          )}
          {(notes.examTips || []).length > 0 && (
            <section>
              <h3>For the exam</h3>
              <ul>{(notes.examTips || []).map((t, i) => <li key={i}>{t}</li>)}</ul>
            </section>
          )}
          <p className="rr-muted" style={{ marginTop: 24, fontSize: 14 }}>These notes are generated from the syllabus to help you revise. Check them against your textbook.</p>
        </article>
      )}

      <nav aria-label="Other units" className="rr-next rr-noprint">
        {prev ? <span>Previous: <SiteLink href={unitNotesPath(subject, prev.unitNumber)}>Unit {prev.unitNumber}, {prev.title}</SiteLink></span> : <span />}
        {next ? <span>Next: <SiteLink href={unitNotesPath(subject, next.unitNumber)}>Unit {next.unitNumber}, {next.title}</SiteLink></span> : null}
      </nav>
    </WebPage>
  );
}
