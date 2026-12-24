"use client";

import { useState } from "react";
import { Icon, type IconName } from "@/components/ui/icon";

export interface ShareItem {
  id: string; icon: IconName; label: string; sub?: string; disabled?: boolean;
  /** Copy this text instead of running onClick. The row says "Copied". */
  copy?: string;
  onClick?: () => void;
}

/** The credential pages' ways to share, in the open: LinkedIn, copy and print. One row each, with what it will share under its name. */
export function ShareList({ items, label }: { items: ShareItem[]; label: string }) {
  const [copied, setCopied] = useState("");
  const run = (it: ShareItem) => {
    if (it.copy === undefined) return it.onClick?.();
    navigator.clipboard.writeText(it.copy).then(() => { setCopied(it.id); setTimeout(() => setCopied(""), 1800); }, () => {});
  };
  return (
    <ul aria-label={label} className="divide-y divide-slate-100 border-y border-slate-100">
      {items.map((it) => {
        const done = copied === it.id;
        return (
          <li key={it.id}>
            <button type="button" disabled={it.disabled} onClick={() => run(it)}
              className="row-link focus-ring group flex min-h-12 w-full items-center gap-3 px-5 py-2 text-left focus-visible:outline-offset-[-2px] disabled:cursor-not-allowed disabled:!bg-transparent">
              <Icon name={done ? "check" : it.icon} size={17} className={`shrink-0 ${done ? "text-emerald-700" : "text-sky-700 group-disabled:text-slate-400"}`} />
              <span className="min-w-0 flex-1">
                <span aria-live="polite" className={`block text-[15px] font-medium ${done ? "text-emerald-700" : "text-slate-900 group-disabled:text-slate-500"}`}>{done ? "Copied" : it.label}</span>
                {it.sub && <span className="block truncate text-[13px] text-slate-600">{it.sub}</span>}
              </span>
              {!it.disabled && <Icon name="chevronRight" size={16} className="row-go shrink-0 text-slate-400" />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
