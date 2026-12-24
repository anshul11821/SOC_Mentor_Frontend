"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { getRecord, type LearnerRecord } from "@/lib/record";
import { setQuery } from "@/lib/use-query";
import { getChapter, getProgramme, type ChapterOut, type ChapterRow, type CheckSummary, type QueueCombined, type QueueSummary } from "@/lib/soc";
import { getInbox, type Inbox } from "@/lib/inbox";
import { getGlossary, glossMatcher, type GEntry, type GPart } from "@/lib/glossary";

/**
 * What every desk surface reads: the learner's record (the tree, the states) and the chapters opened so far (the
 * reading and the lab steps). One copy, so the tree and the page can never disagree about which step is open.
 * Beside them: the programme rows (which task is locked, and behind which), the Inbox and the glossary. Those three
 * are allowed to fail: the desk then shows no locks, no messages and no underlines, and still works.
 * ponytail: chapters are kept for as long as the desk is mounted and never evicted; 25 chapters is the ceiling.
 */
interface Desk {
  rec: LearnerRecord | null;
  error: string;
  /** The record, the programme rows and the Inbox again: after a step, a reply, a submit or a fresh start. */
  refresh: () => Promise<void>;
  rows: Record<string, ChapterRow>;
  /** The knowledge checks and the tier exams with the learner's standing (check-screen.tsx). Empty on an API without them. */
  checks: CheckSummary[];
  /** The triage queues, the capstone and the L1 triage exam with the learner's standing (queue-screen.tsx), and the TQ1 + TQ2 figure. */
  queues: QueueSummary[];
  combined: QueueCombined | null;
  inbox: Inbox | null;
  glossary: GEntry[];
  /** A text cut into plain runs and glossary terms. */
  gloss: (text: string, seen?: Set<string>) => GPart[];
  chapters: Record<string, ChapterOut>;
  chapterErrors: Record<string, string>;
  loadChapter: (id: string, force?: boolean) => Promise<void>;
  setChapter: (d: ChapterOut) => void;
}
const Ctx = createContext<Desk | null>(null);

export function DeskProvider({ children }: { children: React.ReactNode }) {
  const [rec, setRec] = useState<LearnerRecord | null>(null);
  const [error, setError] = useState("");
  const [chapters, setChapters] = useState<Record<string, ChapterOut>>({});
  const [chapterErrors, setChapterErrors] = useState<Record<string, string>>({});
  const flying = useRef(new Map<string, Promise<void>>());

  const [rows, setRows] = useState<Record<string, ChapterRow>>({});
  const [checks, setChecks] = useState<CheckSummary[]>([]);
  const [queues, setQueues] = useState<QueueSummary[]>([]);
  const [combined, setCombined] = useState<QueueCombined | null>(null);
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [glossary, setGlossary] = useState<GEntry[]>([]);

  const refresh = useCallback(async () => {
    await Promise.all([
      getRecord().then(
        (r) => { setRec(r); setError(""); setQuery("record", r); },
        (e) => setError(e instanceof Error ? e.message : "Could not load your record."),
      ),
      getProgramme().then((p) => { setRows(Object.fromEntries(p.chapters.map((c) => [c.id, c]))); setChecks([...(p.checks ?? []), ...(p.exams ?? [])]); setQueues(p.queues ?? []); setCombined(p.combined ?? null); }, () => {}),
      getInbox().then((i) => setInbox({ messages: i.messages ?? [], unread: i.unread ?? 0 }), () => {}),
    ]);
  }, []);
  useEffect(() => { refresh(); getGlossary().then(setGlossary, () => {}); }, [refresh]);
  const gloss = useMemo(() => glossMatcher(glossary), [glossary]);

  const setChapter = useCallback((d: ChapterOut) => setChapters((m) => ({ ...m, [d.chapter.id]: d })), []);
  const loadChapter = useCallback((id: string, force = false) => {
    const busy = flying.current.get(id);
    if (busy && !force) return busy;
    const p = getChapter(id).then(
      (d) => { setChapters((m) => ({ ...m, [id]: d })); setChapterErrors((m) => ({ ...m, [id]: "" })); },
      (e) => setChapterErrors((m) => ({ ...m, [id]: e instanceof Error ? e.message : "Could not load the chapter." })),
    ).finally(() => flying.current.delete(id));
    flying.current.set(id, p);
    return p;
  }, []);

  // The task the address names is asked for with the record, not after it: on the live server that is a second saved.
  useEffect(() => { const id = /^#(V\d-C\d\d[A-Z]?)(-|$)/.exec(location.hash)?.[1]; if (id) loadChapter(id); }, [loadChapter]);

  const value = useMemo(() => ({ rec, error, refresh, rows, checks, queues, combined, inbox, glossary, gloss, chapters, chapterErrors, loadChapter, setChapter }), [rec, error, refresh, rows, checks, queues, combined, inbox, glossary, gloss, chapters, chapterErrors, loadChapter, setChapter]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDesk(): Desk {
  const d = useContext(Ctx);
  if (!d) throw new Error("useDesk outside the Working Desk");
  return d;
}

/** One chapter with the learner's results, fetched once and shared by the tree and the page. */
export function useChapter(id: string) {
  const { chapters, chapterErrors, loadChapter } = useDesk();
  const data = chapters[id];
  const error = chapterErrors[id] ?? "";
  useEffect(() => { if (!data && !error) loadChapter(id); }, [id, data, error, loadChapter]);
  return { data, error };
}

/**
 * What the desk's surfaces ask of the desk itself: the step in hand and the floating windows. A window is a key.
 * Of the task in hand: `ev:<step>:<block>` a piece of evidence, `src:<tool>` a source tool (lib/desk-tools.ts),
 * `find`, `notes`, `read` or `read:<section>` the chapter reading, `help:<step>`.
 * Of no task: `inbox`, `glossary`, `guide` or `guide:<section>` (toolbar Help), `scores`, `time`, `defang`,
 * `attackref`, `playbooks`, `play:<chapter>:<section>`.
 * A knowledge check or a tier exam is not a window: it takes the sheet's place (`checkId`, `openCheck`). So does a
 * triage queue (`queueId`, `openQueue`).
 * Nothing opens one by itself: every window is the learner's click.
 */
export interface DeskUi {
  chapterId: string;
  /** The step in hand: the one open in the step window, else the task sheet's open row, else the task's next step. Null on a sealed or locked task. */
  here: number | null;
  /** The task sheet says which row it has open (null: none). */
  setRow: (n: number | null) => void;
  openWin: (key: string) => void;
  closeWin: (key: string) => void;
  openStep: (n: number) => void;
  openChapter: (id: string, n?: number) => void;
  /** The knowledge check or exam on screen in the sheet's place ("KC-03", "SOC100"), or "SIEM", the guided look (siem-look.tsx), or null. */
  checkId: string | null;
  openCheck: (id: string) => void;
  /** The triage queue on screen in the sheet's place ("TQ1", "CAP", "L1"), or null. */
  queueId: string | null;
  openQueue: (id: string) => void;
}
const UiCtx = createContext<DeskUi | null>(null);
export const DeskUiProvider = UiCtx.Provider;
export function useDeskUi(): DeskUi {
  const u = useContext(UiCtx);
  if (!u) throw new Error("useDeskUi outside the Working Desk");
  return u;
}
