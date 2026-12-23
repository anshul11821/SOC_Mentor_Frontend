"use client";

// Counts a visit to a public page on our own API (POST /visit, docs/API.md): the page's name and nothing else. No cookie, no
// browser storage and no outside service, so the cookie notice stays a notice. One count per page per page load.
import { useEffect } from "react";
import { usePathname } from "next/navigation";

const PAGES: Record<string, string> = { "/": "landing", "/tracks/soc-100": "tracks", "/tracks/soc-101": "tracks", "/signup": "signup" };
const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8100").replace(/\/$/, "");
const sent = new Set<string>();

export function VisitCount() {
  const path = usePathname() ?? "";
  const page = PAGES[path];
  useEffect(() => {
    if (!page || sent.has(path)) return;
    sent.add(path);
    // A count that fails is a count lost, never the visitor's problem.
    fetch(`${API}/visit`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ page }), keepalive: true }).catch(() => {});
  }, [page, path]);
  return null;
}
