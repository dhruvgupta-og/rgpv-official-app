import React from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { useTheme } from "@/lib/theme";
import type { Branch } from "@/lib/rgpv-data";
import { branchPath, importantQuestionsPath, parseUnitSlug, subjectPath, unitNotesPath } from "@shared/web-links";
import { Breadcrumbs, PageHead, Pill, SectionHeading, ShareButtons, StateBox, WebPage, useWebStyles } from "./ui";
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
        <StateBox icon="book-open" title="Unit not found" body="This subject doesn't have that unit in its syllabus." />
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
      <Pill label={`UNIT ${unit.unitNumber} · ${subject.code}`} tone="accent" />
      <Text style={[s.h1, { marginTop: 8 }]}>{unit.title}</Text>
      <Text style={[s.lead, { marginTop: 8 }]}>Short notes for {subject.name}, written from the official RGPV syllabus.</Text>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
        <Pressable onPress={() => router.push(importantQuestionsPath(subject) as any)} style={({ hovered }: any) => [s.btn, hovered && s.btnHover]}>
          <Feather name="star" size={15} color={colors.text} />
          <Text style={s.btnText}>Important questions</Text>
        </Pressable>
        <ShareButtons title={`${subject.code} Unit ${unit.unitNumber} notes: ${unit.title}`} />
      </View>

      <SectionHeading title="Topics in this unit" />
      <View style={[s.card, { padding: 18, flexDirection: "row", flexWrap: "wrap", gap: 8 }]}>
        {(unit.topics || []).map((t, i) => (
          <View key={i} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: colors.cardLight }}>
            <Text style={{ fontFamily: "Inter_500Medium", fontSize: 13, color: colors.text }}>{t}</Text>
          </View>
        ))}
      </View>

      <SectionHeading title="Short notes" />
      {isLoading ? (
        <StateBox
          icon="edit-3"
          title="Writing the notes…"
          body="Notes for a unit are prepared the first time someone opens it. This takes a few seconds."
          action={<ActivityIndicator color={colors.primary} style={{ marginTop: 8 }} />}
        />
      ) : !notes ? (
        <StateBox
          icon="book-open"
          title="Notes coming soon"
          body={
            error || data?.status === "generation_failed"
              ? "The notes couldn't be prepared right now. Please try again in a little while."
              : "Notes for this unit aren't ready yet. Use the topic list above with the past papers in the meantime."
          }
        />
      ) : (
        <View style={{ gap: 12 }}>
          {notes.summary ? (
            <View style={[s.card, { padding: 18, borderLeftWidth: 4, borderLeftColor: colors.primary }]}>
              <Text style={s.body}>{notes.summary}</Text>
            </View>
          ) : null}
          {(notes.sections || []).map((sec, i) => (
            <View key={i} style={[s.card, { padding: 18, gap: 8 }]}>
              <Text style={s.strong}>{sec.heading}</Text>
              {(sec.points || []).map((p, j) => (
                <View key={j} style={{ flexDirection: "row", gap: 8 }}>
                  <Text style={[s.body, { color: colors.primary }]}>•</Text>
                  <Text style={[s.body, { flex: 1 }]}>{p}</Text>
                </View>
              ))}
            </View>
          ))}
          {(notes.keyTerms || []).length > 0 && (
            <View style={[s.card, { padding: 18, gap: 8 }]}>
              <Text style={s.strong}>Key terms</Text>
              {(notes.keyTerms || []).map((k, i) => (
                <Text key={i} style={s.body}>
                  <Text style={{ fontFamily: "Inter_600SemiBold", color: colors.text }}>{k.term}: </Text>
                  {k.meaning}
                </Text>
              ))}
            </View>
          )}
          {(notes.examTips || []).length > 0 && (
            <View style={[s.card, { padding: 18, gap: 8, backgroundColor: colors.accent + "12", borderColor: colors.accent + "55" }]}>
              <Text style={s.strong}>Exam tips</Text>
              {(notes.examTips || []).map((t, i) => (
                <View key={i} style={{ flexDirection: "row", gap: 8 }}>
                  <Feather name="check" size={15} color={colors.accent} style={{ marginTop: 3 }} />
                  <Text style={[s.body, { flex: 1 }]}>{t}</Text>
                </View>
              ))}
            </View>
          )}
          <Text style={s.muted}>These notes are generated from the syllabus to help you revise. Check them against your textbook.</Text>
        </View>
      )}

      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12, marginTop: 28, flexWrap: "wrap" }}>
        {prev ? (
          <Pressable onPress={() => router.push(unitNotesPath(subject, prev.unitNumber) as any)} style={({ hovered }: any) => [s.card, { padding: 14, flexBasis: 260, flexGrow: 1 }, hovered && { borderColor: colors.primary }]}>
            <Text style={s.muted}>← Unit {prev.unitNumber}</Text>
            <Text style={s.strong} numberOfLines={1}>{prev.title}</Text>
          </Pressable>
        ) : <View style={{ flexBasis: 260, flexGrow: 1 }} />}
        {next ? (
          <Pressable onPress={() => router.push(unitNotesPath(subject, next.unitNumber) as any)} style={({ hovered }: any) => [s.card, { padding: 14, flexBasis: 260, flexGrow: 1, alignItems: "flex-end" }, hovered && { borderColor: colors.primary }]}>
            <Text style={s.muted}>Unit {next.unitNumber} →</Text>
            <Text style={s.strong} numberOfLines={1}>{next.title}</Text>
          </Pressable>
        ) : null}
      </View>
    </WebPage>
  );
}
