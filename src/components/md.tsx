import { Fragment, type ReactNode } from "react";

/**
 * The chapter text as its author wrote it: headings, paragraphs, lists, quotes, tables and fenced code.
 * ponytail: a line-based reader for the markdown the SOC chapters use, not a markdown library. No nested lists, no
 * links, no HTML (so nothing in a chapter can inject markup). Add `react-markdown` if the chapters outgrow it.
 */
function inline(s: string, words: (t: string) => ReactNode): ReactNode[] {
  return s.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/).map((p, i) =>
    p.startsWith("`") && p.length > 1 ? <code key={i} className="rounded bg-slate-900/[0.06] px-1 font-mono text-[0.9em]">{p.slice(1, -1)}</code>
      : p.startsWith("**") && p.length > 3 ? <strong key={i} className="font-semibold text-[#131c28]">{words(p.slice(2, -2))}</strong>
        : p.startsWith("*") && p.length > 1 ? <em key={i}>{words(p.slice(1, -1))}</em>
          : <Fragment key={i}>{words(p)}</Fragment>,
  );
}

const cells = (line: string) => line.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));

/** `words` draws each run of plain words (never code): the reading marks its glossary terms with it. `seen` is new for each `Md`, so "first use" means first in this text. */
export function Md({ md, words }: { md: string; words?: (t: string, seen: Set<string>) => ReactNode }) {
  const seen = new Set<string>();
  const run = (t: string) => inline(t, (w) => (words && !w.includes("`") ? words(w, seen) : w));
  const lines = md.replace(/\r/g, "").split("\n");
  const out: ReactNode[] = [];
  for (let i = 0; i < lines.length; ) {
    const line = lines[i];
    const k = out.length;
    if (!line.trim()) { i++; continue; }
    if (line.trimStart().startsWith("```")) {
      const body: string[] = [];
      for (i++; i < lines.length && !lines[i].trimStart().startsWith("```"); i++) body.push(lines[i]);
      i++;
      out.push(<pre key={k} className="overflow-x-auto rounded-md bg-[#131c28] p-3 font-mono text-[12px] leading-[1.5] text-slate-100"><code>{body.join("\n")}</code></pre>);
    } else if (/^\s*\|/.test(line) && /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1] ?? "")) {
      const head = cells(line);
      const rows: string[][] = [];
      for (i += 2; i < lines.length && /^\s*\|/.test(lines[i]); i++) rows.push(cells(lines[i]));
      out.push(
        <div key={k} className="overflow-x-auto rounded-md border border-[#c9dbe6] bg-white/70">
          <table className="w-full border-collapse font-sans text-[12.5px]">
            <thead><tr>{head.map((h, j) => <th key={j} className="border-b border-[#c9dbe6] px-2.5 py-1.5 text-left font-semibold text-[#131c28]">{inline(h, (w) => w)}</th>)}</tr></thead>
            <tbody>{rows.map((r, j) => <tr key={j} className="border-b border-[#e2eff6] last:border-b-0">{r.map((c, x) => <td key={x} className="px-2.5 py-1.5 align-top">{run(c)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
    } else if (/^#{1,6}\s/.test(line)) {
      out.push(<h4 key={k} className="mt-1 font-serif text-[15px] font-semibold text-[#131c28]">{inline(line.replace(/^#+\s*/, ""), (w) => w)}</h4>);
      i++;
    } else if (/^\s*([-*]|\d+[.)])\s+/.test(line)) {
      const ordered = /^\s*\d/.test(line);
      const items: string[] = [];
      for (; i < lines.length && (/^\s*([-*]|\d+[.)])\s+/.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length)); i++) {
        if (/^\s*([-*]|\d+[.)])\s+/.test(lines[i])) items.push(lines[i].replace(/^\s*([-*]|\d+[.)])\s+/, ""));
        else items[items.length - 1] += ` ${lines[i].trim()}`;
      }
      const L = ordered ? "ol" : "ul";
      out.push(<L key={k} className={`m-0 grid gap-1 pl-5 ${ordered ? "list-decimal" : "list-disc"}`}>{items.map((t, j) => <li key={j}>{run(t)}</li>)}</L>);
    } else if (/^\s*>/.test(line)) {
      const body: string[] = [];
      for (; i < lines.length && /^\s*>/.test(lines[i]); i++) body.push(lines[i].replace(/^\s*>\s?/, ""));
      out.push(<blockquote key={k} className="m-0 border-l-2 border-[#0b6e99] pl-3 italic">{run(body.join(" "))}</blockquote>);
    } else if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) {
      i++;
    } else {
      const body: string[] = [];
      for (; i < lines.length && lines[i].trim() && !/^\s*(```|\||#{1,6}\s|>|[-*]\s|\d+[.)]\s)/.test(lines[i]); i++) body.push(lines[i].trim());
      if (!body.length) body.push(lines[i++].trim());
      out.push(<p key={k}>{run(body.join(" "))}</p>);
    }
  }
  return <div className="grid grid-cols-1 gap-2.5">{out}</div>;
}
