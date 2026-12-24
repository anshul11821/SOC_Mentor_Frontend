"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import Link from "next/link";
import { Logo } from "@/components/ui/primitives";
import { NavAccount } from "./account-cta";
import css from "./landing.module.css";

// The landing page's own bar: dark, like the hero under it, and it marks the section you are reading.

const LINKS: [string, string][] = [
  ["lab-step", "A task step"],
  ["desk", "The desk"],
  ["how", "How it works"],
  ["tiers", "Programme"],
  ["faq", "Questions"],
];

export function LandingNav({ wrap }: { wrap: string }) {
  const [here, setHere] = useState("");

  useEffect(() => {
    // every section with an id is watched, so the mark clears over the ones the bar has no link for
    const io = new IntersectionObserver(
      (entries) => { for (const e of entries) if (e.isIntersecting) setHere(e.target.id); },
      { rootMargin: "-45% 0px -55% 0px" },
    );
    document.querySelectorAll("main > section").forEach((s) => io.observe(s));
    // A direct link (/#tiers) is followed before the pinned sections take their full height above it: follow it again.
    const at = location.hash && document.getElementById(location.hash.slice(1));
    const again = at ? requestAnimationFrame(() => at.scrollIntoView({ behavior: "instant" })) : 0;
    return () => { io.disconnect(); cancelAnimationFrame(again); };
  }, []);

  return (
    <header className="sticky top-0 z-50 border-b border-[#1a2540] bg-[#070c18]">
      <div className={`${wrap} flex h-16 items-center justify-between gap-3`}>
        <Logo light large />
        <nav aria-label="Sections" className="hidden items-center gap-8 whitespace-nowrap lg:flex">
          {LINKS.map(([id, label]) => (
            <Link key={id} href={`/#${id}`} aria-current={here === id ? "true" : undefined} className={css.navlink}>{label}</Link>
          ))}
        </nav>
        <NavAccount dark />
      </div>
      <span aria-hidden className={css.progress} />
    </header>
  );
}

/**
 * Marks its children as seen the first time they come on screen; the CSS draws them in once (landing.module.css).
 * It also leans any child with `data-tilt` (its largest lean, in degrees) toward the mouse, with a light under it.
 */
export function InView({ className = "", children }: { className?: string; children: ReactNode }) {
  const [seen, setSeen] = useState(false);
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const leaning = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { rootMargin: "0px 0px -15% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [el]);

  const settle = () => {
    if (leaning.current) { leaning.current.style.transform = ""; delete leaning.current.dataset.lit; }
    leaning.current = null;
  };
  const lean = (e: PointerEvent) => {
    const card = (e.target as Element).closest<HTMLElement>("[data-tilt]");
    if (card !== leaning.current) settle();
    // a card being typed in holds still, and so does everything for a finger or with reduced motion
    if (!card || e.pointerType !== "mouse" || card.matches(":focus-within") || matchMedia("(prefers-reduced-motion: reduce)").matches) return settle();
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    const max = Number(card.dataset.tilt) * 2;
    card.style.transform = `perspective(1100px) rotateX(${(-y * max).toFixed(2)}deg) rotateY(${(x * max).toFixed(2)}deg) translateZ(10px)`;
    card.style.setProperty("--gx", `${((x + 0.5) * 100).toFixed(1)}%`);
    card.style.setProperty("--gy", `${((y + 0.5) * 100).toFixed(1)}%`);
    card.dataset.lit = "";
    leaning.current = card;
  };
  return <div ref={setEl} data-seen={seen} onPointerMove={lean} onPointerLeave={settle} className={className}>{children}</div>;
}
