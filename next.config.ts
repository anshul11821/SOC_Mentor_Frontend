import type { NextConfig } from "next";

// NEXT_PUBLIC_* values are baked into the bundle at build time, so a production build with a development address cannot
// be fixed by a restart: refuse to build it at all. See .env.production.example.
const prodApi = process.env.NEXT_PUBLIC_API_URL ?? "";
if (process.env.NEXT_PUBLIC_APP_ENV === "production" && (!prodApi.startsWith("https://") || /localhost|127\.0\.0\.1/.test(prodApi))) {
  throw new Error(`NEXT_PUBLIC_APP_ENV=production needs NEXT_PUBLIC_API_URL set to the https address of the API (not localhost); got "${prodApi}"`);
}

// Content-Security-Policy, built from what the app loads: its own bundle and fonts, the API origin, the Sentry origin
// when a DSN is set, and data:/blob: images (QR code, exported images). 'unsafe-inline' for scripts is the price of a
// static policy: Next's bootstrap scripts are inline, and a nonce would force every page to render dynamically (see
// node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md). 'unsafe-eval' and the dev server's
// websocket are development only.
const isDev = process.env.NODE_ENV === "development";
const originOf = (url: string | undefined): string => {
  try {
    return new URL(url ?? "").origin;
  } catch {
    return "";
  }
};
const apiOrigin = originOf(process.env.NEXT_PUBLIC_API_URL || "http://localhost:8100");
const sentryOrigin = originOf(process.env.NEXT_PUBLIC_SENTRY_DSN);
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' ${apiOrigin} ${sentryOrigin}${isDev ? " ws://localhost:* ws://127.0.0.1:*" : ""}`.trim(),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  // Only beside an https API: against a local http one it would rewrite every API call.
  ...(!isDev && apiOrigin.startsWith("https://") ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  // CSP_REPORT_ONLY=1 at build time turns the policy back to reporting only, should a page break.
  { key: process.env.CSP_REPORT_ONLY === "1" ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};
export default nextConfig;
