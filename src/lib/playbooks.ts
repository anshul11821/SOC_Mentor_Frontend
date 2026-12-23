/**
 * Learn › Playbooks (docs/desk-parity/SPEC.md S32): the "how to do it" section of a chapter the learner has reached,
 * one click from the step. It adds no text: an entry opens that section of the chapter's own reading.
 *
 * The eleven SOC 101 entries docs/desk-parity/TOOLS.md names. SOC 100 has none until a person has read its Concepts
 * sections and decided which are a procedure, so the row is not listed there.
 */
export interface Playbook { chapterId: string; /** A heading of that chapter's reading (`chapter.read[].h`). */ section: string; name: string }

export const PLAYBOOKS: Playbook[] = [
  { chapterId: "V1-C02", section: "The loop", name: "The seven-step triage loop" },
  { chapterId: "V1-C03", section: "Concepts", name: "The four verdicts" },
  { chapterId: "V1-C05", section: "Concepts", name: "Evidence to capture first" },
  { chapterId: "V1-C06", section: "Concepts", name: "Playbook: phishing" },
  { chapterId: "V1-C07", section: "Concepts", name: "Playbook: malware execution" },
  { chapterId: "V1-C08", section: "Concepts", name: "Playbook: credential attacks" },
  { chapterId: "V1-C09", section: "Concepts", name: "Playbook: web and edge" },
  { chapterId: "V1-C10", section: "Concepts", name: "Playbook: insider and data movement" },
  { chapterId: "V1-C11", section: "Concepts", name: "Playbook: cloud and SaaS" },
  { chapterId: "V1-C13", section: "Concepts", name: "Writing the ticket" },
  { chapterId: "V1-C14", section: "Concepts", name: "Per-client rules at an MSSP" },
];
