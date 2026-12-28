"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { AlertConsole, CONSOLE, EVENTS, FIELD, HAIR, VERDICTS } from "./lab-demo";
import css from "./landing.module.css";
import { STAGED, useMedia } from "./use-media";

// The hero's alert, taken through one task step as the visitor scrolls: the alert, the evidence beside it, the answer
// asked for, the check. It is a picture of step 7 of Lab 1.1, not a live step. No verdict is ever marked as chosen:
// the answer lives in the server's key (see lab-demo.tsx) and the stamp only says the answer was checked.
// On a desktop with motion allowed the stage is pinned and plays in four parts; everywhere else (phones, reduced
// motion, no script) the same content is laid out whole, in order. Which part is showing comes from four sentinels
// and an IntersectionObserver, so there is no scroll listener and the page's CSS zoom does not matter.

const STEPS: [string, string][] = [
  ["The alert", "03:41. A data-loss rule fires on a backup server."],
  ["The evidence", "The events on the host and one line from the shift handover."],
  ["Your answer", "A verdict, whether to escalate, and the ATT&CK techniques."],
  ["Checked at once", "Against the answer key, the moment you submit."],
];

const i = (n: number) => ({ "--i": n }) as CSSProperties;
const choice = `${css.choice} flex min-h-10 items-center gap-2.5 rounded-md border border-[#2a3a5c] px-3 py-2 text-[14px] text-[#d6deeb]`;
const dot = <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-full border border-[#5b6884]" />;

export function TriageStory({ wrap }: { wrap: string }) {
  const wide = useMedia(STAGED);
  const [fits, setFits] = useState(false);
  const [stage, setStage] = useState(0);
  const sentinels = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const staged = wide && fits;

  // Pin only when the whole step fits the stage. Both heights are read the same way, so the page zoom cancels out.
  // 28: the stage's own padding (16 + 16, drawn at up to 81%), in the screen pixels both rects are measured in.
  useEffect(() => {
    if (!wide || !probe.current || !body.current) return;
    const check = () => setFits(body.current!.getBoundingClientRect().height + 28 <= probe.current!.getBoundingClientRect().height);
    const ro = new ResizeObserver(check);
    ro.observe(body.current);
    ro.observe(probe.current);
    check();
    return () => ro.disconnect();
  }, [wide]);

  useEffect(() => {
    if (!staged || !sentinels.current) return;
    const marks = [...sentinels.current.children];
    // a mark counts from the moment it passes the middle of the screen, however far above it now is: the reader can jump
    // clean over the story from the bar and find it finished when scrolling back up
    const passed = new Set<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) passed[e.isIntersecting ? "add" : "delete"](e.target);
        setStage(Math.max(0, passed.size - 1));
      },
      { rootMargin: "1000000px 0px -50% 0px" },
    );
    marks.forEach((m) => io.observe(m));
    return () => io.disconnect();
  }, [staged]);

  return (
    <section id="lab-step" className={`${css.story} ${staged ? css.staged : ""} scroll-mt-16`}>
      <div ref={probe} aria-hidden className={css.probe} />
      <div className={css.track}>
        <div ref={sentinels} aria-hidden className={css.sentinels}><div /><div /><div /><div /></div>
        <div className={css.pin} data-stage={staged ? stage : undefined}>
          <div className={`${wrap} ${css.stageInner}`}><div ref={body}>
            <h2 className={`${css.display} text-[30px] font-semibold leading-[1.1] tracking-[-0.02em] text-white md:text-[38px]`}>The rest of that step</h2>
            <p className={`${css.short} mt-3 max-w-[62ch] text-[16px] leading-[1.6] text-[#a9b4c8]`}>
              It is step 7 of the first SOC 101 task. Beside the alert you get the events on the host and one line from the shift handover. Then
              you answer.
            </p>

            <ol className="mt-7 grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-4">
              {STEPS.map(([label, line], n) => (
                <li key={label} className={css.step} data-on={!staged || stage >= n} aria-current={staged && stage === n ? "step" : undefined}>
                  {label}
                  <span className={`${css.short} mt-1 block text-[13px] font-normal leading-[1.5] text-[#8b98b0]`}>{line}</span>
                </li>
              ))}
            </ol>

            <figure className="mt-7">
              <div className={css.row}>
                {/* The rest of the queue behind the alert while it stands alone. It leaves when the evidence arrives. */}
                {staged && [-2, -1, 1, 2].map((n) => (
                  <div key={n} aria-hidden style={i(n)} className={css.deck}>
                    <i style={{ width: "34%" }} /><i style={{ width: "70%", height: 12 }} /><i style={{ width: "86%" }} /><i style={{ width: "58%" }} /><i style={{ width: "74%" }} /><i style={{ width: "48%" }} />
                  </div>
                ))}
                <AlertConsole className={`${css.alert} border border-[#1e2a44]`} />

                <div className={`${CONSOLE} ${css.evidence} border border-[#1e2a44]`}>
                  <div className={`flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b ${HAIR} px-4 py-3 sm:px-5`}>
                    <span className="text-white">Events on BER-BKP-02</span>
                    <span className="text-[12px] text-[#8b98b0]">4 rows, 02:25 to 03:45Z</span>
                  </div>
                  <ol className="px-4 sm:px-5">
                    {EVENTS.map(([t, e, d], n) => (
                      <li key={t} style={i(n)} className={`${css.evRow} grid gap-x-4 gap-y-0.5 border-b ${HAIR} py-2.5 last:border-b-0 sm:grid-cols-[72px_minmax(0,1fr)]`}>
                        <span className="tabular-nums text-[#8b98b0]">{t}</span>
                        <span className="min-w-0">
                          <span className={`block ${FIELD}`}>{e}</span>
                          <span className="block [overflow-wrap:anywhere]">{d}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                  <div style={i(EVENTS.length)} className={`${css.evRow} border-t ${HAIR} px-4 py-3.5 sm:px-5`}>
                    <p className={FIELD}>From the handover</p>
                    <p className="mt-1.5">
                      BER-BKP-02 sends the nightly offsite backup as svc-backup to backup-vendor.example (198.51.100.44), 02:30-04:30Z every night.
                      Change CHG-5120, owner P. Ruiz. Expected volume 3-5 GB.
                    </p>
                  </div>
                </div>

                <div className={css.answer}>
                  <p className="text-[13px] text-[#8b98b0]">Step 7 of 10, worth 8 of the task&apos;s 100 step points</p>
                  <p className="mt-2 text-[16px] font-medium leading-[1.5] text-white" style={{ textWrap: "pretty" }}>
                    Now investigate ALR-2101 with the evidence below. Choose the verdict and say whether you would escalate. Tick the
                    techniques the evidence shows, whatever your verdict; choose none only when the activity matches no technique.
                  </p>
                  <p className="mt-5 text-[13px] font-semibold text-white">Your verdict</p>
                  <ul aria-label="Verdict choices" className="mt-2 grid gap-2 sm:grid-cols-2">
                    {VERDICTS.map((v, n) => <li key={v} style={i(n)} className={choice}>{dot}{v}</li>)}
                  </ul>
                  <p className="mt-4 text-[13px] font-semibold text-white">Escalate to L2?</p>
                  <ul aria-label="Escalation choices" className="mt-2 grid gap-2 sm:grid-cols-2">
                    <li style={i(4)} className={choice}>{dot}Yes, escalate</li>
                    <li style={i(5)} className={choice}>{dot}No, close it at L1</li>
                  </ul>
                  <p className="mt-4 text-[13px] leading-[1.55] text-[#8b98b0]">
                    Then tick the ATT&amp;CK techniques from a list of eight, such as T1053.005 Scheduled Task and T1078 Valid Accounts.
                  </p>
                  <div className="mt-6">
                    <span className={`${css.stamp} font-mono text-[13px]`}>Checked against the answer key</span>
                    <p data-fit className={`${css.score} mt-4 font-mono text-[13px] leading-[1.6] text-[#d6deeb]`}>
                      You see what was right, what was missed and what the key expected. Your first answer is the one recorded.
                    </p>
                  </div>
                </div>
              </div>

              <figcaption data-fit className="mt-6 max-w-[110ch] border-t border-[#1e2a44] pt-4 text-[13px] leading-[1.6] text-[#8b98b0]">
                This is a picture of a real step, not the live task, so nothing here can be clicked and no verdict is marked. The alert, the
                events and the handover line are the ones the task shows. They were written for the platform and are not from a real
                organisation. In the task your answer is checked the moment you submit it, and you are told what the answer key expected.
              </figcaption>
            </figure>
          </div></div>
        </div>
      </div>
    </section>
  );
}
