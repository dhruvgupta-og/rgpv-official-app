import React, { useEffect, useState } from "react";
import { ActivityIndicator } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useTheme } from "@/lib/theme";
import type { Paper } from "@/lib/rgpv-data";
import { branchPath, parseSemSlug } from "@shared/web-links";
import { DialMark } from "./Dial";
import { SubjectTable } from "./SubjectTable";
import { useBranch, useBranchSubjects } from "./subject-data";
import { Breadcrumbs, PageHead, StateBox, WebPage } from "./ui";

const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];

/** The website's branch page: /rgpv/:branch, /rgpv/:branch/sem-N and the older /branch/:id?sem=N. */
export function WebBranch() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ id?: string; branch?: string; sem?: string }>();
  const id = String(params.id || params.branch || "");
  const fromLink = params.sem ? parseSemSlug(params.sem) ?? Number.parseInt(params.sem, 10) : NaN;
  const linkSem = SEMESTERS.includes(fromLink) ? fromLink : null;
  const [sem, setSem] = useState<number | null>(linkSem);
  useEffect(() => setSem(linkSem), [linkSem, id]);

  const { data: branch, isLoading: branchLoading } = useBranch(id);
  const { data: subjects = [], isLoading: subjectsLoading } = useBranchSubjects(id);
  const { data: papers = [] } = useQuery<Paper[]>({ queryKey: ["/api/papers"] });

  if (branchLoading || subjectsLoading) {
    return <WebPage><ActivityIndicator color={colors.primary} style={{ padding: 60 }} /></WebPage>;
  }
  if (!branch) {
    return <WebPage><StateBox title="Branch not found" body="Pick your branch on the home page." /></WebPage>;
  }

  const groups = (sem ? [sem] : SEMESTERS)
    .map((n) => ({ n, list: subjects.filter((s) => Number(s.semester) === n).sort((a, b) => a.code.localeCompare(b.code)) }))
    .filter((g) => g.list.length);
  const count = groups.reduce((total, g) => total + g.list.length, 0);
  const title = `${branch.shortName}${sem ? ` semester ${sem}` : ""} subjects`;

  return (
    <WebPage>
      <PageHead
        title={`RGPV ${title} – syllabus and previous year papers`}
        description={`${branch.name}${sem ? ` semester ${sem}` : ""}: ${count} RGPV subjects with syllabus, previous year papers and important questions.`}
      />
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: branch.shortName, href: branchPath(branch.id) },
          ...(sem ? [{ label: `Semester ${sem}` }] : []),
        ]}
      />
      <div className="rr-top">
        <div>
          <h1>{title}</h1>
          <p className="rr-sub">{branch.name}</p>
        </div>
        <DialMark branch={branch.shortName} sem={sem} />
      </div>
      <div className="rr-pick">
        <span>Semester</span>
        <div className="rr-seg rr-nine">
          {[...SEMESTERS, null].map((n) => (
            <button key={String(n)} aria-pressed={sem === n} aria-label={n ? `Semester ${n}` : "All semesters"} onClick={() => setSem(n)}>
              {n ?? "All"}
            </button>
          ))}
        </div>
      </div>
      {groups.length === 0 ? (
        <p className="rr-note" style={{ paddingTop: 24 }}>Subjects for this semester will be added soon.</p>
      ) : (
        groups.map((g) => (
          <section key={g.n}>
            <div className="rr-head"><h2>Semester {g.n}</h2></div>
            <SubjectTable subjects={g.list} papers={papers} />
          </section>
        ))
      )}
    </WebPage>
  );
}
