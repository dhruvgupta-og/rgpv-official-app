import React, { useEffect } from "react";
import { ActivityIndicator, Pressable, Text, View, useWindowDimensions } from "react-native";
import { useLocalSearchParams } from "expo-router";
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
import { Breadcrumbs, PageHead, SectionHeading, ShareButtons, SiteLink, StateBox, WebPage, useWebStyles } from "./ui";
import { DialMark } from "./Dial";
import { examLabel, openPaper } from "./open-paper";
import { useColleges } from "./WebMidSem";
import { sortPapersNewest, useAnalytics, useBranch, useBranchSubjects, useSubjectDetail, visiblePapers, type SubjectDetail } from "./subject-data";

/** The website's subject page: papers, revision links, syllabus units with notes, and other subjects. */
export function WebSubject({ subject, branch }: { subject: SubjectDetail; branch?: Branch }) {
  const s = useWebStyles();
  const { width } = useWindowDimensions();
  const wide = width > 760;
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

  const revise = [
    { title: "Important questions", note: topics.length ? `${topics.length} topics, most asked first` : "Most asked first", href: importantQuestionsPath(subject) },
    { title: "Predicted paper", note: papers.length ? `From ${papers.length} past ${papers.length === 1 ? "paper" : "papers"}` : "Needs past papers first", href: predictedPaperPath(subject) },
    ...(units.length ? [{ title: "Short notes", note: `Units 1 to ${units.length}`, href: unitNotesPath(subject, units[0].unitNumber) }] : []),
    { title: "Mid sem papers", note: colleges.length ? `From ${colleges.length} ${colleges.length === 1 ? "college" : "colleges"}` : "Pick your college", href: midSemPath(subject) },
  ];

  const reviseList = (
    <div className="rr-side">
      <h2>To revise</h2>
      <ul>
        {revise.map((r) => (
          <li key={r.title}><SiteLink href={r.href}>{r.title}</SiteLink><span>{r.note}</span></li>
        ))}
      </ul>
    </div>
  );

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
      <div className="rr-top">
        <div>
          <h1>{subject.name}</h1>
          <p className="rr-sub">{subject.code}, {branch?.name || branchLabel}, semester {subject.semester}</p>
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", marginTop: 24 }}>
            <Pressable onPress={() => toggleBookmark(subject.id)} style={({ hovered }: any) => [s.btn, hovered && s.btnHover]}>
              <Text style={s.btnText}>{bookmarked ? "Saved" : "Save"}</Text>
            </Pressable>
            <ShareButtons title={`${subject.code} ${subject.name} – RGPV papers and syllabus`} />
          </View>
        </div>
        <DialMark branch={branchLabel} sem={subject.semester} />
      </div>

      <div className="rr-subject">
        <div>
          <section id="subject-papers">
            <SectionHeading title="Previous year papers" />
            {papers.length === 0 ? (
              <StateBox title="No papers yet" body="Papers for this subject will be added soon." />
            ) : (
              <div className="rr-dates">
                {papers.map((p) => (
                  <div key={p.id}>
                    {p.pdfPath ? (
                      <SiteLink className="rr-pdf" href={subjectPath(subject)} onOpen={() => { openPaper(p, subject); return false; }}>{p.month} {p.year}</SiteLink>
                    ) : (
                      <span className="rr-muted">{p.month} {p.year}</span>
                    )}
                    <span className="rr-where">{p.pdfPath ? `${examLabel(p.examType)} exam` : "Coming soon"}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {!wide && reviseList}

          <section id="subject-syllabus">
            <SectionHeading title="Syllabus" />
            {units.length === 0 ? (
              <StateBox title="Syllabus coming soon" body="The unit-wise syllabus for this subject hasn't been added yet." />
            ) : (
              units.map((u) => (
                <div key={u.id ?? u.unitNumber} className="rr-unit">
                  <span aria-hidden="true">{u.unitNumber}</span>
                  <div>
                    <h3>{u.title}</h3>
                    <p>{(u.topics || []).join(", ")}</p>
                    <SiteLink className="rr-inline" href={unitNotesPath(subject, u.unitNumber)}>Unit {u.unitNumber} notes</SiteLink>
                  </div>
                </div>
              ))
            )}
          </section>

          {(subject.videos || []).length > 0 && (
            <section>
              <SectionHeading title="Video lectures" />
              <table>
                <tbody>
                  {(subject.videos || []).map((v) => (
                    <tr key={v.id}><td><a href={v.url} target="_blank" rel="noopener noreferrer">{v.title}</a></td></tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </div>
        <div>
          {wide && reviseList}
          {siblings.length > 0 && (
            <div className="rr-side">
              <h2>Semester {subject.semester} subjects</h2>
              <ul>
                {siblings.map((x: Subject) => (
                  <li key={x.id}><SiteLink href={subjectPath(x)}>{x.name}</SiteLink><span>{x.code}</span></li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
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
        <StateBox title="Subject not found" body="Pick your branch and semester on the home page to find the subject." />
      </WebPage>
    );
  }
  return <WebSubject subject={subject} branch={branch} />;
}
