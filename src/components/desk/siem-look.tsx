"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Icon } from "@/components/icon";
import SAMPLE from "@/lib/siem-sample.json";
import { useAuth } from "@/lib/auth";
import { docOf } from "@/lib/siem";
import type { QueueAlert } from "@/lib/soc";
import { Siem, type SiemProps } from "./siem";

/*
 * The guided look at the SIEM, `#SIEM` in the desk's address: five short tries over one quiet morning at the learner's
 * own enterprise client (docs/upgrade/TOOLS_SPEC.md section 6; a learner sees no other company). It is optional and never marked. The browser ticks a try when the
 * screen shows it done; nothing is sent or kept, so the ticks last for this visit.
 * The records are written for it and are in no queue, exam or capstone. lib/siem-sample.json holds them once, with
 * {site}, {net} and so on where the client's own host names, addresses, domain and people go.
 */
/** `#SIEM` in the desk's address, else null. */
export const parseLookLink = (hash: string) => (/^#?SIEM$/.test(hash) ? "SIEM" : null);
export const LOOK_WEEK = 4;

type View = Parameters<NonNullable<SiemProps["onView"]>>[0];
const COLUMNS = ["rule.level", "rule.description", "agent.name"];
/** By client label: head office site code, network, domain and backup server as on the client's card (tools/range/prompts), and who sits at ws-01 to ws-04, who are in no queue. */
const CLIENTS: Record<string, Record<string, string>> = {
  "cloudtech-solutions-enterprise": { site: "ber", net: "10.1", domain: "cloudtech.example", bkp: "10.1.5.23", ws1: "jonas.brandt", ws2: "miriam.scholz", ws3: "felix.krueger", ws4: "anja.peters" },
  "enterprise-shared-services-group": { site: "blr", net: "10.17", domain: "enterprise.example", bkp: "10.17.5.24", ws1: "arjun.rao", ws2: "meera.iyer", ws3: "karthik.nayak", ws4: "lakshmi.hegde" },
  "american-media-networks-corp": { site: "bud", net: "10.39", domain: "americanmedia.example", bkp: "10.39.5.23", ws1: "bence.farkas", ws2: "eszter.nagy", ws3: "gergo.molnar", ws4: "zsofia.balint" },
};
const NO_CLIENT = { site: "hq", net: "10.0", domain: "client.example", bkp: "10.0.5.23", ws1: "alex.hart", ws2: "sam.lowe", ws3: "robin.vale", ws4: "jamie.cole" };
const docsAt = (tenant = "") => { const at: Record<string, string> = CLIENTS[tenant] ?? NO_CLIENT; return (JSON.parse(JSON.stringify(SAMPLE).replace(/\{(\w+)\}/g, (_, k) => at[k])) as QueueAlert[]).map((a) => docOf(a, "practice", false)); };

const TRIES: { title: string; how: ReactNode; why: string; done: (v: View) => boolean }[] = [
  { title: "Read one alert", how: "Choose any row. It opens and lists every field the alert holds, one a line.",
    why: "The line in the table is only the rule\u2019s name. Who, from where and when are in the fields, so an analyst reads them before deciding anything.", done: (v) => v.openDoc !== null },
  { title: "Keep one host", how: <>In the fields, choose agent.name. Its commonest values appear. Press the plus beside one of them.<span className="@[1040px]:hidden"> The fields are behind the Fields button.</span></>,
    why: "The first question about an alert is what else happened on the same machine.", done: (v) => v.filters.some((f) => f.field === "agent.name" && !f.not && f.value !== "*") },
  { title: "Find level 7 and up", how: "Press Clear all. Then type rule.level>=7 in the search bar and press Enter.",
    why: "The level is a number the rule\u2019s author chose. Many teams look at high levels first. It is an order of work, not a verdict.", done: (v) => /^rule\.level\s*(>=\s*7|>\s*6)$/i.test(v.q) && v.hits > 0 },
  { title: "Narrow the time", how: "Press Clear all, then choose the tallest bar in the chart above the table. Back to all times undoes it.",
    why: "What happened in the minutes before and after is often what explains an alert.", done: (v) => v.timed },
  { title: "Add a column", how: "Press Back to all times. In the fields, choose decoder.name, then Add as column. The button with the table sign in an open row does the same.",
    why: "A column lets you compare one field over many alerts without opening each of them.", done: (v) => v.columns.some((c) => !COLUMNS.includes(c)) },
];

export function SiemLook({ onBack }: { onBack: () => void }) {
  const client = useAuth().user?.clients?.find((c) => c.slot === "A"), tenant = client?.tenant;
  const docs = useMemo(() => docsAt(tenant), [tenant]);
  const [at, setAt] = useState(0);
  const [done, setDone] = useState<boolean[]>(() => TRIES.map(() => false));
  // A try is ticked while it is the one in hand, so a click made for one try never ticks another that was not read yet.
  const see = (v: View) => { if (!done[at] && TRIES[at].done(v)) setDone((d) => d.map((x, i) => x || i === at)); };
  const t = TRIES[at], all = done.every(Boolean), next = done.findIndex((x, i) => !x && i !== at);
  const state = (
    <>
      <p role="status" className="m-0 text-[13px] font-medium text-emerald-700">{all ? "All five done." : done[at] ? <span className="flex items-center gap-1"><Icon name="check" size={14} strokeWidth={3} />Done</span> : ""}</p>
      {all ? <button type="button" onClick={onBack} className="desk-btn desk-btn-primary focus-ring">Back to week {LOOK_WEEK}</button>
        : done[at] && <button type="button" data-try-next onClick={() => setAt(next)} className="desk-btn desk-btn-primary focus-ring">Next: {TRIES[next].title.toLowerCase()}<Icon name="arrowRight" size={14} /></button>}
    </>
  );
  return (
    <article data-siem-look className="@container h-full w-full">
      <div className="flex flex-col @[1040px]:h-full">
        <header className="border-b border-[var(--frame-hair)] bg-white px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 className="m-0 text-[22px] font-semibold leading-[1.25] tracking-[-0.02em] text-[#0d1526]">First look at the SIEM</h1>
            <p className="m-0 min-w-0 flex-1 basis-[260px] text-[13px] leading-[1.5] text-slate-600 sm:text-[14px]">Optional and not marked. A SIEM collects a client&rsquo;s alerts in one place to be searched. This one works like the Wazuh dashboard, over {docs.length} practice records from one quiet morning{client && ` at ${client.name}`}.</p>
            <button type="button" onClick={onBack} className="desk-btn desk-btn-secondary focus-ring"><Icon name="arrowLeft" size={14} />Week {LOOK_WEEK}</button>
          </div>
          <div className="mt-3 flex flex-wrap items-start gap-x-6 gap-y-3 border-t border-[var(--frame-hair)] pt-3">
            <ol aria-label="The five tries" className="m-0 flex list-none gap-1 p-0">
              {TRIES.map((x, i) => (
                <li key={x.title}>
                  <button type="button" data-try={i + 1} aria-current={i === at ? "step" : undefined} aria-label={`Try ${i + 1}: ${x.title}${done[i] ? ", done" : ""}`} title={x.title} onClick={() => setAt(i)}
                    className={`focus-ring grid h-9 w-9 place-items-center rounded-md font-mono text-[13px] font-semibold max-sm:h-11 max-sm:w-11 ${i === at ? "bg-[#e9effd] text-[var(--frame-ink)] shadow-[inset_0_0_0_1px_var(--accent)]" : "text-[var(--frame-dim)] shadow-[inset_0_0_0_1px_#c3cee6] hover:bg-[var(--frame-hover)]"}`}>
                    {done[i] ? <Icon name="check" size={15} strokeWidth={3} className="text-emerald-700" /> : i + 1}
                  </button>
                </li>
              ))}
            </ol>
            <div className="min-w-0 flex-1 basis-[300px] text-[14px] leading-[1.55] text-slate-800 sm:text-[15px]">
              <p className="m-0"><strong className="font-semibold text-[#0d1526]">{at + 1}. {t.title}.</strong> {t.how}</p>
              <p className="m-0 mt-0.5 text-[13px] text-slate-600 sm:text-[14px]">Why: {t.why}</p>
            </div>
            <div className="hidden min-h-9 items-center gap-3 @[1040px]:flex">{state}</div>
          </div>
        </header>
        {/* On a narrow screen the try is done far below its text, so where it stands stays in view. */}
        <div data-try-bar className="sticky top-0 z-20 flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[var(--frame-hair)] bg-white px-4 py-1 @[1040px]:hidden">
          {!(done[at] || all) && <p className="m-0 text-[13px] font-semibold text-[#0d1526]">Try {at + 1} of {TRIES.length}</p>}
          {state}
        </div>
        <div className="min-w-0 @[1040px]:min-h-0 @[1040px]:flex-1"><Siem docs={docs} indices={[{ id: "practice", label: client?.name ?? "Practice records" }]} columns={COLUMNS} timeLabel="Time" onView={see} /></div>
      </div>
    </article>
  );
}
