"use client";

import type { ReactNode } from "react";
import { LIST, MachineTag, Status } from "@/components/app/page-bits";
import { BandFact, Block, Leaf, PageBand } from "@/components/app/page-band";
import { SideToc } from "@/components/app/side-toc";
import { OrgBadge } from "@/components/org-badge";
import { Icon } from "@/components/ui/icon";
import { btnPrimary, btnSecondary, linkCls } from "@/components/ui/forms";
import { useAuth } from "@/lib/auth";
import answers from "./answers.json";
import { Copy } from "./copy";

/**
 * The home lab: install Wazuh on the learner's own computer, load the two practice alert sets and search them.
 * Optional, not marked, and nothing on this page talks to the server. docs/range/LAB.md is the maintainer's note.
 *
 * A learner sees only their own two organisations. The alerts, the searches and the answers are those of their pair,
 * read from GET /me (useAuth().user.clients). A learner with no known pair gets the first one.
 *
 * Every count, name and DQL line comes from answers.json, which tools/range/lab_answers.py works out for each pair from
 * its alert file in public/lab. Do not type a number, a query or a client into this file: change the script and run it
 * again. No command here has been run by us (no Docker on the build machine), and every block says so.
 */
interface Row { time: string; rule: string; level: number; agent: string; text: string }
interface Answer<F = object> { dql: string; count: number; rows: Row[]; facts: F }
interface Searches {
  client: Answer<{ all: number; other: number; days: string[]; otherDays: string[]; clients: number }>;
  window: Answer<{ agent: string; from: string; to: string; day: string }>;
  level: Answer<{ levels: string[] }>;
  quiet: Answer<{ client: number; level3: number }>;
  failed: Answer<{ group: string; failed: number; second: number; missed: { rule: string; group: string }[] }>;
  account: Answer<{ kind: string; field: string; value: string; seconds: number }>;
  service: Answer<{ name: string; fields: number; a: number; b: number }>;
  address: Answer<{ address: string; seen: string; fields: number }>;
  noisy: Answer<{ rules: number; once: number; repeats: string[]; agent: string; agentCount: number; hosts: number; products: number }>;
  attack: Answer<{ id: string; name: string; anyTechnique: number }>;
}
/** One pair of clients, enterprise first. The key is also the folder of its files: public/lab/<key>/. */
interface Lab { names: string[]; searches: Searches }
const LABS: Record<string, Lab> = answers;
const FIRST = Object.keys(LABS)[0];

/** The release these steps are for. The alerts are in the shape Wazuh 4.14 writes; Wazuh 5 installs differently. */
const WAZUH = "4.14.12";
const INDEX = "wazuh-alerts-4.x-soc101-lab";
const DOCS = "https://documentation.wazuh.com/4.14";
const list = new Intl.ListFormat("en-GB");
const WORDS = ["no", "one", "two", "three", "four"];

const PROSE = "max-w-[72ch] text-[15px] leading-[1.65] text-slate-700";
const TILE = "grid shrink-0 place-items-center rounded-md border border-[#cdd9f6] bg-[#e9effd] font-mono font-semibold tabular-nums text-sky-800";
/** The mono face joins >= into one sign. A reader must see the characters they have to type. */
const PLAIN = "[font-variant-ligatures:none]";
const C = ({ children }: { children: ReactNode }) => <code className={`whitespace-nowrap rounded bg-slate-900/[0.06] px-1 font-mono text-[0.9em] text-slate-900 ${PLAIN}`}>{children}</code>;
const Ext = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer" className={linkCls}>{children}</a>;

/** A command or a search to type. It always carries where it was written from and that we have not run it. */
function Cmd({ where, from = "the Wazuh documentation", children }: { where: string; from?: string; children: string }) {
  return (
    <figure data-block className="overflow-hidden rounded-lg border border-slate-300 bg-white">
      <figcaption className="flex items-center justify-between gap-x-4 border-b border-slate-200 bg-slate-50 py-1.5 pl-3.5 pr-1.5">
        <span className="min-w-0">
          <span className="block text-[13px] font-medium text-slate-900">{where}</span>
          <Status tone="amber" className="!items-start !whitespace-normal !text-[13px] !font-normal [&>span]:mt-[7px]">Written from {from}, not yet run by us end to end</Status>
        </span>
        <Copy text={children} what={/DQL/.test(where) ? "this search" : "this command"} />
      </figcaption>
      {/* A long line wraps with its later rows indented, so the whole command is on screen and a new line still means a new command. */}
      <pre className={`m-0 px-3.5 py-3 font-mono text-[14px] leading-[1.6] text-slate-900 ${PLAIN}`}>
        <code>{children.split("\n").map((line, i) => <span key={i} className="block whitespace-pre-wrap pl-[2ch] -indent-[2ch] [overflow-wrap:anywhere]">{line}</span>)}</code>
      </pre>
    </figure>
  );
}

/** One step of a part: its number on the rail, what to do on the left and, in `side`, what to type or read on the right. */
function Step({ n, title, side, children }: { n: string; title: string; side?: ReactNode; children: ReactNode }) {
  return (
    <li className="relative grid grid-cols-[44px_minmax(0,1fr)] gap-x-4 gap-y-3 pb-8 last:pb-0 sm:before:absolute sm:before:bottom-0 sm:before:left-[21.5px] sm:before:top-9 sm:before:w-px sm:before:bg-[#cdd9f6] sm:last:before:hidden @[900px]:grid-cols-[44px_minmax(0,5fr)_minmax(0,7fr)] @[900px]:grid-rows-[auto_1fr] @[900px]:gap-x-6">
      <span aria-hidden className={`${TILE} relative h-7 text-[14px]`}>{n}</span>
      <h3 className="self-center text-[16px] font-semibold leading-snug text-slate-900"><span className="sr-only">{n === "or" ? "Or: " : `Step ${n}: `}</span>{title}</h3>
      <div className="min-w-0 space-y-3 max-sm:col-span-2 sm:col-start-2">{children}</div>
      {side && <div className="min-w-0 space-y-3 max-sm:col-span-2 sm:col-start-2 @[900px]:col-start-3 @[900px]:row-span-2 @[900px]:row-start-1">{side}</div>}
    </li>
  );
}

/** A ruled grid. Real borders, pulled over each other: a 1px gap falls under a pixel at the desktop zoom and vanishes. */
const RULED = "grid overflow-hidden rounded-xl border border-slate-200 bg-white [&>*]:-ml-px [&>*]:-mt-px [&>*]:border-l [&>*]:border-t [&>*]:border-slate-200";
const PANEL = "rounded-xl border border-slate-200 bg-white";
const Steps = ({ children }: { children: ReactNode }) => <ol className={`${PANEL} px-4 py-5 sm:px-6 sm:py-6`}>{children}</ol>;

/** A part of the path (`n`) or a section beside it. */
function Sec({ id, n, title, lead, aside, children }: { id: string; n?: number; title: string; lead?: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="@container scroll-mt-6">
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id={`${id}-h`} className="flex items-center gap-3 text-[20px] leading-snug font-semibold tracking-[-0.015em] text-slate-900">{n && <><span className="sr-only">Part {n}: </span><span aria-hidden className={`${TILE} h-9 w-9 text-[18px]`}>{n}</span></>}<span className="min-w-0">{title}</span></h2>
        {aside && <div className="text-[14px] sm:ml-auto text-slate-600">{aside}</div>}
      </div>
      {lead && <p className="-mt-1.5 mb-4 max-w-[118ch] text-[15px] leading-[1.65] text-slate-700 [text-wrap:pretty]">{lead}</p>}
      <div className="space-y-4">{children}</div>
    </section>
  );
}

/** Two or three facts side by side: a bold head, then its words. */
function Cells({ items, cols }: { items: [ReactNode, ReactNode][]; cols: string }) {
  return (
    <ul data-block className={`${RULED} ${cols}`}>
      {items.map(([head, text], i) => (
        <li key={i} className="px-4 py-4 sm:px-5">
          <div className="text-[15px] font-semibold text-slate-900">{head}</div>
          <div className="mt-1 text-[14px] leading-[1.6] text-slate-700">{text}</div>
        </li>
      ))}
    </ul>
  );
}

/** The alert file drawn: a square for every alert, `on` of them filled. The number is always in words beside it. */
const Squares = ({ on, of }: { on: number; of: number }) => (
  <span aria-hidden className="flex flex-wrap gap-[3px]">
    {Array.from({ length: of }, (_, i) => <span key={i} className={`h-3 w-3 rounded-[2px] ${i < on ? "bg-[var(--accent)]" : "bg-slate-200"}`} />)}
  </span>
);

function Rows({ rows }: { rows: Row[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="w-full min-w-[560px] border-collapse text-left text-[14px] text-slate-700">
        <thead>
          <tr className="text-[13px] text-slate-600">
            {["Time (UTC)", "Rule id", "Level", "Agent", "Rule description"].map((h, i) => <th key={h} scope="col" className={`px-3 py-2 font-normal ${i === 2 ? "text-right" : ""}`}>{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-slate-100 align-top">
              <td className="whitespace-nowrap px-3 py-2 font-mono tabular-nums">{r.time}</td>
              <td className="px-3 py-2 font-mono tabular-nums">{r.rule}</td>
              <td className="px-3 py-2 text-right font-mono tabular-nums">{r.level}</td>
              <td className="whitespace-nowrap px-3 py-2 font-mono">{r.agent}</td>
              <td className="px-3 py-2">{r.text}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface Exercise { id: keyof Searches; title: string; ask: string; why: string; how?: ReactNode; expect: string; answer: string }

/** The searches shown in the open, to teach the syntax. The rest are behind "Show answer" so the learner writes them first. */
const SHOWN = new Set<string>(["client", "window"]);

/** The ten searches for one pair of clients. The words are written here; every figure and name in them is read from answers.json. */
function exercises({ names: [a, b], searches: s }: Lab): Exercise[] {
  const { client, window, level, quiet, failed, account, service, address, noisy, attack } = s;
  const all = client.facts.all, repeated = failed.facts.group === "authentication_failures", [first, then] = account.rows;
  const { kind, field, value } = account.facts, product = kind === "product";
  return [
    {
      id: "client", title: "One client's alerts",
      ask: `You cover ${client.facts.clients} clients on one console. Show only the alerts of ${a}.`,
      why: "On a shared console the client is the first filter. Everything after it is read inside that filter.",
      how: <>The client is a label each agent carries: <C>agent.labels.tenant</C>.</>,
      expect: "Alerts of one client only, all from the same day in UTC.",
      answer: `${client.count} of the ${all} alerts, all dated ${list.format(client.facts.days)} in UTC. The other ${client.facts.other} belong to ${b} and are dated ${list.format(client.facts.otherDays)} in UTC. The time column shows your local time, so near midnight a date there can differ by a day.`,
    },
    {
      id: "window", title: "One agent in a time window",
      ask: `What did the agent ${window.facts.agent} report between ${window.facts.from} and ${window.facts.to} UTC on ${window.facts.day}?`,
      why: "An alert rarely stands alone. Reading what the same agent saw in the hours around it is the usual second step.",
      how: <>A time typed with <C>Z</C> at the end is UTC whatever your computer&apos;s time zone. The time picker and the time column show your local time instead.</>,
      expect: "A short list from one agent, in time order. Look at the rule groups: the first one names the product, and this agent collects from more than one.",
      answer: `${window.count} alerts.`,
    },
    {
      id: "level", title: "Everything at level 10 or above",
      ask: "Which alerts in the whole file have a rule level of 10 or more?",
      why: "The level is the severity the rule's author gave it. Starting from the top of that scale is a common way into a queue. It is the rule's opinion, not a verdict.",
      expect: "Alerts from both clients. Add rule.level as a column and sort on it to bring the highest to the top.",
      answer: `${level.count} alerts: ${list.format(level.facts.levels)}.`,
    },
    {
      id: "quiet", title: "Take the lowest level out of view",
      ask: `Show the alerts of ${b} without the level 3 ones.`,
      why: "The word not takes alerts you have already read out of view while you work through the rest. Hiding is not closing: they are still in the index.",
      expect: "Fewer rows than the client has in all, and none at level 3.",
      answer: `${quiet.count} alerts. The client has ${quiet.facts.client} in all and ${quiet.facts.level3} of them are level 3.`,
    },
    {
      id: "failed", title: `Log-ins filed as failed${repeated ? "" : " or successful"}`,
      ask: `Find every alert that a rule filed as a failed log-in${repeated ? "" : " or as a successful one"}, at either client.`,
      why: `Rules sort their alerts into groups. Searching a group finds log-ins across products, whatever each product calls them, but only those its rules put in that group.${repeated ? "" : " A failure and a success side by side say more than either alone."}`,
      how: <>Two group names are in use here: <C>authentication_failed</C> and <C>{failed.facts.group}</C>. Read the rule descriptions to see how they differ.</>,
      expect: `${repeated ? "Failed log-ins" : "Log-ins"} from several products and both clients.`,
      answer: `${failed.count} alerts: ${failed.facts.failed} in authentication_failed and ${failed.facts.second} in ${failed.facts.group}.${failed.facts.missed.map((m) => ` Rule ${m.rule} reports a sign-in too, but it is filed under ${m.group}, so this search misses it.`).join("")}`,
    },
    {
      id: "account", title: `One ${product ? "product" : "account"}: the failure and what followed`,
      ask: product ? `A log-in at Okta Auth0 failed at ${b}. What did Okta Auth0 report next?`
        : `The account ${value} had a failed ${kind === "moodle" ? "Moodle log-in" : "Windows log-on"}. What happened next on that account?`,
      why: "A failed log-in says little alone. The question is always what came after it: nothing, more failures, or a success.",
      how: product ? <>Alerts collected over a product&apos;s API name their source in <C>{field}</C>. Here the value is <C>{value}</C>.</>
        : <>{kind === "moodle" ? "Moodle" : "Windows"} alerts keep the account in <C>{field}</C>. Other products use other field names, which is the next search.</>,
      expect: product ? "Two alerts close together. Read the account name in each letter by letter, and the time between them."
        : `Two alerts from the same ${kind === "moodle" ? "product" : "computer"}, close together. Read each rule description and the time between them.`,
      answer: `${account.count} alerts on ${first.agent}: rule ${first.rule}, then rule ${then.rule}, ${account.facts.seconds} seconds later.${product ? " The two account names are not the same, so a search on either name finds only one of the two alerts." : ""} What that pattern means is the triage decision. The search only puts the two side by side.`,
    },
    {
      id: "service", title: `One account name, ${WORDS[service.facts.fields]} field names`,
      ask: `Find every alert that names the account ${service.facts.name}.`,
      why: "Each product names its fields its own way. A search on one field name finds one product's alerts and misses the rest, so open an alert from each source and read where it keeps the account.",
      expect: "Alerts from more than one product. Check the client label of each before you connect them.",
      answer: service.facts.b ? `${service.count} alerts: ${service.facts.a} at ${a} and ${service.facts.b} at ${b}. The two clients each have an account with this name, so these are two separate stories.`
        : `${service.count} alerts, all at ${a}. A search on one of the ${WORDS[service.facts.fields]} field names alone misses part of them.`,
    },
    {
      id: "address", title: "Everything from one outside address",
      ask: `The address ${address.facts.address} is in ${address.facts.seen}. Where else does it appear?`,
      why: "Following one address across every source is how separate alerts turn out to belong together, or turn out not to.",
      how: <>{WORDS[address.facts.fields].replace(/^./, (c) => c.toUpperCase())} sources keep it under {WORDS[address.facts.fields]} field names. Also try the address alone in double quotes, with no field name, and compare the count. We have not run that, so no figure is given for it.</>,
      expect: "Alerts from more than one product. Put them in time order.",
      answer: `${address.count} alerts, one for each of the ${address.facts.fields} field names.`,
    },
    {
      id: "noisy", title: "The rules that repeat",
      ask: "Which rules fired more than once, and how many alerts do they account for?",
      why: "Counting by rule shows what fills a queue. A rule that fires all day is a tuning question, not a pile of separate investigations.",
      how: <>DQL filters; it does not count. Selecting <C>rule.id</C> in Discover&apos;s field list shows only the five most common values, which is too few here. For the full count go to Explore, then Visualize, and create a data table on <C>wazuh-alerts-*</C>: split rows, Terms, field <C>rule.id</C>, size 50. Keep the time range and the pinned filter. Then list in Discover the alerts of the rules that fired more than once. We have not run these steps.</>,
      expect: "The table has one row for each rule id with its count, the highest first. The search then lists only the alerts of the repeating rules.",
      answer: `${noisy.facts.rules} different rules produced the ${all} alerts: ${list.format([...noisy.facts.repeats, `${noisy.facts.once} fired once`])}. The rules that repeat account for ${noisy.count} alerts. Counted by agent.name instead, ${noisy.facts.agent} leads with ${noisy.facts.agentCount}, but it ${noisy.facts.hosts ? `forwards logs for other hosts: predecoder.hostname names ${noisy.facts.hosts} of them` : `collects from other products: data.integration names ${noisy.facts.products} of them`}.`,
    },
    {
      id: "attack", title: "Alerts tagged with an ATT&CK technique",
      ask: `Which alerts carry the technique ${attack.facts.id}, ${attack.facts.name}?`,
      why: "Some rules carry a MITRE ATT&CK technique id. Searching by technique groups alerts across products by what the rule says is being attempted. The tag comes from the rule, not from an investigation.",
      how: <>{attack.facts.id.includes(".") && "An id with a dot is a sub-technique, one form of the technique before the dot. "}To list every alert that carries any technique, search <C>rule.mitre.id: *</C>.</>,
      expect: "A few alerts from more than one host. Most alerts in the file carry no technique.",
      answer: `${attack.count} alerts carry ${attack.facts.id}. ${attack.facts.anyTechnique} of the ${all} alerts carry any technique.`,
    },
  ];
}

/** The path, in the order it is walked: the six numbered parts of the page and what each one asks for. */
const PATH = [
  { id: "need", title: "What you need", sub: "8 GB memory, 50 GB disk" },
  { id: "install", title: "Install Wazuh", sub: "5 steps, with Docker" },
  { id: "load", title: "Load the alerts", sub: "One file, one command" },
  { id: "check", title: "Check it worked", sub: "Count them, then find them" },
  { id: "searches", title: "Ten searches", sub: "2 shown, 8 for you to write" },
  { id: "remove", title: "Remove everything", sub: "One command, then tidy up" },
];
const TOC = [
  { id: "what", title: "What this lab is" },
  ...PATH.map(({ id, title }, i) => ({ id, title: `${i + 1}. ${title}` })),
  { id: "after", title: "What you can say afterwards" },
  { id: "sources", title: "Sources" },
];

const SOURCES: [string, string, string][] = [
  ["Wazuh 4.14 documentation: Wazuh Docker deployment", `${DOCS}/deployment-options/docker/wazuh-container.html`, "What the computer needs, every install command, the address and the default sign-in."],
  ["Wazuh 4.14 documentation: Uninstalling the Wazuh Docker deployment", `${DOCS}/deployment-options/docker/uninstalling-wazuh-docker.html`, "The two removal commands."],
  ["Wazuh 4.14 documentation: Wazuh Docker utilities", `${DOCS}/deployment-options/docker/container-usage.html`, "Listing the containers."],
  ["Wazuh 4.14 documentation: Wazuh indexer indices", `${DOCS}/user-manual/wazuh-indexer/wazuh-indexer-indices.html`, "The wazuh-alerts-* index pattern and the wazuh-alerts-4.x-* template."],
  ["Wazuh 4.14 documentation: Getting started (Wazuh indexer API)", `${DOCS}/user-manual/indexer-api/getting-started.html`, "Calling the indexer on port 9200 with curl, and Dev Tools in the dashboard."],
  ["Wazuh 4.14 documentation: Event logging", `${DOCS}/user-manual/manager/event-logging.html`, "Where Discover is in the menu, and timestamp as the time field."],
  ["OpenSearch documentation: Bulk API", "https://docs.opensearch.org/latest/api-reference/document-apis/bulk/", "The load command, its file format and its reply. The Wazuh indexer is built on OpenSearch."],
  ["OpenSearch documentation: Count API", "https://docs.opensearch.org/latest/api-reference/search-apis/count/", "The count check."],
  ["OpenSearch documentation: Delete Index API", "https://docs.opensearch.org/latest/api-reference/index-apis/delete-index/", "Removing the lab's index alone."],
  ["OpenSearch documentation: Dashboards Query Language (DQL)", "https://docs.opensearch.org/latest/dashboards/dql/", "The syntax of all ten searches."],
];

/** The band's object: Wazuh's three containers as a small rack, and in front of it the first search of the page with what it finds. */
function Rack({ client }: { client: Searches["client"] }) {
  const all = client.facts.all;
  return (
    <>
      {["manager", "indexer", "dashboard"].map((name, i) => (
        <Block key={name} x={168} y={i * 56} z={-30} w={166} h={50} d={104} tone={i === 1 ? "light" : "cobalt"} i={i * 2}>
          <span className="w-full px-3 text-right font-mono text-[14px] font-semibold">{name}</span>
        </Block>
      ))}
      <Leaf x={-14} z={96} w={204} h={146} tone="blank" i={7}>
        <span className="flex h-full flex-col rounded-[6px] border border-[#6f8ce0] bg-[var(--stage-well)] font-mono text-white">
          <span className="border-b border-[#40589f] px-3 py-1.5 text-[11px] leading-none text-[#bcc8e6]">Discover search bar</span>
          <span className="px-3 pt-2 text-[12px] leading-[1.35] [overflow-wrap:anywhere]">{client.dql}</span>
          <span className="mt-auto flex items-end justify-between px-3 pb-3">
            <span className="grid grid-cols-[repeat(10,8px)] gap-[2px]">{Array.from({ length: all }, (_, i) => <span key={i} className={`h-2 rounded-[1px] ${i < client.count ? "bg-[#9db6f3]" : "bg-[#33498c]"}`} />)}</span>
            <span className="text-[13px] font-semibold leading-none">{client.count}/{all}</span>
          </span>
        </span>
      </Leaf>
    </>
  );
}

const B = ({ children }: { children: ReactNode }) => <strong className="font-semibold text-slate-900">{children}</strong>;

export default function LabPage() {
  const key = useAuth().user?.clients?.map((c) => c.tenant).join("/") ?? "";
  const known = key in LABS, pair = known ? key : FIRST, lab = LABS[pair], A = lab.searches;
  const all = A.client.facts.all, items = exercises(lab);
  const sets = [{ n: A.client.count, days: A.client.facts.days }, { n: A.client.facts.other, days: A.client.facts.otherDays }];
  return (
    <div className="page-shell !pb-36">
      <PageBand title="Home lab: search the practice alerts in a real SIEM"
        object={<Rack client={A.client} />}
        action={<a href="#need" className="btn-stage">See what you need</a>}
        facts={<>
          <BandFact label="alerts in the file" value={all} />
          <BandFact label="client organisations" value={String(A.client.facts.clients)} />
          <BandFact label="searches" value={items.length} />
          <BandFact label="Wazuh version" value="4.14" />
        </>}>
        Optional and not marked. You install Wazuh on your own computer, load the practice alerts into it and answer ten
        questions by writing the searches yourself.
      </PageBand>

      <section aria-labelledby="not-run" data-block className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-4 sm:px-6">
        <h2 id="not-run" className="flex items-start gap-2 text-[16px] font-semibold text-amber-900"><Icon name="alertTriangle" size={17} className="mt-[3px] shrink-0" /><span>Not yet run by us. <span className="font-normal">Nobody at SOC Mentor has run this lab from start to finish.</span></span></h2>
        <div className="mt-2 grid gap-x-10 gap-y-2.5 text-[14px] leading-[1.6] text-slate-800 md:grid-cols-3">
          <p>Every command below was written from the Wazuh and OpenSearch documentation listed under <a href="#sources" className={linkCls}>Sources</a>, and each one is marked. This guide was written by AI. No SOC practitioner has reviewed it.</p>
          <p>The count behind each &ldquo;Show answer&rdquo; is different: a script worked it out from the alert file, so it is exact for the file, whatever your Wazuh shows.</p>
          <p>If a step fails on your computer, the fault is most likely in this guide. Use Report a problem, behind the button at the bottom right, to tell us which step.</p>
        </div>
      </section>

      <nav aria-label="The lab in order" data-block className={`mt-4 @container ${PANEL} px-4 py-4 sm:px-6`}>
        <ol className="grid @[900px]:grid-cols-6">
          {PATH.map((p, i) => (
            <li key={p.id} className="relative before:absolute before:bg-[#cdd9f6] last:before:hidden before:left-[17px] before:top-9 before:h-full before:w-px @[900px]:before:left-9 @[900px]:before:top-[17.5px] @[900px]:before:h-px @[900px]:before:w-full">
              <a href={`#${p.id}`} className="group/stop focus-ring relative flex min-h-11 gap-3 rounded-md pb-3 no-underline @[900px]:block @[900px]:pb-0 @[900px]:pr-4">
                <span aria-hidden className={`${TILE} relative h-9 w-9 text-[17px] transition-colors duration-150 group-hover/stop:border-sky-700 group-hover/stop:bg-sky-700 group-hover/stop:text-white`}>{i + 1}</span>
                <span className="block min-w-0 @[900px]:mt-2.5">
                  <span className="block text-[15px] font-semibold leading-snug text-slate-900 group-hover/stop:text-sky-800">{p.title}</span>
                  <span className="block text-[13px] leading-snug text-slate-600 @[900px]:mt-0.5">{p.sub}</span>
                </span>
              </a>
            </li>
          ))}
        </ol>
      </nav>

      {/* No items-start: the contents list must be as tall as the column for its sticky block to follow the reader. */}
      <div className="mt-9 flex justify-between gap-12">
        <div className="min-w-0 flex-1 space-y-12">
          <Sec id="what" title="What this lab is, and what it is not">
            <div data-block className={`${PANEL} overflow-hidden`}>
              <div className="grid @[800px]:grid-cols-2 @[800px]:divide-x @[800px]:divide-slate-200">
                {([
                  ["It is", "check", [
                    ["Optional.", "No task, queue, exam or certificate needs it."],
                    ["Not marked.", "It counts for nothing. Nothing you do in it is sent to SOC Mentor, so it is not on your record."],
                    ["On your own computer.", "SOC Mentor does not host a SIEM. You install one, use it and remove it."],
                    ["Time in a real tool.", "On the desk the evidence is laid out for you. Here you write each search, get too much or nothing, and fix it."],
                  ]],
                  ["It is not", "x", [
                    ["A live SOC.", "The alerts are AI-written training data with made-up hosts, users and addresses. They do not change and no new ones arrive."],
                    ["A test of Wazuh\u2019s detection.", "The file is loaded straight into the store, past the part of Wazuh that reads logs and applies rules. Part 3 says what that leaves out."],
                    ["A copy of the answers.", "The file holds the alerts only. No verdict, priority or cause is in it, and the ten searches do not give any."],
                    ["Work experience.", <>It is home lab practice. <a href="#after" className={linkCls}>What you can say afterwards</a> gives wording you can use for it.</>],
                  ]],
                ] as const).map(([head, icon, rows]) => (
                  <div key={head} className="px-4 py-5 sm:px-6 [&+&]:border-t [&+&]:border-slate-200 @[800px]:[&+&]:border-t-0">
                    <h3 className="text-[16px] font-semibold text-slate-900">{head}</h3>
                    <ul className="mt-3 space-y-3">
                      {rows.map(([k, v]) => <li key={k} className="flex gap-3 text-[15px] leading-[1.6] text-slate-700"><Icon name={icon} size={16} strokeWidth={2.2} className="mt-1 shrink-0 text-slate-500" /><span className="min-w-0"><B>{k}</B> {v}</span></li>)}
                    </ul>
                  </div>
                ))}
              </div>
              <div className="border-t border-slate-200 bg-slate-50 px-4 py-4 sm:px-6">
                <h3 className="text-[15px] font-semibold text-slate-900">{known ? "Your two clients, one practice alert set each." : "Two practice alert sets."} <span className="font-normal text-slate-600">{known ? "A second attempt at one of your practice queues may use the same alerts." : "They may not be the alerts in your own queues."} No exam or capstone alert is in the file.</span></h3>
                <ul className="mt-3 grid gap-x-10 gap-y-4 @[800px]:grid-cols-2">
                  {sets.map(({ n, days }, i) => { const name = lab.names[i]; return (
                    <li key={name} className="flex items-center gap-3.5">
                      <OrgBadge name={name} size={36} />
                      <span className="min-w-0 space-y-1.5"><span className="block text-[14px] leading-snug text-slate-700"><B>{name}</B>, {n} alerts dated {days.join(", ")} 2027 in UTC</span><Squares on={n} of={n} /></span>
                    </li>
                  ); })}
                </ul>
              </div>
            </div>
          </Sec>

          <Sec id="need" n={1} title="What you need" lead="The Wazuh documentation asks this of the computer for a single-node install with Docker. We have not measured any of it.">
            <dl data-block className={`${RULED} @[640px]:grid-cols-6`}>
              {([
                ["Memory", "8 GB", "At least, for the Docker host"],
                ["Processor", "4 cores", "At least, AMD64 or ARM64"],
                ["Disk", "50 GB", "At least, free for images and data"],
                ["System", "", "Windows or Linux. The 4.14 page does not list macOS"],
                ["Software", "", "Docker Desktop on Windows (it needs WSL 2 and includes Docker Compose), or Docker Engine with Docker Compose on Linux. Git"],
              ] as const).map(([k, big, v]) => (
                <div key={k} className={`px-4 py-4 sm:px-5 ${k === "Software" ? "@[640px]:col-span-4" : "@[640px]:col-span-2"}`}>
                  <dt className="text-[14px] text-slate-600">{k}</dt>
                  <dd className="m-0 text-[15px] leading-[1.55] text-slate-900">{big && <span className="mb-1 mt-1.5 block font-mono text-[28px] font-semibold leading-none tracking-[-0.03em]">{big}</span>}{v}</dd>
                </div>
              ))}
            </dl>
            <Cells cols="@[800px]:grid-cols-3" items={[
              ["Memory on Windows", <>On Windows the Docker host is the WSL 2 machine Docker Desktop runs in, which is given only part of the computer&apos;s memory. A computer with exactly 8 GB may not be enough. This is our reading of the requirement, not a measurement.</>],
              ["A browser and curl", <>You also need a browser and <C>curl</C>. Windows 10 and 11 include it as <C>curl.exe</C>.</>],
              [<Status key="s" tone="amber" className="!text-[15px] !font-semibold">Public passwords, open ports</Status>, <>The install uses default passwords that are printed in public documentation, and opens ports 443, 9200, 55000, 1514, 1515 and 514 on your computer. Do it on a home network you trust, not on public Wi-Fi, and remove it when you finish.</>],
            ]} />
          </Sec>

          <Sec id="install" n={2} title={`Install Wazuh ${WAZUH} as a single node`} aside={<Ext href={`${DOCS}/deployment-options/docker/wazuh-container.html`}>Wazuh&apos;s own page (opens in a new tab)</Ext>}
            lead={<>The alerts are in the shape Wazuh 4.14 writes, and these steps are for release {WAZUH}, the one the 4.14 documentation names. Wazuh&apos;s &ldquo;current&rdquo; documentation is now for version 5, which installs differently. Stay on the 4.14 pages. Wazuh says the same commands work on Windows and Linux.</>}>
            <Steps>
              <Step n="2.1" title="Start Docker and let the indexer map enough memory" side={<>
                <Cmd where="Linux terminal">sudo sysctl -w vm.max_map_count=262144</Cmd>
                <Cmd where="Windows PowerShell" from="the Wazuh documentation and our reading of it for Docker Desktop">{"wsl -d docker-desktop -u root sysctl -w vm.max_map_count=262144"}</Cmd>
              </>}>
                <p className={PROSE}>
                  Install Docker Desktop (or Docker Engine on Linux) and Git, and start Docker. Wazuh then asks for one
                  kernel setting on the Docker host, and says it is lost when the host restarts.
                </p>
                <p className={PROSE}>
                  For Windows the Wazuh page says only to run the <C>sysctl</C> command inside WSL 2. Reaching Docker
                  Desktop&apos;s own WSL 2 machine with <C>wsl -d docker-desktop</C> is our reading, not Wazuh&apos;s wording.
                </p>
              </Step>
              <Step n="2.2" title="Get Wazuh's Docker files" side={<Cmd where="PowerShell or terminal">{`git clone https://github.com/wazuh/wazuh-docker.git -b v${WAZUH}\ncd wazuh-docker/single-node`}</Cmd>}>
                <p className={PROSE}>The second line moves into the <C>single-node</C> folder. Run every later command from there.</p>
              </Step>
              <Step n="2.3" title="Make the certificates" side={<Cmd where="PowerShell or terminal">docker compose -f generate-indexer-certs.yml run --rm generator</Cmd>}>
                <p className={PROSE}>The three parts of Wazuh talk to each other over TLS. This makes self-signed certificates for them in <C>config/wazuh_indexer_ssl_certs</C>.</p>
              </Step>
              <Step n="2.4" title="Start Wazuh" side={<Cmd where="PowerShell or terminal">{"docker compose up -d\ndocker compose ps"}</Cmd>}>
                <p className={PROSE}>
                  The first start downloads three images: the manager, the indexer and the dashboard. The second command
                  lists the containers, and all three should be running. Wazuh says the indexer takes about a minute to
                  start, and that the dashboard answers &ldquo;not ready yet&rdquo; until then.
                </p>
              </Step>
              <Step n="2.5" title="Sign in to the dashboard" side={
                <dl data-block className="divide-y divide-slate-200 rounded-lg border border-slate-300 px-3.5 text-[14px]">
                  {[["Address", "https://localhost"], ["Default user", "admin"], ["Default password", "SecretPassword"]].map(([k, v]) => <div key={k} className="grid grid-cols-[130px_minmax(0,1fr)] items-baseline gap-3 py-2.5"><dt className="text-slate-600">{k}</dt><dd className={`m-0 font-mono text-slate-900 [overflow-wrap:anywhere] ${PLAIN}`}>{v}</dd></div>)}
                </dl>}>
                <p className={PROSE}>
                  Open the address in your browser. It warns that it cannot verify the certificate, because
                  you made it yourself in step 2.3. Accept the warning. Sign in once now, before you load the alerts: we
                  expect the dashboard to set up its index pattern at the first sign-in.
                </p>
              </Step>
            </Steps>
          </Sec>

          <Sec id="load" n={3} title="Load the alert file">
            <Steps>
              <Step n="3.1" title="Download the load file" side={
                <div data-block className="flex flex-wrap items-center gap-3">
                  <a href={`/lab/${pair}/soc101-lab-bulk.ndjson`} download className={`${btnPrimary} max-sm:w-full`}><Icon name="download" size={15} />Download the load file</a>
                  <a href={`/lab/${pair}/soc101-lab-alerts.ndjson`} download className={`${btnSecondary} max-sm:w-full`}><Icon name="download" size={15} />The alerts alone, to read</a>
                </div>}>
                <p className={PROSE}>
                  Both hold the same {all} alerts. The load file has one extra line before each alert that tells the
                  indexer which index to put it in, <C>{INDEX}</C>. Save it in the <C>single-node</C> folder.
                </p>
              </Step>
              <Step n="3.2" title="Load it into the indexer" side={<Cmd where="PowerShell. On Linux: curl, not curl.exe" from="the Wazuh and OpenSearch documentation">{`curl.exe -k -u admin:SecretPassword -H "Content-Type: application/x-ndjson" -X POST "https://localhost:9200/_bulk?refresh=true&filter_path=errors,items.*.error" --data-binary "@soc101-lab-bulk.ndjson"`}</Cmd>}>
                <p className={PROSE}>
                  The reply should be <C>{'{"errors":false}'}</C>. If it says <C>true</C>, the reply lists each alert the
                  indexer refused and why. <C>-k</C> accepts your self-signed certificate. Running the command twice does no
                  harm: each alert replaces itself.
                </p>
              </Step>
            </Steps>

            <div data-block className={`${PANEL} px-4 py-5 sm:px-6`}>
              <h3 className="text-[16px] font-semibold text-slate-900">Why it is loaded this way, and what that leaves out</h3>
              <ol className="mt-4 grid gap-2 @[760px]:grid-cols-4">
                {([["Agent", "sends a log", false], ["Manager", "decodes it and tests it against its rules", false], ["Indexer", "stores each alert", true], ["Dashboard", "searches it", true]] as const).map(([k, v, used], i) => (
                  <li key={k} className={`relative rounded-lg border px-4 py-3 ${used ? "border-[#9db6f3] bg-[#e9effd]" : "border-dashed border-slate-300 bg-slate-50"}`}>
                    <span className={`block text-[15px] font-semibold ${used ? "text-sky-900" : "text-slate-600"}`}>{k}</span>
                    <span className="block text-[14px] leading-snug text-slate-700">{v}</span>
                    <Status tone={used ? "steel" : "mute"} className="mt-1.5 !text-[13px]">{i === 2 ? "The lab starts here" : used ? "Used in the lab" : "Bypassed by the lab"}</Status>
                  </li>
                ))}
              </ol>
              <div className="mt-5 grid gap-x-10 gap-y-4 @[900px]:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
                <div className="space-y-3">
                  <p className={PROSE}>
                    In a working Wazuh an agent sends a log to the manager, the manager decodes it and tests it against its
                    rules, and each alert it raises is passed to the indexer, where the dashboard searches it. Wazuh documents
                    no way to import alerts that are already written, so this lab starts at the last step: it uses the
                    indexer&apos;s bulk API to store the {all} alerts directly. That is the most dependable route we could find
                    in the documentation, and it bypasses the manager.
                  </p>
                  <p className={PROSE}>What you do get is the real thing an analyst uses every day: a real index, real field types, and the dashboard&apos;s own search language.</p>
                </div>
                <ul className="space-y-3 text-[15px] leading-[1.6] text-slate-700 [&>li]:max-w-[80ch]">
                  <li><B>No rule fired.</B> Your manager never saw these logs. Nothing was decoded and no rule fired. Some rule ids, mostly from 100000 up, are written for this data. They may not exist in your Wazuh, so you may not be able to open them under Rules.</li>
                  <li><B>No agents.</B> The agents in the alerts do not exist in your Wazuh. The agent pages will not list them.</li>
                  <li><B>Search in Discover.</B> Wazuh&apos;s own alert views, such as Threat Hunting, show only alerts from your own manager. We read that in the dashboard&apos;s source code and have not seen it. The lab&apos;s alerts carry another manager&apos;s name, so search them in Discover, as below.</li>
                  <li><B>No country, no @timestamp.</B> The alerts skip the step that adds a country to an outside address and an <C>@timestamp</C> field. Discover uses the <C>timestamp</C> field, which they have.</li>
                </ul>
              </div>
            </div>
          </Sec>

          <Sec id="check" n={4} title="Check it worked">
            <Steps>
              <Step n="4.1" title="Count the alerts in the index" side={<Cmd where="PowerShell. On Linux: curl, not curl.exe" from="the Wazuh and OpenSearch documentation">{`curl.exe -k -u admin:SecretPassword "https://localhost:9200/${INDEX}/_count?pretty"`}</Cmd>}>
                <p className={PROSE}>The reply should include <C>{`"count" : ${all}`}</C>.</p>
              </Step>
              <Step n="4.2" title="Find them in Discover" side={<>
                <Cmd where="Discover search bar (DQL)" from="the DQL documentation">{'manager.name: "wazuh-range-01"'}</Cmd>
                <p className={PROSE}>
                  Then turn it into a filter that stays: choose Add filter, field <C>manager.name</C>, is, <C>wazuh-range-01</C>,
                  and pin it. With it in place, an alert your own Wazuh raises about itself can never be counted in a search below.
                </p>
              </>}>
                <ul className={`list-disc space-y-1.5 pl-5 ${PROSE}`}>
                  <li>In the dashboard, open the menu at the top left and go to Explore, then Discover.</li>
                  <li>Choose the index pattern <C>wazuh-alerts-*</C>.</li>
                  <li>Set the time picker to absolute dates from 10 January 2027 to 14 January 2027. The alerts are dated 11 and 12 January 2027 in UTC, and the picker works in your local time, so leave a day each side.</li>
                  <li>Type this search and run it. It should find {all} hits.</li>
                </ul>
              </Step>
              <Step n="4.3" title="If a field name is not recognised" side={
                <p data-block className="flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-lg border border-slate-300 px-3.5 py-3 text-[14px] text-slate-900">
                  {["Dashboard Management", "Index patterns", "wazuh-alerts-*", "Refresh the field list"].map((x, i) => <span key={x} className="inline-flex items-center gap-2">{i > 0 && <Icon name="chevronRight" size={14} className="text-slate-500" />}<span className={i === 2 ? "font-mono" : ""}>{x}</span></span>)}
                </p>}>
                <p className={PROSE}>
                  Some fields in these alerts are new to your dashboard. If one shows a warning or is missing from the
                  field list, refresh the list. We have not run this step.
                </p>
              </Step>
            </Steps>
          </Sec>

          <Sec id="searches" n={5} title="Ten searches"
            lead="Each is a question an L1 analyst asks of a queue. Type the search in Discover with the time range and the pinned filter from part 4. The first two searches are given in full. For the rest, write your own first and open the answer to compare. Before you do, expand an alert or two and read its fields: knowing where a source keeps the account or the address is most of the skill.">
            <Cells cols="@[800px]:grid-cols-3" items={[
              [<C key="a">field: value</C>, "A field name, a colon, then the value. Field names and values must match the capitals exactly."],
              [<span key="b" className="flex flex-wrap gap-1.5"><C>and</C><C>or</C><C>not</C></span>, <>Put a text value in double quotes. Join conditions with <C>and</C>, <C>or</C> and <C>not</C>.</>],
              [<span key="c" className="flex flex-wrap gap-1.5"><C>{">="}</C><C>{"<"}</C><C>field: *</C></span>, <><C>{">="}</C> and <C>{"<"}</C> compare numbers and times. <C>field: *</C> finds alerts that have the field at all.</>],
            ]} />
            <ol className={LIST}>
              {items.map((e, i) => {
                const shown = SHOWN.has(e.id);
                return (
                  <li key={e.id} id={`search-${i + 1}`} data-block className="scroll-mt-6">
                    <details open={i === 0} className="group/row">
                      <summary className="row-link focus-ring grid cursor-pointer list-none grid-cols-[36px_minmax(0,1fr)_16px] items-start gap-x-4 gap-y-1 px-4 py-3.5 focus-visible:outline-offset-[-2px] sm:px-6 @[800px]:grid-cols-[36px_minmax(0,1fr)_auto_16px] [&::-webkit-details-marker]:hidden">
                        <span aria-hidden className={`${TILE} h-8 text-[15px]`}>{i + 1}</span>
                        <div className="min-w-0">
                          <h3 className="row-title text-[16px] font-semibold leading-snug text-slate-900 transition-colors duration-150"><span className="sr-only">Search {i + 1}: </span>{e.title}</h3>
                          <span className="mt-0.5 block text-[15px] leading-[1.5] text-slate-700">{e.ask}</span>
                        </div>
                        <Status tone={shown ? "steel" : "mute"} className="!text-[13px] @max-[800px]:col-start-2 @max-[800px]:row-start-2 @[800px]:mt-1">{shown ? "Search shown" : "Yours to write"}</Status>
                        <Icon name="chevronDown" size={16} className="mt-1 shrink-0 text-slate-500 transition-transform duration-150 group-open/row:rotate-180 @max-[800px]:col-start-3 @max-[800px]:row-start-1" />
                      </summary>
                      <div className="space-y-4 px-4 pb-6 pt-1 sm:pl-[76px] sm:pr-6">
                        <dl className={`grid gap-x-8 gap-y-3 ${e.how ? "@[900px]:grid-cols-3" : "@[900px]:grid-cols-2"} text-[15px] leading-[1.6] text-slate-700 [&_dd]:m-0 [&_dd]:max-w-[72ch] [&_dt]:font-semibold [&_dt]:text-slate-900`}>
                          <div><dt>Why an L1 asks it</dt><dd>{e.why}</dd></div>
                          {e.how && <div><dt>Hint</dt><dd>{e.how}</dd></div>}
                          <div><dt>What the result should show</dt><dd>{e.expect}</dd></div>
                        </dl>
                        <div className="min-w-0 space-y-3">
                          {shown && <Cmd where="Discover search bar (DQL)" from="the DQL documentation">{A[e.id].dql}</Cmd>}
                          <details className="group/ans rounded-lg border border-dashed border-slate-300 bg-slate-50 open:border-solid open:bg-white">
                            <summary className="focus-ring flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 rounded-lg px-3.5 py-2 text-[15px] font-medium text-sky-800 [&::-webkit-details-marker]:hidden">
                              <span>{shown ? "Show answer" : "Show the search and the answer"}{!shown && <span className="block text-[13px] font-normal text-slate-600 group-open/ans:hidden">Write your own in Discover first.</span>}</span>
                              <Icon name="chevronDown" size={16} className="shrink-0 text-slate-500 transition-transform duration-150 group-open/ans:rotate-180" />
                            </summary>
                            <div className="space-y-3.5 border-t border-slate-200 px-3.5 pb-4 pt-3.5">
                              {!shown && <Cmd where="Discover search bar (DQL)" from="the DQL documentation">{A[e.id].dql}</Cmd>}
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                                <span className="font-mono text-[22px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-slate-900">{A[e.id].count}<span className="text-[14px] font-normal tracking-normal text-slate-600"> of {all}</span></span>
                                <Squares on={A[e.id].count} of={all} />
                              </div>
                              <p className={PROSE}>{e.answer}</p>
                              {A[e.id].rows.length > 0 && <Rows rows={A[e.id].rows} />}
                              <MachineTag>Counted from the alert file by a script · not read from a running Wazuh</MachineTag>
                            </div>
                          </details>
                        </div>
                      </div>
                    </details>
                  </li>
                );
              })}
            </ol>
          </Sec>

          <Sec id="remove" n={6} title="Remove everything afterwards" aside={<Ext href={`${DOCS}/deployment-options/docker/uninstalling-wazuh-docker.html`}>Wazuh&apos;s own page (opens in a new tab)</Ext>}>
            <Steps>
              <Step n="6.1" title="Remove Wazuh and all of its data" side={<Cmd where="PowerShell or terminal">docker compose down -v</Cmd>}>
                <p className={PROSE}>Run this from the <C>single-node</C> folder. Wazuh warns that <C>-v</C> permanently deletes the data, configuration and logs it holds.</p>
              </Step>
              <Step n="6.2" title="Delete the folder and the images" side={<Cmd where="PowerShell or terminal" from="the image names in Wazuh's Docker files">{`docker image rm wazuh/wazuh-manager:${WAZUH} wazuh/wazuh-indexer:${WAZUH} wazuh/wazuh-dashboard:${WAZUH} wazuh/wazuh-certs-generator:0.0.5`}</Cmd>}>
                <p className={PROSE}>Delete the <C>wazuh-docker</C> folder. The downloaded images stay on disk until you remove them. This command is Docker&apos;s own and is not on the Wazuh page.</p>
              </Step>
              <Step n="or" title="Keep Wazuh and remove only the lab's alerts" side={<Cmd where="PowerShell. On Linux: curl, not curl.exe" from="the Wazuh and OpenSearch documentation">{`curl.exe -k -u admin:SecretPassword -X DELETE "https://localhost:9200/${INDEX}"`}</Cmd>}>
                <p className={PROSE}>Instead of the two steps above, delete the index the alerts are in.</p>
              </Step>
            </Steps>
          </Sec>

          <Sec id="after" title="What you can say afterwards">
            <div data-block className={`${PANEL} grid @[800px]:grid-cols-2`}>
              <div className="px-4 py-5 sm:px-6">
                <p className="text-[15px] leading-[1.6] text-slate-700">If you finished the lab, this is accurate and you can use it:</p>
                <blockquote className="mt-3 text-[18px] font-medium leading-[1.55] text-slate-900">
                  Home lab: installed a single-node Wazuh 4.14 with Docker, loaded {all} training alerts into the indexer and
                  searched them with DQL in the Wazuh dashboard.
                </blockquote>
                <div className="mt-3"><Copy what="this wording" text={`Home lab: installed a single-node Wazuh 4.14 with Docker, loaded ${all} training alerts into the indexer and searched them with DQL in the Wazuh dashboard.`} /></div>
              </div>
              <div className="border-t border-slate-200 bg-slate-50 px-4 py-5 sm:px-6 @[800px]:rounded-r-xl @[800px]:border-l @[800px]:border-t-0">
                <h3 className="text-[15px] font-semibold text-slate-900">Do not call it work experience or say you operated a SOC&apos;s SIEM</h3>
                <p className={`mt-1.5 ${PROSE}`}>
                  If an interviewer asks, say what it was: written training alerts, loaded past the manager, on your own
                  computer. Being exact about that is worth more than a bigger claim.
                </p>
              </div>
            </div>
          </Sec>

          <Sec id="sources" title="Sources" aside="read on 22 December 2026">
            <ul data-block className={`${RULED} @[900px]:grid-cols-2`}>
              {SOURCES.map(([title, href, used]) => (
                <li key={href} className="px-4 py-3 sm:px-5">
                  <a href={href} target="_blank" rel="noopener noreferrer" className={`text-[15px] ${linkCls}`}>{title}<span className="sr-only"> (opens in a new tab)</span></a>
                  <p className="mt-0.5 text-[14px] leading-[1.55] text-slate-600">{used}</p>
                </li>
              ))}
              <li className="bg-slate-50 px-4 py-3 text-[14px] leading-[1.6] text-slate-700 sm:px-5 @[900px]:col-span-2">
                Also read, in Wazuh&apos;s public code for release {WAZUH}: the single-node <C>docker-compose.yml</C> (images,
                ports, default sign-in), <C>wazuh-template.json</C> (the field types the searches rely on), the dashboard
                plugin (the time field, and the filter on the manager&apos;s name) and the dashboard itself (the five values in
                the field list, and the data table in search 9).
              </li>
            </ul>
          </Sec>
        </div>

        <SideToc items={TOC} />
      </div>
    </div>
  );
}
