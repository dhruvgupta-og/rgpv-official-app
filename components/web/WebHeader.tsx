import React, { useEffect, useState } from "react";
import { useWindowDimensions } from "react-native";
import { usePathname } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { auth, firebase } from "@/lib/firebase-client";
import type { Branch } from "@/lib/rgpv-data";
import { branchPath } from "@shared/web-links";
import { SITE_CSS } from "./site-css";
import { SiteLink } from "./ui";

export const WEB_CONTENT_MAX_WIDTH = 1040;

const LINKS = [
  { label: "Semesters", href: "/rgpv/semesters" },
  { label: "All subjects", href: "/rgpv/subjects" },
  { label: "Events", href: "/events" },
  { label: "Alerts", href: "/notifications" },
];

/** The website's top bar. It also carries the stylesheet for the website's pages. Web only. */
export function WebHeader() {
  const { width } = useWindowDimensions();
  const compact = width < 760;
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<firebase.User | null>(auth.currentUser);
  const { data: branches = [] } = useQuery<Branch[]>({ queryKey: ["/api/branches"] });

  useEffect(() => auth.onAuthStateChanged(setUser), []);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [open]);

  const firstName = (user?.displayName || "").trim().split(/\s+/)[0];
  const profile = { label: user ? firstName || "Profile" : "Sign in", href: "/profile" };
  const link = ({ label, href }: { label: string; href: string }) => (
    <SiteLink key={href} href={href} current={pathname === href} onOpen={() => setOpen(false)}>{label}</SiteLink>
  );

  return (
    <header className="rr-bar">
      <style dangerouslySetInnerHTML={{ __html: SITE_CSS }} />
      <div>
        <SiteLink href="/" className="rr-brand">RGPV Resources</SiteLink>
        <button aria-expanded={open} onClick={() => setOpen(!open)} style={compact ? { height: 44 } : undefined}>
          {compact ? (open ? "Close" : "Menu") : "Branches"}
        </button>
        {!compact && [...LINKS, profile].map(link)}
      </div>
      {open && (
        <div className="rr-menu">
          <div>
            {compact && [...LINKS, profile].map(link)}
            <ul>
              {branches.map((b) => (
                <li key={b.id}>
                  <SiteLink href={branchPath(b.id)} onOpen={() => setOpen(false)}><b>{b.shortName}</b>{b.name}</SiteLink>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </header>
  );
}
