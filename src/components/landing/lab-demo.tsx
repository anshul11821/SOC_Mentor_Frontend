import css from "./console.module.css";

// A picture of one real lab step: step 7 of Lab 1.1 (SOC 101, chapter "The First Ninety Seconds"), copied by hand from
// backend/_seed/soc_content.json on 8 Dec 2026. It shows only what a learner sees before answering. The answer is not
// here and must never be added: it lives in the server's answer key.
// The evidence sits on the console surface (docs/DESIGN.md: evidence looks like evidence). The rest of the step (events,
// handover, choices) is drawn by triage-story.tsx from the data here; nothing in that picture can be clicked.

const ALERT: [string, string][] = [
  ["Time", "2026-08-04T03:41:09Z"],
  ["Source", "Network DLP"],
  ["Host", "BER-BKP-02"],
  ["User", "svc-backup"],
  ["Rule", "Outbound transfer over 2 GB to one external host in 60 minutes"],
  ["Process", "backupagent.exe (PID 2840)"],
  ["Destination", "198.51.100.44:443"],
  ["Bytes out", "4.1 GB"],
];

export const EVENTS: [string, string, string][] = [
  ["02:30:04", "Process start", "backupagent.exe /job nightly-offsite, parent services.exe (PID 712), account svc-backup"],
  ["02:30:11", "DNS query", "backup-vendor.example resolves to 198.51.100.44"],
  ["02:30:12", "Connection opened", "10.4.9.12:50221 to 198.51.100.44:443"],
  ["03:41:09", "Volume check", "4.1 GB sent on that connection, 3.6 GB of it in the last 60 minutes"],
];

export const VERDICTS = ["True positive", "Benign true positive", "False positive", "Indeterminate"];

export const CONSOLE = "rounded-lg bg-[#0f1729] font-mono text-[13px] leading-[1.55] text-[#d6deeb]";
export const FIELD = "text-[11px] uppercase tracking-[0.08em] text-[#8b98b0]";
export const HAIR = "border-[#1e2a44]";

/** The alert as the task shows it. `arrive` plays the fields in once (the landing hero only). */
export function AlertConsole({ arrive = false, className = "" }: { arrive?: boolean; className?: string }) {
  return (
    <figure className={`${CONSOLE} ${className}`}>
      <div className={`flex items-baseline justify-between gap-3 border-b ${HAIR} px-4 py-3 sm:px-5`}>
        <span><span className={FIELD}>Alert</span> <span className="ml-2 text-white">ALR-2101</span></span>
        <span><span className={FIELD}>Severity</span> <span className="ml-2 text-amber-300">High</span></span>
      </div>
      <p className="px-4 pt-4 font-sans text-[19px] font-semibold tracking-[-0.01em] text-white sm:px-5">Possible Data Exfiltration</p>
      <dl className="px-4 pb-2 pt-2 sm:px-5">
        {ALERT.map(([k, v], i) => (
          <div
            key={k}
            className={`grid grid-cols-[96px_minmax(0,1fr)] items-baseline gap-x-4 border-b ${HAIR} py-[7px] last:border-b-0 ${arrive ? css.row : ""}`}
            style={arrive ? { animationDelay: `${200 + i * 70}ms` } : undefined}
          >
            <dt className={FIELD}>{k}</dt>
            <dd className="[overflow-wrap:anywhere]">{v}</dd>
          </div>
        ))}
      </dl>
      <figcaption className={`border-t ${HAIR} px-4 py-3 font-sans text-[13px] text-[#8b98b0] sm:px-5`}>
        SOC 101, task T5.1, step 7 of 10. Written for the platform, not from a real organisation.
      </figcaption>
    </figure>
  );
}
