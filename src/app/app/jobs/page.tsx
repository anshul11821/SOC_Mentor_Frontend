"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { TextInput, btnSecondary, linkCls } from "@/components/ui/forms";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState, LIST, SectionHead } from "@/components/app/page-bits";
import { BandFact, Leaf, PageBand } from "@/components/app/page-band";
import { useRecord } from "@/components/app/use-record";
import { chapterHref } from "@/lib/desk";
import { ROLE_PROFILES, matchRole, searchLinks, skillState, type Skill, type SkillState } from "@/lib/jobs";
import type { LearnerRecord } from "@/lib/record";
import { taskCode } from "@/lib/soc";

const ORDER: SkillState[] = ["evidenced", "open", "untaught"];
/** The three states of a skill, one look each: the square in a role's strip, the mark in the table, the words beside both. */
const STATE: Record<SkillState, { label: string; group: string; cls: string }> = {
  evidenced: { label: "Evidenced", group: "Evidenced by tasks you passed", cls: "border-emerald-600 bg-emerald-600 text-white" },
  open: { label: "Task not passed yet", group: "Taught here, task not passed yet", cls: "border-sky-600 bg-[#e9effd] text-sky-700" },
  untaught: { label: "Not taught here", group: "Listed by employers, not taught here", cls: "border-slate-300 bg-slate-200 text-slate-600" },
};
/** Short names, where a title has no room: the phone's table and the cards at the back of the band. */
const SHORT: Record<string, string> = { "soc-l1": "SOC L1", mssp: "MSSP", "junior-analyst": "Junior", trainee: "Trainee", "junior-ir": "Response" };
const SKILLS = [...new Set(ROLE_PROFILES.flatMap((r) => r.skills))];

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

const passedOf = (rec?: LearnerRecord): ReadonlySet<string> => new Set(rec?.chapters.filter((c) => c.lab.passed).map((c) => c.id));
/** Every role with its match, the closest first. Equal matches keep the profiles' own order. */
const rolesBy = (passed: ReadonlySet<string>) => ROLE_PROFILES.map((role) => ({ role, m: matchRole(role, passed) })).sort((a, b) => b.m.pct - a.m.pct);

/** The band's object: the five role cards standing in order of match, the closest in front. */
function Cards({ passed }: { passed: ReadonlySet<string> }) {
  return rolesBy(passed).map(({ role, m }, i) => (
    <Leaf key={role.id} x={4 + i * 49} y={i * 5} z={96 - i * 44} w={140} h={150} i={5 - i} tone={!m.pct ? "blank" : i ? "cobalt" : "light"}>
      <span className="flex h-full flex-col px-2.5 py-3 text-right">
        <span className={`font-mono font-semibold leading-none tabular-nums tracking-[-0.04em] ${i ? "text-[17px]" : "text-[36px]"}`}>{m.pct}%</span>
        <span className={`mt-2 font-semibold leading-[1.2] ${i ? "text-[13px]" : "text-[15px]"}`}>{i ? SHORT[role.id] : role.title}</span>
        {!i && <span className="mt-auto flex flex-wrap justify-end gap-[3px]">{role.skills.map((s, n) => <span key={s.label} className={`h-2.5 w-2.5 rounded-[1px] ${n < m.have ? "bg-emerald-500" : "bg-current opacity-25"}`} />)}</span>}
      </span>
    </Leaf>
  ));
}

function Jobs({ rec }: { rec: LearnerRecord }) {
  const store = useMemo(() => makeStore(`socmentor:saved-roles:${rec.email.toLowerCase()}`), [rec.email]);
  const saved = useSyncExternalStore(store.subscribe, store.read, () => EMPTY);
  const [q, setQ] = useState("");
  const [onlySaved, setOnlySaved] = useState(false);
  // One role picked out in the table: its column is lit and only its skills are listed.
  const [pick, setPick] = useState<string | null>(null);
  const passed = useMemo(() => passedOf(rec), [rec]);
  const task = useMemo(() => new Map(rec.chapters.map((c) => [c.id, c])), [rec]);

  const term = q.trim().toLowerCase();
  const has = (s: Skill) => s.label.toLowerCase().includes(term);
  const all = rolesBy(passed);
  const savedCount = ROLE_PROFILES.filter((r) => saved.has(r.id)).length;
  const shown = all.filter(({ role: r }) => (!onlySaved || saved.has(r.id)) && (!term || `${r.title} ${r.about}`.toLowerCase().includes(term) || r.skills.some(has)));
  const picked = shown.find((x) => x.role.id === pick)?.role;
  // A word that names a skill lists that skill; a word that only names a role lists the role's skills.
  const hit = term && SKILLS.some(has);
  const rows = SKILLS.filter((s) => (!hit || has(s)) && (picked ? picked.skills.includes(s) : shown.some((x) => x.role.skills.includes(s))));
  const asks = (s: Skill) => shown.filter((x) => x.role.skills.includes(s)).length;

  const row = ({ role, m }: (typeof all)[number]) => {
    const isSaved = saved.has(role.id);
    return (
      // Phone: match, title and Save on one line, the rest under it. From lg the title and its line share a cell; from xl every part has its own column.
      <li key={role.id} id={role.id} data-block className="grid scroll-mt-4 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 px-4 py-4 target:bg-sky-50 sm:px-5 lg:grid-cols-[76px_minmax(0,1fr)_270px_88px] lg:gap-x-7 lg:py-3 xl:grid-cols-[76px_minmax(0,1fr)_264px_244px_88px]">
        <p className="m-0 lg:row-span-2 xl:row-span-1" role="img" aria-label={`${m.pct}% match: ${m.have} of ${m.of} skills evidenced`}>
          <span className="font-mono text-[26px] font-semibold leading-none tracking-[-0.04em] tabular-nums text-slate-900 lg:text-[28px]">{m.pct}%</span>
        </p>
        <div className="min-w-0 max-lg:contents lg:row-span-2 xl:row-span-1">
          <h3 className="text-[16px] font-semibold leading-[1.3] tracking-[-0.01em] text-slate-900">{role.title}</h3>
          <p className="mt-0.5 text-[14px] leading-[1.45] text-slate-600 max-lg:order-1 max-lg:col-span-3 max-lg:mt-2.5" style={{ textWrap: "pretty" }}>{role.about}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 max-lg:order-1 max-lg:col-span-3 max-lg:mt-3 lg:contents">
          <div className="max-lg:contents">
            <span aria-hidden className="flex flex-wrap gap-1 max-lg:w-full">
              {[...role.skills].sort((a, b) => ORDER.indexOf(skillState(a, passed)) - ORDER.indexOf(skillState(b, passed))).map((s) => <span key={s.label} className={`h-3 w-3 rounded-[2px] border ${STATE[skillState(s, passed)].cls}`} />)}
            </span>
            <a href="#skills" onClick={() => setPick(role.id)} className={`mt-1 inline-flex min-h-11 items-center text-[14px] tabular-nums lg:min-h-0 ${linkCls}`}><span>{m.have} of {m.of} skills<span className="max-lg:sr-only"> evidenced</span></span></a>
          </div>
          <p className="m-0 text-[13px] leading-[1.4] text-slate-600 max-lg:mt-1 lg:col-start-3 xl:col-start-4">
            <span className="max-lg:sr-only">Search &ldquo;{role.query}&rdquo; on</span>
            <span className="flex gap-x-4">
              {searchLinks(role.query).map((l) => (
                <a key={l.site} href={l.url} target="_blank" rel="noopener noreferrer" className={`inline-flex min-h-11 items-center gap-0.5 text-[14px] lg:min-h-7 ${linkCls}`}>
                  {l.site} <Icon name="arrowUpRight" size={13} /><span className="sr-only">(opens in a new tab)</span>
                </a>
              ))}
            </span>
          </p>
        </div>
        <button type="button" onClick={() => store.toggle(role.id)} aria-pressed={isSaved} aria-label={`${isSaved ? "Remove" : "Save"} ${role.title}`}
          className={`${btnSecondary} lg:col-start-4 lg:row-span-2 lg:row-start-1 xl:col-start-5 xl:row-span-1 ${isSaved ? "!border-sky-300 !bg-sky-50 !text-sky-800 hover:!bg-sky-100" : ""}`}>
          {isSaved && <Icon name="check" size={13} />}{isSaved ? "Saved" : "Save"}
        </button>
      </li>
    );
  };

  return (
    <div className="mt-6 space-y-9">
      <section aria-labelledby="roles">
        <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-3">
          <h2 id="roles" className="text-[18px] font-semibold tracking-[-0.01em] text-slate-900">Five roles, closest match first</h2>
          <div className="flex min-w-0 flex-1 basis-[320px] justify-end gap-3">
            <label className="block min-w-0 max-w-[400px] flex-1">
              <span className="sr-only">Search role profiles</span>
              <TextInput icon="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search roles and skills: phishing" />
            </label>
            <button type="button" aria-pressed={onlySaved} onClick={() => setOnlySaved(!onlySaved)} className={`${btnSecondary} shrink-0 ${onlySaved ? "!border-sky-300 !bg-sky-50 !text-sky-800" : ""}`}>Saved only <span className="font-mono text-[13px] tabular-nums">{savedCount}</span></button>
          </div>
        </div>
        {shown.length > 0 ? <ul className={LIST}>{shown.map(row)}</ul> : (
          <div data-block className="rounded-xl border border-slate-200 bg-white px-5 py-8">
            <p className="text-[15px] font-medium text-slate-900">{onlySaved && !savedCount ? "No role saved yet" : "No role profile matches"}</p>
            <p className="mt-0.5 text-[14px] text-slate-600">{onlySaved && !savedCount ? "Save a role and it is listed here." : "Try a different word, or turn off Saved only."}</p>
          </div>
        )}
        <p className="mt-3 max-w-[150ch] text-[13px] leading-[1.6] text-slate-500">
          The search links open that title on a job site in a new tab, where the listings belong to that site. They carry the job title only: nothing about
          you or your record is sent. Set your own location on the results page. SOC Mentor is not connected to LinkedIn or Indeed and does not know what they return.
        </p>
      </section>

      {rows.length > 0 && (
        <section id="skills" aria-labelledby="skills-h" className="scroll-mt-5">
          <SectionHead id="skills-h" title={<span className="text-[18px]">{picked ? `What ${picked.title} asks for` : "What each role asks for"}</span>}>
            {picked ? <button type="button" onClick={() => setPick(null)} className={`${linkCls} min-h-11 lg:min-h-0`}>Show all five roles</button> : "The skill most roles ask for is first in each group"}
          </SectionHead>
          <div data-block className="overflow-clip rounded-xl border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left text-[14px] max-lg:block max-lg:[&_tbody]:block max-lg:[&_tr]:flex max-lg:[&_tr]:flex-wrap">
              <thead className="sticky top-0 z-10 bg-white shadow-[0_1px_0_#dae1eb] max-lg:hidden">
                <tr className="align-bottom text-[13px] text-slate-500">
                  <th scope="col" className="px-5 py-3 font-normal">Skill</th>
                  <th scope="col" className="w-[190px] px-3 py-3 font-normal">Task that evidences it</th>
                  {shown.map(({ role, m }) => (
                    <th key={role.id} id={`${role.id}-skills`} scope="col" className={`w-[158px] px-1.5 py-2 font-normal ${picked === role ? "bg-[#e9effd]" : ""}`}>
                      <button type="button" aria-pressed={picked === role} onClick={() => setPick(picked === role ? null : role.id)}
                        className="focus-ring flex w-full flex-col items-center gap-0.5 rounded-md px-1 py-1.5 text-center text-[13px] font-medium leading-[1.3] text-slate-800 transition-colors duration-150 hover:bg-[#e9effd]">
                        {role.title}<span className="font-mono tabular-nums font-normal text-slate-500">{m.pct}%</span>
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              {ORDER.map((st) => {
                const list = rows.filter((s) => skillState(s, passed) === st).sort((a, b) => asks(b) - asks(a));
                if (!list.length) return null;
                return (
                  <tbody key={st}>
                    <tr className="border-t border-slate-200 bg-[#eef2fb]">
                      <th scope="colgroup" colSpan={2 + shown.length} className="px-4 py-2 text-[14px] font-semibold text-slate-900 sm:px-5">
                        <span aria-hidden className={`mr-2.5 inline-block h-3 w-3 rounded-[2px] border align-[-1px] ${STATE[st].cls}`} />{STATE[st].group} <span className="ml-1 font-mono text-[13px] font-normal tabular-nums text-[#586688]">{list.length}</span>
                      </th>
                    </tr>
                    {list.map((s) => (
                      <tr key={s.label} className="border-t border-slate-100 max-lg:items-center max-lg:gap-1.5 max-lg:px-4 max-lg:py-3">
                        <th scope="row" className="text-[15px] font-normal leading-[1.4] text-slate-900 max-lg:w-[calc(100%-90px)] lg:px-5 lg:py-2">{s.label}</th>
                        <td className="max-lg:w-[84px] lg:px-3 lg:py-2">
                          {s.chapters.length ? <span className="flex flex-wrap gap-x-3 max-lg:justify-end">{s.chapters.map((id) => (
                            <Link key={id} href={chapterHref(id)} title={task.get(id)?.taskTitle ?? task.get(id)?.title}
                              className={`focus-ring inline-flex items-center gap-1 rounded-sm font-mono text-[13px] underline-offset-2 hover:underline max-lg:-my-2.5 max-lg:min-h-11 ${passed.has(id) ? "text-emerald-700" : "text-sky-700"}`}>
                              {task.has(id) ? taskCode(task.get(id)!) : id}{passed.has(id) && <><Icon name="check" size={12} strokeWidth={2.5} /><span className="sr-only">passed</span></>}
                            </Link>
                          ))}</span> : <span className="block text-[13px] text-slate-500 max-lg:text-right">No task here</span>}
                        </td>
                        {shown.map(({ role }) => {
                          const on = role.skills.includes(s);
                          return (
                            <td key={role.id} className={`text-center lg:py-2 ${on ? "" : "max-lg:hidden"} ${picked === role ? "lg:bg-[#e9effd]" : ""}`}>
                              {on
                                ? <><span aria-hidden className={`inline-grid h-6 w-10 place-items-center align-middle rounded-md border max-lg:hidden ${STATE[st].cls}`}>{st === "untaught" ? <span className="h-0.5 w-2.5 bg-current" /> : st === "evidenced" && <Icon name="check" size={13} strokeWidth={2.5} />}</span>
                                  <span className={`rounded-md border px-1.5 py-0.5 text-[12px] lg:sr-only ${STATE[st].cls}`}>{SHORT[role.id]}<span className="sr-only"> asks for it. {STATE[st].label}.</span></span></>
                                : <><span aria-hidden className="text-slate-300">·</span><span className="sr-only">Not listed</span></>}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                );
              })}
            </table>
          </div>
        </section>
      )}

      <section aria-labelledby="how">
        <SectionHead id="how" title={<span className="text-[18px]">How the match is worked out</span>} />
        <div className="grid gap-x-12 gap-y-4 text-[15px] leading-[1.6] text-slate-600 lg:grid-cols-2 [&_p]:m-0">
          <p>
            Each profile lists skills employers commonly ask for under that title and the tasks that evidence them. A skill counts as evidenced when you have
            passed every task listed beside it. The figure is the number of evidenced skills out of all the skills in the profile. Skills this programme
            does not teach stay in the total, so no profile can reach 100% from these tasks alone.
          </p>
          <p>
            The figure describes your task record. It is not a prediction of whether an employer will hire you. The skill
            lists were written by the platform and have not been reviewed by a SOC practitioner. Always read the real posting.
          </p>
        </div>
      </section>
    </div>
  );
}

/** Role profiles with a match figure worked out from the learner's passed tasks, and live searches. No listings. */
export default function JobsPage() {
  const { rec, failed, message, retry } = useRecord();
  const passed = passedOf(rec);
  const best = rolesBy(passed)[0];
  return (
    <div className="page-shell !pb-36">
      <PageBand title="Matching Jobs"
        action={<Link href="/app/desk" className="btn-stage">Open the Working Desk</Link>}
        object={rec && <Cards passed={passed} />}
        facts={rec && <>
          <BandFact label={best.m.pct ? `closest match, ${best.role.title}` : "closest match, no skill evidenced yet"} value={`${best.m.pct}%`} />
          <BandFact label="skills evidenced across the five roles" value={SKILLS.filter((s) => skillState(s, passed) === "evidenced").length} of={SKILLS.length} />
        </>}>
        These are role profiles and live searches, not job listings. SOC Mentor holds no job feed and shows no postings.
      </PageBand>
      {/* Saved roles are keyed by account, so the list waits for the record, which carries the email. */}
      {rec ? <Jobs rec={rec} /> : failed ? <div className="mt-6"><ErrorState message={message} onRetry={retry} /></div> : (
        <div className={`mt-6 animate-pulse ${LIST}`}>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex gap-6 px-5 py-4"><Skeleton className="h-9 w-14" /><div className="flex-1 space-y-2 py-0.5"><Skeleton className="h-4 w-48" /><Skeleton className="h-3 w-3/4 opacity-70" /></div></div>
          ))}
        </div>
      )}
    </div>
  );
}
