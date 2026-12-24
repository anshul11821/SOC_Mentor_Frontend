/**
 * The Certification page's content: external certifications a new SOC analyst commonly takes.
 *
 * Written by the platform from general knowledge. Not reviewed by a SOC practitioner: see docs/WRITTEN_PAGES.md.
 * Deliberately absent: exam prices, question counts, pass marks and validity periods. They change and nobody here
 * verifies them, so the reader is sent to the issuer's page. Do not add them.
 * The links were checked to resolve on 8 Dec 2026. Chapter ids are real ones from backend/_seed/soc_content.json.
 */

export interface Certification {
  id: string;
  name: string;
  issuer: string;
  /** Where it sits for someone aiming at a first SOC job. */
  level: "Entry" | "SOC-focused" | "Vendor product" | "Costly end";
  covers: string;
  /** How it relates to this programme, said without claiming to prepare for the exam. */
  relates: string;
  /** Chapters whose subject overlaps the certification's. Overlap of topic, not exam preparation. */
  chapters: string[];
  url: string;
  note?: string;
}

export const DISCLAIMER =
  "SOC Mentor is not affiliated with, endorsed by or approved by any of these issuers. It does not prepare you for any of these exams specifically, and passing its tasks does not count towards any of them. Names and trademarks belong to their owners.";

export const FACTS_NOTE =
  "This page gives no exam prices, question counts, pass marks or validity periods. They change, and we cannot check them for you. Read them on the issuer's own page before you plan or pay.";

/** Consistent with the programme's own career chapter, V0-C08 (task T4.2). */
export const EVIDENCE_NOTE =
  "The programme's career chapter (T4.2, How to Get the First Job) makes one point about certificates: at entry level most applicants list one, so a certificate alone does not set you apart. Work you can show does. Treat a certification as one line on the CV beside your task work, not instead of it.";

export const CERTIFICATIONS: Certification[] = [
  {
    id: "security-plus",
    name: "CompTIA Security+",
    issuer: "CompTIA",
    level: "Entry",
    covers: "Broad, vendor-neutral security basics: common threats and attacks, secure network and system design, identity and access, security operations, incident response, and risk and governance.",
    relates: "Much wider than this programme and less deep on triage. SOC 100 overlaps with its networking, identity and operations topics. The exam also covers areas this programme does not teach, such as cryptography and governance.",
    chapters: ["V0-C05", "V0-C06", "V0-C07"],
    url: "https://www.comptia.org/en-us/certifications/security/",
  },
  {
    id: "cc",
    name: "ISC2 Certified in Cybersecurity (CC)",
    issuer: "ISC2",
    level: "Entry",
    covers: "Entry-level security concepts: security principles, incident response and business continuity, access control, network security and security operations.",
    relates: "A concepts exam, not a hands-on one. SOC 100 gives you worked examples for its network, access and operations topics. The programme does not teach business continuity or disaster recovery.",
    chapters: ["V0-C01", "V0-C05", "V0-C06"],
    url: "https://www.isc2.org/certifications/cc",
  },
  {
    id: "btl1",
    name: "Blue Team Level 1 (BTL1)",
    issuer: "Security Blue Team",
    level: "SOC-focused",
    covers: "Practical defensive work for a junior analyst: phishing analysis, threat intelligence, digital forensics, SIEM use and incident response.",
    relates: "The closest in subject to SOC 101: phishing triage, log investigation and writing up what you found. It also covers forensics and threat intelligence, which this programme does not teach.",
    chapters: ["V1-C06", "V1-C07", "V1-C05", "V1-C12", "V1-C13"],
    url: "https://www.centri.org/certifications/blue-team-level-1",
    note: "When we checked, the Security Blue Team site sent visitors to centri.org, which presents BTL1 as a Centri certification. Check the issuer's current name on that page.",
  },
  {
    id: "cysa-plus",
    name: "CompTIA CySA+",
    issuer: "CompTIA",
    level: "SOC-focused",
    covers: "The analyst's job, vendor-neutral: security operations, detecting and analysing malicious activity, vulnerability management, incident response, and reporting.",
    relates: "Aimed at working analysts, so it sits a step above Security+. SOC 101's triage, verdict and ticket chapters overlap with its operations and reporting topics. Vulnerability management is not taught here.",
    chapters: ["V1-C02", "V1-C03", "V1-C07", "V1-C08", "V1-C13"],
    url: "https://www.comptia.org/en-us/certifications/cybersecurity-analyst/",
  },
  {
    id: "sc-200",
    name: "Microsoft Certified: Security Operations Analyst Associate (exam SC-200)",
    issuer: "Microsoft",
    level: "Vendor product",
    covers: "Security operations with Microsoft's own tools: Microsoft Sentinel, Microsoft Defender XDR and Microsoft Defender for Cloud, including writing queries in KQL.",
    relates: "A product exam. This programme teaches the reasoning behind identity and cloud alerts and how a SIEM behaves, but you do not use Sentinel or Defender here. You need hands-on time in those products from elsewhere.",
    chapters: ["V0-C06", "V1-C08", "V1-C11", "V1-C12"],
    url: "https://learn.microsoft.com/en-us/credentials/certifications/security-operations-analyst/",
  },
  {
    id: "splunk-user",
    name: "Splunk Core Certified User",
    issuer: "Splunk",
    level: "Vendor product",
    covers: "Basic use of Splunk: searching, using fields, lookups, and building simple reports and dashboards.",
    relates: "A product exam about the Splunk search interface. The SIEM mechanics chapter explains, in general terms, why a search can return nothing. It does not teach Splunk's search language.",
    chapters: ["V0-C02", "V1-C12"],
    url: "https://www.splunk.com/en_us/training/certification-track/splunk-core-certified-user.html",
  },
  {
    id: "gsec",
    name: "GIAC Security Essentials (GSEC)",
    issuer: "GIAC",
    level: "Costly end",
    covers: "Broad security knowledge with a practical slant: networking, Windows and Linux security, access control, cryptography, and incident handling basics.",
    relates: "Covers similar ground to SOC 100 in more breadth and depth. GIAC exams are linked to SANS training courses.",
    chapters: ["V0-C03", "V0-C04", "V0-C05", "V0-C06"],
    url: "https://www.giac.org/certifications/security-essentials-gsec/",
    note: "GIAC certifications sit at the costly end of this list. Check the current price on GIAC's page before you plan around one.",
  },
  {
    id: "gcih",
    name: "GIAC Certified Incident Handler (GCIH)",
    issuer: "GIAC",
    level: "Costly end",
    covers: "Incident handling: how common attacks work, how to detect them, and how to respond and recover.",
    relates: "Goes well past L1 triage into response. SOC 101's playbooks and its evidence chapter are the triage side of the same incidents. Containment, eradication and recovery are not taught here.",
    chapters: ["V1-C05", "V1-C06", "V1-C07", "V1-C08", "V1-C09"],
    url: "https://www.giac.org/certifications/certified-incident-handler-gcih/",
    note: "GIAC certifications sit at the costly end of this list. Check the current price on GIAC's page before you plan around one.",
  },
];
