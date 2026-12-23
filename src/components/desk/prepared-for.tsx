"use client";

import { useDesk } from "./desk-context";

/**
 * "Prepared for Asha Rao · asha@example.com": the line a firm prints in a document's footer band, on every desk
 * window the learner reads or works in. Everyone works the same desk; this says whose copy it is. Chrome, not content:
 * a hairline-topped row at the foot of the window, mute, one line. A long name gives way first, the address shows whole.
 */
export function PreparedFor({ className = "pl-3" }: { className?: string }) {
  const { rec } = useDesk();
  if (!rec) return null;
  const name = rec.name.trim();
  return (
    <p data-prepared-for title={`Prepared for ${name ? `${name} · ` : ""}${rec.email}`} className={`flex shrink-0 whitespace-nowrap border-t border-slate-200 bg-white py-1 pr-6 text-[12px] leading-4 text-slate-500 ${className}`}>
      <span className="min-w-0 truncate">Prepared for&nbsp;{name}{name && <span>,&nbsp;</span>}</span>
      <span className="shrink-0 font-mono">{rec.email}</span>
    </p>
  );
}
