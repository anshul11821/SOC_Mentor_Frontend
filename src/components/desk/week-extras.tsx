"use client";

import { Icon } from "@/components/icon";
import type { CheckSummary } from "@/lib/soc";
import { TASK_INK } from "@/lib/desk-look";
import { useDesk, useDeskUi } from "./desk-context";
import { checkLab, checkName, checkState } from "./check-screen";
import { queueFacts, queueGlyph, queueLab, queueShort, queueState } from "./queue-screen";
import { LOOK_WEEK } from "./siem-look";
import { Mark } from "./week-panel";

/**
 * What a week asks for beside its tasks: the week's knowledge check, and on a tier's last week (programme weeks 4
 * and 14) the tier exam. Then the week's triage queue (weeks 10 and 12), the capstone (15) or the L1 triage exam (16).
 * Each row opens its item in the sheet's place (check-screen.tsx, queue-screen.tsx). Weeks 15 and 16 have no task, so
 * there the row is the whole week. SOC 100's last week also offers the guided look at the SIEM (siem-look.tsx), last and optional.
 *
 * Mounted three times (week-panel.tsx), with the same props:
 *   placement "rail"      in the left week panel, under the Tasks list: rows shaped like the task rows there.
 *   placement "fold"      in the panel folded to a rail: one mark a check.
 *   placement "overview"  on the week's own page, between the task table and "Skills this week".
 * It owns its heading, "Before the week closes", and draws nothing when the week has nothing (an API without checks).
 * `week` is the programme week, 1 to 16. `tier` is "soc100" or "soc101" (lib/soc.ts TIERS).
 */
export interface WeekExtrasProps { week: number; tier: string; placement: "rail" | "fold" | "overview" }

const fine = "[@media(hover:hover)_and_(pointer:fine)]";
const hover = `${fine}:hover:bg-[var(--frame-hover)]`;
const dim = "text-[#586688]";
const glyph = (c: CheckSummary) => (c.kind === "exam" ? "clipboard" : "checkSquare");
const facts = (c: CheckSummary) => `${c.questions} questions, pass mark ${c.passMark}%, ${c.minutes ? `${c.minutes} minutes, ${c.attemptsAllowed} sittings` : "no time limit"}`;

export function WeekExtras({ week, tier, placement }: WeekExtrasProps) {
  const { checks, queues } = useDesk();
  const { checkId, openCheck, queueId, openQueue } = useDeskUi();
  const mine = checks.filter((c) => (c.kind === "check" ? c.week === week : c.tier === tier && week === (tier === "soc100" ? 4 : 14)));
  const qs = queues.filter((q) => q.week === week);
  const look = week === LOOK_WEEK && tier === "soc100", lookHere = checkId === "SIEM";
  if (!mine.length && !qs.length && !look) return null;

  if (placement === "fold")
    return (
      <>
        <span aria-hidden className="mx-3 my-1 border-t border-[var(--frame-hair)]" />
        {mine.map((c) => {
          const s = checkState(c), here = c.id === checkId;
          return (
            <button key={c.id} type="button" onClick={() => openCheck(c.id)} aria-label={`${checkName(c)}: ${s.label}`} title={`${checkName(c)}. ${s.label}`} aria-current={here ? "page" : undefined}
              className={`focus-ring grid w-full place-items-center gap-1 py-2.5 transition-colors duration-150 [outline-offset:-2px] ${here ? "bg-white shadow-[inset_0_1px_0_var(--frame-hair),inset_0_-1px_0_var(--frame-hair)]" : hover}`}>
              <Mark c={{ lab: checkLab(c) }} locked={s.locked} size={18} />
              <span className={`font-mono text-[11px] font-medium ${here ? "text-sky-800" : dim}`}>{c.kind === "exam" ? "Exam" : c.id.replace("-", "")}</span>
            </button>
          );
        })}
        {qs.map((q) => {
          const s = queueState(q), here = q.id === queueId;
          return (
            <button key={q.id} type="button" onClick={() => openQueue(q.id)} aria-label={`${q.title}: ${s.label}`} title={`${q.title}. ${s.label}`} aria-current={here ? "page" : undefined}
              className={`focus-ring grid w-full place-items-center gap-1 py-2.5 transition-colors duration-150 [outline-offset:-2px] ${here ? "bg-white shadow-[inset_0_1px_0_var(--frame-hair),inset_0_-1px_0_var(--frame-hair)]" : hover}`}>
              <Mark c={{ lab: queueLab(q) }} locked={s.locked} size={18} />
              <span className={`font-mono text-[11px] font-medium ${here ? "text-sky-800" : dim}`}>{q.id}</span>
            </button>
          );
        })}
        {look && (
          <button type="button" onClick={() => openCheck("SIEM")} aria-label="First look at the SIEM: optional, not marked" title="First look at the SIEM. Optional, not marked" aria-current={lookHere ? "page" : undefined}
            className={`focus-ring grid w-full place-items-center gap-1 py-2.5 transition-colors duration-150 [outline-offset:-2px] ${lookHere ? "bg-white shadow-[inset_0_1px_0_var(--frame-hair),inset_0_-1px_0_var(--frame-hair)]" : hover}`}>
            <Icon name="search" size={16} className="text-sky-700" />
            <span className={`font-mono text-[11px] font-medium ${lookHere ? "text-sky-800" : dim}`}>SIEM</span>
          </button>
        )}
      </>
    );

  if (placement === "rail")
    return (
      <section data-week-extras="rail" aria-labelledby="extras-rail">
        <h3 id="extras-rail" className={`m-0 px-1.5 pb-1.5 pt-4 text-[12px] font-semibold ${dim}`}>{week > 14 ? "This week's work" : "Before the week closes"}</h3>
        <ul className="m-0 grid list-none gap-1 p-0">
          {mine.map((c) => {
            const s = checkState(c), here = c.id === checkId;
            return (
              <li key={c.id}>
                <button type="button" data-kc-row={c.id} onClick={() => openCheck(c.id)} aria-current={here ? "page" : undefined}
                  className={`focus-ring grid w-full grid-cols-[20px_minmax(0,1fr)] gap-2.5 rounded-lg border px-2 py-2.5 text-left transition-colors duration-150 ${here ? "border-[#9db6f3] bg-white shadow-[0_1px_2px_rgba(20,31,66,0.06)]" : `border-transparent ${hover}`}`}>
                  <span className="pt-px"><Mark c={{ lab: checkLab(c) }} locked={s.locked} size={20} /></span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5">
                      <span className={`rounded px-1 py-0.5 font-mono text-[12px] font-medium leading-none ${s.locked ? "bg-[#e3e8f3] text-[#586688]" : "bg-[#e1e9fc] text-sky-800"}`}>{c.kind === "exam" ? "Exam" : c.id}</span>
                      <Icon name={glyph(c)} size={13} className={s.locked ? dim : "text-sky-700"} />
                      <span className={`ml-auto flex items-center gap-1 text-[12px] tabular-nums ${dim}`}>{c.minutes ? <><Icon name="clock" size={12} />{c.minutes} min</> : `${c.questions} questions`}</span>
                    </span>
                    <span className={`mt-1.5 block text-[13px] leading-[1.4] ${s.locked ? "text-[var(--frame-dim)]" : "font-medium text-[var(--frame-ink)]"}`}>{c.kind === "exam" ? c.title : "Knowledge check"}</span>
                    <span className={`mt-1 block text-[12px] tabular-nums ${s.locked ? dim : `font-medium ${TASK_INK[s.tone]}`}`}>{s.label}</span>
                  </span>
                </button>
              </li>
            );
          })}
          {qs.map((q) => {
            const s = queueState(q), here = q.id === queueId;
            return (
              <li key={q.id}>
                <button type="button" data-q-item={q.id} onClick={() => openQueue(q.id)} aria-current={here ? "page" : undefined}
                  className={`focus-ring grid w-full grid-cols-[20px_minmax(0,1fr)] gap-2.5 rounded-lg border px-2 py-2.5 text-left transition-colors duration-150 ${here ? "border-[#9db6f3] bg-white shadow-[0_1px_2px_rgba(20,31,66,0.06)]" : `border-transparent ${hover}`}`}>
                  <span className="pt-px"><Mark c={{ lab: queueLab(q) }} locked={s.locked} size={20} /></span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5">
                      <span className={`rounded px-1 py-0.5 font-mono text-[12px] font-medium leading-none ${s.locked ? "bg-[#e3e8f3] text-[#586688]" : "bg-[#e1e9fc] text-sky-800"}`}>{q.id}</span>
                      <Icon name={queueGlyph(q)} size={13} className={s.locked ? dim : "text-sky-700"} />
                      <span className={`ml-auto flex items-center gap-1 text-[12px] tabular-nums ${dim}`}>{q.minutes ? <><Icon name="clock" size={12} />{q.minutes} min</> : `${q.alerts} alerts`}</span>
                    </span>
                    <span className={`mt-1.5 block text-[13px] leading-[1.4] ${s.locked ? "text-[var(--frame-dim)]" : "font-medium text-[var(--frame-ink)]"}`}>{queueShort(q)}</span>
                    <span className={`mt-1 block text-[12px] tabular-nums ${s.locked ? dim : `font-medium ${TASK_INK[s.tone]}`}`}>{s.label}</span>
                  </span>
                </button>
              </li>
            );
          })}
          {look && (
            <li>
              <button type="button" data-look-item onClick={() => openCheck("SIEM")} aria-current={lookHere ? "page" : undefined}
                className={`focus-ring grid w-full grid-cols-[20px_minmax(0,1fr)] gap-2.5 rounded-lg border px-2 py-2.5 text-left transition-colors duration-150 ${lookHere ? "border-[#9db6f3] bg-white shadow-[0_1px_2px_rgba(20,31,66,0.06)]" : `border-transparent ${hover}`}`}>
                <span className="grid h-5 w-5 place-items-center text-sky-700"><Icon name="search" size={15} /></span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-medium leading-[1.4] text-[var(--frame-ink)]">First look at the SIEM</span>
                  <span className={`mt-1 block text-[12px] ${dim}`}>Optional, not marked</span>
                </span>
              </button>
            </li>
          )}
        </ul>
      </section>
    );

  return (
    <section data-week-extras="overview" aria-labelledby="extras-overview" className="mt-7">
      <h2 id="extras-overview" className="m-0 text-[16px] font-semibold tracking-[-0.01em] text-slate-900">{week > 14 ? "This week\u2019s work" : "Before the week closes"}</h2>
      <ul className="m-0 mt-3 list-none overflow-hidden rounded-lg border border-slate-200 p-0">
        {mine.map((c) => {
          const s = checkState(c);
          return (
            <li key={c.id} className="border-b border-slate-200 last:border-b-0">
              <button type="button" data-kc-row={c.id} onClick={() => openCheck(c.id)} className={`focus-ring flex w-full flex-wrap items-center gap-x-4 gap-y-2 bg-white px-3 py-3 text-left transition-colors duration-150 [outline-offset:-2px] ${fine}:hover:bg-[#f5f7fc]`}>
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-md ${s.locked ? "bg-[#e3e8f3] text-[#586688]" : s.tone === "green" ? "bg-emerald-600 text-white" : "bg-[#dfe8fd] text-sky-800"}`}><Icon name={s.locked ? "lock" : s.tone === "green" ? "check" : glyph(c)} size={17} /></span>
                <span className="min-w-0 flex-1 basis-[240px]">
                  <span className="block text-[14px] font-medium leading-snug text-slate-900">{checkName(c)}</span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-slate-600">{facts(c)}. It does not change your task marks.</span>
                </span>
                <span className={`text-[13px] font-medium tabular-nums ${s.locked ? "text-slate-600" : TASK_INK[s.tone]}`}>{s.label}</span>
                <span className="flex items-center gap-1 text-[13px] font-medium text-sky-800">{s.locked ? "See the rules" : c.live ? "Continue" : c.attemptsUsed ? "Open" : "Start"}<Icon name="arrowRight" size={14} /></span>
              </button>
            </li>
          );
        })}
        {qs.map((q) => {
          const s = queueState(q);
          return (
            <li key={q.id} className="border-b border-slate-200 last:border-b-0">
              <button type="button" data-q-item={q.id} onClick={() => openQueue(q.id)} className={`focus-ring flex w-full flex-wrap items-center gap-x-4 gap-y-2 bg-white px-3 py-3 text-left transition-colors duration-150 [outline-offset:-2px] ${fine}:hover:bg-[#f5f7fc]`}>
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-md ${s.locked ? "bg-[#e3e8f3] text-[#586688]" : s.tone === "green" ? "bg-emerald-600 text-white" : s.tone === "rose" ? "bg-rose-600 text-white" : "bg-[#dfe8fd] text-sky-800"}`}><Icon name={s.locked ? "lock" : s.tone === "green" ? "check" : s.tone === "rose" ? "x" : queueGlyph(q)} size={17} /></span>
                <span className="min-w-0 flex-1 basis-[240px]">
                  <span className="flex flex-wrap items-center gap-x-2 text-[14px] font-medium leading-snug text-slate-900"><span className={`rounded px-1 py-0.5 font-mono text-[12px] font-medium leading-none ${s.locked ? "bg-[#e3e8f3] text-[#586688]" : "bg-[#e1e9fc] text-sky-800"}`}>{q.id}</span>{q.title}</span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-slate-600">{queueFacts(q)}. It does not change your task marks.</span>
                </span>
                <span className={`text-[13px] font-medium tabular-nums ${s.locked ? "text-slate-600" : TASK_INK[s.tone]}`}>{s.label}</span>
                <span className="flex items-center gap-1 text-[13px] font-medium text-sky-800">{s.locked ? "See the rules" : q.live ? "Continue" : q.attemptsUsed ? "Open" : "Start"}<Icon name="arrowRight" size={14} /></span>
              </button>
            </li>
          );
        })}
        {look && (
          <li>
            <button type="button" data-look-item onClick={() => openCheck("SIEM")} className={`focus-ring flex w-full flex-wrap items-center gap-x-4 gap-y-2 bg-white px-3 py-3 text-left transition-colors duration-150 [outline-offset:-2px] ${fine}:hover:bg-[#f5f7fc]`}>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-[#dfe8fd] text-sky-800"><Icon name="search" size={17} /></span>
              <span className="min-w-0 flex-1 basis-[240px]">
                <span className="block text-[14px] font-medium leading-snug text-slate-900">First look at the SIEM</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-slate-600">Five short tries on the search screen you work with in SOC 101. It is not marked.</span>
              </span>
              <span className="text-[13px] font-medium text-slate-600">Optional</span>
              <span className="flex items-center gap-1 text-[13px] font-medium text-sky-800">Open<Icon name="arrowRight" size={14} /></span>
            </button>
          </li>
        )}
      </ul>
    </section>
  );
}
