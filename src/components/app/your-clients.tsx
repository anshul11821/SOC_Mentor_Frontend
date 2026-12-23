"use client";

import Link from "next/link";
import { OrgBadge } from "@/components/org-badge";
import { ClientCard } from "@/components/desk/queue-screen";
import { SectionHead } from "@/components/app/page-bits";
import { useAuth } from "@/lib/auth";
import { getYourClients, type YourClient } from "@/lib/soc";
import { useCachedQuery } from "@/lib/use-query";

/** "Enterprise" / "education": the words the screen uses; "client A" and "client B" are never shown (ORG_PLAN.md B5). */
export const KIND: Record<YourClient["slot"], string> = { A: "enterprise", B: "education" };

/**
 * "Your two clients": the two organisations this learner's graded queues are about, each with its full client card.
 * Nothing renders until the server sends the pair (an older server has none), so the dashboard is whole without it.
 */
export function YourClients() {
  const clients = useAuth().user?.clients;
  const drawn = useAuth().user?.drawn;
  // ponytail: a failed or missing /me/clients just leaves the cards out; the two names and sentences still show.
  const cards = useCachedQuery("your-clients", getYourClients).data?.clients;
  if (!clients?.length) return null;
  return (
    <section id="clients" aria-labelledby="your-clients" className="scroll-mt-4">
      <SectionHead id="your-clients" title="Your two clients" />
      <p className="mb-3 mt-0 max-w-[68ch] text-[13px] leading-[1.5] text-slate-600">
        {drawn ? "Assigned from your account number. Other learners have other clients. " : ""}
        The weekly tasks are separate teaching cases and do not follow these cards.
      </p>
      <div data-block className="grid gap-3 md:grid-cols-2">
        {clients.map((c) => {
          const card = cards?.find((x) => x.slot === c.slot)?.card;
          const n = c.queue.replace(/\D/g, "");
          return (
            <article key={c.slot} data-your-client={c.slot} className="flex min-w-0 flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4">
              <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#586688]">Your {KIND[c.slot]} client</p>
              <div className="flex items-start gap-3">
                <OrgBadge name={c.name} size={36} />
                <div className="min-w-0">
                  <h3 className="m-0 text-[16px] font-semibold leading-tight text-slate-900">{c.name}</h3>
                  <p className="m-0 mt-0.5 text-[13px] text-slate-600">{c.industry}</p>
                </div>
              </div>
              {card && <p className="m-0 text-[13px] leading-[1.5] text-slate-700">{card.about.split(/(?<=\.)\s/)[0]}</p>}
              <p className="m-0 text-[13px] leading-[1.5] text-slate-700">
                This is the client of your graded queue in week {c.week}.{" "}
                <Link href={`/app/desk#${c.queue}`} className="focus-ring rounded-sm font-medium text-sky-700 no-underline hover:underline">Open graded queue {n}</Link>
              </p>
              {/* The card's own title line truncates; here it has room to wrap, so no word is cut. */}
              {card && <div className="[&_.truncate]:whitespace-normal [&_.truncate]:overflow-visible"><ClientCard c={card} bare /></div>}
            </article>
          );
        })}
      </div>
    </section>
  );
}

/** The header's version: two badges that open the card, and at xl the names beside them. Nothing without the pair. */
export function YourClientsBar() {
  const clients = useAuth().user?.clients;
  if (!clients?.length) return null;
  return (
    <Link href="/app#clients" aria-label={`Your two clients: ${clients.map((c) => c.name).join(" and ")}`} title={clients.map((c) => c.name).join(" and ")}
      data-bar-orgs className="stage-press focus-ring ml-1 flex min-w-0 shrink-0 flex-col items-start gap-0.5 rounded-md border-[var(--frame-hair)] px-1.5 py-1 no-underline hover:bg-[var(--frame-hover)] md:flex-row md:items-center md:gap-1.5 md:border-l md:pl-3">
      <span className="flex min-w-0 items-center gap-1.5">
        {clients.map((c) => (
          <span key={c.slot} title={c.name} className="flex min-w-0 items-center gap-1.5 rounded-md border border-[var(--frame-hair)] bg-white py-0.5 pl-0.5 pr-0.5 text-[12px] font-medium leading-none text-[var(--frame-ink)] xl:pr-2">
            <OrgBadge name={c.name} size={20} />
            <span className="hidden max-w-[240px] truncate xl:inline">{c.name}</span>
          </span>
        ))}
      </span>
      {/* On a phone the two bare badges say nothing; the words say what they are. */}
      <span className="text-[12px] font-medium leading-none text-[var(--frame-dim)] md:hidden">Your clients</span>
    </Link>
  );
}
