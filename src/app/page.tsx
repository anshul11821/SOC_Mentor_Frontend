import { Fragment } from "react";
import Link from "next/link";
import { StartButton } from "@/components/landing/account-cta";
import { BadgeCoins, type Badge } from "@/components/landing/badge-coins";
import { ChapterFlow } from "@/components/landing/chapter-flow";
import { SiteFooter } from "@/components/landing/chrome";
import { display } from "@/components/landing/display-font";
import { FaqDeck } from "@/components/landing/faq-deck";
import { HeroCard, HeroField } from "@/components/landing/hero-card";
import { InView, LandingNav } from "@/components/landing/landing-nav";
import css from "@/components/landing/landing.module.css";
import own from "@/components/landing/sections.module.css";
import { LINK } from "@/components/landing/styles";
import { TriageStory } from "@/components/landing/triage-story";
import { TryStep } from "@/components/landing/try-step";
import { DeskBento } from "@/components/landing/desk-bento";
import { ROLE_PROFILES } from "@/lib/jobs";
import { TOTAL_CHAPTERS, TOTAL_STEPS, TRACKS, weeksOf } from "@/lib/tracks";

// Every line on this page is a claim about the product as it ships (README.md, backend/app/soc.py, the seed). No
// testimonials, learner counts, employers, prices or outcomes: there are none to report. The copy was written by the
// platform and is logged, unreviewed, in docs/WRITTEN_PAGES.md.
// Layout (docs/site-redesign/LANDING.md): the top of the page is the alert queue at 03:41, dark and in depth; scrolling
// takes that alert through one task step; then the page turns light and each section has its own form (a sequence
// of sheets above a mark sheet, a 16-week timeline, a record on its own dark stage, a deck of questions) and none is a
// row of cards.
// Motion: one idea, the hero's. Things stand up out of the page in depth as you reach them, tied to the scroll in CSS
// (landing.module.css, "depth on scroll"), and the solid ones lean toward the mouse (InView, data-tilt).

const WEEKS = TRACKS.reduce((n, t) => n + t.weeks, 0);

const HOW: [string, string][] = [
  ["Read the chapter", "Each chapter opens with a reading on one topic and why it matters on shift. You read it before the task."],
  ["Work the task", "The task is a set of ordered steps on alerts, logs and tickets. You pick, tick, fill in, write, or give a verdict. Steps are answered in order, and one Inbox message needs your reply along the way. Then you submit the task."],
  ["Checked at once", "Each answer is checked against an answer key the moment you give it. You see what was right, what was missed and what the key expected. Your score is released when you submit the task."],
];

const MARKING: [string, string][] = [
  ["110 points", "In every task: 100 for the steps, 10 for your Inbox reply."],
  ["80%", "Of the points to pass a task."],
  ["First answer", "Your first answer to each step is the one recorded."],
  ["Critical step", "Some tasks have a critical step, such as the containment choice. Answer it wrong and the task fails whatever the total."],
  ["Start again", "Once you have submitted a task you can start it again: that clears its answers and counts the attempt."],
];

const CERTIFICATE = "Pass every task of a tier and you get its certificate. SOC 101 also asks for a passed capstone shift and a passed L1 triage exam. Anyone with the link can check it. The link shows your name, the tier and the dates. It never shows your email address or your answers.";
const LEAVE: [string, string][] = [
  ["A CV built from your work", "The tasks you pass compile into a CV section that says what you did in each one. It grows as you go."],
  ["Badges", "Badges are worked out from your record as you pass tasks. Nobody awards them by hand, so they cannot differ from the record."],
  ["A detection rule library", "41 Sigma detection rules named in the chapters, 27 of them with test events so far. They are marked experimental: study them, do not deploy them as they are."],
  ["Role-profile matching", "See how much of five entry-level role profiles your passed tasks cover, with the arithmetic shown. These are profiles, not job postings."],
];

const FAQS: { q: string; a: string }[] = [
  { q: "Who is SOC Mentor for?", a: "People aiming at a first job as a SOC analyst, often called L1 or tier 1. SOC 100 starts from what a SOC is and how to read a log line, so you do not need to have worked in security." },
  { q: "How is my work checked?", a: "Automatically, the moment you answer. Each step is compared with an answer key held on the server. A written answer may be marked by an AI model, and its mark says so. When that model is off or cannot be reached, a keyword check marks it instead, for the facts it must name and not for quality. No person marks anything." },
  { q: "How is a task marked?", a: "Each task is 110 points: 100 for the steps and 10 for your reply to its Inbox message. The pass mark is 80% of that. Some tasks have a critical step, and answering it wrong fails the task whatever the total. Your first answer to each step is the one recorded. Your score is released when you submit the task. After that you can start it again, which clears its answers and counts the attempt." },
  { q: "Do I work in a real SIEM?", a: "No. There is no live SOC range. The evidence for each step is on the page: an alert, a table of events, raw log lines or a ticket. All of it was written for the platform." },
  { q: "What does it cost?", a: "Sign-up is free and open today. There is no payment step and no card form." },
  { q: "How long does it take?", a: `The plan is ${TRACKS[0].weeks} weeks for SOC 100 and ${TRACKS[1].weeks} weeks for SOC 101. That is ${TOTAL_CHAPTERS} chapters and ${TOTAL_STEPS} task steps in all.` },
  { q: "Is the certificate accredited?", a: "No. It is a training credential from SOC Mentor. It says you passed every task of a tier. It is not issued or endorsed by any awarding body, and it is not a vendor certification." },
  { q: "Will this get me a job?", a: "It cannot promise that. What it gives you is practice at the work, and a record of it: a certificate an employer can verify, a CV section and badges." },
  { q: "What comes after SOC 101?", a: "Nothing yet. The source programme has further volumes, but they are not built here, and there is no date for them." },
  { q: "What happens to my data?", a: "You can download everything held about you, and delete your account at once, from Settings in the app. The Privacy Policy lists what is held and why." },
];

const WRAP = "mx-auto w-full max-w-[1280px] px-5 sm:px-8";
const SECTION = "scroll-mt-16";
const PAD = "py-14 md:py-20";
const H2 = `${css.display} ${css.stand} text-[30px] md:text-[40px] font-semibold tracking-[-0.02em] leading-[1.08] text-slate-900`;
const LEAD = `${css.stand} mt-4 max-w-[62ch] text-[17px] leading-[1.6] text-slate-600`;
/** An item's place in a sequence, read by the CSS as its delay. */
const at = (i: number) => ({ "--i": i }) as React.CSSProperties;
const num = "font-mono font-medium tabular-nums text-white";
/** The six playbook chapters of SOC 101, named as their chapter titles name them. */
const PLAYBOOKS = TRACKS[1].chapters.filter((c) => /^V1-C(0[6-9]|1[01])$/.test(c.id)).map((c) => c.title.split(":")[0]);
/** Task steps in each week of the programme, in order. The two applied weeks have none: they are a shift and an exam. */
const WEEK_STEPS = TRACKS.flatMap((t) => Array.from({ length: t.weeks }, (_, i) => t.chapters.filter((c) => c.week === i + 1).reduce((n, c) => n + c.steps, 0)));
const MAX_STEPS = Math.max(...TRACKS.flatMap((t) => t.chapters.map((c) => c.steps)));

function Hero() {
  return (
    <section className={`${css.hero} flex flex-col`}>
      <HeroField />
      <div aria-hidden className={css.heroShade} />
      <div className={`${WRAP} relative grid flex-1 gap-12 pb-10 pt-12 md:pt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,500px)] lg:items-center lg:gap-20 lg:pb-6 lg:pt-6`}>
        <div>
          <h1 className={`${css.display} text-[clamp(42px,5.6vw,84px)] font-bold leading-[0.98] tracking-[-0.03em] text-white`} style={{ textWrap: "balance" }}>
            {"Learn alert triage by doing it.".split(" ").map((w, i) => <Fragment key={w}>{i > 0 && " "}<span className={css.word} style={at(i)}>{w}</span></Fragment>)}
          </h1>
          <p style={{ textWrap: "pretty", ...at(7) }} className={`${css.word} mt-7 !block max-w-[50ch] text-[18px] leading-[1.6] text-[#b9c3d6]`}>
            It is 03:41 and a data-loss alert has fired on a backup server. Is it real? Read a chapter, then work its task: alerts, logs and
            tickets from a simulated security operations centre. Every step is checked the moment you answer.
          </p>
          <div style={at(9)} className={`${css.word} mt-9 !flex flex-wrap items-center gap-3`}>
            <StartButton className={css.cta} />
            <Link href="/#tiers" className={css.ghost}>See the {WEEKS}-week programme</Link>
          </div>
          <p className="mt-5 text-[14px] text-[#8b98b0]">Sign-up is free and open. There is no payment step.</p>
        </div>
        <div className="lg:pr-6"><HeroCard /></div>
      </div>
      {/* The facts sit under the alert, on the right: the bottom-left corner is where the cookie notice opens. */}
      <div className={`${WRAP} relative grid pb-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,500px)] lg:gap-20`}>
        <div className="grid gap-y-2 border-t border-[#1e2a44] pt-5 text-[14px] leading-[1.6] text-[#a9b4c8] lg:col-start-2">
          <p>
            <span className={num}>{TOTAL_CHAPTERS}</span> chapters and <span className={num}>{TOTAL_STEPS}</span> task steps over{" "}
            <span className={num}>{WEEKS}</span> weeks: {TRACKS[0].weeks} for SOC 100, {TRACKS[1].weeks} for SOC 101. Six playbooks, from
            phishing to cloud and SaaS.
          </p>
          <p>Tasks run on data written for the platform. There is no live SOC range and no human reviewer.</p>
        </div>
      </div>
    </section>
  );
}

/** The section headings of a chapter's reading (V1-C01, backend/_seed/soc_content.json). */
const READING = ["Cold open", "Why this matters", "Concepts", "Worked example", "Common failure modes", "Detection corner", "Recap"];
const Mark = ({ ok }: { ok: boolean }) => (
  <svg aria-hidden viewBox="0 0 16 16" className={`h-4 w-4 shrink-0 ${ok ? "text-emerald-400" : "text-rose-400"}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {ok ? <path d="M3 8.5l3.2 3.2L13 5" /> : <path d="M4 4l8 8M12 4l-8 8" />}
  </svg>
);
const MINI = "rounded-lg border border-slate-200 bg-white p-4 text-[13px]";
/** One small picture per stage: the reading's contents, a step waiting for its answer, the shape of a result. */
const HOW_PICTURES = [
  <div key="read" className={MINI}>
    <p className="font-medium text-slate-900">The First Ninety Seconds</p>
    <ol className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-slate-600">
      {READING.map((h, i) => <li key={h} className={i === 0 ? "font-medium text-sky-700" : ""}><span className="mr-2 font-mono text-[12px] tabular-nums text-slate-500">{i + 1}</span>{h}</li>)}
    </ol>
  </div>,
  <div key="step" className={MINI}>
    <p className="font-mono text-[12px] text-slate-600">Step 5, choose one, 8 points</p>
    <p className="mt-1.5 font-medium leading-[1.45] text-slate-900">Which line of the handover is the prior that bears on this alert?</p>
    <ul aria-hidden className="mt-3 space-y-1.5">
      {[72, 88, 64].map((w) => (
        <li key={w} className="flex items-center gap-2.5 rounded-md border border-slate-200 px-2.5 py-2">
          <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-400" /><span className="h-2 rounded-sm bg-slate-200" style={{ width: `${w}%` }} />
        </li>
      ))}
    </ul>
    <p className="mt-2 text-[12px] text-slate-500">The choices are in the task, not here.</p>
  </div>,
  <div key="result" className="rounded-lg bg-[#0f1729] p-4 font-mono text-[13px] text-[#d6deeb]">
    <ul className="space-y-2">
      <li className="flex items-center gap-2.5"><Mark ok />Right</li>
      <li className="flex items-center gap-2.5"><Mark ok={false} />Wrong, with what the key expected</li>
      <li className="flex items-center gap-2.5"><Mark ok={false} />Missed, with what you left out</li>
    </ul>
    <p className="mt-3 font-sans text-[12px] text-[#8b98b0]">The shape of a result. Not a real one.</p>
  </div>,
];

function How() {
  return (
    <section id="how" className={`${SECTION} ${css.under}`}>
      <div className={`${css.sheet} bg-[#f5f6f9]`}><div className={`${WRAP} ${PAD}`}>
        <h2 className={H2}>Every chapter runs the same way</h2>
        <p className={LEAD}>Read, work the task, checked at once. No lectures to sit through.</p>

        <ChapterFlow steps={HOW} reading={READING}><InView><ol className="mt-10">
          {HOW.map(([title, body], i) => (
            <li key={title} className="grid gap-x-8 gap-y-5 border-t border-slate-300 py-7 first:border-t-2 first:border-slate-900 md:grid-cols-[56px_minmax(0,1fr)_minmax(0,400px)] md:items-center">
              <span aria-hidden className="font-mono text-[36px] font-medium leading-none tabular-nums text-sky-700 max-md:hidden">{i + 1}</span>
              <div className={css.rise}>
                <h3 className="text-[21px] font-semibold tracking-[-0.015em] text-slate-900"><span aria-hidden className="mr-2 font-mono text-sky-700 md:hidden">{i + 1}</span>{title}</h3>
                <p className="mt-2 max-w-[58ch] text-[16px] leading-[1.65] text-slate-600" style={{ textWrap: "pretty" }}>{body}</p>
              </div>
              <div className={css.shelf}><div data-tilt={7} className={css.prop}>{HOW_PICTURES[i]}</div></div>
            </li>
          ))}
        </ol></InView></ChapterFlow>

        {/* The mark sheet, on the console surface. The bar is the 110 points to scale, with the pass mark on it. */}
        <InView className="mt-6"><div className={`${css.rise} grid gap-x-14 gap-y-8 rounded-xl bg-[#0f1729] p-6 text-[#d6deeb] sm:p-8 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]`}>
          <div>
            <h3 className="text-[21px] font-semibold tracking-[-0.015em] text-white">How a task is marked</h3>
            <p className="mt-2 text-[15px] leading-[1.6] text-[#a9b4c8]">The same rules for every task. The User Guide in the app has them in full.</p>
            <div aria-hidden className="mt-7">
              <p className="mb-3 font-mono text-[12px] text-amber-300" style={{ paddingLeft: "80%" }}><span className="inline-block -translate-x-1/2 whitespace-nowrap">pass at 80%</span></p>
              <div className={own.meter}>
                <span style={{ width: `${(100 / 110) * 100}%`, "--face": "#446cdf", "--top": "#6c8fea" } as React.CSSProperties} />
                <span className="flex-1" style={{ "--face": "#9db6f3", "--top": "#c6d5f9", "--end": "#7d9be8" } as React.CSSProperties} />
                <i className="absolute -bottom-2 -top-4 w-0.5 bg-amber-300" style={{ left: "80%" }} />
              </div>
              <div className="mt-3 flex justify-between font-mono text-[12px] text-[#8b98b0]">
                <span>100 steps</span>
                <span>10 Inbox</span>
              </div>
            </div>
          </div>
          <dl className="grid gap-x-10 sm:grid-cols-2">
            {MARKING.map(([term, rule]) => (
              <div key={term} className="border-t border-[#1e2a44] py-3.5 first:sm:col-span-2">
                <dt className="font-mono text-[14px] font-medium text-white">{term}</dt>
                <dd className="mt-1 text-[15px] leading-[1.6] text-[#b9c3d6]">{rule}</dd>
              </div>
            ))}
          </dl>
        </div></InView>
      </div></div>
    </section>
  );
}

function Programme() {
  return (
    <section id="tiers" className={`${SECTION} bg-white`}>
      <InView className={`${WRAP} ${PAD}`}>
        <h2 className={H2}>{WEEKS} weeks, two tiers</h2>
        <p className={LEAD}>
          {TOTAL_CHAPTERS} chapters: the bridge, then triage. These are the real chapter titles, in the weeks the plan puts them. SOC 101
          also has two extra practice tasks on AI threats. They are optional and do not count towards the certificate.
        </p>

        {/* The plan to scale: a block per week, as tall as that week's task steps, and each goes to its week below. */}
        <nav aria-label="Weeks of the programme" className="mt-10">
          <div className={css.city}>
            <div className={css.blocks}>
              <span aria-hidden className={css.ground} />
              {WEEK_STEPS.map((steps, i) => (
                <a key={i} href={`#week-${i + 1}`} aria-label={`Week ${i + 1}, ${steps ? `${steps} task steps` : "applied work"}`} style={{ ...at(i), "--s": steps || 5 } as React.CSSProperties}
                  className={`${css.block} ${!steps ? css.blockC : i < TRACKS[0].weeks ? css.blockA : css.blockB}`}>
                  <i /><i /><i /><b>{i + 1}</b>
                </a>
              ))}
            </div>
          </div>
          <div className="mt-3 grid gap-x-1 border-t border-slate-300 pt-3" style={{ gridTemplateColumns: `repeat(${WEEKS}, minmax(0, 1fr))` }}>
            {TRACKS.map((t) => (
              <span key={t.slug} style={{ gridColumn: `span ${t.weeks}` }} className="truncate text-[14px] font-semibold text-slate-900">
                {t.code}<span className="font-normal text-slate-600 max-sm:hidden"> {t.name}, {t.weeks} weeks</span>
              </span>
            ))}
          </div>
          <p className="mt-2 text-[13px] leading-[1.55] text-slate-600">One block a week, as tall as its task steps. The two grey ones are the capstone shift and the exam, which have none.</p>
        </nav>

        {TRACKS.map((t, ti) => {
          const offset = TRACKS.slice(0, ti).reduce((n, x) => n + x.weeks, 0); // programme weeks used by the tiers above
          return (
            <Fragment key={t.slug}>
            {ti === 1 && (
              <div className={`${css.rise} mt-12 flex items-center gap-5 rounded-lg bg-[#0f1729] py-3 pl-5 text-[#d6deeb]`}>
                <p className="shrink-0 text-[14px] font-medium text-white">Six playbooks in SOC 101</p>
                <div className={`${css.wall} min-w-0 flex-1`}>
                  <div className={css.drift} style={{ animationDuration: "45s" }}>
                    {[0, 1].map((copy) => (
                      <ul key={copy} aria-hidden={copy === 1} className="flex shrink-0 gap-8 pr-8 font-mono text-[13px]">
                        {PLAYBOOKS.map((name) => <li key={name} className="whitespace-nowrap">{name}</li>)}
                      </ul>
                    ))}
                  </div>
                </div>
              </div>
            )}
            <article className="mt-12 grid gap-x-20 gap-y-8 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
              <div className="lg:sticky lg:top-24 lg:self-start">
                <h3 className={`${css.display} text-[26px] font-semibold tracking-[-0.02em] text-slate-900`}>{t.code} {t.name}</h3>
                <p className="mt-1 font-mono text-[13px] text-slate-600">
                  {t.chapters.length} chapters, weeks {offset + 1} to {offset + t.weeks}
                </p>
                <p className="mt-4 text-[16px] leading-[1.6] text-slate-600" style={{ textWrap: "pretty" }}>{t.tagline}</p>
                <p className="mt-5 text-[15px]"><Link href={`/tracks/${t.slug}`} className={LINK}>See {t.code} week by week</Link></p>
              </div>
              <ol className="relative">
                <span aria-hidden className="absolute bottom-3 left-[6px] top-3 w-0.5 bg-slate-200" />
                <span aria-hidden className={`${css.spine} absolute bottom-3 left-[6px] top-3 w-0.5 ${ti === 0 ? "bg-sky-700" : "bg-sky-300"}`} />
                {weeksOf(t).map(([week, chapters]) => (
                  <li key={week} id={`week-${offset + week}`} className="relative grid scroll-mt-24 grid-cols-[14px_minmax(0,1fr)] gap-x-4 pb-7 last:pb-0 sm:grid-cols-[14px_84px_minmax(0,1fr)] sm:gap-x-5">
                    <span aria-hidden className={`${css.dot} mt-[5px] h-3.5 w-3.5 rounded-full border-2 border-sky-700 ${ti === 0 ? "bg-sky-700" : "bg-white"}`} />
                    <span className="pt-0.5 font-mono text-[14px] font-medium tabular-nums text-slate-900 max-sm:col-start-2">Week {offset + week}</span>
                    <ul className={`${css.rise} col-start-2 space-y-3 sm:col-start-3`}>
                      {chapters.map((c) => (
                        <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-5">
                          <span>
                            <span className="block text-[17px] font-medium leading-[1.4] tracking-[-0.005em] text-slate-900">{c.title}</span>
                            <span className="mt-0.5 block text-[13px] leading-[1.5] text-slate-600">Task: {c.lab.replace(/^Lab [\d.]+: /, "")}</span>
                          </span>
                          <span className="flex items-center gap-2.5 font-mono text-[12px] tabular-nums text-slate-600">
                            <span aria-hidden className="h-1 w-20 max-sm:hidden"><span className={`${css.grow} block h-full rounded-sm bg-sky-300`} style={{ width: `${(c.steps / MAX_STEPS) * 100}%` }} /></span>
                            <span className="w-[62px] text-right">{c.steps} steps</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
                {/* The weeks after the chapters: no chapter, one piece of applied work each. */}
                {(t.apply ?? []).map((a) => (
                  <li key={a.week} id={`week-${offset + a.week}`} className="relative grid scroll-mt-24 grid-cols-[14px_minmax(0,1fr)] gap-x-4 pb-7 last:pb-0 sm:grid-cols-[14px_84px_minmax(0,1fr)] sm:gap-x-5">
                    <span aria-hidden className={`${css.dot} mt-[5px] h-3.5 w-3.5 rounded-full border-2 border-sky-700 bg-white`} />
                    <span className="pt-0.5 font-mono text-[14px] font-medium tabular-nums text-slate-900 max-sm:col-start-2">Week {offset + a.week}</span>
                    <span className={`${css.rise} col-start-2 sm:col-start-3`}>
                      <span className="block text-[17px] font-medium leading-[1.4] tracking-[-0.005em] text-slate-900">{a.title}</span>
                      <span className="mt-0.5 block text-[13px] leading-[1.5] text-slate-600">{a.what}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </article>
            </Fragment>
          );
        })}
      </InView>
    </section>
  );
}

const Tick = ({ yes }: { yes: boolean }) => (
  <svg aria-hidden viewBox="0 0 16 16" className={`mt-[3px] h-4 w-4 shrink-0 ${yes ? "text-emerald-400" : "text-[#8b9ac6]"}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {yes ? <path d="M3 8.5l3.2 3.2L13 5" /> : <path d="M4 4l8 8M12 4l-8 8" />}
  </svg>
);

/** Five of the badges lib/badges.ts derives, with the rule each one states. Drawn unearned: a visitor has no record yet. */
const BADGES: Badge[] = [
  ["Progress", "First task passed", "Pass any task.", 1],
  ["Craft", "Clean pass", "Pass a task without ever starting it again.", 1],
  ["Playbooks", "Big Six playbooks", "Pass the six playbook tasks.", 6],
  ["ATT&CK", "ATT&CK 10", "Pass tasks that cover 10 different MITRE ATT&CK techniques.", 10],
  ["Tiers", "SOC 101 complete", `Pass every task in SOC 101 (${TRACKS[1].chapters.length} tasks).`, TRACKS[1].chapters.length],
];
/** Two SOC 101 tasks, as the CV would list them once passed: the first, and the first playbook. */
const CV_LINES = [TRACKS[1].chapters[0], TRACKS[1].chapters[5]];
const H3 = "text-[22px] font-semibold tracking-[-0.015em] text-white";
const NOTE = "mt-2 max-w-[60ch] text-[16px] leading-[1.6] text-[#b9c3e0]";
/** The headings again, on the record's dark ground. */
const onDark = (cls: string) => cls.replace("text-slate-900", "text-white").replace("text-slate-600", "text-[#b9c3e0]");

function LeaveWith() {
  return (
    <section id="leave-with" className={`${SECTION} ${own.vault}`}>
      <InView className={`${WRAP} ${PAD}`}>
        <h2 className={onDark(H2)}>A record of the work you did</h2>
        <p className={onDark(LEAD)}>All of it is worked out from the tasks you passed. Nothing is typed in by hand.</p>

        <div className="mt-10 grid gap-x-20 gap-y-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-center">
          {/* the sheet: its real heading line, and blanks where a learner's own details go */}
          <div aria-hidden className={own.pedestal}><div data-tilt={8} className={own.diploma}>
            <div className="border border-slate-300 px-5 py-12 text-center sm:py-16">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-sky-800 sm:text-[13px]">socmentor, certificate of completion</p>
              <p className="mt-7 text-[15px] text-slate-600">This certifies that</p>
              <p className="mt-3 text-[46px] font-semibold leading-tight text-slate-900 sm:text-[64px]" style={{ fontFamily: "var(--font-cormorant), serif" }}>Your name</p>
              <p className="mt-2 text-[16px] text-slate-700">passed every task of {TRACKS[1].code} {TRACKS[1].name}</p>
              <p className="mx-auto mt-9 max-w-[340px] border-t border-slate-300 pt-4 font-mono text-[13px] text-slate-600">Check it at your verify link</p>
            </div>
            <span className={own.sheen} />
          </div></div>
          <div className={css.rise}>
            <h3 className={H3}>A certificate with a verify link</h3>
            <p className={NOTE} style={{ textWrap: "pretty" }}>{CERTIFICATE}</p>
            <div className="mt-6 grid gap-x-8 gap-y-4 text-[16px] text-white sm:grid-cols-2">
              <div>
                <p className="text-[14px] text-[#b9c3e0]">The link shows</p>
                <ul className="mt-2 space-y-1.5">
                  {["Your name", "The tier", "The dates"].map((x) => <li key={x} className="flex gap-2"><Tick yes />{x}</li>)}
                </ul>
              </div>
              <div>
                <p className="text-[14px] text-[#b9c3e0]">It never shows</p>
                <ul className="mt-2 space-y-1.5">
                  {["Your email address", "Your answers"].map((x) => <li key={x} className="flex gap-2"><Tick yes={false} />{x}</li>)}
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div className={`${own.case} mt-10`}>
          <h3 className={`${H3} text-center`}>{LEAVE[1][0]}</h3>
          <p className={`${NOTE} mx-auto mb-7 text-center`}>{LEAVE[1][1]}</p>
          <BadgeCoins badges={BADGES} />
        </div>

        <div className="mt-14 grid gap-x-16 gap-y-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)_minmax(0,4fr)]">
          <div>
            <h3 className={H3}>{LEAVE[0][0]}</h3>
            <p className={NOTE}>{LEAVE[0][1]}</p>
            <div className={`${own.paper} mt-6`}>
              <p className="font-mono text-[12px] text-slate-600">{TRACKS[1].code} {TRACKS[1].name}</p>
              {CV_LINES.map((c) => (
                <div key={c.id} className="mt-3 border-l-2 border-slate-900 pl-4">
                  <p className="text-[15px] font-semibold text-slate-900">{c.title}</p>
                  <p className="mt-1 text-[13px] leading-[1.55] text-slate-600">Produced: {c.produces.charAt(0).toLowerCase() + c.produces.slice(1)}.</p>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className={H3}>{LEAVE[3][0]}</h3>
            <ul className="mt-5 space-y-4">
              {ROLE_PROFILES.map((r) => (
                <li key={r.id}>
                  <p className="text-[15px] leading-[1.35] text-white">{r.title}</p>
                  <span aria-hidden className="mt-2 block h-1.5 rounded-sm bg-[#2f427f]" />
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[14px] leading-[1.55] text-[#b9c3e0]">The bars fill as you pass tasks. These are profiles, not job postings.</p>
          </div>

          <div>
            <h3 className={H3}>{LEAVE[2][0]}</h3>
            <p className={NOTE}>{LEAVE[2][1]}</p>
            {/* one plate for each of the 41 rules */}
            <div aria-hidden className={own.plates}><div>{Array.from({ length: 41 }, (_, i) => <i key={i} style={at(i)} />)}</div></div>
          </div>
        </div>
      </InView>
    </section>
  );
}

function Questions() {
  return (
    <section id="faq" className={`${SECTION} bg-white`}>
      <div className={`${WRAP} ${PAD}`}>
        <h2 className={H2}>Questions before you start</h2>
        <p className={LEAD}>Short answers. The User Guide in the app has the marking rules in full.</p>
        <FaqDeck faqs={FAQS}><dl className="mt-10 grid gap-x-16 md:grid-cols-2">
          {FAQS.map((f) => (
            <div key={f.q} className={`${css.rise} border-t border-slate-200 py-5`}>
              <dt className="text-[18px] font-semibold leading-[1.35] tracking-[-0.01em] text-slate-900">{f.q}</dt>
              <dd className="mt-1.5 max-w-[62ch] text-[15px] leading-[1.65] text-slate-600" style={{ textWrap: "pretty" }}>{f.a}</dd>
            </div>
          ))}
        </dl></FaqDeck>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="bg-white" aria-labelledby="cta-title">
      <div className={`${css.band} ${css.closing}`}>
        <HeroField mode="close" />
        <div aria-hidden className={css.heroShade} />
        <div className={`${WRAP} relative py-20 md:py-28 lg:py-36`}>
          <p className="font-mono text-[13px] text-[#8b98b0]">ALR-2101, CT-BKP-02, 03:41:09Z</p>
          <h2 id="cta-title" className={`${css.display} ${css.stand} mt-4 text-[36px] font-bold leading-[1.02] tracking-[-0.03em] text-white md:text-[60px]`}>Open your first alert</h2>
          <p className="mt-4 max-w-[48ch] text-[17px] leading-[1.6] text-[#b9c3d6]">
            Create an account and start chapter one of SOC 100. It is free, and you can delete the account whenever you like.
          </p>
          <div className="mt-8"><StartButton className={css.cta} /></div>
        </div>
      </div>
    </section>
  );
}

export default function LandingPage() {
  return (
    <div className={`${display.variable} ${css.root} min-h-screen bg-[#f5f6f9]`}>
      <LandingNav wrap={WRAP} />
      <main>
        <Hero />
        <TriageStory wrap={WRAP} />
        <TryStep wrap={WRAP} />
        <DeskBento wrap={WRAP} h2={H2} />
        <How />
        <Programme />
        <LeaveWith />
        <Questions />
        <FinalCta />
      </main>
      <SiteFooter wrap={WRAP} />
    </div>
  );
}
