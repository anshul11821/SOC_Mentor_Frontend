"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import QRCode from "qrcode";
import { TIERS } from "@/lib/soc";
import { fmtDate } from "@/lib/record";
import { Frame, Rosette, Seal } from "./seal";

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

export interface CertSheetProps extends Omit<CertFacts, "expired"> {
  name: string; tier: string; id: string | null; verifyUrl: string | null; expired?: boolean;
  /** Not issued: how many of the tier's tasks are passed so far. The sheet is then marked as a preview and its facts are blank. */ passed?: number;
}

const Blank = ({ w }: { w: string }) => <span className="mt-2 block h-2.5 rounded-[2px] bg-[#dbe4f8]" style={{ width: w }} />;

/** Fixed 1000 x 707 (A4 landscape). Derived output: no signature band, no reviewer block. */
export function CertificateSheet({ passed, ...p }: CertSheetProps) {
  const preview = passed !== undefined;
  const facts: [string, string][] = [
    ...(preview ? ["Started", "Issued", "Expires"].map((k): [string, string] => [k, k === "Started" ? fmtDate(p.startedAt) : ""]) : certStats({ ...p, expired: !!p.expired }).filter(([k]) => ["Started", "Issued", "Expires", "Expired"].includes(k))),
    ["Certificate id", p.id ?? ""],
  ];
  // A long name steps down rather than pushing the statement off the sheet.
  const size = p.name.length > 34 ? 46 : p.name.length > 22 ? 54 : 68;
  return (
    <div data-paper className="cert-sheet relative overflow-hidden bg-white [print-color-adjust:exact]" style={{ width: 1000, height: 707, color: "#1b2c66", backgroundImage: "radial-gradient(ellipse at 78% 42%, #edf2ff, #fbfcff 62%)" }}>
      <Frame />
      {preview && <p className="font-display absolute left-0 top-[272px] w-full -rotate-[24deg] text-center text-[176px] font-semibold leading-none tracking-[0.04em] text-[#3d63d9] opacity-[0.09]">PREVIEW</p>}
      {/* Inside the woven rule: the rosette runs under it and is cut there. */}
      <div className="absolute inset-[37px] flex flex-col overflow-hidden px-[35px] pb-[19px] pt-[25px]">
        <div className="flex items-center justify-between">
          <p className="relative flex items-baseline text-[24px] font-semibold tracking-[-0.02em] text-slate-900">soc<span className="text-[#2747ab]">mentor</span><span className="ml-1 h-2 w-2 self-center rounded-full bg-[#2747ab]" /></p>
          <p className="font-display w-[270px] text-center text-[17px] font-semibold">Certificate of completion</p>
        </div>
        <div className="flex flex-1 items-center gap-8">
          <div className="relative min-w-0 flex-1">
            <p className="text-[18px] text-[#46557d]">This certifies that</p>
            <h2 style={{ fontFamily: SERIF, fontWeight: 700, fontSize: size, lineHeight: 0.98 }} className="mt-2 text-slate-900 [overflow-wrap:anywhere]">{p.name}</h2>
            <p className="mt-6 text-[18px] text-[#46557d]">passed every task in</p>
            <p className="font-display mt-1.5 text-[36px] font-semibold leading-tight tracking-[-0.02em] text-[#2747ab]">{tierLabel(p.tier)}</p>
            <p className="mt-2 max-w-[460px] text-[16px] leading-[1.5] text-[#46557d]">{p.chapters} tasks, each checked automatically with a pass mark of 80%.</p>
            {p.distinction && <p className="font-display mt-3 text-[19px] font-semibold text-[#1b2c66]">With distinction</p>}
          </div>
          <div className="relative grid w-[270px] shrink-0 place-items-center">
            <Rosette className="absolute left-1/2 top-1/2 h-[430px] w-[430px] max-w-none -translate-x-1/2 -translate-y-1/2 opacity-50" />
            <Seal tier={p.tier} total={p.chapters} passed={passed ?? p.chapters} size={252} />
            {preview && <p className="absolute top-full mt-3.5 whitespace-nowrap rounded-md bg-[#1b2c66] px-4 py-2 text-[16px] font-semibold text-white">Preview, not issued</p>}
            {p.expired && <p className="absolute top-full mt-3.5 rounded-md border-2 border-amber-600 bg-white px-4 py-1.5 text-[16px] font-semibold text-amber-800">Expired</p>}
          </div>
        </div>
        <div className="relative flex items-end gap-8 border-t border-[#b9c8ee] pt-5">
          <div className="min-w-0 flex-1">
            <dl className="flex gap-9">
              {facts.map(([k, v]) => <div key={k} className="min-w-[92px] last:min-w-0 last:flex-1"><dt className="text-[13px] text-[#46557d]">{k}</dt><dd style={{ fontFamily: MONO }} className="mt-0.5 whitespace-nowrap text-[14px] font-medium text-slate-900">{v || <Blank w={k === "Certificate id" ? "190px" : "88px"} />}</dd></div>)}
            </dl>
            <p className="mt-4 text-[12px] leading-[1.45] text-[#46557d]">{CERT_DISCLAIMER}{p.verifyUrl && <> Check it at <span style={{ fontFamily: MONO }} className="inline-block text-slate-900 [overflow-wrap:anywhere]">{p.verifyUrl}</span></>}</p>
          </div>
          <div className="grid w-[270px] shrink-0 place-items-center">
            {p.verifyUrl ? <VerifyQR url={p.verifyUrl} size={104} /> : <span className="grid h-[104px] w-[104px] place-items-center rounded border-2 border-dashed border-[#b9c8ee] text-center text-[13px] leading-tight text-[#46557d]">QR code when issued</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Scales the fixed 1000px sheet to the width of its container. The print CSS removes the transform. */
export function CertStage({ children }: { children: ReactNode }) {
  const stage = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const fit = () => {
      if (!stage.current || !sheet.current) return;
      const k = stage.current.clientWidth / 1000;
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
    <div ref={stage} className="cert-stage relative w-full overflow-hidden rounded-md border border-slate-200 shadow-[0_18px_36px_-20px_rgba(20,31,66,0.5)] transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none print:shadow-none [@media(hover:hover)_and_(pointer:fine)]:hover:-translate-y-0.5 motion-reduce:[@media(hover:hover)_and_(pointer:fine)]:hover:translate-y-0">
      <div ref={sheet} className="print-area w-[1000px]">{children}</div>
    </div>
  );
}
