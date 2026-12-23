"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { BTN } from "@/components/landing/styles";
import { TOKEN_KEY } from "@/lib/legal";

// The public pages' calls to action. A visitor with a sign-in token in this browser gets "Open my dashboard" in place
// of the sign-up buttons. ponytail: the token is only looked for, not checked with the server; /app sends an expired
// one to /login.

const noop = () => () => {};
const hasToken = () => {
  try {
    return !!(sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY));
  } catch {
    return false;
  }
};

/** False on the server and on first paint, so the signed-out page is what gets prerendered. */
export const useSignedIn = () => useSyncExternalStore(noop, hasToken, () => false);

const NAV_BTN = BTN.replace("h-11 px-5 text-[15px]", "h-11 sm:h-10 px-4 text-[14px]");

/** The header's right side: Sign in + Create account, or Open my dashboard. */
export function NavAccount({ dark = false }: { /** On the landing page's dark bar. */ dark?: boolean }) {
  const signedIn = useSignedIn();
  if (signedIn) return <Link href="/app" className={NAV_BTN}>Open my dashboard</Link>;
  return (
    <div className="flex items-center gap-1 sm:gap-3">
      <Link href="/signin" className={`focus-ring inline-flex h-11 items-center rounded-md px-2 text-[14px] font-medium no-underline whitespace-nowrap transition-colors duration-150 ${dark ? "text-slate-300 hover:text-white" : "text-slate-700 hover:text-slate-900"}`}>
        Sign in
      </Link>
      <Link href="/signup" className={NAV_BTN}>Create account</Link>
    </div>
  );
}

/** A sign-up button in the page body. */
export function StartButton({ label = "Create a free account", className = BTN }: { label?: string; className?: string }) {
  const signedIn = useSignedIn();
  return <Link href={signedIn ? "/app" : "/signup"} className={className}>{signedIn ? "Open my dashboard" : label}</Link>;
}
