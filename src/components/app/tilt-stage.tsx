"use client";

import type { PointerEvent, ReactNode } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { DEPTH, useMedia } from "@/components/landing/use-media";

// The dashboard's lead: one card on the deep-cobalt stage, with the rest of the queue behind it, in real depth. The card
// lies flat at rest, so its text is as sharp as any other; the pointer tilts it a few degrees on a spring and it
// settles back when the pointer leaves. Phones, touch and reduced motion get the same composition, still.
// One of the app's two 3D moments (the other is the account pages' side panel). Do not reuse it on other pages.

const SPRING = { stiffness: 160, damping: 20, mass: 0.6 };
const GHOST = "absolute inset-0 rounded-lg border border-[var(--stage-hair)] bg-[#19264f]";

export function TiltStage({ children, className = "", labelledBy }: { children: ReactNode; className?: string; labelledBy?: string }) {
  const live = useMedia(DEPTH);
  const x = useSpring(useMotionValue(0), SPRING);
  const y = useSpring(useMotionValue(0), SPRING);
  const rotateY = useTransform(x, [-1, 1], [-3.5, 3.5]);
  const rotateX = useTransform(y, [-1, 1], [3, -3]);

  const move = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    x.set(Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1)));
    y.set(Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1)));
  };
  const rest = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <section
      aria-labelledby={labelledBy}
      onPointerMove={live ? move : undefined}
      onPointerLeave={live ? rest : undefined}
      className={`stage relative overflow-hidden rounded-xl px-4 pb-5 pt-11 sm:px-7 sm:pb-7 sm:pt-[52px] ${className}`}
    >
      <div aria-hidden className="stage-grid pointer-events-none absolute inset-0" />
      <div className="relative [perspective:1400px]">
        <motion.div className="relative [transform-style:preserve-3d]" style={live ? { rotateX, rotateY } : undefined}>
          {/* The queue behind the open card: two more, further back. Bars, not words: nothing here is content. */}
          {[2, 1].map((n) => (
            <div key={n} aria-hidden className={GHOST} style={{ transform: `translate3d(0, ${n * -22}px, ${n * -80}px)`, opacity: 1.15 - n * 0.3 }}>
              <span className="absolute left-5 top-[7px] h-1 w-16 rounded-[2px] bg-[var(--stage-edge)]" />
              <span className="absolute right-5 top-[7px] h-1 w-8 rounded-[2px] bg-[var(--stage-edge)]" />
            </div>
          ))}
          <div className="relative rounded-lg border border-[var(--stage-edge)] bg-[var(--stage-raise)] shadow-[0_32px_60px_-30px_rgba(8,14,40,0.65)]">{children}</div>
        </motion.div>
      </div>
    </section>
  );
}
