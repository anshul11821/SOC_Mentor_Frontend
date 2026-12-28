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
 * `inline`: a bar in the page's own flow, for every signed-in page and the sign-in frame. There a notice fixed over the page sits on something
 * the learner is about to press (the side menu, the desk's toolbar and Submit), so the app frame (app-shell.tsx) and the
 * Working Desk (desk-app.tsx) draw it as a row of their own, and the fixed one is for the other public pages only.
 */
export function CookieNotice({ inline }: { inline?: boolean }) {
  // Server render and first paint say "seen", so the notice never flashes for people who already dismissed it.
  const already = useSyncExternalStore(subscribe, seen, () => true);
  const path = usePathname();
  const inApp = /^\/app(\/|$)/.test(path);
  // The sign-in and sign-up frame draws its own row too: fixed over a phone, the notice covered the terms tick box.
  const framed = inApp || /^\/(signin|signup|login|forgot-password|complete-profile)(\/|$)/.test(path);
  if (already || (framed && !inline)) return null;

  return (
    // Bottom-left and narrow, so on a phone it sits under the page's content and on desktop it stays clear of
    // anything the app puts bottom-right.
    <div
      role="region"
      data-cookie-notice
      aria-label="Browser storage notice"
      className={inline
        ? "flex shrink-0 items-center gap-4 border-b border-slate-200 bg-slate-50 px-4 py-2 print:hidden"
        : "fixed bottom-3 left-3 right-3 z-40 flex items-center gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-[0_12px_32px_-12px_rgba(13,21,38,0.28)] sm:right-auto sm:max-w-[440px] print:hidden"}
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
