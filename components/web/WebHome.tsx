import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { useTheme } from "@/lib/theme";
import { getStoredProfile } from "@/lib/profile-storage";
import type { Branch, Paper, Subject } from "@/lib/rgpv-data";
import { BranchIcon } from "./branch-icon";
import { WebFooter } from "./WebFooter";
import { WEB_CONTENT_MAX_WIDTH } from "./WebHeader";
import { examLabel, getLastRead, openPaper, reopenLastRead, type LastRead } from "./open-paper";
import { branchPath } from "@shared/web-links";
import { PageHead } from "./ui";

const MONTHS: Record<string, number> = {
  Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12,
};

function paperTime(p: Paper) {
  if (p.createdAt) {
    const t = Date.parse(p.createdAt);
    if (!Number.isNaN(t)) return t;
  }
  return Date.UTC(Number(p.year) || 0, (MONTHS[p.month] || 1) - 1);
}

function formatAdded(p: Paper) {
  if (!p.createdAt) return null;
  const d = new Date(p.createdAt);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/** The website's home page, laid out like a study-material portal. The phone app keeps its own home. */
export function WebHome() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const narrow = width < 640;
  const params = useLocalSearchParams<{ sem?: string }>();

  const { data: branches = [], isLoading: branchesLoading } = useQuery<Branch[]>({ queryKey: ["/api/branches"] });
  const { data: subjects = [] } = useQuery<Subject[]>({ queryKey: ["/api/subjects"] });
  const { data: papers = [], isLoading: papersLoading } = useQuery<Paper[]>({ queryKey: ["/api/papers"] });
  const { data: mostViewed = [] } = useQuery<Paper[]>({ queryKey: ["/api/papers?sort=views&limit=5"] });

  const [branchId, setBranchId] = useState("");
  const [sem, setSem] = useState(params.sem || "");

  const [lastRead, setLastRead] = useState<LastRead | null>(null);
  useEffect(() => {
    getLastRead().then(setLastRead);
  }, []);

  // Start the picker on the student's own branch when their profile has one.
  useEffect(() => {
    getStoredProfile()
      .then((p) => {
        if (p?.branchId) setBranchId((cur) => cur || p.branchId);
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (params.sem) setSem(params.sem);
  }, [params.sem]);

  const subjectsById = useMemo(() => {
    const map: Record<string, Subject> = {};
    subjects.forEach((s) => (map[s.id] = s));
    return map;
  }, [subjects]);
  const branchesById = useMemo(() => {
    const map: Record<string, Branch> = {};
    branches.forEach((b) => (map[b.id] = b));
    return map;
  }, [branches]);

  const visiblePapers = papers.filter((p) => p.examType?.toLowerCase() !== "back");
  const recent = [...visiblePapers].sort((a, b) => paperTime(b) - paperTime(a)).slice(0, 6);
  const popular = mostViewed.filter((p) => p.examType?.toLowerCase() !== "back").slice(0, 5);
  const latestAdded = recent[0] ? formatAdded(recent[0]) : null;
  const syllabusCount = subjects.filter((s) => (s.syllabus?.length ?? 0) > 0).length || subjects.length;

  const showSubjects = () => {
    if (!branchId) return;
    router.push(branchPath(branchId, sem || null) as any);
  };

  const selectStyle: React.CSSProperties = {
    width: "100%",
    height: 46,
    borderRadius: 10,
    border: `1px solid ${colors.cardBorder}`,
    background: colors.backgroundLight,
    color: colors.text,
    fontFamily: "Inter_500Medium, system-ui, sans-serif",
    fontSize: 15,
    padding: "0 12px",
    outline: "none",
    cursor: "pointer",
  };

  const paperRow = (p: Paper, i: number, list: Paper[]) => {
    const subject = subjectsById[p.subjectId];
    const branch = subject ? branchesById[subject.branchId] : undefined;
    const added = formatAdded(p);
    const type = examLabel(p.examType);
    return (
      <Pressable
        key={`${p.id}-${i}`}
        onPress={() => openPaper(p, subject)}
        style={({ hovered }: any) => [styles.paperRow, i === list.length - 1 && { borderBottomWidth: 0 }, hovered && styles.rowHover]}
      >
        <View style={styles.paperIcon}>
          <Feather name="file-text" size={18} color={colors.primary} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={styles.paperTitle} numberOfLines={1}>
            {subject ? `${subject.code} ${subject.name}` : p.subjectId}
          </Text>
          <Text style={styles.paperMeta} numberOfLines={1}>
            {[branch?.shortName, subject ? `Sem ${subject.semester}` : null, `${p.month} ${p.year}`, type].filter(Boolean).join(" · ")}
          </Text>
        </View>
        {added && !narrow && <Text style={styles.paperDate}>{added}</Text>}
        {narrow ? (
          <Feather name={p.pdfPath ? "chevron-right" : "clock"} size={18} color={colors.textMuted} />
        ) : (
          <View style={styles.openPill}>
            <Text style={styles.openPillText}>{p.pdfPath ? "Open PDF" : "Soon"}</Text>
          </View>
        )}
      </Pressable>
    );
  };

  const tiles = [
    { icon: "file-text" as const, title: "Previous year papers", body: `${visiblePapers.length.toLocaleString("en-IN")} papers from RGPV exams, opened right in your browser.` },
    { icon: "book-open" as const, title: "Unit-wise syllabus", body: `Official syllabus for ${syllabusCount.toLocaleString("en-IN")} subjects, split unit by unit.` },
    { icon: "layers" as const, title: "Branch and semester pages", body: `${branches.length} branches, semesters 1 to 8, every subject in one place.` },
    { icon: "trending-up" as const, title: "Important topics", body: "Topics that keep coming back in past papers, ranked on each subject page." },
    { icon: "play-circle" as const, title: "Video lectures", body: "Hand-picked lecture videos linked from each subject." },
    { icon: "bookmark" as const, title: "Bookmarks", body: "Save the subjects you study and find them again fast." },
  ];

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.pageContent}>
      <View style={styles.container}>
        <PageHead
          title="RGPV Resources – RGPV syllabus and previous year papers"
          description="Free RGPV B.Tech previous year question papers, unit-wise syllabus, important questions and short notes for every branch and semester 1 to 8."
        />
        {lastRead && (
          <Pressable onPress={() => reopenLastRead(lastRead)} style={({ hovered }: any) => [styles.resume, hovered && styles.rowHover]}>
            <View style={styles.paperIcon}>
              <Feather name="rotate-ccw" size={17} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.resumeLabel}>Continue where you left off</Text>
              <Text style={styles.paperTitle} numberOfLines={1}>{lastRead.title}</Text>
            </View>
            <Text style={styles.seeAll}>Open →</Text>
            <Pressable
              onPress={(e: any) => {
                e?.stopPropagation?.();
                setLastRead(null);
              }}
              hitSlop={8}
              accessibilityLabel="Hide"
            >
              <Feather name="x" size={16} color={colors.textMuted} />
            </Pressable>
          </Pressable>
        )}
        {/* Hero with branch and semester picker */}
        <View style={[styles.hero, wide && { flexDirection: "row", alignItems: "center" }]}>
          <View style={[styles.heroLeft, wide && { flex: 1.15 }]}>
            <View style={styles.eyebrow}>
              <View style={styles.eyebrowDot} />
              <Text style={styles.eyebrowText}>B.Tech · Semester 1 to 8</Text>
            </View>
            <Text style={[styles.h1, !wide && { fontSize: 34, lineHeight: 42 }]}>RGPV syllabus and previous year papers</Text>
            <Text style={styles.lead}>Free to read. Pick your branch and semester to see every subject, its syllabus and past papers.</Text>

            <View style={styles.picker}>
              <View style={[styles.pickerRow, !wide && width < 560 && { flexDirection: "column" }]}>
                <View style={styles.pickerField}>
                  <Text style={styles.pickerLabel}>Branch</Text>
                  <select value={branchId} onChange={(e) => setBranchId(e.target.value)} style={selectStyle} aria-label="Branch">
                    <option value="">Choose branch</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.shortName} · {b.name}
                      </option>
                    ))}
                  </select>
                </View>
                <View style={styles.pickerField}>
                  <Text style={styles.pickerLabel}>Semester</Text>
                  <select value={sem} onChange={(e) => setSem(e.target.value)} style={selectStyle} aria-label="Semester">
                    <option value="">All semesters</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={String(s)}>
                        Semester {s}
                      </option>
                    ))}
                  </select>
                </View>
              </View>
              <Pressable
                onPress={showSubjects}
                disabled={!branchId}
                style={({ hovered }: any) => [styles.cta, !branchId && { opacity: 0.5 }, hovered && branchId && { backgroundColor: colors.primaryDark }]}
              >
                <Text style={styles.ctaText}>Show subjects</Text>
                <Feather name="arrow-right" size={18} color="#fff" />
              </Pressable>
            </View>
          </View>

          {/* Preview of what a student gets */}
          <View style={[styles.preview, wide && { flex: 1 }]}>
            <View style={styles.statsRow}>
              {[
                { n: branches.length, l: "Branches" },
                { n: subjects.length, l: "Subjects" },
                { n: visiblePapers.length, l: "Papers" },
              ].map((s) => (
                <View key={s.l} style={styles.stat}>
                  <Text style={styles.statNum}>{s.n.toLocaleString("en-IN")}</Text>
                  <Text style={styles.statLabel}>{s.l}</Text>
                </View>
              ))}
            </View>
            {recent.slice(0, 2).map((p) => {
              const subject = subjectsById[p.subjectId];
              const branch = subject ? branchesById[subject.branchId] : undefined;
              return (
                <Pressable key={`pv-${p.id}`} onPress={() => openPaper(p, subject)} style={({ hovered }: any) => [styles.previewCard, hovered && styles.rowHover]}>
                  <View style={styles.previewTag}>
                    <Text style={styles.previewTagText}>{subject?.code || "PAPER"}</Text>
                  </View>
                  <Text style={styles.previewTitle} numberOfLines={1}>
                    {subject ? subject.name : p.subjectId}
                  </Text>
                  <Text style={styles.previewMeta}>
                    Previous year paper · {p.month} {p.year}
                    {branch ? ` · ${branch.shortName} Sem ${subject?.semester}` : ""}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Recently added papers */}
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <View>
              <Text style={styles.h2}>Recently added papers</Text>
              <Text style={styles.sectionSub}>{latestAdded ? `Updated ${latestAdded}` : "The newest papers on the site"}</Text>
            </View>
            <Pressable onPress={() => router.push("/rgpv/subjects")}>
              <Text style={styles.seeAll}>All subjects →</Text>
            </Pressable>
          </View>
          <View style={styles.listCard}>
            {papersLoading ? (
              <ActivityIndicator color={colors.primary} style={{ padding: 32 }} />
            ) : recent.length === 0 ? (
              <Text style={styles.empty}>No papers yet.</Text>
            ) : (
              recent.map(paperRow)
            )}
          </View>
        </View>

        {/* Browse by branch */}
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <View>
              <Text style={styles.h2}>Browse by branch</Text>
              <Text style={styles.sectionSub}>Every subject for semesters 1 to 8</Text>
            </View>
          </View>
          {branchesLoading ? (
            <ActivityIndicator color={colors.primary} style={{ padding: 32 }} />
          ) : (
            <View style={styles.grid}>
              {branches.map((b) => (
                <Pressable
                  key={b.id}
                  onPress={() => router.push(branchPath(b.id) as any)}
                  style={({ hovered }: any) => [styles.branchCard, hovered && { borderColor: colors.primary }]}
                >
                  <View style={[styles.branchIcon, { backgroundColor: b.color + "1F" }]}>
                    <BranchIcon icon={b.icon} color={b.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.branchShort}>{b.shortName}</Text>
                    <Text style={styles.branchName} numberOfLines={2}>{b.name}</Text>
                  </View>
                  <Feather name="chevron-right" size={18} color={colors.textMuted} />
                </Pressable>
              ))}
            </View>
          )}
        </View>

        {/* Most viewed */}
        {popular.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <View>
                <Text style={styles.h2}>Most viewed papers</Text>
                <Text style={styles.sectionSub}>What other students are opening</Text>
              </View>
            </View>
            <View style={styles.listCard}>{popular.map(paperRow)}</View>
          </View>
        )}

        {/* What you can open */}
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <View>
              <Text style={styles.h2}>What you can open</Text>
              <Text style={styles.sectionSub}>Everything is free to read</Text>
            </View>
          </View>
          <View style={styles.grid}>
            {tiles.map((t) => (
              <View key={t.title} style={styles.tile}>
                <View style={styles.tileIcon}>
                  <Feather name={t.icon} size={18} color={colors.primary} />
                </View>
                <Text style={styles.tileTitle}>{t.title}</Text>
                <Text style={styles.tileBody}>{t.body}</Text>
              </View>
            ))}
          </View>
        </View>

        <WebFooter />
      </View>
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.background },
    pageContent: { paddingHorizontal: 20 },
    container: { width: "100%", maxWidth: WEB_CONTENT_MAX_WIDTH - 40, alignSelf: "center" },
    hero: { paddingTop: 40, paddingBottom: 24, gap: 40 },
    resume: {
      marginTop: 20,
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.primary + "55",
      backgroundColor: colors.primary + "12",
    },
    resumeLabel: { fontFamily: "Inter_600SemiBold", fontSize: 12, color: colors.primary, marginBottom: 2 },
    heroLeft: { gap: 18 },
    eyebrow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      alignSelf: "flex-start",
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 999,
      backgroundColor: colors.primary + "1A",
      borderWidth: 1,
      borderColor: colors.primary + "40",
    },
    eyebrowDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent },
    eyebrowText: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: colors.primary },
    h1: { fontFamily: "Inter_700Bold", fontSize: 46, lineHeight: 54, letterSpacing: -1, color: colors.text },
    lead: { fontFamily: "Inter_400Regular", fontSize: 17, lineHeight: 26, color: colors.textSecondary, maxWidth: 560 },
    picker: {
      marginTop: 8,
      padding: 18,
      gap: 14,
      borderRadius: 16,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      maxWidth: 620,
    },
    pickerRow: { flexDirection: "row", gap: 12 },
    pickerField: { flex: 1, gap: 6 },
    pickerLabel: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: colors.textSecondary },
    cta: {
      height: 48,
      borderRadius: 10,
      backgroundColor: colors.primary,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    ctaText: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: "#fff" },
    preview: {
      gap: 12,
      padding: 18,
      borderRadius: 18,
      backgroundColor: colors.backgroundLight,
      borderWidth: 1,
      borderColor: colors.cardBorder,
    },
    statsRow: { flexDirection: "row", gap: 10 },
    stat: {
      flex: 1,
      padding: 14,
      borderRadius: 12,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.cardBorder,
    },
    statNum: { fontFamily: "Inter_700Bold", fontSize: 24, color: colors.primary },
    statLabel: { fontFamily: "Inter_500Medium", fontSize: 12, color: colors.textMuted, marginTop: 2 },
    previewCard: {
      padding: 16,
      gap: 6,
      borderRadius: 12,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.cardBorder,
    },
    previewTag: {
      alignSelf: "flex-start",
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      backgroundColor: colors.accent + "22",
    },
    previewTagText: { fontFamily: "Inter_700Bold", fontSize: 11, color: colors.accent, letterSpacing: 0.5 },
    previewTitle: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: colors.text },
    previewMeta: { fontFamily: "Inter_400Regular", fontSize: 13, color: colors.textMuted },
    section: { marginTop: 40, gap: 16 },
    sectionHead: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 12 },
    h2: { fontFamily: "Inter_700Bold", fontSize: 24, letterSpacing: -0.4, color: colors.text },
    sectionSub: { fontFamily: "Inter_400Regular", fontSize: 14, color: colors.textMuted, marginTop: 4 },
    seeAll: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: colors.primary },
    listCard: {
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      backgroundColor: colors.card,
      overflow: "hidden",
    },
    paperRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      paddingHorizontal: 18,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.cardBorder,
    },
    rowHover: { backgroundColor: colors.cardLight },
    paperIcon: {
      width: 38,
      height: 38,
      borderRadius: 10,
      backgroundColor: colors.primary + "1A",
      alignItems: "center",
      justifyContent: "center",
    },
    paperTitle: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: colors.text },
    paperMeta: { fontFamily: "Inter_400Regular", fontSize: 13, color: colors.textMuted },
    paperDate: { fontFamily: "Inter_400Regular", fontSize: 12, color: colors.textMuted },
    openPill: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.primary + "55",
    },
    openPillText: { fontFamily: "Inter_600SemiBold", fontSize: 12, color: colors.primary },
    empty: { padding: 24, textAlign: "center", fontFamily: "Inter_500Medium", color: colors.textMuted },
    grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
    branchCard: {
      flexBasis: 260,
      flexGrow: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      padding: 16,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      backgroundColor: colors.card,
    },
    branchIcon: { width: 46, height: 46, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    branchShort: { fontFamily: "Inter_700Bold", fontSize: 16, color: colors.text },
    branchName: { fontFamily: "Inter_400Regular", fontSize: 13, color: colors.textMuted, marginTop: 2 },
    tile: {
      flexBasis: 300,
      flexGrow: 1,
      gap: 8,
      padding: 18,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      backgroundColor: colors.card,
    },
    tileIcon: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: colors.primary + "1A",
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 4,
    },
    tileTitle: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: colors.text },
    tileBody: { fontFamily: "Inter_400Regular", fontSize: 13, lineHeight: 20, color: colors.textSecondary },
  });
}
