import { api } from "./api";

/** The SOC glossary (docs/TASKS.md section 3): our own definitions, matched in step, help and message text. */
export interface GEntry { id: string; name: string; def: string; forms?: string[] }
export type GPart = { text: string; entry?: GEntry };

/** The API answers with the list, or with it under `terms`. */
export const getGlossary = () => api.get<GEntry[] | { terms: GEntry[] }>("/glossary").then((r) => (Array.isArray(r) ? r : r.terms ?? []));

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * A matcher for one glossary: `forms` as whole words, case insensitive, longest first so "indicator of compromise"
 * wins over "indicator". Each term is marked once per text: the second "alert" in a sentence needs no second underline.
 * Pass the same `seen` to several texts (a reading section) to mark each term once across all of them.
 */
export function glossMatcher(entries: GEntry[]): (text: string, seen?: Set<string>) => GPart[] {
  const by = new Map<string, GEntry>();
  for (const e of entries) for (const f of e.forms?.length ? e.forms : [e.name]) by.set(f.toLowerCase(), e);
  if (!by.size) return (text) => [{ text }];
  const re = new RegExp(`(?<![\\w-])(?:${[...by.keys()].sort((a, b) => b.length - a.length).map(esc).join("|")})(?![\\w-])`, "gi");
  return (text, seen = new Set<string>()) => {
    const out: GPart[] = [];
    let last = 0;
    for (const m of text.matchAll(re)) {
      const entry = by.get(m[0].toLowerCase());
      if (!entry || seen.has(entry.id)) continue;
      seen.add(entry.id);
      if (m.index > last) out.push({ text: text.slice(last, m.index) });
      out.push({ text: m[0], entry });
      last = m.index + m[0].length;
    }
    if (last < text.length) out.push({ text: text.slice(last) });
    return out;
  };
}

// ponytail: no test runner here, so a runnable check (as lib/api.ts): call it from the console.
export function demo(): void {
  const parts = glossMatcher([{ id: "ioc", name: "IOC", def: "", forms: ["IOC", "IOCs", "indicator of compromise"] }, { id: "alert", name: "Alert", def: "" }]);
  const p = parts("An alert names two IOCs. The alert's biocide is not an Indicator of Compromise.");
  console.assert(p.filter((x) => x.entry).map((x) => x.text).join("|") === "alert|IOCs", "whole words, once per term");
  const seen = new Set<string>(), two = glossMatcher([{ id: "a", name: "Alert", def: "" }]);
  console.assert(two("alert", seen)[0].entry && !two("alert", seen)[0].entry, "once per section");
  console.assert(glossMatcher([])("plain")[0].text === "plain", "no glossary, no marks");
}
