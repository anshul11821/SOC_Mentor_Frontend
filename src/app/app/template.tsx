"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

/**
 * Pages appear at once: no route transition (DESIGN.md rule 11, motion only answers an action).
 *
 * A large screen gets a wider page, not wider margins, at the same type size as the frame around it. The desk sizes
 * itself, so it is left alone.
 */
export default function AppTemplate({ children }: { children: ReactNode }) {
  if (usePathname().startsWith("/app/desk")) return children;
  return <div className="2xl:[&>.page-shell]:max-w-[1840px] min-[106.25rem]:[&>.page-shell]:max-w-[2140px]">{children}</div>;
}
