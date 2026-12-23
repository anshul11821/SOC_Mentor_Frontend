"use client";

import { useEffect, useState, type ReactNode } from "react";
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
    return () => io.disconnect();
  }, []);

  return (
    <header className="sticky top-0 z-50 border-b border-[#1a2540] bg-[#070c18]">
      <div className={`${wrap} flex h-16 items-center justify-between gap-3`}>
        <Logo light large />
        <nav aria-label="Sections" className="hidden items-center gap-8 md:flex">
          {LINKS.map(([id, label]) => (
            <Link key={id} href={`/#${id}`} aria-current={here === id ? "true" : undefined} className={css.navlink}>{label}</Link>
          ))}
        </nav>
        <NavAccount dark />
      </div>
    </header>
  );
}

/** Marks its children as seen the first time they come on screen; the CSS draws them in once (landing.module.css). */
export function InView({ className = "", children }: { className?: string; children: ReactNode }) {
  const [seen, setSeen] = useState(false);
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { rootMargin: "0px 0px -15% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [el]);
  return <div ref={setEl} data-seen={seen} className={className}>{children}</div>;
}
