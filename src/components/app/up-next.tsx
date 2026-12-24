"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { DropdownPanel, useDismiss } from "@/components/ui/motion";
import { chapterHref, currentWeek, progWeek, coreOf } from "@/lib/desk";
import { getRecord } from "@/lib/record";
import { useCachedQuery, userKey } from "@/lib/use-query";

interface Item { id: string; late: boolean; title: string; detail: string; when: string; href: string }

// Scoped per account: an unscoped key lets one learner's dismissals silence the next learner's bell on the same browser.
const seenKey = () => `socmentor:upnext-seen:${userKey()}`;

/** IDs already seen in the dropdown. Storing IDs, not a time, means a newly due chapter still lights the badge. */
function readSeen(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    return new Set(JSON.parse(localStorage.getItem(seenKey()) ?? "[]"));
  } catch {
    return new Set();
  }
}

/** The bell: chapters whose programme week is this week or already behind, with the task not yet passed. */
export function UpNext() {
  const { data } = useCachedQuery("record", getRecord);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState<Set<string>>(readSeen);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, useCallback(() => setOpen(false), []));

  const items: Item[] = useMemo(() => {
    if (!data) return [];
    const now = currentWeek(data.startedAt);
    return coreOf(data.chapters)
      .map((c) => ({ c, w: progWeek(c.tier, c.week) }))
      .filter(({ c, w }) => w <= now && !c.lab.passed)
      .map(({ c, w }) => ({
        id: `due-${c.id}`,
        late: w < now,
        title: c.taskId ? `${c.taskId} ${c.taskTitle || c.title}` : c.title,
        detail: c.lab.done ? `${c.lab.done} of ${c.lab.steps} task steps done` : "Task not started",
        when: w < now ? `${now - w} week${now - w === 1 ? "" : "s"} behind` : "This week",
        href: chapterHref(c.id),
      }));
  }, [data]);

  const unseen = items.reduce((n, x) => n + (seen.has(x.id) ? 0 : 1), 0);
  const late = items.some((x) => x.late && !seen.has(x.id));

  const toggle = () => {
    setOpen((v) => {
      if (!v) {
        // Overwrite rather than merge, so storage stays the size of the live list: finished chapters drop out on their own.
        const ids = items.map((x) => x.id);
        localStorage.setItem(seenKey(), JSON.stringify(ids));
        setSeen(new Set(ids));
      }
      return !v;
    });
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={toggle}
        aria-label={unseen ? `Up next, ${unseen} new` : "Up next"}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`stage-press focus-ring relative flex h-11 w-11 items-center justify-center rounded-lg hover:bg-[var(--frame-hover)] hover:text-[var(--frame-ink)] md:h-9 md:w-9 lg:h-12 lg:w-12 ${open ? "bg-[var(--frame-active)] text-[var(--frame-ink)]" : "text-[var(--frame-dim)]"}`}
      >
        <Icon name="bell" size={20} className="lg:h-6 lg:w-6" />
        {unseen > 0 && (
          <span
            className={`absolute right-0 top-0 flex h-4 lg:right-0.5 lg:top-0.5 min-w-4 items-center justify-center rounded-full px-1 text-[10px] lg:h-5 lg:min-w-5 lg:text-[12px] font-semibold tabular-nums text-white ring-2 ring-[var(--frame)] ${late ? "bg-amber-700" : "bg-sky-700"}`}
          >
            {unseen > 9 ? "9+" : unseen}
          </span>
        )}
      </button>

      <DropdownPanel open={open} className="fixed inset-x-3 top-[60px] sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-[360px]">
        <div className="flex items-baseline justify-between border-b border-slate-100 px-4 py-3">
          <span className="text-[14px] font-semibold text-slate-900">Up next</span>
          <Link href="/app/calendar" onClick={() => setOpen(false)} className="focus-ring rounded-sm text-[13px] font-medium text-sky-700 no-underline hover:underline">
            Calendar
          </Link>
        </div>
        {items.length === 0 ? (
          <div className="px-4 py-5">
            <p className="text-[14px] font-medium text-slate-900">Nothing due</p>
            <p className="mt-0.5 text-[13px] leading-[1.55] text-slate-600">Chapters due this week, and any you are behind on, show up here.</p>
          </div>
        ) : (
          <div className="max-h-[380px] divide-y divide-slate-100 overflow-y-auto">
            {items.map((n) => (
              <Link key={n.id} href={n.href} onClick={() => setOpen(false)} className="focus-ring row-link flex items-start gap-3 px-4 py-3 no-underline">
                <span aria-hidden className={`mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full ${n.late ? "bg-amber-500" : "bg-sky-600"}`} />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-[13px] font-medium leading-snug text-slate-900">{n.title}</span>
                  <span className="mt-0.5 block truncate text-[12px] text-slate-500">{n.detail}</span>
                </span>
                <span className={`mt-px shrink-0 whitespace-nowrap text-[12px] ${n.late ? "font-medium text-amber-800" : "text-slate-500"}`}>{n.when}</span>
              </Link>
            ))}
          </div>
        )}
      </DropdownPanel>
    </div>
  );
}
