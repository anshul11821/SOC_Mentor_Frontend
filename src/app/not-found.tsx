import Link from "next/link";
import { Nav, SiteFooter } from "@/components/landing/chrome";
import { BTN, BTN_2, WRAP } from "@/components/landing/styles";

export const metadata = { title: "Page not found | socmentor" };

/** Any address that matches no page. The public header and footer, what happened, and two ways out. */
export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-[#f5f6f9]">
      <Nav />
      <main className={`${WRAP} flex-1 py-16 md:py-24`}>
        <p className="inline-block rounded-lg bg-[#0f1729] px-3 py-1.5 font-mono text-[13px] text-[#d6deeb]">
          <span className="text-[#8b98b0]">status</span> 404
        </p>
        <h1 className="mt-5 text-[clamp(34px,5vw,48px)] font-bold leading-[1.05] tracking-[-0.03em] text-slate-900">This page does not exist</h1>
        <p className="mt-4 max-w-[52ch] text-[16px] leading-[1.6] text-slate-600">
          The address may be mistyped, or the page may have moved. Your account and your work are not affected.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/" className={BTN}>Go to the home page</Link>
          <Link href="/app" className={BTN_2}>Open my dashboard</Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
