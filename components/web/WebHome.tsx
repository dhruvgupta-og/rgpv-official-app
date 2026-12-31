import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator } from "react-native";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQuery } from "@tanstack/react-query";
import { useTheme } from "@/lib/theme";
import { getStoredProfile } from "@/lib/profile-storage";
import type { Branch, Paper, Subject } from "@/lib/rgpv-data";
import { branchPath, subjectPath } from "@shared/web-links";
import { getLastRead, openPaper, reopenLastRead, type LastRead } from "./open-paper";
import { SubjectTable, paperLabel } from "./SubjectTable";
import { PageHead, SiteLink, WebPage } from "./ui";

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

/** The website's home page: search, branch and semester buttons, then a table of subjects with their papers. The phone app keeps its own home. */
export function WebHome() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ sem?: string }>();

  const { data: branches = [], isLoading: branchesLoading } = useQuery<Branch[]>({ queryKey: ["/api/branches"] });
  const { data: subjects = [], isLoading: subjectsLoading } = useQuery<Subject[]>({ queryKey: ["/api/subjects"] });
  const { data: papers = [] } = useQuery<Paper[]>({ queryKey: ["/api/papers"] });
  const { data: mostViewed = [] } = useQuery<Paper[]>({ queryKey: ["/api/papers?sort=views&limit=6"] });

  const [pickedBranch, setPickedBranch] = useState("");
  const [pickedSem, setPickedSem] = useState(0);
  const [query, setQuery] = useState("");
  const [lastRead, setLastRead] = useState<LastRead | null>(null);

  // On every visit, so it is up to date after coming back from a paper.
  useFocusEffect(useCallback(() => {
    getLastRead().then(setLastRead);
  }, []));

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

  const pick = (nextBranch: string, nextSem: number) => {
    setPickedBranch(nextBranch);
    setPickedSem(nextSem);
    setQuery("");
    AsyncStorage.setItem(PICK_KEY, JSON.stringify({ branch: nextBranch, sem: nextSem })).catch(() => {});
  };

  const visiblePapers = papers.filter((p) => p.examType?.toLowerCase() !== "back");
  const recent = [...visiblePapers].sort((a, b) => paperTime(b) - paperTime(a)).slice(0, 5);
  const popular = mostViewed.filter((p) => p.examType?.toLowerCase() !== "back").slice(0, 5);

  const paperList = (title: string, list: Paper[]) => (
    <section>
      <div className="rr-head"><h2>{title}</h2></div>
      <table>
        <tbody>
          {list.map((p) => {
            const subject = subjectsById.get(p.subjectId);
            const where = subject && branchesById.get(subject.branchId);
            return (
              <tr key={p.id}>
                <td>
                  {subject ? <SiteLink href={subjectPath(subject)}>{subject.name}</SiteLink> : p.subjectId}
                  <span className="rr-where">{[subject?.code, where && `${where.shortName} semester ${subject?.semester}`].filter(Boolean).join(", ")}</span>
                </td>
                <td className="rr-num">
                  {p.pdfPath && subject ? (
                    <SiteLink className="rr-pdf" href={`${subjectPath(subject)}?section=papers`} onOpen={() => { openPaper(p, subject); return false; }}>{paperLabel(p)}</SiteLink>
                  ) : (
                    <span className="rr-muted">{paperLabel(p)}, coming soon</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );

  return (
    <WebPage>
      <PageHead
        title="RGPV Resources – RGPV syllabus and previous year papers"
        description="Free RGPV B.Tech previous year question papers, unit-wise syllabus, important questions and short notes for every branch and semester 1 to 8."
      />
      <h1>RGPV previous year papers</h1>
      <p className="rr-sub">With syllabus, short notes and important questions for B.Tech subjects.</p>

      <div className="rr-search" style={{ marginTop: 32 }}>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Subject name or code, like CS-402"
          aria-label="Find a subject"
          autoComplete="off"
          spellCheck={false}
        />
        {query ? <button onClick={() => setQuery("")} aria-label="Clear search">Clear</button> : null}
      </div>

      {q ? null : (
        <>
          <div className="rr-pick">
            <span>Branch</span>
            <div className="rr-seg rr-branches">
              {branches.map((b) => (
                <button key={b.id} title={b.name} aria-label={b.name} aria-pressed={b.id === branch?.id} onClick={() => pick(b.id, sem)}>{b.shortName}</button>
              ))}
            </div>
            <span>Semester</span>
            <div className="rr-seg">
              {SEMESTERS.map((n) => (
                <button key={n} aria-label={`Semester ${n}`} aria-pressed={n === sem} onClick={() => branch && pick(branch.id, n)}>{n}</button>
              ))}
            </div>
          </div>
          {lastRead ? (
            <p className="rr-last">
              You last opened <SiteLink href="/" className="rr-pdf" onOpen={() => { reopenLastRead(lastRead); return false; }}>{lastRead.title.replace(" · ", ", ")}</SiteLink>
              <button className="rr-textbtn" onClick={() => setLastRead(null)}>Hide</button>
            </p>
          ) : null}
        </>
      )}

      <div id="home-subjects" className="rr-head" style={{ marginTop: q ? 40 : 56 }}>
        <h2>{q ? "Search results" : `${branch?.shortName || ""} semester ${sem}`}</h2>
        {!q && branch ? <SiteLink href={branchPath(branch.id)}>All {branch.shortName} semesters</SiteLink> : null}
      </div>
      {subjectsLoading || branchesLoading ? (
        <ActivityIndicator color={colors.primary} style={{ padding: 32 }} />
      ) : shown.length === 0 ? (
        <p className="rr-note">
          {q ? "No subject matches that. Try the code printed on your paper, like CS-402." : "Subjects for this semester will be added soon."}
        </p>
      ) : (
        <SubjectTable subjects={shown} papers={papers} branches={q ? branches : undefined} />
      )}
      {matches.length > shown.length ? (
        <p className="rr-note">Showing {shown.length} of {matches.length}. Type more to narrow it down.</p>
      ) : null}

      {!q && recent.length > 0 ? (
        <div className="rr-two">
          {paperList("Recently added", recent)}
          {popular.length > 0 ? paperList("Most opened", popular) : null}
        </div>
      ) : null}
    </WebPage>
  );
}
