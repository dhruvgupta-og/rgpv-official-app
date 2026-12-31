import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, Pressable, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTheme } from "@/lib/theme";
import { apiRequest, getApiUrl } from "@/lib/query-client";
import { getViewerUrl } from "@/lib/pdf-viewer";
import { ensureProfileComplete } from "@/lib/profile-guard";
import type { Branch } from "@/lib/rgpv-data";
import { branchPath, midSemPath, subjectPath } from "@shared/web-links";
import { Breadcrumbs, PageHead, SectionHeading, ShareButtons, SiteLink, StateBox, WebPage, useWebStyles } from "./ui";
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
    const title = `${subject.code} ${subject.name}, mid sem ${paper.midNo} ${paper.year}${college ? `, ${college.shortName || college.name}` : ""}`;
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
      <h1>Mid sem papers</h1>
      <p className="rr-sub">{subject.code} {subject.name}. Each college sets its own mid sem papers, so pick yours.</p>
      <View style={{ marginTop: 24 }}>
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
            <StateBox title="No colleges added yet" body="Mid sem papers will appear here soon." />
          ) : (
            <>
              <div className="rr-search" style={{ margin: "6px 0 8px" }}>
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="College name or city" aria-label="Find your college" autoComplete="off" />
              </div>
              <View>
                {filteredColleges.map((c) => {
                  const n = countByCollege.get(c.id) || 0;
                  return (
                    <Pressable key={c.id} onPress={() => choose(c.id)} accessibilityRole="button" style={({ hovered }: any) => [s.row, hovered && s.rowHover]}>
                      {c.logoUrl ? <Image source={{ uri: c.logoUrl }} style={{ width: 36, height: 36 }} resizeMode="contain" /> : null}
                      <View style={{ flex: 1 }}>
                        <Text style={s.link}>{c.name}</Text>
                        {c.city ? <Text style={s.muted}>{c.city}</Text> : null}
                      </View>
                      <Text style={s.muted}>{n ? `${n} ${n === 1 ? "paper" : "papers"}` : "No papers yet"}</Text>
                    </Pressable>
                  );
                })}
                {filteredColleges.length === 0 && (
                  <Text style={[s.body, { paddingVertical: 12 }]}>No college matches &quot;{query}&quot;.</Text>
                )}
              </View>
            </>
          )}
        </>
      ) : (
        <>
          <SectionHeading
            title={college!.name}
            right={<button className="rr-textbtn" onClick={() => setChanging(true)}>Change college</button>}
          />
          {papers.length === 0 ? (
            <StateBox
              title="No mid sem papers yet"
              body={`We don't have ${subject.code} mid sem papers from ${college!.shortName || college!.name} yet. Check back soon, or try the RGPV previous year papers.`}
              action={<SiteLink className="rr-inline" href={subjectPath(subject)}>See RGPV previous year papers</SiteLink>}
            />
          ) : (
            <table>
              <tbody>
                {papers.map((p) => (
                  <tr key={p.id}>
                    <td style={{ width: "40%" }}>
                      {p.pdfPath ? (
                        <SiteLink className="rr-pdf" href={midSemPath(subject, college!.id)} onOpen={() => { openMidSemPaper(p, subject, college); return false; }}>Mid sem {p.midNo}, {p.year}</SiteLink>
                      ) : (
                        `Mid sem ${p.midNo}, ${p.year}`
                      )}
                    </td>
                    <td>{p.title || subject.name}</td>
                    <td className="rr-num rr-muted">{p.pdfPath ? "" : "Coming soon"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </WebPage>
  );
}
