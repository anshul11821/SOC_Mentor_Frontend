"use client";

import { useEffect, useState } from "react";
import type { IconName } from "@/components/ui/icon";

/** `icon` is accepted and not drawn. */
export interface TocItem { id: string; title: string; icon?: IconName }

/** The sticky "On this page" list on desktop. It follows the reader: the section nearest the top is highlighted. */
export function SideToc({ items }: { items: TocItem[] }) {
  const [active, setActive] = useState("");
  const ids = items.map((i) => i.id).join(",");
  useEffect(() => {
    const els = ids.split(",").map((id) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
    if (!els.length) return;
    const io = new IntersectionObserver((entries) => {
      const hit = entries.find((e) => e.isIntersecting);
      if (hit) setActive(hit.target.id);
    }, { rootMargin: "0px 0px -70% 0px" });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [ids]);
  return (
    <nav aria-label="Page contents" className="hidden w-[220px] shrink-0 lg:block">
      <div className="sticky top-6">
        <p className="mb-2 pl-3.5 text-[12px] font-medium text-slate-500">On this page</p>
        <div className="flex flex-col border-l border-slate-200">
          {items.map((i) => (
            <a key={i.id} href={`#${i.id}`} aria-current={active === i.id ? "location" : undefined}
              className={`focus-ring -ml-px flex min-h-8 items-center border-l-2 py-1 pl-3 pr-2 text-[13px] leading-snug no-underline transition-colors duration-150 ${active === i.id ? "border-sky-700 font-medium text-slate-900" : "border-transparent text-slate-600 hover:text-slate-900"}`}>
              {i.title}
            </a>
          ))}
        </div>
      </div>
    </nav>
  );
}
