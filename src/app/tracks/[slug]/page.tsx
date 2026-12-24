import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icon";
import { StartButton } from "@/components/landing/account-cta";
import { BTN_2, H2, LEAD, WRAP } from "@/components/landing/styles";
import { PublicFrame } from "@/components/public/public-frame";
import { TRACKS, trackBySlug, weeksOf } from "@/lib/tracks";

// One public page per tier: week by week, each chapter with its task and what the learner produces. Everything shown
// comes from lib/tracks.ts, which is copied from the seed.

/** T<programme week>.<k>, as docs/TASKS.md works it out: SOC 101 week w is programme week 4 + w; k is the chapter's order inside its week. */
const taskId = (all: { id: string; week: number }[], c: { id: string; week: number }) =>
  `T${(c.id.startsWith("V1") ? 4 : 0) + c.week}.${all.filter((x) => x.week === c.week).findIndex((x) => x.id === c.id) + 1}`;

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return TRACKS.map((t) => ({ slug: t.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = trackBySlug((await params).slug);
  if (!t) return {};
  return { title: `${t.code} ${t.name}: ${t.chapters.length} chapters over ${t.weeks} weeks | SOC Mentor`, description: t.tagline };
}

const H3 = "text-[20px] font-semibold tracking-[-0.015em] text-slate-900";
const READ = "mt-3 max-w-[62ch] text-[15px] leading-[1.7] text-slate-700";
const numDark = "font-mono font-medium tabular-nums text-white";

export default async function TrackPage({ params }: Props) {
  const t = trackBySlug((await params).slug);
  if (!t) notFound();
  const other = TRACKS.find((x) => x.slug !== t.slug)!;
  const steps = t.chapters.reduce((n, c) => n + c.steps, 0);

  const weeks = weeksOf(t);
  // One week numbering everywhere: SOC 101 follows SOC 100's four weeks (lib/desk.ts progWeek).
  const offset = t.slug === "soc-101" ? 4 : 0;

  return (
    <PublicFrame>
      <main>
        <section className="bg-[#070c18]">
          <div className={`${WRAP} grid items-center gap-x-14 gap-y-8 pb-12 pt-6 md:pb-16 md:pt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,500px)]`}>
            <div>
              <Link href="/#tiers" className="focus-ring-stage -ml-1 inline-flex h-11 items-center gap-1 rounded-md pr-2 text-[14px] font-medium text-[#a9b4c8] no-underline hover:text-white">
                <Icon name="chevronLeft" size={16} /> Both tiers
              </Link>
              <h1 className="font-display mt-4 text-[clamp(40px,6vw,64px)] font-semibold leading-[1.02] tracking-[-0.03em] text-white">{t.code} {t.name}</h1>
              <p className="mt-5 max-w-[56ch] text-[17px] leading-[1.6] text-[#d6deeb]" style={{ textWrap: "pretty" }}>{t.tagline}</p>
              <p className="mt-4 max-w-[62ch] text-[15px] leading-[1.6] text-[#a9b4c8]">
                <span className={numDark}>{t.chapters.length}</span> chapters and <span className={numDark}>{steps}</span> task steps, planned over{" "}
                <span className={numDark}>{t.weeks}</span> weeks{offset > 0 && <> (weeks <span className={numDark}>{offset + 1}</span> to <span className={numDark}>{offset + t.weeks}</span> of the programme)</>}. A task passes at <span className={numDark}>80%</span> of its points. {t.volume} of the
                source programme.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-3">
                <StartButton />
                <span className="text-[14px] text-[#a9b4c8]">Free. No payment step.</span>
              </div>
            </div>

            {/* The plan as it is below: a row a week, each chapter with its task id. Each row jumps to its week. */}
            <aside aria-label={`The weeks of ${t.code}`} className="console hidden rounded-lg border border-[#1e2a44] bg-[#0f1729] lg:block">
              <p className="border-b border-[#1e2a44] px-4 py-2.5 font-mono text-[12px] uppercase tracking-[0.06em] text-[#8b98b0]">{t.code} · {t.weeks} weeks · {t.chapters.length} tasks</p>
              <ol className="divide-y divide-[#1e2a44]">
                {weeks.map(([week, chapters]) => (
                  <li key={week}>
                    <a href={`#week-${offset + week}`} className="focus-ring-stage flex gap-4 px-4 py-2.5 no-underline transition-colors duration-150 hover:bg-[#16213b]">
                      <span className="w-12 shrink-0 pt-px font-mono text-[12px] text-[#8b98b0]">Week {offset + week}</span>
                      <span className="min-w-0 flex-1 space-y-1.5">
                        {chapters.map((c) => (
                          <span key={c.id} className="flex items-baseline gap-2.5 text-[13px] leading-snug text-[#d6deeb]">
                            <span className="shrink-0 rounded-[4px] bg-[#16213b] px-1.5 py-px font-mono text-[11px] text-sky-200">{taskId(t.chapters, c)}</span>
                            <span className="min-w-0 flex-1">{c.lab.replace(/^Lab [\d.]+: /, "").replace(/^./, (ch) => ch.toUpperCase())}</span>
                            <span className="shrink-0 font-mono text-[11px] text-[#8b98b0]">{c.steps}</span>
                          </span>
                        ))}
                      </span>
                    </a>
                  </li>
                ))}
                {(t.apply ?? []).map((a) => (
                  <li key={a.week}>
                    <a href={`#week-${offset + a.week}`} className="focus-ring-stage flex gap-4 px-4 py-2.5 no-underline transition-colors duration-150 hover:bg-[#16213b]">
                      <span className="w-12 shrink-0 pt-px font-mono text-[12px] text-[#8b98b0]">Week {offset + a.week}</span>
                      <span className="flex min-w-0 flex-1 items-baseline gap-2.5 text-[13px] leading-snug text-[#d6deeb]">
                        <span className="shrink-0 rounded-[4px] bg-[#16213b] px-1.5 py-px font-mono text-[11px] text-sky-200">{a.code}</span>
                        <span className="min-w-0 flex-1">{a.title}</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ol>
              <p className="border-t border-[#1e2a44] px-4 py-2.5 text-[12px] text-[#8b98b0]">The number at the right is the task&apos;s steps.</p>
            </aside>
          </div>
        </section>

        <section aria-labelledby="about" className="border-t border-slate-200 bg-white">
          <div className={`${WRAP} grid gap-x-16 gap-y-10 py-12 md:grid-cols-2 md:py-16`}>
            <div>
              <h2 id="about" className={H3}>What this tier is</h2>
              <p className={READ} style={{ textWrap: "pretty" }}>{t.overview}</p>
            </div>
            <div>
              <h2 className={H3}>Who it is for</h2>
              <p className={READ} style={{ textWrap: "pretty" }}>{t.forWho}</p>
              <p className="mt-3 max-w-[62ch] text-[14px] leading-[1.6] text-slate-600">
                Tasks run on data written for the platform. There is no live SOC range and no human reviewer. Written answers may be marked by an AI model, and are labelled when they are.
              </p>
            </div>
          </div>
        </section>

        <section aria-labelledby="weeks" className="border-t border-slate-200">
          <div className={`${WRAP} py-12 md:py-16`}>
            <h2 id="weeks" className={H2}>Week by week</h2>
            <p className={LEAD}>
              Each chapter is a reading, then a task. The task line says what you do. The last line says what you have produced when the task is submitted.
            </p>
            <ol className="mt-10">
              {weeks.map(([week, chapters]) => (
                <li key={week} id={`week-${offset + week}`} className="grid scroll-mt-24 gap-x-10 gap-y-2 border-t border-slate-300 pb-10 pt-4 md:grid-cols-[120px_minmax(0,1fr)]">
                  <h3 className="font-mono text-[14px] font-medium text-slate-900 md:pt-1">Week {offset + week}</h3>
                  <div className="divide-y divide-slate-200">
                    {chapters.map((c) => (
                      <article key={c.id} className="py-6 first:pt-0 last:pb-0">
                        <h4 className="text-[20px] font-semibold leading-[1.25] tracking-[-0.015em] text-slate-900">{c.title}</h4>
                        <p className="mt-1 text-[13px] text-slate-600">Chapter {t.chapters.indexOf(c) + 1} of {t.chapters.length}</p>
                        <dl className="mt-4 grid max-w-[820px] gap-x-6 gap-y-3 text-[15px] leading-[1.6] sm:grid-cols-[104px_minmax(0,1fr)]">
                          <dt className="text-[13px] text-slate-500 sm:pt-0.5">The task</dt>
                          <dd className="text-slate-900 max-sm:-mt-2.5">
                            <span className="mr-2 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[12px] font-medium text-slate-700">{taskId(t.chapters, c)}</span>
                            <span className="font-medium">{c.lab.replace(/^Lab [\d.]+: /, "").replace(/^./, (ch) => ch.toUpperCase())}</span>
                            <span className="ml-2 inline-flex items-center gap-2 whitespace-nowrap align-middle font-mono text-[12px] text-slate-500">
                              <span aria-hidden className="inline-flex flex-wrap gap-[3px]">{Array.from({ length: c.steps }, (_, i) => <span key={i} className="h-2 w-2 rounded-[2px] bg-slate-200" />)}</span>
                              {c.steps} steps
                            </span>
                          </dd>
                          <dt className="text-[13px] text-slate-500 sm:pt-0.5">You do</dt>
                          <dd className="text-slate-700 max-sm:-mt-2.5" style={{ textWrap: "pretty" }}>{c.brief}</dd>
                          <dt className="text-[13px] text-slate-500 sm:pt-0.5">You produce</dt>
                          <dd className="text-slate-700 max-sm:-mt-2.5">{c.produces}</dd>
                        </dl>
                      </article>
                    ))}
                  </div>
                </li>
              ))}
              {/* The weeks after the chapters: no reading and no task, one piece of applied work each. */}
              {(t.apply ?? []).map((a) => (
                <li key={a.week} id={`week-${offset + a.week}`} className="grid scroll-mt-24 gap-x-10 gap-y-2 border-t border-slate-300 pb-10 pt-4 md:grid-cols-[120px_minmax(0,1fr)]">
                  <h3 className="font-mono text-[14px] font-medium text-slate-900 md:pt-1">Week {offset + a.week}</h3>
                  <article>
                    <h4 className="text-[20px] font-semibold leading-[1.25] tracking-[-0.015em] text-slate-900">{a.title}</h4>
                    <p className="mt-1 text-[13px] text-slate-600">No chapter this week: you apply the {t.chapters.length} before it</p>
                    <dl className="mt-4 grid max-w-[820px] gap-x-6 gap-y-3 text-[15px] leading-[1.6] sm:grid-cols-[104px_minmax(0,1fr)]">
                      <dt className="text-[13px] text-slate-500 sm:pt-0.5">You do</dt>
                      <dd className="text-slate-900 max-sm:-mt-2.5" style={{ textWrap: "pretty" }}>
                        <span className="mr-2 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[12px] font-medium text-slate-700">{a.code}</span>{a.what}
                      </dd>
                      <dt className="text-[13px] text-slate-500 sm:pt-0.5">How it is marked</dt>
                      <dd className="text-slate-700 max-sm:-mt-2.5" style={{ textWrap: "pretty" }}>{a.pass} The alerts are AI-written training data.</dd>
                    </dl>
                  </article>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="end" className="border-t border-slate-200 bg-white">
          <div className={`${WRAP} flex flex-wrap items-center justify-between gap-x-12 gap-y-6 py-12 md:py-16`}>
            <div>
              <h2 id="end" className={H3}>When you pass every task of {t.code}{t.apply?.length ? ", the capstone shift and the L1 triage exam" : ""}</h2>
              <p className={READ} style={{ textWrap: "pretty" }}>
                You get the {t.code} certificate, with a public link that shows your name, the tier and the dates. It is a training credential from
                SOC Mentor, not an accredited qualification. Your passed tasks also feed your CV section and badges.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <StartButton />
              <Link href={`/tracks/${other.slug}`} className={BTN_2}>See {other.code} {other.name}</Link>
            </div>
          </div>
        </section>
      </main>
    </PublicFrame>
  );
}
