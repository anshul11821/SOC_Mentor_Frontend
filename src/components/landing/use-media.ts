"use client";

import { useSyncExternalStore } from "react";

/** A media query as state. False on the server and on first paint, so the static page is what gets prerendered. */
export function useMedia(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Desktop, motion allowed: the only case that gets the pinned scroll story. Must match the query in landing.module.css. */
export const STAGED = "(min-width: 64rem) and (prefers-reduced-motion: no-preference)";
/** The WebGL depth field also wants a real pointer: phones and reduced motion keep the static hero. */
export const DEPTH = `${STAGED} and (hover: hover) and (pointer: fine)`;
