"use client";

import { useEffect, useRef } from "react";
import { countAt } from "@/lib/count";

/**
 * A figure that counts up to its value once, when it first appears: 600ms, ease-out. The final value is what is
 * rendered (and read by a screen reader); the count writes straight to the text node, so nothing re-renders.
 * Reduced motion, or a value of 0, shows the figure at once. Set it in `tabular-nums` so the width does not shake.
 */
export function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const text = ref.current?.firstChild;
    if (!text) return;
    // A count cut short by a new value leaves an older figure in the node, which React does not rewrite.
    text.nodeValue = String(value);
    if (!value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t0 = performance.now();
    let id = 0;
    const tick = (now: number) => {
      text.nodeValue = String(countAt(value, now - t0, 600));
      if (now - t0 < 600) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [value]);
  return <span ref={ref}>{value}</span>;
}
