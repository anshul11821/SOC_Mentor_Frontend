// Runs before React starts (Next's instrumentation-client convention): uncaught browser errors and unhandled promise
// rejections go to Sentry when NEXT_PUBLIC_SENTRY_DSN is set (lib/report-error.ts). A page that fails to render is
// caught by React before it reaches `window`, so app/global-error.tsx reports that one.
import { reportError } from "@/lib/report-error";

window.addEventListener("error", (e) => reportError(e.error ?? e.message, "window"));
window.addEventListener("unhandledrejection", (e) => reportError(e.reason, "promise"));
