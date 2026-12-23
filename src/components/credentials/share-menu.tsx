"use client";

import { useCallback, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import { DropdownPanel, useDismiss } from "@/components/ui/motion";
import { BTN_PRIMARY } from "./bits";

export interface ShareItem {
  id: string; icon: IconName; label: string; sub?: string; hl?: boolean; disabled?: boolean;
  /** Copy this text instead of running onClick. The menu stays open and says "copied". */
  copy?: string;
  onClick?: () => void;
}

/** The credential pages' Share menu: LinkedIn, copy and print. Closes on outside click, Escape and tabbing out. */
export function ShareMenu({ title, items }: { title: string; items: ShareItem[] }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  const run = (it: ShareItem) => {
    if (it.copy !== undefined) {
      navigator.clipboard.writeText(it.copy).then(() => { setCopied(it.id); setTimeout(() => setCopied(""), 1800); }, () => {});
      return;
    }
    it.onClick?.();
    setOpen(false);
  };

  return (
    <div className="relative" ref={ref}>
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className={BTN_PRIMARY}>
        <Icon name="send" size={14} /> Share
        <Icon name="chevronDown" size={13} className={`-mr-1 opacity-80 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <DropdownPanel open={open} className="absolute right-0 z-50 mt-2 w-[min(300px,calc(100vw-2rem))] p-1.5">
        <div role="menu">
          <div className="px-2.5 pb-1.5 pt-2 text-[12px] text-slate-500">{title}</div>
          {items.map((it) => {
            const done = copied === it.id;
            return (
              <button key={it.id} type="button" role="menuitem" disabled={it.disabled} onClick={() => run(it)}
                className="focus-ring flex h-12 w-full items-center gap-3 rounded-md px-2.5 text-left transition-colors duration-150 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent">
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ring-1 ${it.hl ? "bg-sky-50 text-sky-700 ring-sky-100" : done ? "bg-emerald-50 text-emerald-600 ring-emerald-100" : "bg-slate-50 text-slate-500 ring-slate-200"}`}>
                  <Icon name={done ? "check" : it.icon} size={15} />
                </span>
                <span className="min-w-0">
                  <span className={`block text-[13px] font-medium ${done ? "text-emerald-700" : "text-slate-800"}`}>{done ? "Copied" : it.label}</span>
                  {it.sub && <span className="block truncate text-[12px] text-slate-500">{it.sub}</span>}
                </span>
              </button>
            );
          })}
        </div>
      </DropdownPanel>
    </div>
  );
}
