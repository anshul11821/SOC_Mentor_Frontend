"use client";

import { useEffect, useState } from "react";
import type { IconName } from "@/components/ui/icon";

/** `icon` is accepted and not drawn. */
export interface TocItem { id: string; title: string; icon?: IconName }

/** The sticky "On this page" list on desktop. It follows the reader: the last heading above the reading line is the current one. */
export function SideToc({ items }: { items: TocItem[] }) {
  const [active, setActive] = useState("");
  const ids = items.map((i) => i.id).join(",");
  useEffect(() => {
    const els = ids.split(",").map((id) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
    if (!els.length) return;
    // Read on scroll, not with an IntersectionObserver: a jump carries a heading past the line without it ever being seen there.
    const read = () => setActive((els.filter((e) => e.getBoundingClientRect().top <= innerHeight * 0.3).at(-1) ?? els[0]).id);
    read();
    // The page scrolls inside the shell, and scroll does not bubble: listen on the way down.
    document.addEventListener("scroll", read, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", read, { capture: true });
  }, [ids]);
  return (
    <nav aria-label="Page contents" className="hidden w-[220px] shrink-0 self-stretch lg:block">
      <div className="sticky top-6">
        <p className="mb-2 text-[13px] text-slate-500">On this page</p>
        <div className="flex flex-col gap-px">
          {items.map((i) => (
            <a key={i.id} href={`#${i.id}`} aria-current={active === i.id ? "location" : undefined}
              className={`focus-ring -ml-3 flex min-h-10 items-center rounded-md px-3 py-1.5 text-[15px] leading-snug no-underline transition-colors duration-150 ${active === i.id ? "bg-sky-100 font-medium text-sky-800" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"}`}>
              {i.title}
            </a>
          ))}
        </div>
      </div>
    </nav>
  );
}
