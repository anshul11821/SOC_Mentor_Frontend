"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import type { FieldMode } from "./hero-field-gl";
import { AlertConsole } from "./lab-demo";
import css from "./landing.module.css";
import { pointer } from "./pointer";
import { DEPTH, useMedia } from "./use-media";

// The hero's legible layer: ALR-2101 as real text, set in depth with CSS 3D and tilted a few degrees by the pointer
// on a spring, with a light that follows it. It swings in once on load and leans back as the hero scrolls away. Two blank cards behind it are the queue every visitor sees; the WebGL field adds the far distance.

const FieldGL = dynamic(() => import("./hero-field-gl"), { ssr: false });

/** The far queue. Mounts only on a desktop with a fine pointer and motion allowed; otherwise nothing is loaded. */
export function HeroField({ mode }: { mode?: FieldMode }) {
  return useMedia(DEPTH) ? <FieldGL mode={mode} /> : null;
}

const SPRING = { stiffness: 90, damping: 18, mass: 0.6 };

export function HeroCard() {
  const live = useMedia(DEPTH);
  const px = useSpring(useMotionValue(0), SPRING);
  const py = useSpring(useMotionValue(0), SPRING);
  const rotateY = useTransform(px, [-1, 1], [-17, -9]);
  const rotateX = useTransform(py, [-1, 1], [8, 2]);
  const glareX = useTransform(px, [-1, 1], ["-45%", "45%"]); // the light on the card moves with the pointer
  const glareY = useTransform(py, [-1, 1], ["-45%", "45%"]);

  useEffect(() => {
    if (!live) return;
    const move = (e: PointerEvent) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
      px.set(pointer.x);
      py.set(pointer.y);
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [live, px, py]);

  return (
    <div className={css.stage}>
      <motion.div className={css.tilt} style={{ rotateX, rotateY }}>
        {[2, 1].map((n) => (
          <div key={n} aria-hidden className={css.ghostCard} style={{ transform: `translate3d(${n * 34}px, ${n * -30}px, ${n * -150}px)`, opacity: 0.75 - n * 0.2 }}>
            <i style={{ width: "30%" }} /><i style={{ width: "62%", height: 12 }} /><i style={{ width: "80%" }} /><i style={{ width: "54%" }} /><i style={{ width: "70%" }} />
          </div>
        ))}
        <AlertConsole arrive className={css.front} />
        <div aria-hidden className={css.glare}><motion.i style={{ x: glareX, y: glareY }} /></div>
      </motion.div>
    </div>
  );
}
