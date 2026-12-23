"use client";

import { useEffect, useRef } from "react";

/**
 * A figure that counts up to its value once, when it first appears: 600ms, ease-out. The final value is what is
 * rendered (and read by a screen reader); the count writes straight to the text node, so nothing re-renders.
 * Reduced motion, or a value of 0, shows the figure at once. Set it in `tabular-nums` so the width does not shake.
 */
export function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const text = ref.current?.firstChild;
    if (!text || !value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t0 = performance.now();
    let id = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / 600);
      text.nodeValue = String(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(id);
      text.nodeValue = String(value);
    };
  }, [value]);
  return <span ref={ref}>{value}</span>;
}
