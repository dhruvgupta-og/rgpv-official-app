import React from "react";
import { useQuery } from "@tanstack/react-query";
import type { Branch } from "@/lib/rgpv-data";
import { branchPath } from "@shared/web-links";
import { SiteLink } from "./ui";

/** Site footer, shown at the bottom of the website's pages. `inset` is for pages that already have side padding. */
export function WebFooter({ inset = false }: { inset?: boolean }) {
  const { data: branches = [] } = useQuery<Branch[]>({ queryKey: ["/api/branches"] });
  return (
    <footer className={inset ? "rr-foot rr-inset" : "rr-foot"}>
      <div>
        <nav aria-label="Branches">
          {branches.map((b) => <SiteLink key={b.id} href={branchPath(b.id)} label={b.name}>{b.shortName}</SiteLink>)}
        </nav>
        <nav aria-label="Site">
          <SiteLink href="/profile">My profile</SiteLink>
          <SiteLink href="/legal/privacy">Privacy policy</SiteLink>
          <SiteLink href="/legal/terms">Terms and conditions</SiteLink>
          <SiteLink href="/legal/copyright">Copyright notice</SiteLink>
        </nav>
        <p>RGPV Resources is not an official RGPV website. Papers and syllabus belong to their respective owners.</p>
      </div>
    </footer>
  );
}
