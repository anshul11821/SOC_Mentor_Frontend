/**
 * Differences between testing and production are environment variables read here, never code differences. NEXT_PUBLIC_*
 * values are fixed at build time; next.config.ts refuses a production build with a development API address.
 */
export const APP_ENV = process.env.NEXT_PUBLIC_APP_ENV ?? "development";
export const IS_PRODUCTION = APP_ENV === "production";

/** The API origin (same default as lib/api.ts). */
export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8100";
