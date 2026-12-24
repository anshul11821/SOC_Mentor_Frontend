import type { ReactNode } from "react";

/**
 * A badge medal in SVG (SOC Mentor has no badge art). One colour, the accent: the glyph says the category, the fill
 * says the state. Earned: filled. In progress: outline with a sweep of its progress. Not started: outline only.
 * Decorative: the badge's name and state sit in text beside it.
 */
const GLYPH: Record<string, ReactNode> = {
  Progress: <path d="M12 3l2.6 5.6 6 .8-4.4 4.2 1.1 6L12 16.7 6.7 19.6l1.1-6L3.4 9.4l6-.8z" />,
  Tiers: <path d="M5 19h14M7 19v-6M12 19V7M17 19v-9" />,
  Craft: <path d="M5 13l4 4L19 7" />,
  Playbooks: <path d="M5 4h11l3 3v13H5zM8 11h8M8 15h6" />,
  "ATT&CK": <><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2.5" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></>,
};
const FILL = "#2644a8"; // sky-700
const DEEP = "#1a2f7a";

export function Medal({ group, earned, pct, size = 64 }: { group: string; earned: boolean; pct: number; size?: number }) {
  const c = 2 * Math.PI * 26;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
      <path d="M22 4h8l4 14h-9zM42 4h-8l-4 14h9z" fill={earned ? DEEP : "#cbd5e1"} />
      <circle cx="32" cy="36" r="22" fill={earned ? FILL : "#fff"} stroke={earned ? DEEP : "#cbd5e1"} strokeWidth="2" strokeDasharray={earned ? undefined : "3 3"} />
      {!earned && pct > 0 && (
        <circle cx="32" cy="36" r="26" fill="none" stroke={FILL} strokeWidth="3" strokeLinecap="round" strokeDasharray={`${(pct / 100) * c} ${c}`} transform="rotate(-90 32 36)" />
      )}
      <g transform="translate(20 24)" fill="none" stroke={earned ? "#fff" : "#64748b"} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{GLYPH[group] ?? GLYPH.Progress}</g>
    </svg>
  );
}
