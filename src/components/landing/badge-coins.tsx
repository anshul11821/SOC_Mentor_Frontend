"use client";

import { useRef } from "react";
import dynamic from "next/dynamic";
import { Medal } from "@/components/app/medal";
import css from "./sections.module.css";
import { DEPTH, useMedia } from "./use-media";

// The badges. Everyone gets the app's own drawn medals, unearned; a desktop with a mouse gets them struck as solid coins:
// plain steel on the face (nobody has earned one here), and the earned blue on the back when you point at one.

const CoinsGL = dynamic(() => import("./coins-gl"), { ssr: false });

export type Badge = [group: string, name: string, rule: string, need: number];

export function BadgeCoins({ badges }: { badges: Badge[] }) {
  const solid = useMedia(DEPTH);
  const list = useRef<HTMLUListElement>(null);
  const over = useRef(-1);
  return (
    <div className="relative">
      <ul ref={list} className={css.coins} data-solid={solid || undefined}>
        {badges.map(([group, name, rule, need], i) => (
          <li key={name} onPointerEnter={() => { over.current = i; }} onPointerLeave={() => { over.current = -1; }}>
            <span className={css.medal}><Medal group={group} earned={false} pct={0} size={72} /></span>
            <p className="mt-3 text-[16px] font-semibold leading-[1.3] text-white">{name}</p>
            <p className="mt-1 text-[13px] leading-[1.5] text-[#b9c3e0]">{rule}</p>
            <p className="mt-1.5 font-mono text-[12px] tabular-nums text-[#9fb0dc]">0 of {need}</p>
          </li>
        ))}
      </ul>
      {solid && <CoinsGL list={list} over={over} />}
    </div>
  );
}
