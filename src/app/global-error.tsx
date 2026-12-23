"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/report-error";

/** A page that failed to render. Next shows its own "This page couldn't load" without this file; this one says the
 *  same and also reports the error (lib/report-error.ts), which never reaches `window` once React has caught it.
 *  It replaces the root layout, so it carries its own html and body and no stylesheet. */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => reportError(error, "render"), [error]);
  const button = { padding: "10px 16px", borderRadius: 6, fontSize: 14, fontWeight: 500, cursor: "pointer" } as const;
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif", color: "#0d1526", background: "#f5f6f9" }}>
        <title>This page could not load</title>
        <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
          <div style={{ maxWidth: 420 }}>
            <h1 style={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.02em", margin: 0 }}>This page could not load</h1>
            <p style={{ fontSize: 14, lineHeight: 1.55, color: "#475569", margin: "8px 0 16px" }}>
              Your saved work is safe. Reload to try again, or go back to the page you came from.
            </p>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" onClick={() => window.location.reload()} style={{ ...button, border: "1px solid #2644a8", background: "#2644a8", color: "#fff" }}>Reload</button>
              <button type="button" onClick={() => window.history.back()} style={{ ...button, border: "1px solid #cbd5e1", background: "#fff", color: "#0d1526" }}>Back</button>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
