"use client";

import { useState } from "react";
import { VERDICT_MEANS, type Verdict } from "@/lib/soc";
import { CONSOLE, FIELD, HAIR } from "./lab-demo";
import css from "./landing.module.css";

// One easy step a visitor can answer before signing up. The alert is invented for this page and is in no task, so its
// answer may be in the browser; nothing about it is stored or sent. Keep it that way: never copy a course step here.

const FACTS: [string, string][] = [
  ["Alert", "New administrator account created, Medium"],
  ["Server log", "10:02, n.haddad created the account backup-admin on FILE-07"],
  ["Change ticket", "CHG-0410, approved: n.haddad creates backup-admin on FILE-07, 10:00 to 10:30"],
];

const CHOICES: { v: Verdict; name: string; say: string }[] = [
  { v: "TP", name: "True positive", say: "Not this one. The account really was created, but the change ticket approves who did it, where and when. Nothing here is hostile or unapproved." },
  { v: "BTP", name: "Benign true positive", say: "Right. The log shows it happened, and the ticket approves that person, that server and that time. You would close it and quote the ticket." },
  { v: "FP", name: "False positive", say: "Not this one. The server log shows the account was created, so what the alert claims did happen." },
];

export function TryStep({ wrap }: { wrap: string }) {
  const [picked, setPicked] = useState<Verdict | null>(null);
  const chosen = CHOICES.find((c) => c.v === picked);
  return (
    <section id="try" aria-labelledby="try-title" className="scroll-mt-16 bg-[#0b1222] py-14 text-[#d6deeb] md:py-20">
      <div className={`${wrap} grid gap-x-16 gap-y-8 lg:grid-cols-2`}>
        <div>
          <h2 id="try-title" className={`${css.display} text-[30px] font-semibold leading-[1.1] tracking-[-0.02em] text-white md:text-[38px]`}>Try one now</h2>
          <p className="mt-3 max-w-[52ch] text-[16px] leading-[1.6] text-[#a9b4c8]">
            An alert is a message that a security rule raises. Your job is to say what it is. This one is made up for this page and is not in the course. Nothing you click is stored.
          </p>
          <dl className={`${CONSOLE} mt-6 border ${HAIR} px-4 py-2 sm:px-5`}>
            {FACTS.map(([k, v]) => (
              <div key={k} className={`border-b ${HAIR} py-2.5 last:border-b-0`}>
                <dt className={FIELD}>{k}</dt>
                <dd className="mt-0.5 [overflow-wrap:anywhere]">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-[13px] leading-[1.6] text-[#8b98b0]">A change ticket is the written approval for planned work.</p>
        </div>

        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className="text-[17px] font-medium text-white">What is this alert?</legend>
          <div className="mt-3 grid gap-2">
            {CHOICES.map((c) => (
              <button key={c.v} type="button" aria-pressed={picked === c.v} onClick={() => setPicked(c.v)}
                className={`focus-ring min-h-11 rounded-md border px-3.5 py-2.5 text-left transition-colors duration-150 ${picked !== c.v ? "border-[#2a3a5c] hover:border-[#6c8fea]" : c.v === "BTP" ? "border-emerald-400 bg-emerald-400/10" : "border-amber-300 bg-amber-300/10"}`}>
                <span className="block text-[15px] font-medium text-white">{c.name}</span>
                <span className="block text-[13px] leading-[1.5] text-[#a9b4c8]">{VERDICT_MEANS[c.v]}</span>
              </button>
            ))}
          </div>
          <p role="status" className="mt-3 min-h-[3.2em] text-[15px] leading-[1.6] text-white">{chosen?.say}</p>
          <p className={`mt-3 border-t ${HAIR} pt-3 text-[13px] leading-[1.6] text-[#8b98b0]`}>
            Two more terms from the step above. To escalate to L2 is to pass an alert to a second-line analyst. ATT&amp;CK codes are MITRE&apos;s
            numbers for attacker methods: T1078, for example, is signing in with a real account.
          </p>
        </fieldset>
      </div>
    </section>
  );
}
