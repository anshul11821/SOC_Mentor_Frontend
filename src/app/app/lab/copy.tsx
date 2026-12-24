"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/icon";

/** Copies one command or search as it is written. Where the browser refuses, it says so: the text beside it can still be selected. */
export function Copy({ text, what }: { text: string; what: string }) {
  const [state, setState] = useState<"" | "Copied" | "Select it by hand">("");
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setState("Copied"); } catch { setState("Select it by hand"); }
    setTimeout(() => setState(""), 2000);
  };
  return (
    <button type="button" onClick={copy} aria-label={`Copy ${what}`} className="pressable focus-ring inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-[13px] font-medium text-slate-900 hover:bg-slate-50 max-md:h-11">
      <Icon name={state === "Copied" ? "check" : "clipboard"} size={14} /><span aria-live="polite">{state || "Copy"}</span>
    </button>
  );
}
