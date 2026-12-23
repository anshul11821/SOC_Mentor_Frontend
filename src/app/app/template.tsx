import type { ReactNode } from "react";

/** Pages appear at once: no route transition (DESIGN.md rule 11, motion only answers an action). */
export default function AppTemplate({ children }: { children: ReactNode }) {
  return children;
}
