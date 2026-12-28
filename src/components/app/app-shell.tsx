"use client";

import { Fragment, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { DropdownPanel, useDismiss } from "@/components/ui/motion";
import { useAuth } from "@/lib/auth";
import { WEEKS, nextUp, parseDeskLink, progWeek } from "@/lib/desk";
import { TIERS } from "@/lib/soc";
import { YourClientsBar } from "@/components/app/your-clients";
import { getRecord } from "@/lib/record";
import { useCachedQuery } from "@/lib/use-query";
import { display } from "@/components/landing/display-font";
import { DASH_NAV, LEGAL_LINKS, initialsOf } from "./nav";
import { ProgramProgress } from "./program-progress";
import { UpNext } from "./up-next";
import { ThemeToggle } from "./theme";
import { useCertificates } from "./use-record";
import { AssistantDock } from "./study-assistant";
import { CookieNotice } from "@/components/cookie-notice";

export interface Me { email: string; name: string }

// The frame is light and recedes: a cool surface one step under the page sheet, ink labels, cobalt for where you are
// (docs/site-redesign/APP_PATTERN.md, colour round). The work surface leads; the only dark object is on the page.
const iconBtn = "stage-press focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[var(--frame-dim)] hover:bg-[var(--frame-hover)] hover:text-[var(--frame-ink)] md:h-9 md:w-9";

/** The wordmark as the public site draws it on its dark bar. It goes to the dashboard, not the landing page. */
function Wordmark({ onClick, className = "" }: { onClick?: () => void; className?: string }) {
  return (
    <Link href="/app" onClick={onClick} aria-label="SOC Mentor, dashboard" className={`focus-ring flex items-baseline rounded-md px-2 text-[18px] font-semibold lg:text-[23px] tracking-[-0.02em] text-[var(--frame-ink)] no-underline ${className}`}>
      soc<span className="text-sky-700">mentor</span>
      <span aria-hidden className="ml-1 h-1.5 w-1.5 self-center rounded-full bg-[var(--accent)]" />
    </Link>
  );
}

function Sidebar({ collapsed, setCollapsed, mobileOpen, closeMobile }: { collapsed: boolean; setCollapsed: (v: boolean) => void; mobileOpen: boolean; closeMobile: () => void }) {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/app" ? pathname === "/app" : pathname === href || pathname.startsWith(`${href}/`));
  // The Certificate item is greyed until a certificate is earned. While loading, or if the load fails, it is not greyed.
  const certs = useCertificates().data;
  const certEarned = !certs || certs.some((c) => c.earned);
  // Labels are hidden only on desktop when collapsed: the mobile drawer is always full width.
  const hideWhenCollapsed = collapsed ? "md:hidden" : "";
  return (
    <aside
      aria-label="Sidebar"
      className={[
        "frame flex flex-col print:hidden",
        // Mobile: an off-canvas drawer that slides in over the content.
        "fixed inset-y-0 left-0 z-50 w-[272px] transition-transform duration-[220ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
        mobileOpen ? "translate-x-0 shadow-float" : "-translate-x-full max-md:invisible",
        // Desktop: part of the flex flow, collapsible, never translated. The width snaps: nothing in the page waits on it.
        "md:static md:z-auto md:h-full md:shrink-0 md:translate-x-0 md:shadow-none md:transition-none",
        collapsed ? "md:w-[64px]" : "md:w-[248px]",
      ].join(" ")}
    >
      <div className={`flex h-[var(--hdr-h)] shrink-0 items-center gap-2 ${collapsed ? "px-3 md:justify-center md:px-0" : "px-3"}`}>
        <Wordmark onClick={closeMobile} className={`mr-auto ${hideWhenCollapsed}`} />
        <button onClick={() => setCollapsed(!collapsed)} aria-label="Toggle sidebar" aria-expanded={!collapsed} title={collapsed ? "Open the menu" : "Fold the menu"} className={`${iconBtn} hidden md:flex`}>
          <Icon name="menu" size={18} />
        </button>
        <button onClick={closeMobile} aria-label="Close menu" className={`${iconBtn} md:hidden`}>
          <Icon name="x" size={18} />
        </button>
      </div>
      <nav aria-label="Main" className={`flex min-h-0 flex-1 flex-col justify-between gap-0.5 overflow-y-auto pb-3 pt-1 ${collapsed ? "px-3 md:px-2.5" : "px-3"}`}>
        {DASH_NAV.map((item, i) => {
          const active = isActive(item.href);
          const dim = item.id === "certificate" && !certEarned && !active;
          const newGroup = item.group && item.group !== DASH_NAV[i - 1]?.group;
          return (
            <Fragment key={item.id}>
              {newGroup && (
                <>
                  <p className={`shrink-0 px-2.5 pb-1 pt-3 text-[13px] font-medium md:[@media(min-height:760px)]:text-[15px] text-[var(--frame-muted)] ${hideWhenCollapsed}`}>{item.group}</p>
                  {collapsed && <hr className="mx-1 my-1.5 hidden shrink-0 border-[var(--frame-hair)] md:block" />}
                </>
              )}
              <Link
                href={item.href} onClick={closeMobile} title={dim ? `${item.label}: not earned yet` : item.label} aria-current={active ? "page" : undefined}
                /* The items share the menu's full height: never under 44px (36px with a mouse, then the menu scrolls), never over 76px. */
                className={`stage-press focus-ring relative flex max-h-[76px] min-h-11 flex-1 shrink-0 items-center gap-3.5 rounded-lg px-3 text-[16px] no-underline md:min-h-9 md:[@media(min-height:760px)]:text-[19px] ${collapsed ? "md:justify-center md:px-0" : ""} ${
                  active ? "bg-[var(--frame-active)] font-medium text-[var(--frame-ink)]" : dim ? "text-[#7482a3] hover:bg-[var(--frame-hover)]" : "text-[var(--frame-dim)] hover:bg-[var(--frame-hover)] hover:text-[var(--frame-ink)]"
                }`}
              >
                {/* Where you are: the marker the landing page's bar puts under its current section, turned on its side. */}
                {active && <span aria-hidden className="absolute -left-3 top-1/2 h-1/2 w-[3px] -translate-y-1/2 rounded-r-full bg-[var(--accent)] md:-left-2.5" />}
                <Icon name={item.icon} size={21} strokeWidth={1.7} className={`shrink-0 md:[@media(min-height:760px)]:h-[26px] md:[@media(min-height:760px)]:w-[26px] ${active ? "text-sky-700" : ""}`} />
                <span className={`truncate ${hideWhenCollapsed}`}>{item.label}</span>
              </Link>
            </Fragment>
          );
        })}
      </nav>
    </aside>
  );
}

function UserMenu({ me }: { me: Me }) {
  const { signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, useCallback(() => setOpen(false), []));
  const initials = initialsOf(me.name, me.email);
  const row = "pressable focus-ring flex h-11 w-full items-center gap-2.5 rounded-md px-2.5 text-[14px] no-underline md:h-9";

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((v) => !v)} aria-label="Account menu" aria-haspopup="true" aria-expanded={open}
        className={`stage-press focus-ring flex h-11 items-center gap-2 rounded-lg px-1.5 md:h-9 lg:h-12 lg:gap-2.5 ${open ? "bg-[var(--frame-active)]" : "hover:bg-[var(--frame-hover)]"}`}>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-800 text-[12px] font-semibold text-white lg:h-10 lg:w-10 lg:text-[14px]">{initials}</span>
        <span className="hidden max-w-[160px] text-left leading-tight min-[1400px]:block">
          <span className="block truncate text-[15px] font-medium text-[var(--frame-ink)]">{me.name || "Account"}</span>
          <span className="block text-[13px] text-[var(--frame-muted)]">Learner</span>
        </span>
        <Icon name="chevronDown" size={14} className={`text-[var(--frame-muted)] transition-transform duration-150 max-[1399px]:hidden ${open ? "rotate-180" : ""}`} />
      </button>
      <DropdownPanel open={open} className="absolute right-0 mt-2 w-[264px]">
        <div className="border-b border-slate-100 px-4 py-3">
          <span className="block truncate text-[14px] font-semibold text-slate-900">{me.name || me.email}</span>
          <span className="block truncate text-[12px] text-slate-500">{me.email}</span>
        </div>
        <div className="p-1.5">
          {([["/app/guide", "help", "User Guide"], ["/app/settings", "settings", "Account Settings"]] as const).map(([href, icon, label]) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} className={`${row} text-slate-700 hover:bg-slate-100 hover:text-slate-900`}>
              <Icon name={icon} size={16} className="text-slate-500" />
              {label}
            </Link>
          ))}
          <ThemeToggle row className={`${row} text-slate-700 hover:bg-slate-100 hover:text-slate-900 min-[900px]:hidden`} />
          <button onClick={() => signOut("/signin")} className={`${row} text-rose-700 hover:bg-rose-50`}>
            <Icon name="logout" size={16} /> Sign out
          </button>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-100 px-4 py-2.5 text-[12px] text-slate-500">
          {LEGAL_LINKS.map(([label, href]) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} className="focus-ring rounded-sm no-underline hover:text-slate-900">{label}</Link>
          ))}
        </div>
      </DropdownPanel>
    </div>
  );
}

/**
 * What the bar is for on every page but the dashboard and the desk (which already show it): one click back to the
 * step the learner is on. It replaces the programme name, which said the same thing on every page.
 * Under 900px it has room for the task's code and the arrow only; a title cut to a few letters says nothing.
 */
function Resume() {
  const { data } = useCachedQuery("record", getRecord);
  const next = data ? nextUp(data.chapters) : null;
  if (!next) return null;
  const c = next.chapter;
  return (
    <Link href={next.href} title="Go to your next step" data-bar-next className="stage-press focus-ring hidden min-w-0 shrink-[4] items-center max-[899px]:shrink-0 xl:min-w-[235px] gap-3 rounded-lg border border-[var(--frame-hair)] bg-white py-1 pl-3.5 pr-1.5 no-underline hover:border-[#9fb4ea] md:flex">
      <span className="min-w-0 leading-tight">
        <span className="flex items-baseline gap-1.5 text-[12px] text-[var(--frame-muted)] lg:text-[13px]">Next{c.taskId && <span className="font-mono font-medium text-sky-800">{c.taskId}</span>}<span className="truncate max-[899px]:hidden">{next.label}</span></span>
        <span className="block truncate text-[13px] font-medium text-[var(--frame-ink)] max-[899px]:sr-only lg:max-w-[380px] lg:text-[15px] xl:max-w-[520px]">{c.taskTitle ?? c.title}</span>
      </span>
      <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-[var(--accent)] text-white lg:h-9 lg:w-9"><Icon name="chevronRight" size={18} strokeWidth={2.2} /></span>
    </Link>
  );
}

const subscribeWhere = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  window.addEventListener("desk:where", cb); // the desk moves its hash with replaceState, which fires nothing (desk-app.tsx)
  return () => { window.removeEventListener("hashchange", cb); window.removeEventListener("desk:where", cb); };
};

/**
 * Where the learner is, at the left of the bar: the tier being worked with its level under it, and on the desk the
 * week in view and the client organisations it works for. All of it from the record and the desk's own address.
 * Off the desk the tier is that of the next task not submitted (the last task's, once everything is).
 */
function Where({ onDesk }: { onDesk: boolean }) {
  const { data } = useCachedQuery("record", getRecord);
  const hash = useSyncExternalStore(subscribeWhere, () => window.location.hash, () => "");
  const deskWeek = useSyncExternalStore(subscribeWhere, () => document.documentElement.dataset.weekInView ?? "", () => "");
  if (!data?.chapters.length) return null;
  const next = nextUp(data.chapters)?.chapter ?? data.chapters[data.chapters.length - 1];
  const link = onDesk ? parseDeskLink(hash, data.chapters.map((c) => c.id)) : null;
  // The desk opens on the next task until its address says otherwise.
  const inView = link?.chapter ? data.chapters.find((c) => c.id === link.chapter) : onDesk && !link?.week ? next : undefined;
  const week = (onDesk && +deskWeek) || link?.week || (inView ? progWeek(inView.tier, inView.week) : null);
  const ofWeek = week ? data.chapters.filter((c) => progWeek(c.tier, c.week) === week) : [];
  // Weeks 15 and 16 hold a queue item and no chapter: they are SOC 101's.
  const tier = TIERS[ofWeek[0]?.tier ?? (week && week > 4 ? "soc101" : next.tier)];
  if (!tier) return null;
  return (
    <div data-bar-tier className="hidden shrink-0 items-center gap-3 pl-1 md:flex">
        <span aria-hidden className="grid h-9 w-9 place-items-center rounded-lg max-[819px]:hidden bg-[var(--stage)] text-white lg:h-11 lg:w-11"><Icon name="shield" size={20} /></span>
        <span className="leading-tight">
          <span className="block text-[14px] font-semibold text-[var(--frame-ink)] lg:text-[17px]">{tier.name}</span>
          <span className="block whitespace-nowrap text-[12px] text-[var(--frame-muted)] lg:text-[14px]">{tier.volume}{week ? <span className="max-lg:hidden">, week {week} of {WEEKS}</span> : null}</span>
        </span>
      </div>
  );
}

/**
 * The signed-in frame: the menu on the left, one bar across the top (`--hdr-h` in globals.css: 56px, 72px on desktop), the page below.
 */
export function AppShell({ me, children }: { me: Me; children: React.ReactNode }) {
  const pathname = usePathname();
  const onDesk = pathname === "/app/desk" || pathname.startsWith("/app/desk/");
  // Loaded straight onto the desk, the menu starts folded: it must not open and then slide shut.
  const [collapsed, setCollapsed] = useState(onDesk);
  // The mobile drawer is open on the page it was opened on: navigating closes it, with no effect to run.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const mobileOpen = openOn === pathname;

  // The desk wants the width: entering it folds the menu to its icon rail, leaving it puts the menu back as it was.
  const beforeDesk = useRef<boolean | null>(onDesk ? false : null);
  useEffect(() => {
    if (onDesk && beforeDesk.current === null) {
      beforeDesk.current = collapsed;
      setCollapsed(true);
    } else if (!onDesk && beforeDesk.current !== null) {
      setCollapsed(beforeDesk.current);
      beforeDesk.current = null;
    }
    // Toggling the menu by hand must not re-trigger this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onDesk]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenOn(null);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  // A page arrives with a short fade and a 6px rise, when the route changes. Never on the desk, never on first load,
  // never with reduced motion. Web Animations, so it runs off the main thread and leaves no style behind.
  const sheet = useRef<HTMLElement>(null);
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    if (onDesk || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    sheet.current?.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 180, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
  }, [pathname, onDesk]);

  return (
    <div className={`app-frame bg-[var(--frame)] ${display.variable} flex h-dvh overflow-hidden print:block print:h-auto print:overflow-visible print:bg-white`}>
      {mobileOpen && <div onClick={() => setOpenOn(null)} aria-hidden="true" className="fixed inset-0 z-40 bg-[#141f42]/35 md:hidden print:hidden" />}
      <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} mobileOpen={mobileOpen} closeMobile={() => setOpenOn(null)} />
      <div className="flex min-w-0 flex-1 flex-col print:block">
        <header className="frame relative z-[35] flex h-[var(--hdr-h)] shrink-0 items-center gap-1 px-2 md:gap-3 md:px-5 md:pl-3 print:hidden">
          <button onClick={() => setOpenOn(pathname)} aria-label="Open menu" className={`${iconBtn} md:hidden`}>
            <Icon name="menu" size={20} />
          </button>
          <Wordmark className="md:hidden" />
          <Where onDesk={onDesk} />
          <YourClientsBar />
          {!onDesk && pathname !== "/app" && <Resume />}
          <div className="flex-1" />
          <div className="flex shrink-0 items-center gap-1 md:gap-2">
            <ProgramProgress />
            <UpNext />
            {/* No room for it beside the rest under 900px: there it is a row of the account menu. */}
            <span className="max-[899px]:hidden"><ThemeToggle className={iconBtn} /></span>
            <UserMenu me={me} />
          </div>
        </header>
        {/* The storage notice, until OK: its own row, so it covers nothing. The desk draws its own. */}
        {!onDesk && <CookieNotice inline />}
        {/* The desk fills the frame and scrolls its own columns. Every other page scrolls here, in its own page-shell. */}
        <main ref={sheet} className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden bg-[var(--sheet)] max-md:border-t md:rounded-tl-xl md:border-l md:border-t border-[var(--frame-hair)] print:h-auto print:border-0 print:overflow-visible">{children}</main>
      </div>
      {/* `tutor` rides on the /me reply the layout already fetched; off, the dock is Report a problem and nothing about the mentor. */}
      <AssistantDock tutor={(me as Me & { tutor?: boolean }).tutor === true} />
    </div>
  );
}
