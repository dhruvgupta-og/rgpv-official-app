import React, { useEffect } from "react";
import { ActivityIndicator, Linking, Pressable, Text, View, useWindowDimensions } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather, Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/lib/theme";
import { useBookmarks } from "@/lib/bookmarks";
import type { Branch, Subject } from "@/lib/rgpv-data";
import {
  branchPath,
  importantQuestionsPath,
  midSemPath,
  predictedPaperPath,
  subjectPath,
  unitNotesPath,
} from "@shared/web-links";
import { Breadcrumbs, PageHead, Pill, SectionHeading, ShareButtons, StateBox, WebPage, useWebStyles } from "./ui";
import { examLabel, openPaper } from "./open-paper";
import { useColleges } from "./WebMidSem";
import { sortPapersNewest, useAnalytics, useBranch, useBranchSubjects, useSubjectDetail, visiblePapers, type SubjectDetail } from "./subject-data";

/** The website's subject page: exam prep, papers, syllabus units with notes, and other subjects. */
export function WebSubject({ subject, branch }: { subject: SubjectDetail; branch?: Branch }) {
  const { colors } = useTheme();
  const s = useWebStyles();
  const { width } = useWindowDimensions();
  const wide = width >= 860;
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const bookmarked = isBookmarked(subject.id);

  // Links from the home page can open the page at its papers or syllabus (?section=syllabus).
  const { section } = useLocalSearchParams<{ section?: string }>();
  useEffect(() => {
    if (!section) return;
    const timer = setTimeout(() => document.getElementById(`subject-${section}`)?.scrollIntoView(), 50);
    return () => clearTimeout(timer);
  }, [section, subject.id]);

  const papers = sortPapersNewest(visiblePapers(subject.papers));
  const units = [...(subject.syllabus || [])].sort((a, b) => a.unitNumber - b.unitNumber);
  const { data: analyticsResult } = useAnalytics(subject.id);
  const topics = analyticsResult?.analytics?.importantTopics || [];
  const { data: colleges = [] } = useColleges();
  const { data: branchSubjects = [] } = useBranchSubjects(subject.branchId);
  const siblings = branchSubjects
    .filter((x) => Number(x.semester) === Number(subject.semester) && x.id !== subject.id)
    .sort((a, b) => a.code.localeCompare(b.code));

  const branchLabel = branch?.shortName || subject.branchId.toUpperCase();
  const years = papers.map((p) => Number(p.year)).filter(Boolean);
  const yearRange = years.length ? `${Math.min(...years)} to ${Math.max(...years)}` : "";
  const description = `${subject.code} ${subject.name} for RGPV ${branchLabel} semester ${subject.semester}: unit-wise syllabus, ${papers.length} previous year papers${yearRange ? ` (${yearRange})` : ""}, important questions and short notes.`;

  const prepCards = [
    {
      icon: "target" as const,
      title: "Predicted paper",
      body: papers.length
        ? `Built from the questions that came up most in ${papers.length} past papers.`
        : "Appears once past papers are added.",
      href: predictedPaperPath(subject),
    },
    {
      icon: "star" as const,
      title: "Important questions",
      body: topics.length ? `${topics.length} topics ranked by how often they were asked.` : "Repeated questions first, then every unit.",
      href: importantQuestionsPath(subject),
    },
    {
      icon: "book-open" as const,
      title: "Short notes",
      body: units.length ? `${units.length} units of quick revision notes.` : "Notes appear once the syllabus is added.",
      href: units.length ? unitNotesPath(subject, units[0].unitNumber) : undefined,
    },
    {
      icon: "home" as const,
      title: "Mid sem papers",
      body: colleges.length
        ? `Select your college to see its mid sem papers. ${colleges.length} colleges added.`
        : "Select your college to see its mid sem papers.",
      href: midSemPath(subject),
    },
  ];

  return (
    <WebPage>
      <PageHead title={`${subject.code} ${subject.name} – RGPV ${branchLabel} Sem ${subject.semester} syllabus, papers, notes`} description={description} />
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: branchLabel, href: branchPath(subject.branchId) },
          { label: `Semester ${subject.semester}`, href: branchPath(subject.branchId, subject.semester) },
          { label: subject.code },
        ]}
      />

      <View style={{ flexDirection: wide ? "row" : "column", gap: 16, alignItems: wide ? "flex-end" : "flex-start" }}>
        <View style={{ flex: 1, gap: 8 }}>
          <Pill label={subject.code} tone="accent" />
          <Text style={s.h1}>{subject.name}</Text>
          <Text style={s.lead}>
            {branch?.name || branchLabel} · Semester {subject.semester} · {papers.length} {papers.length === 1 ? "paper" : "papers"}
            {units.length ? ` · ${units.length} units` : ""}
          </Text>
        </View>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <Pressable onPress={() => router.push(midSemPath(subject) as any)} style={({ hovered }: any) => [s.primaryBtn, hovered && { opacity: 0.9 }]}>
            <Feather name="file-text" size={15} color={colors.onPrimary} />
            <Text style={s.primaryBtnText}>Mid Sem papers</Text>
          </Pressable>
          <Pressable onPress={() => toggleBookmark(subject.id)} style={({ hovered }: any) => [s.btn, hovered && s.btnHover]}>
            <Ionicons name={bookmarked ? "bookmark" : "bookmark-outline"} size={15} color={bookmarked ? colors.primary : colors.text} />
            <Text style={s.btnText}>{bookmarked ? "Saved" : "Save"}</Text>
          </Pressable>
          <ShareButtons title={`${subject.code} ${subject.name} – RGPV papers and syllabus`} />
        </View>
      </View>

      <SectionHeading title="Preparing for the exam" subtitle="Start here if your exam is close" />
      <View style={s.grid}>
        {prepCards.map((c) => (
          <Pressable
            key={c.title}
            disabled={!c.href}
            onPress={() => c.href && router.push(c.href as any)}
            style={({ hovered }: any) => [s.card, { flexBasis: 240, flexGrow: 1, padding: 18, gap: 8 }, hovered && c.href && { borderColor: colors.primary }]}
          >
            <View style={s.iconBox}>
              <Feather name={c.icon} size={18} color={colors.primary} />
            </View>
            <Text style={s.strong}>{c.title}</Text>
            <Text style={s.body}>{c.body}</Text>
            {c.href ? <Text style={s.link}>Open →</Text> : null}
          </Pressable>
        ))}
      </View>

      <View nativeID="subject-papers" />
      <SectionHeading title="Previous year papers" subtitle={papers.length ? `${papers.length} papers${yearRange ? `, ${yearRange}` : ""}` : undefined} />
      {papers.length === 0 ? (
        <StateBox icon="file-text" title="No papers yet" body="Papers for this subject will be added soon." />
      ) : (
        <View style={[s.card, { overflow: "hidden" }]}>
          {papers.map((p, i) => (
            <Pressable
              key={p.id}
              onPress={() => openPaper(p, subject)}
              style={({ hovered }: any) => [s.row, i === papers.length - 1 && { borderBottomWidth: 0 }, hovered && s.rowHover]}
            >
              <View style={s.iconBox}>
                <Feather name="file-text" size={18} color={colors.primary} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={s.strong}>
                  {p.month} {p.year}
                </Text>
                <Text style={s.muted}>{examLabel(p.examType)} exam</Text>
              </View>
              <Text style={s.link}>{p.pdfPath ? "Open PDF" : "Coming soon"}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <View nativeID="subject-syllabus" />
      <SectionHeading title="Syllabus" subtitle={units.length ? "Official RGPV syllabus, unit by unit" : undefined} />
      {units.length === 0 ? (
        <StateBox icon="layers" title="Syllabus coming soon" body="The unit-wise syllabus for this subject hasn't been added yet." />
      ) : (
        <View style={{ gap: 12 }}>
          {units.map((u) => (
            <View key={u.id ?? u.unitNumber} style={[s.card, { padding: 18, gap: 10 }]}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <Pill label={`Unit ${u.unitNumber}`} />
                <Text style={[s.strong, { flex: 1 }]}>{u.title}</Text>
                <Pressable onPress={() => router.push(unitNotesPath(subject, u.unitNumber) as any)}>
                  <Text style={s.link}>Unit {u.unitNumber} notes →</Text>
                </Pressable>
              </View>
              <Text style={s.body}>{(u.topics || []).join(" · ")}</Text>
            </View>
          ))}
        </View>
      )}

      {(subject.videos || []).length > 0 && (
        <>
          <SectionHeading title="Video lectures" />
          <View style={s.grid}>
            {(subject.videos || []).map((v) => (
              <Pressable
                key={v.id}
                onPress={() => Linking.openURL(v.url)}
                style={({ hovered }: any) => [s.card, { flexBasis: 280, flexGrow: 1, padding: 16, flexDirection: "row", gap: 12, alignItems: "center" }, hovered && s.rowHover]}
              >
                <Ionicons name="logo-youtube" size={22} color="#FF0000" />
                <Text style={[s.strong, { flex: 1 }]} numberOfLines={2}>
                  {v.title}
                </Text>
              </Pressable>
            ))}
          </View>
        </>
      )}

      {siblings.length > 0 && (
        <>
          <SectionHeading title={`Other semester ${subject.semester} subjects`} subtitle={branch?.name} />
          <View style={s.grid}>
            {siblings.map((x: Subject) => (
              <Pressable
                key={x.id}
                onPress={() => router.push(subjectPath(x) as any)}
                style={({ hovered }: any) => [s.card, { flexBasis: 260, flexGrow: 1, padding: 14, gap: 6 }, hovered && { borderColor: colors.primary }]}
              >
                <Pill label={x.code} tone="muted" />
                <Text style={s.strong} numberOfLines={2}>
                  {x.name}
                </Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
    </WebPage>
  );
}

/** /subject/:id on the website (older links): the same page as the clean link. */
export function WebSubjectById({ id }: { id: string }) {
  const { colors } = useTheme();
  const { data: subject, isLoading } = useSubjectDetail(id);
  const { data: branch } = useBranch(subject?.branchId);
  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }
  if (!subject) {
    return (
      <WebPage>
        <StateBox icon="search" title="Subject not found" body="Pick your branch and semester on the home page to find the subject." />
      </WebPage>
    );
  }
  return <WebSubject subject={subject} branch={branch} />;
}
