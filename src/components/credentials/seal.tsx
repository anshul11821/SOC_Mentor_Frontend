import type { CSSProperties } from "react";
import { TIERS } from "@/lib/soc";
import s from "./certificate-sheet.module.css";

const INK = "#2747ab";
const pt = (r: number, a: number) => `${(100 + r * Math.sin(a)).toFixed(1)} ${(100 - r * Math.cos(a)).toFixed(1)}`;
const closed = (n: number, r: (a: number) => number) => "M" + Array.from({ length: n }, (_, i) => { const a = (i * 2 * Math.PI) / n; return pt(r(a), a); }).join("L") + "Z";
/** The scalloped edge of a stamped seal. */
const EDGE = closed(288, (a) => 95 + 2.6 * Math.cos(36 * a));
/** One closed line of the engraved rosette; the drawing is this line turned, the way a banknote's is cut. */
const PETAL = closed(240, (a) => 74 + 24 * Math.cos(6 * a));

/**
 * The tier's seal. Its ring has one segment for every task of the tier and a segment is lit when that task is passed, so
 * a preview fills in as the learner works and an issued certificate wears it whole. Decorative: the count is in words beside it.
 */
export function Seal({ tier, total, passed, size, dark = false, still = false }: { tier: string; total: number; passed: number; size: number; /** Standing on the cobalt band. */ dark?: boolean; still?: boolean }) {
  const whole = passed >= total, t = TIERS[tier];
  const gap = 0.05, step = (2 * Math.PI) / total;
  const off = dark ? "#5b72b8" : "#c9d5f2", ink = whole ? "#fff" : dark ? "#cfdaf7" : INK;
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" aria-hidden="true" className="relative block shrink-0">
      <path d={EDGE} fill={whole ? INK : dark ? "#2b3f7c" : "#fff"} stroke={whole ? "#1d3687" : off} strokeWidth="1.5" />
      <g fill="none" strokeWidth="9">
        {Array.from({ length: total }, (_, i) => {
          const lit = i < passed;
          return <path key={i} d={`M${pt(80, i * step + gap)}A80 80 0 0 1 ${pt(80, (i + 1) * step - gap)}`} stroke={lit ? (whole ? "#9db6f3" : dark ? "#8fabf6" : "#3d63d9") : off} className={lit && !still ? s.lit : undefined} style={{ "--i": i } as CSSProperties} />;
        })}
      </g>
      <circle cx="100" cy="100" r="66" fill="none" stroke={whole ? "#7f9ef5" : off} strokeWidth="1.2" />
      <g fill={ink} textAnchor="middle" className="font-display" fontWeight="600">
        {/* Small, only the number is legible, so only the number is drawn. */}
        {size < 120 ? <text x="100" y="122" fontSize="62" letterSpacing="-2">{t?.name.split(" ")[1] ?? ""}</text> : <>
          <text x="100" y="78" fontSize="21">{t?.name.split(" ")[0] ?? tier}</text>
          <text x="100" y="121" fontSize="46" letterSpacing="-1.5">{t?.name.split(" ")[1] ?? ""}</text>
          <text x="100" y="144" fontSize="17" fontWeight="500">{t?.volume ?? ""}</text>
        </>}
      </g>
    </svg>
  );
}

/** The engraved rosette behind the seal, and the woven rule round the sheet: line work only, so it prints sharp at any size. */
export function Rosette({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true" className={className} fill="none" stroke="#3d63d9" strokeWidth="0.35">
      {Array.from({ length: 10 }, (_, i) => <path key={i} d={PETAL} transform={`rotate(${i * 6} 100 100)`} />)}
    </svg>
  );
}

const W = 1000, H = 707, M = 20, B = 16; // the sheet, its margin and the width of the woven rule
const wave = (y: number, k: number) => `M0 ${y}q7 ${-k} 14 0t14 0`;
/** The woven rule of the sheet's edge. Four crossing waves on a 28-unit repeat; the corners are small blocks. */
export function Frame() {
  const w = W - 2 * (M + B), h = H - 2 * (M + B);
  const kx = w / (28 * Math.round(w / 28)), ky = h / (28 * Math.round(h / 28));
  const strip = (len: number, k: number, transform: string) => <g transform={`${transform} scale(${k.toFixed(5)} 1)`}><rect width={len / k} height={B} fill="url(#cert-weave)" /></g>;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full">
      <defs>
        <pattern id="cert-weave" width="28" height={B} patternUnits="userSpaceOnUse">
          <g fill="none" stroke={INK} strokeWidth="0.8">{[[8, 13], [8, -13], [8, 7], [8, -7]].map(([y, k]) => <path key={k} d={wave(y, k)} />)}</g>
        </pattern>
      </defs>
      {strip(w, kx, `translate(${M + B} ${M})`)}
      {strip(w, kx, `translate(${M + B} ${H - M - B})`)}
      {strip(h, ky, `translate(${M + B} ${M + B}) rotate(90)`)}
      {strip(h, ky, `translate(${W - M} ${M + B}) rotate(90)`)}
      <g fill="none" stroke={INK} strokeWidth="1.2">
        <rect x={M} y={M} width={W - 2 * M} height={H - 2 * M} /><rect x={M + B} y={M + B} width={w} height={h} />
        {[[M, M], [W - M - B, M], [M, H - M - B], [W - M - B, H - M - B]].map(([x, y]) => <g key={`${x}-${y}`}><rect x={x} y={y} width={B} height={B} fill={INK} /><circle cx={x + B / 2} cy={y + B / 2} r="4" stroke="#fff" /></g>)}
      </g>
    </svg>
  );
}
