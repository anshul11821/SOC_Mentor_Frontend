"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { Bar, Card } from "@/components/ui/primitives";
import { TextInput, btnSecondary, linkCls } from "@/components/ui/forms";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState, LIST, PageHead, SectionHead } from "@/components/app/page-bits";
import { useRecord } from "@/components/app/use-record";
import { chapterHref } from "@/lib/desk";
import { ROLE_PROFILES, matchRole, searchLinks, skillState, type RoleProfile, type SkillState } from "@/lib/jobs";
import { TONE } from "@/lib/soc";

const STATE: Record<SkillState, { label: string; cls: string }> = {
  evidenced: { label: "Evidenced", cls: TONE.green },
  open: { label: "Task not passed yet", cls: TONE.steel },
  untaught: { label: "Not taught here", cls: TONE.mute },
};

// Saved roles live in this browser only, under a key scoped to the account, so a second learner on the same machine
// never sees the first one's list. ponytail: no backend copy; add one if saved roles must follow the learner across devices.
const EMPTY: ReadonlySet<string> = new Set();
function makeStore(key: string) {
  const listeners = new Set<() => void>();
  let raw: string | null = null;
  let snap: ReadonlySet<string> = EMPTY;
  const read = () => {
    let r = "";
    try { r = localStorage.getItem(key) ?? ""; } catch { /* storage blocked: an empty list */ }
    if (r !== raw) {
      raw = r;
      try { snap = r ? new Set(JSON.parse(r) as string[]) : EMPTY; } catch { snap = EMPTY; }
    }
    return snap;
  };
  const subscribe = (cb: () => void) => {
    listeners.add(cb);
    const onStorage = (e: StorageEvent) => { if (e.key === key) cb(); };
    window.addEventListener("storage", onStorage);
    return () => { listeners.delete(cb); window.removeEventListener("storage", onStorage); };
  };
  const toggle = (id: string) => {
    const next = new Set(read());
    if (!next.delete(id)) next.add(id);
    try { localStorage.setItem(key, JSON.stringify([...next])); } catch { /* quota: not saved */ }
    listeners.forEach((cb) => cb());
  };
  return { read, subscribe, toggle };
}

function Jobs({ email }: { email: string }) {
  const { rec } = useRecord();
  const store = useMemo(() => makeStore(`socmentor:saved-roles:${email.toLowerCase()}`), [email]);
  const saved = useSyncExternalStore(store.subscribe, store.read, () => EMPTY);
  const [q, setQ] = useState("");
  const passed = useMemo(() => new Set(rec?.chapters.filter((c) => c.lab.passed).map((c) => c.id)), [rec]);
  const titles = useMemo(() => Object.fromEntries((rec?.chapters ?? []).map((c) => [c.id, c.title])), [rec]);

  const matches = useMemo(() => Object.fromEntries(ROLE_PROFILES.map((r) => [r.id, matchRole(r, passed)])), [passed]);
  const best = ROLE_PROFILES.reduce((a, r) => (matches[r.id].pct > matches[a.id].pct ? r : a), ROLE_PROFILES[0]);
  const shown = ROLE_PROFILES.filter((r) => !q.trim() || `${r.title} ${r.about} ${r.skills.map((s) => s.label).join(" ")}`.toLowerCase().includes(q.trim().toLowerCase()));
  const savedRoles = ROLE_PROFILES.filter((r) => saved.has(r.id));
  // The skill list of one role is open at a time, the closest match first. A search opens every role it finds.
  const [open, setOpen] = useState<string | null>(best.id);

  const row = (role: RoleProfile) => {
    const m = matches[role.id];
    const isSaved = saved.has(role.id);
    const isOpen = open === role.id || !!q.trim();
    return (
      <li key={role.id} id={role.id} data-block className="scroll-mt-4 px-4 py-4 target:bg-sky-50 sm:px-5">
        <div className="flex items-start gap-4">
          {rec && (
            <div role="img" aria-label={`${m.pct}% match: ${m.have} of ${m.of} skills evidenced`} className="w-14 shrink-0 pt-0.5">
              <p className="font-mono text-[20px] font-semibold leading-none tabular-nums text-slate-900">{m.pct}%</p>
              <Bar pct={m.pct} className="mt-2" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-slate-900">{role.title}</h2>
            <p className="mt-0.5 max-w-[72ch] text-[13px] leading-[1.55] text-slate-600" style={{ textWrap: "pretty" }}>{role.about}</p>
          </div>
          <button type="button" onClick={() => store.toggle(role.id)} aria-pressed={isSaved} aria-label={`${isSaved ? "Remove" : "Save"} ${role.title}`}
            className={`${btnSecondary} ${isSaved ? "border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100" : ""}`}>
            {isSaved && <Icon name="check" size={13} />}{isSaved ? "Saved" : "Save"}
          </button>
        </div>

        <div className={`mt-2 flex flex-col items-start ${rec ? "sm:pl-[72px]" : ""}`}>
          <button type="button" aria-expanded={isOpen} aria-controls={`${role.id}-skills`} onClick={() => setOpen(open === role.id ? null : role.id)}
            className="focus-ring -ml-1 inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 text-left text-[13px] font-medium text-slate-900 transition-colors duration-150 hover:text-sky-700 sm:min-h-8">
            <Icon name="chevronDown" size={14} className={`shrink-0 text-slate-500 transition-transform duration-150 ${isOpen ? "rotate-180" : ""}`} />
            {rec ? <span className="tabular-nums">{m.have} of {m.of} skills evidenced: {m.have} ÷ {m.of} = {m.pct}%</span> : `${role.skills.length} skills`}
          </button>
          <p className="order-first flex flex-wrap items-center gap-x-3 text-[13px] text-slate-600">
            Search &ldquo;{role.query}&rdquo; on
            {searchLinks(role.query).map((l) => (
              <a key={l.site} href={l.url} target="_blank" rel="noopener noreferrer" className={`inline-flex min-h-11 items-center gap-0.5 sm:min-h-8 ${linkCls}`}>
                {l.site} <Icon name="arrowUpRight" size={13} /><span className="sr-only">(opens in a new tab)</span>
              </a>
            ))}
          </p>
        </div>

        {isOpen && (
          <ul id={`${role.id}-skills`} className={`mt-2 divide-y divide-slate-100 border-t border-slate-100 ${rec ? "sm:ml-[72px]" : ""}`}>
            {role.skills.map((s) => {
              const st = STATE[rec ? skillState(s, passed) : s.chapters.length ? "open" : "untaught"];
              return (
                <li key={s.label} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2">
                  <span className="min-w-0 flex-1 basis-64 text-[14px] text-slate-800">{s.label}</span>
                  {s.chapters.map((id) => (
                    <Link key={id} href={chapterHref(id)} title={titles[id]}
                      className={`focus-ring inline-flex items-center gap-1 rounded-sm font-mono text-[12px] underline-offset-2 hover:underline ${passed.has(id) ? "text-emerald-700" : "text-slate-600"}`}>
                      {id}{passed.has(id) && <Icon name="check" size={11} strokeWidth={2.5} />}
                    </Link>
                  ))}
                  {(rec || !s.chapters.length) && <span className={`ml-auto shrink-0 text-right text-[12px] sm:w-[132px] ${st.cls}`}>{st.label}</span>}
                </li>
              );
            })}
          </ul>
        )}
      </li>
    );
  };

  return (
    <div className="mt-6 space-y-8">
      {/* The learner's own position, drawn at once: a profile with nothing evidenced still shows 0%. */}
      <div data-block className="grid grid-cols-3 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-white">
        <div className="min-w-0 px-4 py-4 sm:px-5">
          <p className="font-mono text-[22px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-slate-900">{ROLE_PROFILES.length}</p>
          <p className="mt-1.5 text-[13px] text-slate-600">Role profiles</p>
        </div>
        <div className="min-w-0 px-4 py-4 sm:px-5">
          <p className="font-mono text-[22px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-slate-900">{matches[best.id].pct}%</p>
          <p className="mt-1.5 text-[13px] text-slate-600">{matches[best.id].pct ? <>Closest match: {best.title}</> : "Closest match: no skill evidenced yet"}</p>
        </div>
        <div className="min-w-0 px-4 py-4 sm:px-5">
          <p className="font-mono text-[22px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-slate-900">{savedRoles.length}</p>
          <p className="mt-1.5 text-[13px] text-slate-600">Roles saved</p>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-x-8 gap-y-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          <label className="block">
            <span className="sr-only">Search role profiles</span>
            <TextInput icon="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search roles and skills, for example: phishing" />
          </label>
          <ul className={LIST}>{shown.map((r) => row(r))}</ul>
          {!shown.length && <div data-block className="rounded-xl border border-slate-200 bg-white px-5 py-8"><p className="text-[14px] font-medium text-slate-900">No role profile matches</p><p className="mt-0.5 text-[13px] text-slate-600">Try a different word.</p></div>}
          <p className="max-w-[72ch] text-[12px] leading-[1.6] text-slate-500">
            The searches carry the job title only. Nothing about you or your record is sent. Set your own location on the
            results page. SOC Mentor is not connected to LinkedIn or Indeed and does not know what they return.
          </p>
        </div>

        <aside className="space-y-8 lg:sticky lg:top-6">
          <section aria-labelledby="saved">
            <SectionHead id="saved" title="Saved roles"><span className="font-mono tabular-nums">{savedRoles.length}</span></SectionHead>
            {savedRoles.length > 0 ? (
              <ul className={LIST}>
                {savedRoles.map((r) => (
                  <li key={r.id} className="flex min-h-11 items-center gap-3 pl-4 pr-2">
                    <a href={`#${r.id}`} className="focus-ring min-w-0 flex-1 truncate rounded-sm text-[14px] font-medium text-slate-900 no-underline hover:text-sky-700">{r.title}</a>
                    {rec && <span className="font-mono text-[12px] tabular-nums text-slate-500">{matches[r.id].pct}% match</span>}
                    <button type="button" onClick={() => store.toggle(r.id)} aria-label={`Remove ${r.title} from saved roles`} className="focus-ring grid h-11 w-9 place-items-center rounded-md text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 md:h-9"><Icon name="x" size={14} /></button>
                  </li>
                ))}
              </ul>
            ) : (
              <div data-block className="rounded-lg bg-slate-50 px-3.5 py-3">
                <p className="text-[13px] font-semibold text-slate-900">None saved yet</p>
                <p className="mt-0.5 text-[13px] leading-[1.55] text-slate-600">Save a role and it is listed here.</p>
              </div>
            )}
          </section>
          <section aria-labelledby="how">
            <SectionHead id="how" title="How the match is worked out" />
            <Card className="space-y-2 text-[13px] leading-[1.6] text-slate-600">
              <p>
                A skill counts as evidenced when you have passed the task of every chapter listed beside it. The figure is
                the number of evidenced skills out of all the skills in the profile. Skills this programme does not teach
                stay in the total, so no profile can reach 100% from these tasks alone.
              </p>
              <p>
                The figure describes your task record. It is not a prediction of whether an employer will hire you. The skill
                lists were written by the platform and have not been reviewed by a SOC practitioner. Always read the real posting.
              </p>
            </Card>
          </section>
        </aside>
      </div>
    </div>
  );
}

/** Role profiles with a match figure worked out from the learner's passed tasks, and live searches. No listings. */
export default function JobsPage() {
  const { rec } = useRecord();
  return (
    <div className="page-shell !pb-36">
      <PageHead title="Matching Jobs">
        These are role profiles and live searches, not job listings. SOC Mentor holds no job feed and shows no
        postings. Each profile lists skills employers commonly ask for under that title and the tasks that evidence
        them. The search links open that title on a job site in a new tab, where the listings belong to that site.
      </PageHead>
      {/* Saved roles are keyed by account, so the list waits for the record, which carries the email. */}
      {rec ? <Jobs email={rec.email} /> : <div className="mt-6"><JobsLoading /></div>}
    </div>
  );
}

function JobsLoading() {
  const { failed, message, retry } = useRecord();
  if (failed) return <ErrorState message={message} onRetry={retry} />;
  return (
    <div className={`animate-pulse ${LIST}`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="flex gap-4 px-5 py-4"><Skeleton className="h-9 w-14" /><div className="flex-1 space-y-2 py-0.5"><Skeleton className="h-4 w-48" /><Skeleton className="h-3 w-3/4 opacity-70" /></div></div>
      ))}
    </div>
  );
}
