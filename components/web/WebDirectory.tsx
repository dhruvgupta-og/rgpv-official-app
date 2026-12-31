import React, { useMemo, useState } from "react";
import { ActivityIndicator } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { useTheme } from "@/lib/theme";
import type { Branch, Subject } from "@/lib/rgpv-data";
import { branchPath, subjectPath } from "@shared/web-links";
import { Breadcrumbs, Choices, PageHead, SectionHeading, SiteLink, StateBox, WebPage } from "./ui";

const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];

function useDirectoryData() {
  const branches = useQuery<Branch[]>({ queryKey: ["/api/branches"] });
  const subjects = useQuery<Subject[]>({ queryKey: ["/api/subjects"] });
  return {
    branches: branches.data || [],
    subjects: subjects.data || [],
    loading: branches.isLoading || subjects.isLoading,
  };
}

/** Every subject, grouped by branch and semester, with search by name or code. */
export function WebAllSubjects() {
  const { colors } = useTheme();
  const { branches, subjects, loading } = useDirectoryData();
  const [query, setQuery] = useState("");
  const [branchFilter, setBranchFilter] = useState<string | null>(null);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (x: Subject) => !q || x.name.toLowerCase().includes(q) || x.code.toLowerCase().includes(q);
    return branches
      .filter((b) => !branchFilter || b.id === branchFilter)
      .map((b) => ({
        branch: b,
        sems: SEMESTERS.map((sem) => ({
          sem,
          list: subjects
            .filter((x) => x.branchId === b.id && Number(x.semester) === sem && match(x))
            .sort((a, c) => a.code.localeCompare(c.code)),
        })).filter((g) => g.list.length),
      }))
      .filter((g) => g.sems.length);
  }, [branches, subjects, query, branchFilter]);
  const total = groups.reduce((n, g) => n + g.sems.reduce((m, x) => m + x.list.length, 0), 0);

  return (
    <WebPage>
      <PageHead
        title="All RGPV subjects – syllabus and previous year papers"
        description={`Every RGPV B.Tech subject (${subjects.length}) by branch and semester. Find yours by name or code to open its syllabus, papers and important questions.`}
      />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "All subjects" }]} />
      <h1>All subjects</h1>
      <div className="rr-search" style={{ margin: "18px 0 12px" }}>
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
      <Choices
        value={branchFilter}
        onChange={setBranchFilter}
        options={[{ value: null, label: "All" }, ...branches.map((b) => ({ value: b.id as string | null, label: b.shortName }))]}
      />

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : total === 0 ? (
        <StateBox title="No subjects found" body="Try a shorter search, or a subject code like CS-402." />
      ) : (
        groups.map(({ branch, sems }) => (
          <section key={branch.id}>
            <SectionHeading title={branch.name} />
            <div className="rr-cols">
              {sems.map(({ sem, list }) => (
                <section key={sem}>
                  <h3><SiteLink href={branchPath(branch.id, sem)}>Semester {sem}</SiteLink></h3>
                  <ul>
                    {list.map((x) => (
                      <li key={x.id}><span className="rr-muted">{x.code}</span><SiteLink href={subjectPath(x)}>{x.name}</SiteLink></li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </section>
        ))
      )}
    </WebPage>
  );
}

/** One table: semesters down, branches across. */
export function WebSemesters() {
  const { colors } = useTheme();
  const { branches, subjects, loading } = useDirectoryData();

  return (
    <WebPage>
      <PageHead
        title="RGPV B.Tech semesters 1 to 8 – subjects by branch"
        description="Pick a semester and branch to see every RGPV B.Tech subject with its syllabus, previous year papers and important questions."
      />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Semesters" }]} />
      <h1>Subjects by semester and branch</h1>
      <p className="rr-sub">Each number is how many subjects are on the site. Tap one to see them.</p>
      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <table className="rr-matrix" style={{ marginTop: 24, tableLayout: "fixed" }}>
          <thead>
            <tr>
              <th scope="col">Sem</th>
              {branches.map((b) => <th key={b.id} scope="col"><abbr title={b.name} style={{ textDecoration: "none" }}>{b.shortName}</abbr></th>)}
            </tr>
          </thead>
          <tbody>
            {SEMESTERS.map((sem) => (
              <tr key={sem}>
                <th scope="row">{sem}</th>
                {branches.map((b) => {
                  const count = subjects.filter((x) => x.branchId === b.id && Number(x.semester) === sem).length;
                  return (
                    <td key={b.id}>
                      {count ? <SiteLink href={branchPath(b.id, sem)} label={`${b.shortName} semester ${sem}, ${count} subjects`}>{count}</SiteLink> : <span className="rr-muted">0</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </WebPage>
  );
}
