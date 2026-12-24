/**
 * Every fact the legal pages (/privacy, /terms, /cookies), the cookie notice and the footer's operator line depend on.
 * Change it here and every page follows.
 *
 * A value set to `null` renders as "[to be confirmed]" on the public pages. Every missing value is listed, with why
 * the site needs it, in docs/LEGAL_DETAILS_NEEDED.md. The legal text was written by the platform and needs a lawyer's
 * review before launch.
 */

export const TBC = "[to be confirmed]";

/** A value, or the visible placeholder when it has not been filled. */
export const filled = (v: string | null): string => v ?? TBC;

export const LEGAL = {
  /** The legal person that operates SOC Mentor. Owner, 24 Dec 2026: the same company and details as grcmentor.ai. */
  entityName: "Secureitabservices Inc" as string | null,
  /** Where that entity is incorporated or registered, as a phrase: "a company incorporated in ...". */
  entityDescription: "a company incorporated in the State of Delaware, United States" as string | null,
  /** Its registered office address. */
  registeredOffice: "131 Continental Dr, Suite 305, City of Newark, County of New Castle, Delaware 19713, United States" as string | null,
  /** As a phrase: "the laws of ...". */
  governingLaw: "the laws of the State of Delaware, United States" as string | null,
  /** As a phrase: "the courts of ...". */
  jurisdiction: "the state and federal courts located in the State of Delaware" as string | null,
  /** The youngest age at which someone may create an account, as a number in words or digits: "18". */
  minimumAge: "18" as string | null,
  /** Where the database is, as a phrase after "stored in": the region of the Supabase project. */
  hostingLocation: "Ireland, in the European Union" as string | null,
} as const;

export const PRODUCT = "SOC Mentor";

/** The public address, without a trailing slash. Set NEXT_PUBLIC_SITE_URL for a real deployment. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3100").replace(/\/$/, "");
/** The site's name as the pages print it: the host of SITE_URL. */
export const SITE = SITE_URL.replace(/^https?:\/\//, "");

/** Contact addresses: grcmentor.ai's mailbox (owner, 24 Dec 2026) until SOC Mentor has one of its own. */
export const CONTACT = { support: "info@grcmentor.ai" as string | null, privacy: "info@grcmentor.ai" as string | null } as const;

/** Shown on every legal page. Change it whenever a page's substance changes. */
export const LAST_UPDATED = "24 December 2026";

/** The version a learner agrees to at sign-up; the sign-up form sends it. Change it with LAST_UPDATED whenever the
 *  Terms or the Privacy Policy change in substance. */
export const TERMS_VERSION = "2026-12-24";

/** Services that process personal data for the operator. `when` says whether the service is always in use or only once switched on. */
export const PROCESSORS: { name: string | null; does: string; data: string; when: string }[] = [
  { name: "Supabase", does: "Database", data: "Your account, your answers and everything else listed in section 2 is stored there.", when: "Always." },
  { name: "Render", does: "Runs our server", data: "Everything you send to the service and everything it sends back passes through it.", when: "Always." },
  { name: "Vercel", does: "Delivers the website", data: "Your browser's requests for pages, with your IP address. Not your answers or your password.", when: "Always." },
  { name: "SendGrid (Twilio)", does: "Email delivery", data: "Your email address and the message: sign-up codes, password reset codes and the confirmation that an account was deleted. A problem report you send is emailed to our support mailbox, without its picture.", when: "Only when email sending is switched on." },
  { name: "Groq", does: "AI model for the study assistant and for marking written answers", data: "For the study assistant: the question you type, earlier turns of the same conversation and the text of the chapter you have open. For marking: the written answer you submit, with the step's marking rubric. Never your name or email address.", when: "Only when the AI model is switched on, and then only when you ask the study assistant something or submit a written answer." },
];

export const LEGAL_LINKS: [string, string][] = [
  ["Privacy", "/privacy"],
  ["Terms", "/terms"],
  ["Cookies", "/cookies"],
];

/** The footer's one-line operator statement. */
export const companyLine = () => `${PRODUCT} is operated by ${LEGAL.entityName ?? `a legal entity ${TBC}`}.`;

/** localStorage key remembering that the cookie notice was acknowledged (components/cookie-notice.tsx), and the value
 *  it holds. Change COOKIE_NOTICE_VERSION when the Cookie Policy changes, and the notice shows again. */
export const COOKIE_NOTICE_KEY = "soc.cookie-notice.ok";
export const COOKIE_NOTICE_VERSION = "1";

/** The browser-storage key that holds the sign-in token (lib/api.ts). Named here so the Cookie Policy prints the real key. */
export const TOKEN_KEY = "soc_token";
