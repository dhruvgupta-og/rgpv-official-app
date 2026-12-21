import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { Feather, Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/lib/theme";
import { importantQuestionsPath, predictedPaperPath, subjectPath } from "@shared/web-links";
import { Breadcrumbs, PageHead, ShareButtons } from "./ui";
import { examLabel, openPaper, saveLastRead } from "./open-paper";
import { sortPapersNewest, useBranch, useBranchSubjects, useSubjectDetail, visiblePapers } from "./subject-data";

const ZOOM_STEPS = [50, 75, 100, 125, 150, 200];

/**
 * The website's paper page: the PDF with zoom and full screen, plus links to the subject's other
 * papers, its syllabus, important questions and the next subject.
 */
export function WebPdfPage({
  url,
  rawUrlParam,
  title,
  subjectId,
  paperId,
}: {
  url: string;
  rawUrlParam: string;
  title: string;
  subjectId?: string;
  paperId?: string;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { width } = useWindowDimensions();
  const wide = width >= 1000;
  const frameRef = useRef<View>(null);
  const [zoom, setZoom] = useState(100);

  const { data: subject } = useSubjectDetail(subjectId);
  const { data: branch } = useBranch(subject?.branchId);
  const { data: branchSubjects = [] } = useBranchSubjects(subject?.branchId);

  useEffect(() => {
    if (!url) return;
    saveLastRead({ url: rawUrlParam, title, subjectId, paperId, at: Date.now() });
  }, [url, rawUrlParam, title, subjectId, paperId]);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace(subject ? (subjectPath(subject) as any) : "/"));
  const zoomIndex = ZOOM_STEPS.indexOf(zoom);
  const frameSrc = url ? `${url.split("#")[0]}#zoom=${zoom}` : "";

  const enterFullScreen = () => {
    const el = frameRef.current as unknown as HTMLElement | null;
    el?.requestFullscreen?.().catch(() => window.open(url, "_blank", "noopener"));
  };

  const otherPapers = subject ? sortPapersNewest(visiblePapers(subject.papers)).filter((p) => String(p.id) !== paperId) : [];
  const semesterSubjects = subject
    ? branchSubjects.filter((x) => Number(x.semester) === Number(subject.semester)).sort((a, b) => a.code.localeCompare(b.code))
    : [];
  const nextSubject = subject ? semesterSubjects[semesterSubjects.findIndex((x) => x.id === subject.id) + 1] : undefined;

  const related = subject ? (
    <View style={[styles.side, wide ? { width: 300 } : { marginTop: 16 }]}>
      <Text style={styles.sideHeading}>More from {subject.code}</Text>
      {[
        { icon: "layers" as const, label: "Syllabus and all papers", href: subjectPath(subject) },
        { icon: "star" as const, label: "Important questions", href: importantQuestionsPath(subject) },
        { icon: "target" as const, label: "Predicted paper", href: predictedPaperPath(subject) },
      ].map((l) => (
        <Pressable key={l.label} onPress={() => router.push(l.href as any)} style={({ hovered }: any) => [styles.sideLink, hovered && styles.hover]}>
          <Feather name={l.icon} size={15} color={colors.primary} />
          <Text style={styles.sideLinkText}>{l.label}</Text>
        </Pressable>
      ))}
      {otherPapers.length > 0 && (
        <>
          <Text style={[styles.sideHeading, { marginTop: 14 }]}>Other papers</Text>
          {otherPapers.slice(0, 8).map((p) => (
            <Pressable key={p.id} onPress={() => openPaper(p, subject)} style={({ hovered }: any) => [styles.sideLink, hovered && styles.hover]}>
              <Feather name="file-text" size={15} color={colors.textMuted} />
              <Text style={styles.sideLinkText}>
                {p.month} {p.year}
              </Text>
              <Text style={styles.sideMeta}>{examLabel(p.examType)}</Text>
            </Pressable>
          ))}
        </>
      )}
      {nextSubject && (
        <>
          <Text style={[styles.sideHeading, { marginTop: 14 }]}>Next subject</Text>
          <Pressable onPress={() => router.push(subjectPath(nextSubject) as any)} style={({ hovered }: any) => [styles.sideLink, hovered && styles.hover]}>
            <Feather name="arrow-right" size={15} color={colors.primary} />
            <Text style={styles.sideLinkText} numberOfLines={2}>
              {nextSubject.code} {nextSubject.name}
            </Text>
          </Pressable>
        </>
      )}
    </View>
  ) : null;

  const viewer = (
    <View style={[styles.viewerCol, !wide && { height: 720, flex: undefined }]}>
      <View style={styles.toolbar}>
        <Pressable
          disabled={zoomIndex <= 0}
          onPress={() => setZoom(ZOOM_STEPS[Math.max(0, zoomIndex - 1)])}
          style={({ hovered }: any) => [styles.toolBtn, hovered && styles.hover, zoomIndex <= 0 && { opacity: 0.4 }]}
          accessibilityLabel="Zoom out"
        >
          <Feather name="zoom-out" size={16} color={colors.text} />
        </Pressable>
        <Text style={styles.zoomText}>{zoom}%</Text>
        <Pressable
          disabled={zoomIndex >= ZOOM_STEPS.length - 1}
          onPress={() => setZoom(ZOOM_STEPS[Math.min(ZOOM_STEPS.length - 1, zoomIndex + 1)])}
          style={({ hovered }: any) => [styles.toolBtn, hovered && styles.hover, zoomIndex >= ZOOM_STEPS.length - 1 && { opacity: 0.4 }]}
          accessibilityLabel="Zoom in"
        >
          <Feather name="zoom-in" size={16} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable onPress={enterFullScreen} style={({ hovered }: any) => [styles.toolBtn, { width: "auto", paddingHorizontal: 10, flexDirection: "row", gap: 6 }, hovered && styles.hover]}>
          <Feather name="maximize" size={15} color={colors.text} />
          <Text style={styles.toolText}>Full screen</Text>
        </Pressable>
      </View>
      <View ref={frameRef} style={styles.frame}>
        {url ? (
          <iframe key={zoom} src={frameSrc} title={title} style={{ flex: 1, width: "100%", height: "100%", border: "none", background: "#fff" } as any} />
        ) : (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>PDF link not available</Text>
          </View>
        )}
      </View>
    </View>
  );

  const header = (
    <View style={styles.head}>
      <PageHead title={title} description={subject ? `RGPV ${subject.code} ${subject.name} previous year paper: ${title}.` : undefined} />
      {subject ? (
        <Breadcrumbs
          items={[
            { label: "Home", href: "/" },
            { label: branch?.shortName || subject.branchId.toUpperCase(), href: `/rgpv/${subject.branchId}` },
            { label: `Semester ${subject.semester}`, href: `/rgpv/${subject.branchId}/sem-${subject.semester}` },
            { label: subject.code, href: subjectPath(subject) },
            { label: "Paper" },
          ]}
        />
      ) : (
        <Pressable onPress={goBack} style={({ hovered }: any) => [styles.backLink, hovered && { opacity: 0.8 }]}>
          <Ionicons name="arrow-back" size={16} color={colors.primary} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
      )}
      <View style={styles.titleRow}>
        <View style={styles.fileIcon}>
          <Ionicons name="document-text-outline" size={22} color={colors.primary} />
        </View>
        <View style={{ flex: 1, minWidth: 220 }}>
          <Text style={styles.eyebrow}>Previous year paper</Text>
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
        </View>
        {url ? (
          <View style={styles.actions}>
            <ShareButtons title={`${title} – RGPV previous year paper`} />
            <Pressable onPress={() => window.open(url, "_blank", "noopener")} style={({ hovered }: any) => [styles.secondaryBtn, hovered && styles.hover]}>
              <Ionicons name="open-outline" size={16} color={colors.text} />
              <Text style={styles.secondaryText}>New tab</Text>
            </Pressable>
            <a href={url} target="_blank" rel="noopener" download style={{ textDecoration: "none" }}>
              <View style={styles.primaryBtn}>
                <Ionicons name="download-outline" size={16} color="#fff" />
                <Text style={styles.primaryText}>Download</Text>
              </View>
            </a>
          </View>
        ) : null}
      </View>
    </View>
  );

  if (wide) {
    return (
      <View style={styles.page}>
        {header}
        <View style={{ flex: 1, flexDirection: "row", gap: 16, minHeight: 0 }}>
          {viewer}
          {related ? <ScrollView style={{ flexGrow: 0 }}>{related}</ScrollView> : null}
        </View>
      </View>
    );
  }
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}>
      {header}
      {viewer}
      {related}
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 20, paddingBottom: 20 },
    head: { paddingTop: 20, paddingBottom: 14, gap: 10 },
    backLink: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start" },
    backText: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: colors.primary },
    titleRow: { flexDirection: "row", alignItems: "center", gap: 14, flexWrap: "wrap" },
    fileIcon: {
      width: 46,
      height: 46,
      borderRadius: 12,
      backgroundColor: colors.primary + "1A",
      alignItems: "center",
      justifyContent: "center",
    },
    eyebrow: { fontFamily: "Inter_600SemiBold", fontSize: 12, letterSpacing: 0.8, textTransform: "uppercase", color: colors.textMuted },
    title: { fontFamily: "Inter_700Bold", fontSize: 22, letterSpacing: -0.3, color: colors.text, marginTop: 2 },
    actions: { flexDirection: "row", gap: 8, flexWrap: "wrap", alignItems: "center" },
    secondaryBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      height: 36,
      paddingHorizontal: 12,
      borderRadius: 9,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      backgroundColor: colors.card,
    },
    secondaryText: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: colors.text },
    primaryBtn: { flexDirection: "row", alignItems: "center", gap: 7, height: 36, paddingHorizontal: 14, borderRadius: 9, backgroundColor: colors.primary },
    primaryText: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: "#fff" },
    viewerCol: {
      flex: 1,
      minHeight: 480,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      backgroundColor: colors.card,
      overflow: "hidden",
    },
    toolbar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderBottomWidth: 1,
      borderBottomColor: colors.cardBorder,
    },
    toolBtn: { width: 32, height: 32, borderRadius: 8, alignItems: "center", justifyContent: "center" },
    toolText: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: colors.text },
    zoomText: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: colors.textSecondary, minWidth: 44, textAlign: "center" },
    hover: { backgroundColor: colors.cardLight },
    frame: { flex: 1, backgroundColor: colors.card },
    empty: { flex: 1, alignItems: "center", justifyContent: "center" },
    emptyText: { fontFamily: "Inter_500Medium", fontSize: 14, color: colors.textMuted },
    side: { gap: 4, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.cardBorder, backgroundColor: colors.card },
    sideHeading: { fontFamily: "Inter_600SemiBold", fontSize: 12, letterSpacing: 0.8, textTransform: "uppercase", color: colors.textMuted, marginBottom: 4 },
    sideLink: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, paddingHorizontal: 8, borderRadius: 8 },
    sideLinkText: { flex: 1, fontFamily: "Inter_500Medium", fontSize: 14, color: colors.text },
    sideMeta: { fontFamily: "Inter_400Regular", fontSize: 12, color: colors.textMuted },
  });
}
