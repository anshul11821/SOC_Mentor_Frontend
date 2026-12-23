import type { ReactNode } from "react";
import { Hero, MachineTag, SectionHead, Stat, Status } from "@/components/app/page-bits";
import { SideToc } from "@/components/app/side-toc";
import { Icon } from "@/components/ui/icon";
import { btnPrimary, btnSecondary, linkCls } from "@/components/ui/forms";
import answers from "./answers.json";

/**
 * The home lab: install Wazuh on the learner's own computer, load the two practice alert sets and search them.
 * Optional, not marked, and nothing on this page talks to the server. docs/range/LAB.md is the maintainer's note.
 *
 * Every count and every DQL line comes from answers.json, which tools/range/lab_answers.py works out from the alert
 * file in public/lab. Do not type a number or a query into this file: change the script and run it again.
 * No command here has been run by us (no Docker on the build machine), and every block says so.
 */
interface Row { time: string; rule: string; level: number; agent: string; text: string }
interface Answer { dql: string; count: number; rows: Row[]; facts?: Record<string, number | string | string[]> }
const A = answers as Record<keyof typeof answers, Answer>;
const F = (id: keyof typeof answers) => A[id].facts ?? {};

/** The release these steps are for. The alerts are in the shape Wazuh 4.14 writes; Wazuh 5 installs differently. */
const WAZUH = "4.14.12";
const INDEX = "wazuh-alerts-4.x-soc101-lab";
const DOCS = "https://documentation.wazuh.com/4.14";
const NAMES: Record<string, string> = { cloudtech: "CloudTech Solutions", metro: "Metropolitan Research University" };

const PROSE = "max-w-[72ch] text-[15px] leading-[1.7] text-slate-700";
/** The mono face joins >= into one sign. A reader must see the characters they have to type. */
const PLAIN = "[font-variant-ligatures:none]";
const C = ({ children }: { children: ReactNode }) => <code className={`whitespace-nowrap rounded bg-slate-900/[0.06] px-1 font-mono text-[0.9em] text-slate-900 ${PLAIN}`}>{children}</code>;
const Ext = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer" className={linkCls}>{children}</a>;

/** A command or a search to type. It always carries where it was written from and that we have not run it. */
function Cmd({ where, from = "the Wazuh documentation", children }: { where: string; from?: string; children: string }) {
  return (
    <figure data-block className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <figcaption className="flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5 border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-[12px]">
        <span className="font-medium text-slate-700">{where}</span>
        <Status tone="amber" className="!items-start !whitespace-normal [&>span]:mt-[6px]">Written from {from}, not yet run by us end to end</Status>
      </figcaption>
      {/* A long line wraps with its later rows indented, so the whole command is on screen and a new line still means a new command. */}
      <pre className={`m-0 px-3 py-2.5 font-mono text-[13px] leading-[1.6] text-slate-900 ${PLAIN}`}>
        <code>{children.split("\n").map((line, i) => <span key={i} className="block whitespace-pre-wrap pl-[2ch] -indent-[2ch] [overflow-wrap:anywhere]">{line}</span>)}</code>
      </pre>
    </figure>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[28px_minmax(0,1fr)] gap-x-3">
      <span aria-hidden className="mt-0.5 grid h-6 w-7 place-items-center rounded-md border border-slate-200 bg-slate-50 font-mono text-[12px] font-medium text-slate-700">{n}</span>
      <div className="min-w-0 space-y-3">
        <h3 className="text-[15px] font-semibold text-slate-900"><span className="sr-only">Step {n}: </span>{title}</h3>
        {children}
      </div>
    </li>
  );
}

function Sec({ id, title, aside, children }: { id: string; title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-6 border-t border-slate-200 pt-7">
      <SectionHead id={`${id}-h`} title={title}>{aside}</SectionHead>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Rows({ rows }: { rows: Row[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full min-w-[560px] border-collapse text-left text-[13px] text-slate-700">
        <thead>
          <tr className="text-[12px] text-slate-500">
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

interface Exercise { id: keyof typeof answers; title: string; ask: string; why: string; how?: ReactNode; expect: string; answer: string }

/** The searches shown in the open, to teach the syntax. The rest are behind "Show answer" so the learner writes them first. */
const SHOWN = new Set<string>(["client", "window"]);

/** The ten searches. The words are written here; every figure inside `answer` is read from answers.json. */
const EXERCISES: Exercise[] = [
  {
    id: "client", title: "One client's alerts",
    ask: `You cover ${F("client").clients} clients on one console. Show only the alerts of ${NAMES.cloudtech}.`,
    why: "On a shared console the client is the first filter. Everything after it is read inside that filter.",
    how: <>The client is a label each agent carries: <C>agent.labels.tenant</C>.</>,
    expect: "Alerts of one client only, all from the same day.",
    answer: `${A.client.count} of the ${F("client").all} alerts, all dated ${(F("client").days as string[]).join(" and ")}. The other ${F("client").other} belong to ${NAMES.metro} and are dated ${(F("client").otherDays as string[]).join(" and ")}.`,
  },
  {
    id: "window", title: "One agent in a time window",
    ask: "What did the agent ber-apicol-01 report between 02:00 and 05:00 UTC on 11 January?",
    why: "An alert rarely stands alone. Reading what the same agent saw in the hours around it is the usual second step.",
    how: <>A time typed with <C>Z</C> at the end is UTC whatever your computer&apos;s time zone. The time picker and the time column show your local time instead.</>,
    expect: "A short list from one agent, in time order. Look at the decoder and the rule groups: this agent collects from more than one product.",
    answer: `${A.window.count} alerts.`,
  },
  {
    id: "level", title: "Everything at level 10 or above",
    ask: "Which alerts in the whole file have a rule level of 10 or more?",
    why: "The level is the severity the rule's author gave it. Starting from the top of that scale is a common way into a queue. It is the rule's opinion, not a verdict.",
    expect: "Alerts from both clients. Add rule.level as a column and sort on it to bring the highest to the top.",
    answer: `${A.level.count} alerts: ${F("level").level12} at level 12 and ${F("level").level10} at level 10.`,
  },
  {
    id: "quiet", title: "Take the lowest level out of view",
    ask: `Show the alerts of ${NAMES.metro} without the level 3 ones.`,
    why: "The word not takes alerts you have already read out of view while you work through the rest. Hiding is not closing: they are still in the index.",
    expect: "Fewer rows than the client has in all, and none at level 3.",
    answer: `${A.quiet.count} alerts. The client has ${F("quiet").client} in all and ${F("quiet").level3} of them are level 3.`,
  },
  {
    id: "failed", title: "Every failed log-in",
    ask: "Find every alert that a rule filed as a failed log-in, at either client.",
    why: "Rules sort their alerts into groups. Searching a group finds failed log-ins from every product at once: Windows, SSH, a web application, an identity provider.",
    how: <>Two group names are in use here: <C>authentication_failed</C> and <C>authentication_failures</C>. Read the rule descriptions to see how they differ.</>,
    expect: "Failed log-ins from several products and both clients.",
    answer: `${A.failed.count} alerts: ${F("failed").failed} in authentication_failed and ${F("failed").failures} in authentication_failures.`,
  },
  {
    id: "account", title: "One account: the failure and what followed",
    ask: "The account daniel.okafor had a failed Windows log-on. What happened next on that account?",
    why: "A failed log-in says little alone. The question is always what came after it: nothing, more failures, or a success.",
    how: <>Windows alerts keep the account in <C>data.win.eventdata.targetUserName</C>. Other products use other field names, which is the next search.</>,
    expect: "Two alerts from the same computer, close together. Read each rule description and the time between them.",
    answer: `${A.account.count} alerts on ${A.account.rows[0]?.agent}: rule ${A.account.rows[0]?.rule}, then rule ${A.account.rows[1]?.rule} ${F("account").seconds} seconds later. What that pattern means is the triage decision. The search only puts the two side by side.`,
  },
  {
    id: "service", title: "One account name, three field names",
    ask: "Find every alert that names the account svc_backup.",
    why: "Each product names its fields its own way. A search on one field name finds one product's alerts and misses the rest, so open an alert from each source and read where it keeps the account.",
    expect: "Alerts from several products. Check the client label of each before you connect them.",
    answer: `${A.service.count} alerts: ${F("service").cloudtech} at ${NAMES.cloudtech} and ${F("service").metro} at ${NAMES.metro}. The two clients each have an account with this name, so these are two separate stories.`,
  },
  {
    id: "address", title: "Everything from one outside address",
    ask: "The address 198.51.100.77 is in a sign-in risk alert. Where else does it appear?",
    why: "Following one address across every source is how separate alerts turn out to belong together, or turn out not to.",
    how: <>Three sources keep it under three field names. Also try the address alone in double quotes, with no field name, and compare the count. We have not run that, so no figure is given for it.</>,
    expect: "Alerts from more than one product. Put them in time order.",
    answer: `${A.address.count} alerts, one for each of the ${F("address").fields} field names.`,
  },
  {
    id: "noisy", title: "The rules that repeat",
    ask: "Which rules fired more than once, and how many alerts do they account for?",
    why: "Counting by rule shows what fills a queue. A rule that fires all day is a tuning question, not a pile of separate investigations.",
    how: <>DQL filters; it does not count. With the search bar empty, find <C>rule.id</C> in the field list on the left and select it to see its most common values, or build a count under Explore, then Visualize. Then list the alerts of the rules that fired more than once.</>,
    expect: "The field list shows each rule id's share. The search then lists only the alerts of the repeating rules.",
    answer: `${F("noisy").rules} different rules produced the ${F("client").all} alerts, and none fired more than ${F("noisy").most} times: ${F("noisy").repeated} rules fired ${F("noisy").most} times each (${A.noisy.count} alerts) and ${F("noisy").once} fired once. Counted by agent.name instead, ${F("noisy").agent} leads with ${F("noisy").agentCount}, but it forwards logs for other hosts: predecoder.hostname names ${F("noisy").hosts} of them.`,
  },
  {
    id: "attack", title: "Alerts tagged with an ATT&CK technique",
    ask: "Which alerts carry the technique T1110, Brute Force?",
    why: "Some rules carry a MITRE ATT&CK technique id. Searching by technique groups alerts across products by what the rule says is being attempted. The tag comes from the rule, not from an investigation.",
    how: <>To list every alert that carries any technique, search <C>rule.mitre.id: *</C>.</>,
    expect: "A few alerts from more than one host. Most alerts in the file carry no technique.",
    answer: `${A.attack.count} alerts carry T1110. ${F("attack").anyTechnique} of the ${F("client").all} alerts carry any technique.`,
  },
];

const TOC = [
  { id: "what", title: "What this lab is" },
  { id: "need", title: "What you need" },
  { id: "install", title: "Install Wazuh" },
  { id: "load", title: "Load the alerts" },
  { id: "check", title: "Check it worked" },
  { id: "searches", title: "Ten searches" },
  { id: "remove", title: "Remove everything" },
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

export default function LabPage() {
  const all = F("client").all;
  return (
    <div className="page-shell !pb-36">
      <Hero title="Home lab: search the practice alerts in a real SIEM">
        Optional and not marked. You install Wazuh on your own computer, load {all} practice alerts from two clients into it and answer
        ten questions by writing the searches yourself. The first two searches are shown so you can see the syntax; for
        the rest the search is behind the answer, so you write it first.
      </Hero>

      <div data-block className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-4">
        {([["Alerts in the file", all], ["Client organisations", F("client").clients], ["Searches to write", EXERCISES.length], ["Wazuh version", "4.14"]] as const).map(([label, n]) => (
          <div key={label} className="bg-white px-5 py-4"><Stat label={label} value={<span className="tabular-nums">{n}</span>} /></div>
        ))}
      </div>

      {/* No items-start: the contents list must be as tall as the column for its sticky block to follow the reader. */}
      <div className="mt-8 flex justify-between gap-12">
        <div className="min-w-0 max-w-[920px] flex-1 space-y-9">
          <nav aria-label="Page contents, short screens" className="flex flex-wrap gap-x-4 text-[13px] lg:hidden">
            {TOC.map((t) => <a key={t.id} href={`#${t.id}`} className="focus-ring rounded-sm py-1.5 font-medium text-sky-700 no-underline hover:underline">{t.title}</a>)}
          </nav>
          <div data-block className="w-fit rounded-xl border border-amber-200 bg-white p-4 sm:p-5">
            <Status tone="amber">Not yet run by us</Status>
            <p className={`mt-1.5 ${PROSE}`}>
              Nobody at SOC Mentor has run this lab from start to finish. Every command below was written from the Wazuh
              and OpenSearch documentation listed under Sources, and each one is marked. The count behind each
              &ldquo;Show answer&rdquo; is different: a script worked it out from the alert file, so it is exact for the file,
              whatever your Wazuh shows. If a step fails on your computer, the fault is most likely in this guide. Use
              Report a problem, behind the button at the bottom right, to tell us which step.
            </p>
            <p className={`mt-2 ${PROSE}`}>This guide was written by AI. No SOC practitioner has reviewed it.</p>
          </div>

          <Sec id="what" title="What this lab is, and what it is not">
            <div className="grid gap-x-10 gap-y-5 md:grid-cols-2">
              <div>
                <h3 className="text-[14px] font-semibold text-slate-900">It is</h3>
                <ul className={`mt-2 list-disc space-y-1.5 pl-5 ${PROSE}`}>
                  <li><strong className="font-semibold text-slate-900">Optional.</strong> No task, queue, exam or certificate needs it.</li>
                  <li><strong className="font-semibold text-slate-900">Not marked.</strong> It counts for nothing. Nothing you do in it is sent to SOC Mentor, so it is not on your record.</li>
                  <li><strong className="font-semibold text-slate-900">On your own computer.</strong> SOC Mentor does not host a SIEM. You install one, use it and remove it.</li>
                  <li><strong className="font-semibold text-slate-900">Time in a real tool.</strong> On the desk the evidence is laid out for you. Here you write each search, get too much or nothing, and fix it.</li>
                  <li>
                    <strong className="font-semibold text-slate-900">Two practice alert sets.</strong> {A.client.count} alerts
                    from {NAMES.cloudtech} dated {(F("client").days as string[]).join(", ")} 2027 and {F("client").other} from {NAMES.metro} dated {(F("client").otherDays as string[]).join(", ")} 2027.
                    They may not be the alerts in your own queues. No exam or capstone alert is in the file.
                  </li>
                </ul>
              </div>
              <div>
                <h3 className="text-[14px] font-semibold text-slate-900">It is not</h3>
                <ul className={`mt-2 list-disc space-y-1.5 pl-5 ${PROSE}`}>
                  <li><strong className="font-semibold text-slate-900">A live SOC.</strong> The alerts are AI-written training data with made-up hosts, users and addresses. They do not change and no new ones arrive.</li>
                  <li><strong className="font-semibold text-slate-900">A test of Wazuh&apos;s detection.</strong> The file is loaded straight into the store, past the part of Wazuh that reads logs and applies rules. The section &ldquo;Load the alert file&rdquo; says what that leaves out.</li>
                  <li><strong className="font-semibold text-slate-900">A copy of the answers.</strong> The file holds the alerts only. No verdict, priority or cause is in it, and the ten searches do not give any.</li>
                  <li><strong className="font-semibold text-slate-900">Work experience.</strong> It is home lab practice. The last section gives wording you can use for it.</li>
                </ul>
              </div>
            </div>
          </Sec>

          <Sec id="need" title="What you need">
            <p className={PROSE}>
              The Wazuh documentation asks this of the computer for a single-node install with Docker. We have not measured any of it.
            </p>
            <dl data-block className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-4 text-[14px]">
              {([
                ["Memory", "At least 8 GB for the Docker host"],
                ["Processor", "At least 4 cores, AMD64 or ARM64"],
                ["Disk", "At least 50 GB free for images and data"],
                ["System", "Windows or Linux. The 4.14 page does not list macOS"],
                ["Software", "Docker Desktop on Windows (it needs WSL 2 and includes Docker Compose), or Docker Engine with Docker Compose on Linux. Git"],
              ] as const).map(([k, v]) => (
                <div key={k} className="grid gap-x-6 gap-y-0.5 py-2.5 sm:grid-cols-[120px_minmax(0,1fr)]">
                  <dt className="text-[13px] text-slate-600">{k}</dt>
                  <dd className="m-0 text-slate-900">{v}</dd>
                </div>
              ))}
            </dl>
            <ul className={`list-disc space-y-1.5 pl-5 ${PROSE}`}>
              <li>On Windows the Docker host is the WSL 2 machine Docker Desktop runs in, which is given only part of the computer&apos;s memory. A computer with exactly 8 GB may not be enough. This is our reading of the requirement, not a measurement.</li>
              <li>You also need a browser and <C>curl</C>. Windows 10 and 11 include it as <C>curl.exe</C>.</li>
              <li>The install uses default passwords that are printed in public documentation, and opens ports 443, 9200, 55000, 1514, 1515 and 514 on your computer. Do it on a home network you trust, not on public Wi-Fi, and remove it when you finish.</li>
            </ul>
          </Sec>

          <Sec id="install" title={`Install Wazuh ${WAZUH} as a single node`} aside={<Ext href={`${DOCS}/deployment-options/docker/wazuh-container.html`}>Wazuh&apos;s own page (opens in a new tab)</Ext>}>
            <p className={PROSE}>
              The alerts are in the shape Wazuh 4.14 writes, and these steps are for release {WAZUH}, the one the 4.14
              documentation names. Wazuh&apos;s &ldquo;current&rdquo; documentation is now for version 5, which installs differently.
              Stay on the 4.14 pages. Wazuh says the same commands work on Windows and Linux.
            </p>
            <ol className="space-y-6">
              <Step n={1} title="Start Docker and let the indexer map enough memory">
                <p className={PROSE}>
                  Install Docker Desktop (or Docker Engine on Linux) and Git, and start Docker. Wazuh then asks for one
                  kernel setting on the Docker host, and says it is lost when the host restarts.
                </p>
                <Cmd where="Linux terminal">sudo sysctl -w vm.max_map_count=262144</Cmd>
                <Cmd where="Windows PowerShell" from="the Wazuh documentation and our reading of it for Docker Desktop">{"wsl -d docker-desktop -u root sysctl -w vm.max_map_count=262144"}</Cmd>
                <p className={PROSE}>
                  For Windows the Wazuh page says only to run the <C>sysctl</C> command inside WSL 2. Reaching Docker
                  Desktop&apos;s own WSL 2 machine with <C>wsl -d docker-desktop</C> is our reading, not Wazuh&apos;s wording.
                </p>
              </Step>
              <Step n={2} title="Get Wazuh's Docker files">
                <Cmd where="PowerShell or terminal">{`git clone https://github.com/wazuh/wazuh-docker.git -b v${WAZUH}\ncd wazuh-docker/single-node`}</Cmd>
                <p className={PROSE}>Run every later command from this <C>single-node</C> folder.</p>
              </Step>
              <Step n={3} title="Make the certificates">
                <Cmd where="PowerShell or terminal">docker compose -f generate-indexer-certs.yml run --rm generator</Cmd>
                <p className={PROSE}>The three parts of Wazuh talk to each other over TLS. This makes self-signed certificates for them in <C>config/wazuh_indexer_ssl_certs</C>.</p>
              </Step>
              <Step n={4} title="Start Wazuh">
                <Cmd where="PowerShell or terminal">{"docker compose up -d\ndocker compose ps"}</Cmd>
                <p className={PROSE}>
                  The first start downloads three images: the manager, the indexer and the dashboard. The second command
                  lists the containers, and all three should be running. Wazuh says the indexer takes about a minute to
                  start, and that the dashboard answers &ldquo;not ready yet&rdquo; until then.
                </p>
              </Step>
              <Step n={5} title="Sign in to the dashboard">
                <p className={PROSE}>
                  Open <C>https://localhost</C> in your browser. It warns that it cannot verify the certificate, because
                  you made it yourself in step 3. Accept the warning. Sign in with the default user <C>admin</C> and
                  password <C>SecretPassword</C>. Sign in once now, before you load the alerts: we expect the dashboard
                  to set up its index pattern at the first sign-in.
                </p>
              </Step>
            </ol>
          </Sec>

          <Sec id="load" title="Load the alert file">
            <div data-block className="flex flex-wrap items-center gap-3">
              <a href="/lab/soc101-lab-bulk.ndjson" download className={btnPrimary}><Icon name="download" size={15} />Download the load file</a>
              <a href="/lab/soc101-lab-alerts.ndjson" download className={btnSecondary}><Icon name="download" size={15} />The alerts alone, to read</a>
            </div>
            <p className={PROSE}>
              Both hold the same {all} alerts. The load file has one extra line before each alert that tells the
              indexer which index to put it in, <C>{INDEX}</C>. Save it in the <C>single-node</C> folder and run:
            </p>
            <Cmd where="PowerShell. On Linux: curl, not curl.exe" from="the Wazuh and OpenSearch documentation">{`curl.exe -k -u admin:SecretPassword -H "Content-Type: application/x-ndjson" -X POST "https://localhost:9200/_bulk?refresh=true&filter_path=errors,items.*.error" --data-binary "@soc101-lab-bulk.ndjson"`}</Cmd>
            <p className={PROSE}>
              The reply should be <C>{'{"errors":false}'}</C>. If it says <C>true</C>, the reply lists each alert the
              indexer refused and why. <C>-k</C> accepts your self-signed certificate. Running the command twice does no
              harm: each alert replaces itself.
            </p>
            <h3 className="pt-1 text-[14px] font-semibold text-slate-900">Why it is loaded this way, and what that leaves out</h3>
            <p className={PROSE}>
              In a working Wazuh an agent sends a log to the manager, the manager decodes it and tests it against its
              rules, and each alert it raises is passed to the indexer, where the dashboard searches it. Wazuh documents
              no way to import alerts that are already written, so this lab starts at the last step: it uses the
              indexer&apos;s bulk API to store the {all} alerts directly. That is the most dependable route we could find
              in the documentation, and it bypasses the manager. So:
            </p>
            <ul className={`list-disc space-y-1.5 pl-5 ${PROSE}`}>
              <li>Your manager never saw these logs. Nothing was decoded and no rule fired. Some rule ids, mostly from 100000 up, are written for this data. They may not exist in your Wazuh, so you may not be able to open them under Rules.</li>
              <li>The agents in the alerts do not exist in your Wazuh. The agent pages will not list them.</li>
              <li>Wazuh&apos;s own alert views, such as Threat Hunting, show only alerts from your own manager. We read that in the dashboard&apos;s source code and have not seen it. The lab&apos;s alerts carry another manager&apos;s name, so search them in Discover, as below.</li>
              <li>The alerts skip the step that adds a country to an outside address and an <C>@timestamp</C> field. Discover uses the <C>timestamp</C> field, which they have.</li>
            </ul>
            <p className={PROSE}>What you do get is the real thing an analyst uses every day: a real index, real field types, and the dashboard&apos;s own search language.</p>
          </Sec>

          <Sec id="check" title="Check it worked">
            <ol className="space-y-6">
              <Step n={1} title="Count the alerts in the index">
                <Cmd where="PowerShell. On Linux: curl, not curl.exe" from="the Wazuh and OpenSearch documentation">{`curl.exe -k -u admin:SecretPassword "https://localhost:9200/${INDEX}/_count?pretty"`}</Cmd>
                <p className={PROSE}>The reply should include <C>{`"count" : ${all}`}</C>.</p>
              </Step>
              <Step n={2} title="Find them in Discover">
                <ul className={`list-disc space-y-1.5 pl-5 ${PROSE}`}>
                  <li>In the dashboard, open the menu at the top left and go to Explore, then Discover.</li>
                  <li>Choose the index pattern <C>wazuh-alerts-*</C>.</li>
                  <li>Set the time picker to absolute dates from 10 January 2027 to 14 January 2027. The alerts are dated 11 and 12 January 2027 in UTC, and the picker works in your local time, so leave a day each side.</li>
                  <li>Type the search below and run it. It should find {all} hits.</li>
                </ul>
                <Cmd where="Discover search bar (DQL)" from="the DQL documentation">{'manager.name: "wazuh-range-01"'}</Cmd>
                <p className={PROSE}>
                  Then turn it into a filter that stays: choose Add filter, field <C>manager.name</C>, is, <C>wazuh-range-01</C>,
                  and pin it. With it in place, an alert your own Wazuh raises about itself can never be counted in a search below.
                </p>
              </Step>
              <Step n={3} title="If a field name is not recognised">
                <p className={PROSE}>
                  Some fields in these alerts are new to your dashboard. If one shows a warning or is missing from the
                  field list, go to Dashboard Management, Index patterns, <C>wazuh-alerts-*</C> and refresh the field list.
                  We have not run this step.
                </p>
              </Step>
            </ol>
          </Sec>

          <Sec id="searches" title="Ten searches" aside={<span className="font-mono tabular-nums">{EXERCISES.length}</span>}>
            <p className={PROSE}>
              Each is a question an L1 analyst asks of a queue. Type the search in Discover with the time range and the
              pinned filter from the last section. The first two searches are given in full. For the rest, write your own first and open the answer to compare. Before you do, expand an alert or two and read its fields:
              knowing where a source keeps the account or the address is most of the skill.
            </p>
            <ul className={`list-disc space-y-1.5 pl-5 ${PROSE}`}>
              <li>A field name, a colon, then the value. Field names and values must match the capitals exactly.</li>
              <li>Put a text value in double quotes. Join conditions with <C>and</C>, <C>or</C> and <C>not</C>.</li>
              <li><C>{">="}</C> and <C>{"<"}</C> compare numbers and times. <C>field: *</C> finds alerts that have the field at all.</li>
            </ul>
            <ol className="space-y-8 pt-2">
              {EXERCISES.map((e, i) => (
                <li key={e.id} id={`search-${i + 1}`} data-block className="scroll-mt-6 grid grid-cols-[28px_minmax(0,1fr)] gap-x-3">
                  <span aria-hidden className="mt-0.5 grid h-6 w-7 place-items-center rounded-md border border-slate-200 bg-slate-50 font-mono text-[12px] font-medium text-slate-700">{i + 1}</span>
                  <div className="min-w-0 space-y-3">
                    <h3 className="text-[15px] font-semibold text-slate-900"><span className="sr-only">Search {i + 1}: </span>{e.title}</h3>
                    <p className={`${PROSE} !text-slate-900`}>{e.ask}</p>
                    <p className={`${PROSE} !text-[14px] !leading-[1.6] text-slate-600`}><span className="font-medium text-slate-900">Why an L1 asks it. </span>{e.why}</p>
                    {e.how && <p className={`${PROSE} !text-[14px] !leading-[1.6]`}>{e.how}</p>}
                    {SHOWN.has(e.id) && <Cmd where="Discover search bar (DQL)" from="the DQL documentation">{A[e.id].dql}</Cmd>}
                    <p className={`${PROSE} !text-[14px] !leading-[1.6]`}><span className="font-medium text-slate-900">What the result should show. </span>{e.expect}</p>
                    <details className="group border-y border-slate-200">
                      <summary className="focus-ring flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 rounded-sm text-[14px] font-medium text-sky-800 [&::-webkit-details-marker]:hidden">
                        {SHOWN.has(e.id) ? "Show answer" : "Show the search and the answer"}
                        <Icon name="chevronDown" size={16} className="shrink-0 text-slate-500 transition-transform duration-150 group-open:rotate-180" />
                      </summary>
                      <div className="space-y-3 pb-4">
                        {!SHOWN.has(e.id) && <Cmd where="Discover search bar (DQL)" from="the DQL documentation">{A[e.id].dql}</Cmd>}
                        <p className={PROSE}>{e.answer}</p>
                        {A[e.id].rows.length > 0 && <Rows rows={A[e.id].rows} />}
                        <MachineTag>Counted from the alert file by a script · not read from a running Wazuh</MachineTag>
                      </div>
                    </details>
                  </div>
                </li>
              ))}
            </ol>
          </Sec>

          <Sec id="remove" title="Remove everything afterwards" aside={<Ext href={`${DOCS}/deployment-options/docker/uninstalling-wazuh-docker.html`}>Wazuh&apos;s own page (opens in a new tab)</Ext>}>
            <p className={PROSE}>To remove Wazuh and all of its data, run this from the <C>single-node</C> folder. Wazuh warns that <C>-v</C> permanently deletes the data, configuration and logs it holds.</p>
            <Cmd where="PowerShell or terminal">docker compose down -v</Cmd>
            <p className={PROSE}>Then delete the <C>wazuh-docker</C> folder. The downloaded images stay on disk until you remove them. This command is Docker&apos;s own and is not on the Wazuh page:</p>
            <Cmd where="PowerShell or terminal" from="the image names in Wazuh's Docker files">{`docker image rm wazuh/wazuh-manager:${WAZUH} wazuh/wazuh-indexer:${WAZUH} wazuh/wazuh-dashboard:${WAZUH} wazuh/wazuh-certs-generator:0.0.5`}</Cmd>
            <p className={PROSE}>To keep Wazuh and remove only the lab&apos;s alerts, delete their index instead:</p>
            <Cmd where="PowerShell. On Linux: curl, not curl.exe" from="the Wazuh and OpenSearch documentation">{`curl.exe -k -u admin:SecretPassword -X DELETE "https://localhost:9200/${INDEX}"`}</Cmd>
          </Sec>

          <Sec id="after" title="What you can say afterwards">
            <p className={PROSE}>If you finished the lab, this is accurate and you can use it:</p>
            <blockquote data-block className={`border-l-2 border-slate-300 pl-4 ${PROSE} !text-slate-900`}>
              Home lab: installed a single-node Wazuh 4.14 with Docker, loaded {all} training alerts into the indexer and
              searched them with DQL in the Wazuh dashboard.
            </blockquote>
            <p className={PROSE}>
              Do not call it work experience or say you operated a SOC&apos;s SIEM. If an interviewer asks, say what it
              was: written training alerts, loaded past the manager, on your own computer. Being exact about that is
              worth more than a bigger claim.
            </p>
          </Sec>

          <Sec id="sources" title="Sources" aside="read on 22 December 2026">
            <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {SOURCES.map(([title, href, used]) => (
                <li key={href} className="px-4 py-3">
                  <a href={href} target="_blank" rel="noopener noreferrer" className={`text-[14px] ${linkCls}`}>{title}<span className="sr-only"> (opens in a new tab)</span></a>
                  <p className="mt-0.5 text-[13px] leading-[1.55] text-slate-600">{used}</p>
                </li>
              ))}
            </ul>
            <p className={`${PROSE} !text-[14px] !leading-[1.6]`}>
              Also read, in Wazuh&apos;s public code for release {WAZUH}: the single-node <C>docker-compose.yml</C> (images,
              ports, default sign-in), <C>wazuh-template.json</C> (the field types the searches rely on) and the dashboard
              plugin (the time field, and the filter on the manager&apos;s name).
            </p>
          </Sec>
        </div>

        <SideToc items={TOC} />
      </div>
    </div>
  );
}
