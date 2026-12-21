import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, Pressable, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Feather } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTheme } from "@/lib/theme";
import { apiRequest, getApiUrl } from "@/lib/query-client";
import { getViewerUrl } from "@/lib/pdf-viewer";
import { ensureProfileComplete } from "@/lib/profile-guard";
import type { Branch } from "@/lib/rgpv-data";
import { branchPath, subjectPath } from "@shared/web-links";
import { Breadcrumbs, PageHead, Pill, SectionHeading, ShareButtons, StateBox, WebPage, useWebStyles } from "./ui";
import type { SubjectDetail } from "./subject-data";

export type College = {
  id: string;
  name: string;
  shortName?: string;
  city?: string;
  logoUrl?: string;
  paperCount?: number;
};

export type MidSemPaper = {
  id: number;
  collegeId: string;
  subjectId: string;
  midNo: number;
  year: string;
  title?: string;
  pdfPath?: string | null;
};

const COLLEGE_KEY = "rgpv_my_college";

export function useColleges() {
  return useQuery<College[]>({ queryKey: ["/api/colleges"] });
}

function openMidSemPaper(paper: MidSemPaper, subject: SubjectDetail, college?: College) {
  if (!paper.pdfPath) return;
  ensureProfileComplete(() => router.replace("/profile")).then((ok) => {
    if (!ok || !paper.pdfPath) return;
    const pdfUrl = paper.pdfPath.startsWith("http") ? paper.pdfPath : getApiUrl() + paper.pdfPath.replace(/^\//, "");
    apiRequest("POST", `/api/midsem/${paper.id}/view`).catch(() => {});
    const title = `${subject.code} ${subject.name} · Mid Sem ${paper.midNo} ${paper.year}${college ? ` · ${college.shortName || college.name}` : ""}`;
    router.push({ pathname: "/pdf-viewer", params: { url: encodeURIComponent(getViewerUrl(pdfUrl)), title: encodeURIComponent(title) } });
  });
}

/** /rgpv/:branch/:sem/:code/mid-sem — the student picks their college, then sees this subject's mid sem papers from it. */
export function WebMidSem({ subject, branch }: { subject: SubjectDetail; branch?: Branch }) {
  const { colors } = useTheme();
  const s = useWebStyles();
  const params = useLocalSearchParams<{ college?: string }>();
  const [collegeId, setCollegeId] = useState<string | null>(params.college ? String(params.college) : null);
  const [changing, setChanging] = useState(false);
  const [query, setQuery] = useState("");

  const { data: colleges = [], isLoading: collegesLoading } = useColleges();
  const { data: subjectPapers = [], isLoading: papersLoading } = useQuery<MidSemPaper[]>({
    queryKey: ["/api/midsem?subjectId=" + encodeURIComponent(subject.id)],
  });

  // Remembered college from an earlier visit.
  useEffect(() => {
    if (collegeId) return;
    AsyncStorage.getItem(COLLEGE_KEY)
      .then((saved) => saved && setCollegeId((cur) => cur || saved))
      .catch(() => {});
  }, []);

  const college = colleges.find((c) => c.id === collegeId);
  const showPicker = changing || !college;

  const choose = (id: string) => {
    setCollegeId(id);
    setChanging(false);
    setQuery("");
    AsyncStorage.setItem(COLLEGE_KEY, id).catch(() => {});
    router.setParams({ college: id });
  };

  const countByCollege = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of subjectPapers) m.set(p.collegeId, (m.get(p.collegeId) || 0) + 1);
    return m;
  }, [subjectPapers]);

  const filteredColleges = useMemo(() => {
    const q = query.trim().toLowerCase();
    return colleges
      .filter((c) => !q || `${c.name} ${c.shortName || ""} ${c.city || ""}`.toLowerCase().includes(q))
      .sort((a, b) => (countByCollege.get(b.id) || 0) - (countByCollege.get(a.id) || 0) || a.name.localeCompare(b.name));
  }, [colleges, query, countByCollege]);

  const papers = useMemo(
    () =>
      subjectPapers
        .filter((p) => p.collegeId === collegeId)
        .sort((a, b) => String(b.year).localeCompare(String(a.year)) || a.midNo - b.midNo),
    [subjectPapers, collegeId],
  );

  const branchLabel = branch?.shortName || subject.branchId.toUpperCase();
  const loading = collegesLoading || papersLoading;

  return (
    <WebPage>
      <PageHead
        title={`${subject.code} ${subject.name} mid sem papers – college-wise | RGPV ${branchLabel} Sem ${subject.semester}`}
        description={`Mid sem (MST) question papers of ${subject.code} ${subject.name}, RGPV ${branchLabel} semester ${subject.semester}, from your own college.`}
      />
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: branchLabel, href: branchPath(subject.branchId) },
          { label: `Semester ${subject.semester}`, href: branchPath(subject.branchId, subject.semester) },
          { label: subject.code, href: subjectPath(subject) },
          { label: "Mid sem" },
        ]}
      />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16, alignItems: "flex-end" }}>
        <View style={{ flex: 1, minWidth: 260, gap: 8 }}>
          <Pill label={`${subject.code} · MID SEM`} tone="accent" />
          <Text style={s.h1}>{subject.name}: mid sem papers</Text>
          <Text style={s.lead}>Mid sem papers are set by each college, so pick yours to see the right ones.</Text>
        </View>
        <ShareButtons title={`${subject.code} ${subject.name} mid sem papers`} />
      </View>

      {loading ? (
        <View style={{ paddingVertical: 60, alignItems: "center" }}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : showPicker ? (
        <>
          <SectionHeading
            title="Select your college"
            subtitle={colleges.length ? `${colleges.length} colleges` : undefined}
            right={
              college ? (
                <Pressable onPress={() => setChanging(false)}>
                  <Text style={s.link}>Cancel</Text>
                </Pressable>
              ) : undefined
            }
          />
          {colleges.length === 0 ? (
            <StateBox icon="home" title="No colleges added yet" body="Mid sem papers will appear here soon." />
          ) : (
            <>
              <View style={[s.card, { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, height: 48, marginBottom: 12 }]}>
                <Feather name="search" size={18} color={colors.textMuted} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search your college by name or city"
                  placeholderTextColor={colors.textMuted}
                  style={{ flex: 1, fontFamily: "Inter_400Regular", fontSize: 15, color: colors.text, outlineStyle: "none" } as any}
                  autoCorrect={false}
                />
              </View>
              <View style={s.grid}>
                {filteredColleges.map((c) => {
                  const n = countByCollege.get(c.id) || 0;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => choose(c.id)}
                      style={({ hovered }: any) => [
                        s.card,
                        { flexBasis: 280, flexGrow: 1, padding: 16, flexDirection: "row", alignItems: "center", gap: 12 },
                        (hovered || c.id === collegeId) && { borderColor: colors.primary },
                      ]}
                    >
                      {c.logoUrl ? (
                        <Image source={{ uri: c.logoUrl }} style={{ width: 38, height: 38, borderRadius: 10 }} />
                      ) : (
                        <View style={s.iconBox}>
                          <Feather name="home" size={18} color={colors.primary} />
                        </View>
                      )}
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text style={s.strong} numberOfLines={2}>
                          {c.name}
                        </Text>
                        <Text style={s.muted}>
                          {[c.city, n ? `${n} ${n === 1 ? "paper" : "papers"} for ${subject.code}` : "No papers for this subject yet"]
                            .filter(Boolean)
                            .join(" · ")}
                        </Text>
                      </View>
                      <Feather name="chevron-right" size={18} color={colors.textMuted} />
                    </Pressable>
                  );
                })}
                {filteredColleges.length === 0 && (
                  <Text style={[s.body, { paddingVertical: 12 }]}>No college matches "{query}".</Text>
                )}
              </View>
            </>
          )}
        </>
      ) : (
        <>
          <View style={[s.card, { marginTop: 28, padding: 16, flexDirection: "row", alignItems: "center", gap: 12, flexWrap: "wrap" }]}>
            <View style={s.iconBox}>
              <Feather name="home" size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1, minWidth: 200, gap: 3 }}>
              <Text style={s.muted}>Your college</Text>
              <Text style={s.strong}>
                {college!.name}
                {college!.city ? `, ${college!.city}` : ""}
              </Text>
            </View>
            <Pressable onPress={() => setChanging(true)} style={({ hovered }: any) => [s.btn, hovered && s.btnHover]}>
              <Feather name="repeat" size={14} color={colors.text} />
              <Text style={s.btnText}>Change college</Text>
            </Pressable>
          </View>

          <SectionHeading
            title={`Mid sem papers from ${college!.shortName || college!.name}`}
            subtitle={papers.length ? `${papers.length} ${papers.length === 1 ? "paper" : "papers"}` : undefined}
          />
          {papers.length === 0 ? (
            <StateBox
              icon="file-text"
              title="No mid sem papers yet"
              body={`We don't have ${subject.code} mid sem papers from ${college!.shortName || college!.name} yet. Check back soon, or try the RGPV previous year papers.`}
              action={
                <Pressable onPress={() => router.push(subjectPath(subject) as any)} style={{ marginTop: 8 }}>
                  <Text style={s.link}>See RGPV previous year papers →</Text>
                </Pressable>
              }
            />
          ) : (
            <View style={[s.card, { overflow: "hidden" }]}>
              {papers.map((p, i) => (
                <Pressable
                  key={p.id}
                  onPress={() => openMidSemPaper(p, subject, college)}
                  style={({ hovered }: any) => [s.row, i === papers.length - 1 && { borderBottomWidth: 0 }, hovered && s.rowHover]}
                >
                  <View style={s.iconBox}>
                    <Feather name="file-text" size={18} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={s.strong}>
                      Mid Sem {p.midNo} · {p.year}
                    </Text>
                    <Text style={s.muted}>{p.title || `${subject.code} ${subject.name}`}</Text>
                  </View>
                  <Text style={s.link}>{p.pdfPath ? "Open PDF" : "Coming soon"}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </>
      )}
    </WebPage>
  );
}
