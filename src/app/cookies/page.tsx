import type { Metadata } from "next";
import Link from "next/link";
import { LegalTable, Mail, type LegalSection } from "@/components/landing/legal-page";
import { LegalShell } from "@/components/public/legal-shell";
import { CONTACT, COOKIE_NOTICE_KEY, PRODUCT, TOKEN_KEY } from "@/lib/legal";

// Written by the platform on 8 Dec 2026. The storage table was read from the code that day (lib/api.ts, lib/legal.ts).
// ponytail: the table is kept by hand. When a page starts using a new browser-storage key, add it here.

export const metadata: Metadata = {
  title: "Cookie Policy | SOC Mentor",
  description: "SOC Mentor sets no cookies. This page lists the items it keeps in your browser's storage and what each one is for.",
};

const code = (s: string) => <code className="font-mono text-[12.5px] text-slate-800 break-all">{s}</code>;

const sections: LegalSection[] = [
  {
    id: "summary",
    title: "In short",
    body: (
      <p>
        {PRODUCT} sets <strong>no cookies</strong>. It keeps a small number of items in your browser&apos;s own storage, and each one is
        needed to sign you in, to show the app without delay or to remember a choice you made. There are <strong>no analytics, advertising or tracking cookies</strong>, and
        nothing is shared with advertisers. Because everything here is strictly necessary, we show a notice and do not ask for consent. If we
        ever add anything optional, we will ask first.
      </p>
    ),
  },
  {
    id: "cookies",
    title: "Cookies",
    body: <p>None. Neither the site nor the app sets a cookie, and no outside service is loaded that would set one.</p>,
  },
  {
    id: "storage",
    title: "Browser storage",
    body: (
      <>
        <p>
          Local storage and session storage are small stores kept by your browser for this site only. Unlike a cookie, they are not sent to
          a server with every request. Session storage is cleared when you close the tab.
        </p>
        <LegalTable
          head={["Key", "What it does", "How long"]}
          rows={[
            [code(TOKEN_KEY), "Your sign-in token. The app sends it to our server with each request so the server knows it is you.", "Until you sign out, or until you close the browser if you did not tick Remember me. The token stops working after 7 days."],
            [code("socmentor:upnext-seen:…"), "Which items in the app's Up next list you have already opened, so its badge only lights for new ones.", "Until you clear it."],
            [<>Saved roles on the Matching Jobs page</>, "The role profiles you saved. They are kept in this browser only and are not sent to our server.", "Until you clear it."],
            [code("socq:…"), "A copy of pages you opened in the app, so they do not flash empty when you come back to a tab. Kept in session storage.", "Until you close the tab or sign out."],
            [code(COOKIE_NOTICE_KEY), "That you have seen the storage notice, so it is not shown again.", "Until you clear it."],
          ]}
        />
      </>
    ),
  },
  {
    id: "visits",
    title: "How we count visits",
    body: (
      <p>
        We count visits to our public pages as a daily total on our own server. The count holds the name of the page and the day. It uses no
        cookie and no browser storage, it is not linked to you, and no outside analytics service is involved.
      </p>
    ),
  },
  {
    id: "control",
    title: "Your choices",
    body: (
      <p>
        You can clear or block site data in your browser settings. If you block local storage you will not be able to stay signed in. More on
        how we handle your data is in the <Link href="/privacy">Privacy Policy</Link>. Questions: <Mail to={CONTACT.privacy} />.
      </p>
    ),
  },
];

export default function CookiesPage() {
  return (
    <LegalShell
      path="/cookies"
      title="Cookie Policy"
      intro={<p>What {PRODUCT} keeps in your browser, what each item is for and how long it lasts.</p>}
      sections={sections}
    />
  );
}
