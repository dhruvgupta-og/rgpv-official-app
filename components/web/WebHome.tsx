import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { Link, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQuery } from "@tanstack/react-query";
import { useTheme } from "@/lib/theme";
import { getStoredProfile } from "@/lib/profile-storage";
import type { Branch, Paper, Subject } from "@/lib/rgpv-data";
import { importantQuestionsPath, predictedPaperPath, subjectPath, unitNotesPath } from "@shared/web-links";
import { DeskScene } from "./DeskScene";
import { WebFooter } from "./WebFooter";
import { WEB_CONTENT_MAX_WIDTH } from "./WebHeader";
import { examLabel, getLastRead, openPaper, reopenLastRead, type LastRead } from "./open-paper";
import { PageHead } from "./ui";

const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];
const MAX_RESULTS = 12;
const PICK_KEY = "rgpv_home_pick";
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

/** The website's home page ("night desk"): search, branch and semester buttons, then the subjects. The phone app keeps its own home. */
export function WebHome() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const params = useLocalSearchParams<{ sem?: string }>();

  const { data: branches = [], isLoading: branchesLoading } = useQuery<Branch[]>({ queryKey: ["/api/branches"] });
  const { data: subjects = [], isLoading: subjectsLoading } = useQuery<Subject[]>({ queryKey: ["/api/subjects"] });
  const { data: papers = [], isLoading: papersLoading } = useQuery<Paper[]>({ queryKey: ["/api/papers"] });
  const { data: mostViewed = [] } = useQuery<Paper[]>({ queryKey: ["/api/papers?sort=views&limit=6"] });

  const [pickedBranch, setPickedBranch] = useState("");
  const [pickedSem, setPickedSem] = useState(0);
  const [query, setQuery] = useState("");
  const [planSubjectId, setPlanSubjectId] = useState("");
  const [lastRead, setLastRead] = useState<LastRead | null>(null);

  useEffect(() => {
    getLastRead().then(setLastRead);
  }, []);

  // Start on the branch and semester picked last time, or the branch in the student's profile.
  useEffect(() => {
    (async () => {
      const saved = JSON.parse((await AsyncStorage.getItem(PICK_KEY)) || "null");
      const branch = saved?.branch || (await getStoredProfile())?.branchId;
      if (branch) setPickedBranch((cur) => cur || String(branch));
      if (saved?.sem) setPickedSem((cur) => cur || Number(saved.sem));
    })().catch(() => {});
  }, []);

  // The header and footer link here with ?sem=N: select it and move down to the subjects.
  useEffect(() => {
    const n = Number(params.sem);
    if (!SEMESTERS.includes(n)) return;
    setPickedSem(n);
    setQuery("");
    const timer = setTimeout(() => document.getElementById("home-subjects")?.scrollIntoView(), 50);
    return () => clearTimeout(timer);
  }, [params.sem]);

  const subjectsById = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const branchesById = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);

  const branch = branchesById.get(pickedBranch) || branchesById.get("cse") || branches[0];
  const branchSubjects = subjects.filter((s) => s.branchId === branch?.id);
  const sem = pickedSem || SEMESTERS.find((n) => branchSubjects.some((s) => Number(s.semester) === n)) || 1;
  const semSubjects = branchSubjects.filter((s) => Number(s.semester) === sem).sort((a, b) => a.code.localeCompare(b.code));

  const q = query.trim().toLowerCase();
  const matches = q ? subjects.filter((s) => `${s.code} ${s.name}`.toLowerCase().includes(q)) : semSubjects;
  const shown = q ? matches.slice(0, MAX_RESULTS) : matches;
  const planSubject = shown.find((s) => s.id === planSubjectId) || shown[0];

  const pick = (nextBranch: string, nextSem: number) => {
    setPickedBranch(nextBranch);
    setPickedSem(nextSem);
    setQuery("");
    AsyncStorage.setItem(PICK_KEY, JSON.stringify({ branch: nextBranch, sem: nextSem })).catch(() => {});
  };

  const visiblePapers = papers.filter((p) => p.examType?.toLowerCase() !== "back");
  const recent = [...visiblePapers].sort((a, b) => paperTime(b) - paperTime(a)).slice(0, 6);
  const popular = mostViewed.filter((p) => p.examType?.toLowerCase() !== "back").slice(0, 6);

  const choice = (key: string | number, label: string, accessibilityLabel: string, active: boolean, onPress: () => void) => (
    <Pressable
      key={key}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      aria-pressed={active}
      style={({ hovered }: any) => [styles.choice, hovered && styles.choiceHover, active && styles.choiceActive]}
    >
      <Text style={[styles.choiceText, active && styles.choiceTextActive]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );

  const paperRow = (p: Paper) => {
    const subject = subjectsById.get(p.subjectId);
    const paperBranch = subject ? branchesById.get(subject.branchId) : undefined;
    return (
      <Pressable
        key={p.id}
        onPress={() => openPaper(p, subject)}
        accessibilityRole="link"
        style={({ hovered }: any) => [styles.paperRow, hovered && { borderBottomColor: colors.primary }]}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.paperTitle}>{subject ? subject.name : p.subjectId}</Text>
          <Text style={styles.paperMeta}>
            {[subject?.code, paperBranch && `${paperBranch.shortName} sem ${subject?.semester}`, examLabel(p.examType)].filter(Boolean).join(", ")}
          </Text>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={styles.paperWhen}>{p.month} {p.year}</Text>
          {!p.pdfPath && <Text style={styles.paperMeta}>Coming soon</Text>}
        </View>
      </Pressable>
    );
  };

  const plan = [
    { title: "Read the short notes", body: "Quick revision notes, one unit at a time.", link: "Open notes", href: planSubject && unitNotesPath(planSubject, 1) },
    { title: "Learn the repeated topics", body: "Important questions, ranked by how often they were asked.", link: "See questions", href: planSubject && importantQuestionsPath(planSubject) },
    { title: "Try the predicted paper", body: "Built from the questions that came up most in past papers.", link: "Open paper", href: planSubject && predictedPaperPath(planSubject) },
  ];

  return (
    <ScrollView style={styles.page} contentContainerStyle={{ flexGrow: 1 }}>
      <PageHead
        title="RGPV Resources – RGPV syllabus and previous year papers"
        description="Free RGPV B.Tech previous year question papers, unit-wise syllabus, important questions and short notes for every branch and semester 1 to 8."
      />

      {/* Search over the desk */}
      <View style={styles.hero}>
        <View style={styles.heroInner}>
          <Text role="heading" aria-level={1} style={[styles.h1, !wide && { fontSize: 40, lineHeight: 42 }]}>Exam tomorrow?{"\n"}Start here.</Text>
          <Text style={styles.lead}>RGPV papers, syllabus and short notes, free to read.</Text>
          <View style={styles.search}>
            <Feather name="search" size={22} color="#47635F" />
            <TextInput
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => document.getElementById("home-subjects")?.scrollIntoView()}
              placeholder="Name or code, like CS-402"
              placeholderTextColor="#5A736F"
              accessibilityLabel="Find a subject"
              autoCorrect={false}
              autoCapitalize="none"
              style={styles.searchInput as any}
            />
            {query ? (
              <Pressable onPress={() => setQuery("")} hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear search">
                <Feather name="x" size={22} color="#47635F" />
              </Pressable>
            ) : null}
          </View>
        </View>
        {/* While searching, the picture and pickers step aside so results sit right under the box. */}
        {!q && <DeskScene />}
      </View>

      <View style={styles.band}>
        <View style={styles.inner}>
          {lastRead && !q && (
            <View style={styles.resume}>
              <Pressable onPress={() => reopenLastRead(lastRead)} accessibilityRole="link" style={{ flex: 1, gap: 2 }}>
                <Text style={styles.paperMeta}>Continue where you left off</Text>
                <Text style={styles.paperTitle} numberOfLines={2}>{lastRead.title}</Text>
              </Pressable>
              <Pressable onPress={() => setLastRead(null)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Hide">
                <Feather name="x" size={18} color={colors.textMuted} />
              </Pressable>
            </View>
          )}

          {q ? null : branchesLoading ? (
            <ActivityIndicator color={colors.primary} style={{ padding: 32 }} />
          ) : (
            <View style={[styles.pickers, wide && { flexDirection: "row" }]}>
              <View style={wide && { flex: 1 }}>
                <Text style={styles.label}>Branch</Text>
                <View style={styles.choices as any}>
                  {branches.map((b) => choice(b.id, b.shortName, b.name, b.id === branch?.id, () => pick(b.id, sem)))}
                </View>
              </View>
              <View style={wide && { flex: 1 }}>
                <Text style={styles.label}>Semester</Text>
                <View style={styles.choices as any}>
                  {SEMESTERS.map((n) => choice(n, String(n), `Semester ${n}`, n === sem, () => branch && pick(branch.id, n)))}
                </View>
              </View>
            </View>
          )}

          <View nativeID="home-subjects" style={[styles.sectionHead, !!q && { paddingTop: 0 }]}>
            <Text role="heading" aria-level={2} style={styles.h2}>{q ? "Search results" : `${branch?.shortName || ""} semester ${sem}`}</Text>
            <Link href="/rgpv/subjects" style={styles.link}>All subjects</Link>
          </View>
          {subjectsLoading ? (
            <ActivityIndicator color={colors.primary} style={{ padding: 32 }} />
          ) : shown.length === 0 ? (
            <Text style={[styles.lead, { textAlign: "left" }]}>
              {q ? "No subject matches that. Try the code printed on your paper, like CS-402." : "Subjects for this semester will be added soon."}
            </Text>
          ) : (
            <View style={styles.cards}>
              {shown.map((s) => (
                <View key={s.id} style={styles.card}>
                  <Text style={styles.cardCode}>
                    {s.code}
                    {q ? `, ${branchesById.get(s.branchId)?.shortName || s.branchId} sem ${s.semester}` : ""}
                  </Text>
                  <Link href={subjectPath(s) as any} style={styles.cardTitle}>{s.name}</Link>
                  <View style={styles.cardLinks}>
                    <Link href={`${subjectPath(s)}?section=papers` as any} style={styles.link}>Papers</Link>
                    <Link href={`${subjectPath(s)}?section=syllabus` as any} style={styles.link}>Syllabus</Link>
                    <Link href={unitNotesPath(s, 1) as any} style={styles.link}>Notes</Link>
                  </View>
                </View>
              ))}
            </View>
          )}
          {matches.length > shown.length && (
            <Text style={[styles.paperMeta, { marginTop: 16 }]}>Showing {shown.length} of {matches.length}. Type more to narrow it down.</Text>
          )}
        </View>
      </View>

      {planSubject && (
        <View style={[styles.band, styles.plan]}>
          <View style={styles.inner}>
            <View style={styles.planHead}>
              <Text role="heading" aria-level={2} style={[styles.h2, { color: colors.background }]}>A one-night plan</Text>
              <select
                value={planSubject.id}
                onChange={(e) => setPlanSubjectId(e.target.value)}
                aria-label="Subject for the plan"
                style={{
                  height: 48,
                  maxWidth: "100%",
                  padding: "0 12px",
                  border: "none",
                  borderRadius: 10,
                  background: colors.background,
                  color: colors.text,
                  fontFamily: "Inter_600SemiBold, system-ui, sans-serif",
                  fontSize: 16,
                  cursor: "pointer",
                }}
              >
                {shown.map((s) => (
                  <option key={s.id} value={s.id}>{s.code} {s.name}</option>
                ))}
              </select>
            </View>
            <View style={styles.planSteps}>
              {plan.map((step) => (
                <View key={step.title} style={styles.planStep}>
                  <Text role="heading" aria-level={3} style={styles.planTitle}>{step.title}</Text>
                  <Text style={styles.planBody}>{step.body}</Text>
                  <Link href={step.href as any} style={[styles.link, { color: colors.background }]}>{step.link}</Link>
                </View>
              ))}
            </View>
          </View>
        </View>
      )}

      <View style={styles.band}>
        <View style={styles.inner}>
          <Text role="heading" aria-level={2} style={styles.h2}>Newest papers</Text>
          {papersLoading ? (
            <ActivityIndicator color={colors.primary} style={{ padding: 32 }} />
          ) : recent.length === 0 ? (
            <Text style={[styles.lead, { textAlign: "left" }]}>No papers yet.</Text>
          ) : (
            <View style={styles.paperGrid as any}>{recent.map(paperRow)}</View>
          )}
          {popular.length > 0 && (
            <>
              <Text role="heading" aria-level={2} style={[styles.h2, { marginTop: 56 }]}>Most viewed papers</Text>
              <View style={styles.paperGrid as any}>{popular.map(paperRow)}</View>
            </>
          )}
        </View>
      </View>

      <View style={{ flexGrow: 1 }} />
      <WebFooter band />
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.background },
    band: { paddingHorizontal: 20, paddingTop: 48 },
    inner: { width: "100%", maxWidth: WEB_CONTENT_MAX_WIDTH - 40, alignSelf: "center" },
    hero: { backgroundColor: colors.backgroundLight, overflow: "hidden" },
    heroInner: { width: "100%", maxWidth: 800, alignSelf: "center", paddingHorizontal: 20, paddingTop: 36, paddingBottom: 16, gap: 14 },
    h1: { fontFamily: "Figtree_800ExtraBold", fontSize: 62, lineHeight: 64, letterSpacing: -1.5, color: colors.text, textAlign: "center" },
    h2: { fontFamily: "Figtree_800ExtraBold", fontSize: 36, lineHeight: 40, letterSpacing: -0.9, color: colors.text },
    lead: { fontFamily: "Inter_400Regular", fontSize: 18, lineHeight: 26, color: colors.text, textAlign: "center" },
    search: {
      height: 64,
      marginTop: 10,
      paddingHorizontal: 20,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      borderRadius: 12,
      backgroundColor: "#FFFDF2",
    },
    searchInput: { flex: 1, minWidth: 0, height: 64, fontFamily: "Inter_500Medium", fontSize: 18, color: colors.onPrimary, outlineStyle: "none" } as any,
    resume: { flexDirection: "row", alignItems: "center", gap: 16, marginBottom: 32, paddingHorizontal: 20, paddingVertical: 16, borderRadius: 16, backgroundColor: colors.card },
    pickers: { gap: 28 },
    label: { fontFamily: "Inter_700Bold", fontSize: 16, color: colors.text, marginBottom: 10 },
    choices: { display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 8 } as any,
    choice: { height: 48, paddingHorizontal: 6, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: colors.card },
    choiceHover: { backgroundColor: colors.cardLight },
    choiceActive: { backgroundColor: colors.primary },
    choiceText: { fontFamily: "Inter_700Bold", fontSize: 17, color: colors.text },
    choiceTextActive: { color: colors.onPrimary },
    sectionHead: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", gap: 12, paddingTop: 48, marginBottom: 20 },
    link: { fontFamily: "Inter_700Bold", fontSize: 16, lineHeight: 40, color: colors.text, textDecorationLine: "underline" },
    cards: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
    card: { flexBasis: 300, flexGrow: 1, minHeight: 172, paddingHorizontal: 24, paddingTop: 22, paddingBottom: 12, borderRadius: 16, backgroundColor: colors.card },
    cardCode: { fontFamily: "Inter_700Bold", fontSize: 15, color: colors.text },
    cardTitle: { fontFamily: "Inter_700Bold", fontSize: 24, lineHeight: 28, letterSpacing: -0.4, color: colors.text, marginTop: 4, marginBottom: 16 },
    cardLinks: { flexDirection: "row", gap: 22, marginTop: "auto" },
    plan: { marginTop: 64, paddingTop: 56, paddingBottom: 56, backgroundColor: colors.accentDark },
    planHead: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16, marginBottom: 28 },
    planSteps: { flexDirection: "row", flexWrap: "wrap", gap: 32 },
    planStep: { flexBasis: 250, flexGrow: 1, flexShrink: 1, paddingTop: 16, borderTopWidth: 3, borderTopColor: colors.background },
    planTitle: { fontFamily: "Inter_700Bold", fontSize: 23, lineHeight: 28, color: colors.background },
    planBody: { fontFamily: "Inter_400Regular", fontSize: 17, lineHeight: 24, color: colors.background, marginTop: 4 },
    paperGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))", columnGap: 40, marginTop: 10 } as any,
    paperRow: { flexDirection: "row", alignItems: "center", gap: 16, minHeight: 76, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.cardBorder },
    paperTitle: { fontFamily: "Inter_700Bold", fontSize: 17, lineHeight: 22, color: colors.text },
    paperMeta: { fontFamily: "Inter_400Regular", fontSize: 14, lineHeight: 20, color: colors.textMuted },
    paperWhen: { fontFamily: "Inter_700Bold", fontSize: 16, color: colors.primary },
  });
}
