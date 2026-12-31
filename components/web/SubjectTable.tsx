import React, { useMemo } from "react";
import type { Branch, Paper, Subject } from "@/lib/rgpv-data";
import { importantQuestionsPath, predictedPaperPath, subjectPath, unitNotesPath } from "@shared/web-links";
import { examLabel, openPaper } from "./open-paper";
import { sortPapersNewest, visiblePapers } from "./subject-data";
import { SiteLink } from "./ui";

const MAX_PAPERS = 4;

/** "Dec 2026", or "Nov 2024 mid sem" when it isn't a main exam paper. */
export function paperLabel(p: Paper) {
  const type = examLabel(p.examType);
  return `${p.month} ${p.year}${type === "Main" || type === "Paper" ? "" : ` ${type.toLowerCase()}`}`;
}

/** One row per subject. The papers open straight from the row. */
export function SubjectTable({ subjects, papers, branches }: { subjects: Subject[]; papers: Paper[]; branches?: Branch[] }) {
  const bySubject = useMemo(() => {
    const map = new Map<string, Paper[]>();
    for (const p of sortPapersNewest(visiblePapers(papers))) {
      if (!map.has(p.subjectId)) map.set(p.subjectId, []);
      map.get(p.subjectId)!.push(p);
    }
    return map;
  }, [papers]);

  return (
    <table className="rr-subjects">
      <thead>
        <tr>
          <th style={{ width: 92 }}>Code</th>
          <th style={{ width: "30%" }}>Subject</th>
          <th>Question papers</th>
          <th style={{ width: 330 }}>To revise</th>
        </tr>
      </thead>
      <tbody>
        {subjects.map((s) => {
          const all = bySubject.get(s.id) || [];
          const open = all.filter((p) => p.pdfPath);
          const extra = open.length - MAX_PAPERS;
          return (
            <tr key={s.id}>
              <td className="rr-code">{s.code}</td>
              <td className="rr-name">
                <SiteLink href={subjectPath(s)}>{s.name}</SiteLink>
                {branches ? (
                  <span className="rr-where">
                    {branches.find((b) => b.id === s.branchId)?.shortName || s.branchId.toUpperCase()}, semester {s.semester}
                  </span>
                ) : null}
              </td>
              <td className="rr-links-cell">
                <div className="rr-links">
                  {open.slice(0, MAX_PAPERS).map((p) => (
                    <SiteLink key={p.id} href={`${subjectPath(s)}?section=papers`} onOpen={() => { openPaper(p, s); return false; }}>{paperLabel(p)}</SiteLink>
                  ))}
                  {extra > 0 ? <SiteLink href={`${subjectPath(s)}?section=papers`}>{extra} more</SiteLink> : null}
                  {open.length === 0 ? <span className="rr-muted">{all.length ? "Papers coming soon" : "No papers yet"}</span> : null}
                </div>
              </td>
              <td className="rr-links-cell">
                <div className="rr-links">
                  <SiteLink href={`${subjectPath(s)}?section=syllabus`}>Syllabus</SiteLink>
                  <SiteLink href={unitNotesPath(s, 1)}>Notes</SiteLink>
                  <SiteLink href={importantQuestionsPath(s)}>Questions</SiteLink>
                  <SiteLink href={predictedPaperPath(s)} label={`${s.code} predicted paper`}>Predicted</SiteLink>
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
