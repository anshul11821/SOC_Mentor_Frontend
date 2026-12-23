import { ImageResponse } from "next/og";
import { TOTAL_CHAPTERS, TOTAL_STEPS } from "@/lib/tracks";

// The link-preview card: text only, made at build time. ponytail: no font file is loaded, so it uses ImageResponse's
// built-in sans; add Hanken Grotesk as a font option if the card must match the site's type.

export const alt = "SOC Mentor. Learn alert triage by doing it: read a chapter, work its task, checked the moment you answer.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#0f1729", color: "#ffffff" }}>
        <div style={{ display: "flex", fontSize: 40, fontWeight: 700, letterSpacing: -1 }}>
          <span>soc</span>
          <span style={{ color: "#9db6f3" }}>mentor</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 84, fontWeight: 700, letterSpacing: -3, lineHeight: 1.05 }}>Learn alert triage by doing it.</div>
          <div style={{ display: "flex", marginTop: 28, fontSize: 32, color: "#d6deeb", lineHeight: 1.35 }}>
            Read a chapter, then work its task on alerts, logs and tickets. Checked the moment you answer.
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 26, color: "#8b98b0" }}>
          {`SOC 100 Bridge and SOC 101 Triage: ${TOTAL_CHAPTERS} chapters, ${TOTAL_STEPS} task steps`}
        </div>
      </div>
    ),
    size,
  );
}
