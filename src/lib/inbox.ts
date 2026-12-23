import { api } from "./api";
import type { MsgResult } from "./soc";

/**
 * The Inbox (docs/TASKS.md): one message per task, from a role, released when the learner reaches its step. Three
 * replies, one chosen once and checked against the answer key. The key (best reply, why, consequences) arrives only in
 * `result`, after the reply.
 */
export interface InboxItem {
  chapter: string; taskId: string; taskTitle: string; role: string; text: string; opt: string[]; ref?: string | null;
  at: number; state: "waiting" | "answered"; result?: MsgResult | null; releasedAt: number;
}
export interface Inbox { messages: InboxItem[]; unread: number }

export const getInbox = () => api.get<Inbox>("/me/inbox");

/** The one sentence for a step or a submit that waits for a reply. The API refuses with the same words. */
export const REPLY_FIRST = "Reply to your message in the Inbox first.";
