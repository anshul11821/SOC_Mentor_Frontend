"use client";

import { use } from "react";
import { DeskApp } from "@/components/desk/desk-app";

/**
 * `/app/desk` is the desk. The old addresses, `/app/desk/<chapter>` and `/app/desk/<chapter>/<step>`, land here too
 * and open the desk on that chapter and step; the desk then rewrites the address to its own form (`#V1-C01-4`).
 */
export default function DeskPage({ params }: { params: Promise<{ path?: string[] }> }) {
  return <DeskApp initial={use(params).path} />;
}
