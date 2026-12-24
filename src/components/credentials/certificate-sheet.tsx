"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import QRCode from "qrcode";
import { TIERS } from "@/lib/soc";
import { fmtDate } from "@/lib/record";

const SERIF = "var(--font-cormorant), 'Cormorant Garamond', Georgia, serif";
const MONO = "var(--font-plex-mono), ui-monospace, monospace";

export const tierLabel = (tier: string) => { const t = TIERS[tier]; return t ? `${t.name} · ${t.volume}` : tier; };

export const CERT_DISCLAIMER =
  "Tasks are checked automatically against an answer key; a written answer may also carry a labelled AI mark. No person reviewed the work, there was no live SOC range, and this is not an accredited qualification.";

export interface CertFacts { chapters: number; startedAt?: number | null; issuedAt: number | null; expiresAt: number | null; distinction: boolean; expired: boolean }

/** One list of figures, printed by the sheet and by the public verify page, so the two cannot disagree. */
export function certStats(c: CertFacts): [string, string][] {
  return [
    ["Tasks passed", String(c.chapters)],
    ["Pass mark", "80% per task"],
    ...(c.startedAt ? [["Started", fmtDate(c.startedAt)] as [string, string]] : []),
    ["Issued", fmtDate(c.issuedAt) || "unknown"],
    [c.expired ? "Expired" : "Expires", fmtDate(c.expiresAt) || "unknown"],
    ...(c.distinction ? [["Distinction", "Every task 90% or more, none started again"] as [string, string]] : []),
  ];
}

/** A real, scannable QR of the verification URL. A printed sheet has no link to click, so the code must resolve. */
export function VerifyQR({ url, size = 96 }: { url: string; size?: number }) {
  const [src, setSrc] = useState("");
  useEffect(() => { QRCode.toDataURL(url, { margin: 1, width: size * 2, errorCorrectionLevel: "M" }).then(setSrc, () => setSrc("")); }, [url, size]);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt={`QR code that opens ${url}`} width={size} height={size} /> : <div style={{ width: size, height: size }} className="rounded border border-dashed border-sky-200" />;
}

export interface CertSheetProps extends CertFacts { name: string; tier: string; id: string; verifyUrl: string }

/** Fixed 1000 x 707 (A4 landscape). Derived output: no signature band, no reviewer block. */
export function CertificateSheet(p: CertSheetProps) {
  const dates = certStats(p).filter(([k]) => ["Started", "Issued", "Expires", "Expired"].includes(k));
  return (
    <div className="cert-sheet relative flex flex-col bg-[#FCFBF6]" style={{ width: 1000, height: 707, padding: 26, color: "#1f346c" }}>
      <div className="flex flex-1 flex-col items-center border-2 border-sky-800/70 px-14 py-9 text-center" style={{ outline: "1px solid rgba(38,68,168,0.35)", outlineOffset: -9 }}>
        <p style={{ fontFamily: MONO, fontSize: 12, letterSpacing: "0.22em" }} className="uppercase text-sky-800">socmentor · certificate of completion</p>
        {p.expired && <p className="mt-2 rounded border border-amber-600 px-3 py-0.5 text-[12px] font-semibold uppercase tracking-widest text-amber-800">Expired</p>}
        {/* The statement sits in the middle of the sheet, between the title line and the facts. */}
        <div className="flex flex-1 flex-col items-center justify-center pb-4">
        <p className="text-[15px] text-slate-600">This certifies that</p>
        <h2 style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 56, lineHeight: 1.05 }} className="mt-2 text-slate-900">{p.name}</h2>
        <p className="mt-5 max-w-[620px] text-[15px] leading-relaxed text-slate-700">
          passed every task in <strong style={{ fontFamily: SERIF, fontSize: 24 }}>{tierLabel(p.tier)}</strong>, {p.chapters} tasks, each checked automatically with a pass mark of 80%.
        </p>
        {p.distinction && <p style={{ fontFamily: SERIF, fontSize: 22, fontWeight: 600 }} className="mt-3 text-sky-800">With distinction</p>}
        </div>
        <dl className={`grid w-full gap-4 text-left ${p.startedAt ? "grid-cols-5" : "grid-cols-4"}`} style={{ fontFamily: MONO, fontSize: 11 }}>
          {dates.concat([["Certificate id", p.id]]).map(([k, v]) => (
            <div key={k} className={k === "Certificate id" ? "col-span-2 break-all" : ""}><dt className="uppercase tracking-wider text-slate-500">{k}</dt><dd className="mt-0.5 text-slate-800">{v}</dd></div>
          ))}
        </dl>
        <div className="mt-5 flex w-full items-end justify-between gap-6 text-left">
          <p className="max-w-[640px] text-[11px] leading-snug text-slate-600">{CERT_DISCLAIMER} Check it at <span style={{ fontFamily: MONO }} className="break-all text-slate-700">{p.verifyUrl}</span></p>
          <VerifyQR url={p.verifyUrl} size={92} />
        </div>
      </div>
    </div>
  );
}

/** Scales a fixed 1000px sheet down to its container. The print CSS removes the transform. */
export function CertStage({ children }: { children: ReactNode }) {
  const stage = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const fit = () => {
      if (!stage.current || !sheet.current) return;
      const k = Math.min(1, stage.current.clientWidth / 1000);
      sheet.current.style.transform = `scale(${k})`;
      sheet.current.style.transformOrigin = "top left";
      stage.current.style.height = `${sheet.current.offsetHeight * k}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    if (stage.current) ro.observe(stage.current);
    return () => ro.disconnect();
  }, []);
  return (
    // A soft lift: a resting shadow and, on a hover-capable pointer, 2px up. Transform only; print removes both.
    <div ref={stage} className="cert-stage relative w-full overflow-hidden rounded-xl border border-slate-200 shadow-[0_10px_28px_-14px_rgba(15,23,42,0.35)] transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none print:shadow-none [@media(hover:hover)_and_(pointer:fine)]:hover:-translate-y-0.5 motion-reduce:[@media(hover:hover)_and_(pointer:fine)]:hover:translate-y-0">
      <div ref={sheet} className="print-area w-[1000px]">{children}</div>
    </div>
  );
}
