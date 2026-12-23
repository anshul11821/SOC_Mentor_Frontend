// Class strings shared by the public pages (landing, tracks, legal, 404) and the auth screens. See docs/DESIGN.md.
// A plain module, not a client one, so server and client components can both read the strings.

/** The public pages' content width. */
export const WRAP = "mx-auto w-full max-w-[1200px] px-5 sm:px-8";

const PRESS = "focus-ring inline-flex items-center justify-center rounded-md font-medium whitespace-nowrap no-underline transition-[background-color,transform] duration-150 active:scale-[0.98]";
/** The one primary action of a view. 44px: these pages are read on phones as much as desktops. */
export const BTN = `${PRESS} h-11 px-5 text-[15px] bg-sky-700 text-white hover:bg-sky-800`;
export const BTN_2 = `${PRESS} h-11 px-5 text-[15px] border border-slate-300 bg-white text-slate-900 hover:bg-slate-50`;
/** A text link inside a sentence or on its own line. */
export const LINK = "focus-ring rounded-sm font-medium text-sky-700 underline decoration-sky-300 underline-offset-[3px] hover:decoration-sky-700";

export const H2 = "text-[28px] md:text-[34px] font-semibold tracking-[-0.025em] leading-[1.12] text-slate-900";
export const LEAD = "mt-3 max-w-[62ch] text-[16px] leading-[1.6] text-slate-600";
