import Link from "next/link";
import type { ReactNode } from "react";
import type { IconName } from "./icon";

// ponytail: SOC has no lib/tones.ts, so the bar tones live here; "indigo" is kept as an alias of sky for GRC callers.
const BAR_TONES = {
  sky: "bg-sky-700",
  indigo: "bg-sky-700",
  violet: "bg-violet-500",
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
  slate: "bg-slate-300",
} as const;

/** The socmentor mark: a text monogram (SOC has no logo image). */
export function BrandMark({ size = 36, className = "" }: { size?: number; className?: string }) {
  return (
    <span
      role="img"
      aria-label="SOC Mentor"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      className={`inline-grid place-items-center rounded-lg bg-sky-800 font-semibold tracking-[-0.03em] text-white ${className}`}
    >
      sm
    </span>
  );
}

/** The socmentor wordmark. */
export function Logo({ light = false, large = false }: { light?: boolean; /** The public site's bar: a size up. */ large?: boolean }) {
  const size = large ? "text-[22px] md:text-[24px]" : "text-[18px]";
  return (
    <Link href="/" className="focus-ring rounded-md flex items-baseline gap-0 no-underline">
      <span className={`${size} font-semibold tracking-[-0.02em] ${light ? "text-white" : "text-slate-900"}`}>soc</span>
      <span className={`${size} font-semibold tracking-[-0.02em] ${light ? "text-sky-300" : "text-sky-700"}`}>mentor</span>
      <span className={`ml-1 rounded-full ${light ? "bg-sky-300" : "bg-sky-700"} self-center mt-1 ${large ? "w-2 h-2" : "w-1.5 h-1.5"}`} />
    </Link>
  );
}

/** Standard dashboard/surface card. */
export function Card({
  className = "",
  children,
  pad = true,
}: {
  className?: string;
  children: ReactNode;
  pad?: boolean;
}) {
  // A hairline, no shadow: a card sits on the page, it does not float (DESIGN.md rules 2 and 3).
  return <div className={`rounded-xl border border-slate-200 bg-white ${pad ? "p-5" : ""} ${className}`}>{children}</div>;
}

/** Thin progress bar. `draw` fills it once, when it first appears (`draw-once` in globals.css); the size is the same either way. */
export function Bar({
  pct,
  tone = "sky",
  className = "",
  draw = false,
}: {
  pct: number;
  tone?: keyof typeof BAR_TONES;
  className?: string;
  draw?: boolean;
}) {
  return (
    <div className={`h-1.5 overflow-hidden rounded-full bg-slate-200 ${className}`}>
      <div className={`h-full rounded-full ${BAR_TONES[tone]} ${draw ? "draw-once" : ""}`} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </div>
  );
}

/** Circular progress ring. */
export function Ring({
  pct,
  size = 132,
  stroke = 12,
  children,
}: {
  pct: number;
  size?: number;
  stroke?: number;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#dae1eb" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="#2644a8"
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${(pct / 100) * c} ${c}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

/** Section heading with optional sub copy. `eyebrow` and `icon` are accepted and not drawn: no label sits above a heading (DESIGN.md rule 4). */
export function SectionHead({
  children,
  sub,
  center = true,
  dark = false,
}: {
  eyebrow?: string;
  icon?: IconName;
  children: ReactNode;
  sub?: string;
  center?: boolean;
  /** Light text for use on a dark section background. */
  dark?: boolean;
}) {
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : ""}>
      <h2 className={`text-[28px] font-semibold leading-[1.1] tracking-[-0.03em] md:text-[34px] ${dark ? "text-white" : "text-slate-900"}`} style={{ textWrap: "balance" }}>
        {children}
      </h2>
      {sub && (
        <p className={`mt-3 text-[15px] leading-[1.7] ${dark ? "text-slate-300" : "text-slate-600"}`} style={{ textWrap: "pretty" }}>
          {sub}
        </p>
      )}
    </div>
  );
}
