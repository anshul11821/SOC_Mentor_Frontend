"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { COOKIE_NOTICE_KEY, COOKIE_NOTICE_VERSION } from "@/lib/legal";

// A notice, not a consent wall: the site sets no cookies and keeps only strictly necessary items in browser storage
// (see /cookies). If an analytics or advertising cookie is ever added, this must become accept / reject before that
// cookie is set.

// The notice is drawn in two places (fixed over a page, and in the Working Desk's own flow), so OK in one must reach
// the other: one flag for this page view, and an event to say it changed.
const OK_EVENT = "cookie-notice-ok";
let closed = false;
const subscribe = (f: () => void) => {
  window.addEventListener(OK_EVENT, f);
  return () => window.removeEventListener(OK_EVENT, f);
};
const seen = () => {
  if (closed) return true;
  try {
    return localStorage.getItem(COOKIE_NOTICE_KEY) === COOKIE_NOTICE_VERSION;
  } catch {
    return false; // storage blocked: show the notice; OK still hides it for this page view
  }
};
const ok = () => {
  try {
    localStorage.setItem(COOKIE_NOTICE_KEY, COOKIE_NOTICE_VERSION);
  } catch {}
  closed = true;
  window.dispatchEvent(new Event(OK_EVENT));
};

/**
 * `inline`: a bar in the page's own flow, for the Working Desk. The desk is a full-height tool with buttons along its
 * foot (the toolbar, Submit) and rows all the way down, so a notice fixed over it always sits on something the learner
 * is about to press. The desk draws the notice itself as its first row, and the fixed one stays away from it.
 */
export function CookieNotice({ inline }: { inline?: boolean }) {
  // Server render and first paint say "seen", so the notice never flashes for people who already dismissed it.
  const already = useSyncExternalStore(subscribe, seen, () => true);
  const onDesk = usePathname().startsWith("/app/desk");
  if (already || (onDesk && !inline)) return null;

  return (
    // Bottom-left and narrow, so on a phone it sits under the page's content and on desktop it stays clear of
    // anything the app puts bottom-right.
    <div
      role="region"
      data-cookie-notice
      aria-label="Browser storage notice"
      className={inline
        ? "flex shrink-0 items-center gap-4 border-b border-slate-200 bg-slate-50 px-4 py-2 print:hidden"
        : "fixed bottom-3 left-3 right-3 z-40 max-sm:[body:has([data-report-launcher])_&]:bottom-[72px] flex items-center gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-[0_12px_32px_-12px_rgba(13,21,38,0.28)] sm:right-auto sm:max-w-[440px] print:hidden"}
    >
      <p className="min-w-0 flex-1 text-[13px] leading-[1.5] text-slate-600">
        We set no cookies. Your browser&apos;s own storage keeps you signed in and remembers your place. No tracking and no ads.{" "}
        <Link href="/cookies" className="focus-ring rounded-sm font-medium text-sky-700 underline underline-offset-2">
          Read the Cookie Policy
        </Link>
      </p>
      <button
        type="button"
        onClick={ok}
        className="focus-ring h-11 shrink-0 rounded-md border border-slate-300 bg-white px-4 text-[14px] font-medium text-slate-900 transition-[background-color,transform] duration-150 hover:bg-slate-50 active:scale-[0.98] sm:h-9"
      >
        OK
      </button>
    </div>
  );
}
