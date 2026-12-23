import type { Metadata } from "next";
import Link from "next/link";
import { Fill, Mail, type LegalSection } from "@/components/landing/legal-page";
import { LegalShell } from "@/components/public/legal-shell";
import { CONTACT, LEGAL, PRODUCT, SITE } from "@/lib/legal";

// Written by the platform from what the product does on 8 Dec 2026. Not reviewed by a lawyer: see
// docs/LEGAL_DETAILS_NEEDED.md. There is no payment, so there is no payment or refund section; add both before
// anything is sold.

export const metadata: Metadata = {
  title: "Terms of Service | SOC Mentor",
  description: "The terms that apply when you use SOC Mentor: your account, how work is checked, what a certificate is, and our responsibilities.",
};

const sections: LegalSection[] = [
  {
    id: "about",
    title: "About these terms",
    body: (
      <>
        <p>
          These terms are an agreement between you and <Fill v={LEGAL.entityName} />{" "}(&ldquo;we&rdquo;, &ldquo;us&rdquo;), for your use of{" "}
          {PRODUCT} at {SITE} and in its app. By creating an account you accept them. Our <Link href="/privacy">Privacy Policy</Link> and{" "}
          <Link href="/cookies">Cookie Policy</Link> form part of them.
        </p>
        <p>If you live in a country whose consumer law gives you rights these terms cannot remove, nothing here takes those rights away.</p>
      </>
    ),
  },
  {
    id: "service",
    title: "What the service is",
    body: (
      <>
        <p>
          {PRODUCT} is a training programme in security operations for people aiming at a first SOC analyst job. Each chapter is a reading and
          a task. A task is a set of steps on alerts, logs and tickets shown on the page.
        </p>
        <p>
          <strong>The tasks are a simulation.</strong>{" "}All task data was written for the platform. The organisations, people, alerts, logs
          and incidents in it are invented, and any resemblance to a real organisation or person is coincidental. There is no live SOC range:
          you do not connect to real security tools or to any real network.
        </p>
        <p>
          It is training, not advice. Nothing in the programme, its results, the study assistant, the detection rules or a certificate is
          professional security, legal or incident-response advice, and none of it promises you a job.
        </p>
      </>
    ),
  },
  {
    id: "account",
    title: "Your account",
    body: (
      <ul>
        <li>You must be <Fill v={LEGAL.minimumAge} /> or over and able to enter a binding agreement.</li>
        <li>Give your real name and keep it up to date. It appears on your certificate as you enter it.</li>
        <li>An account is for one person. Keep your password to yourself. You are responsible for what happens under your account.</li>
        <li>Tell us at <Mail to={CONTACT.support} /> straight away if you think someone else has used your account.</li>
      </ul>
    ),
  },
  {
    id: "cost",
    title: "Cost",
    body: (
      <p>
        {PRODUCT} is free to use today. We do not take payment and we do not ask for card details. If we introduce a paid plan, we will change
        these terms first, tell you before it takes effect, and never charge you without your clear agreement.
      </p>
    ),
  },
  {
    id: "checking",
    title: "How your work is checked",
    body: (
      <>
        <p>
          <strong>Checking is automatic and no person reviews your work.</strong>{" "}Each answer is compared with an answer key the moment you
          submit it. A written answer may be marked by an AI model, and the mark is labelled as the model&apos;s; everything else is marked against the key. When the model is off or cannot be reached, a written answer is checked for the facts it must name, not for their quality. The marking rules
          are set out in the app&apos;s User Guide.
        </p>
        <p>
          Results are worked out mechanically from what you submit. They can be wrong, and a result is a measure of this programme&apos;s
          exercises, not of your professional competence. If you think a result is wrong, send a problem report from the app or write to{" "}
          <Mail to={CONTACT.support} />. We may correct a result that was worked out in error.
        </p>
        <p>
          <strong>The study assistant, where it is switched on, is software and not a person.</strong>{" "}It can be mistaken, incomplete or out
          of date. Check what it tells you against the chapter before relying on it.
        </p>
      </>
    ),
  },
  {
    id: "certificate",
    title: "Certificates",
    body: (
      <>
        <p>
          A certificate for a tier is available when you have passed every task of that tier. For SOC 101 it also needs a passed capstone shift and a passed L1 triage exam. It is a{" "}
          <strong>training credential from {PRODUCT}</strong>{" "}stating that you did so.
        </p>
        <p>
          It is <strong>not</strong>{" "}an accredited qualification, a licence or a vendor certification, and it is not issued or endorsed by
          any awarding, accreditation or certification body. You must not describe it as any of those.
        </p>
        <p>
          Each certificate has a public verification link and is valid for 3 years from issue. After that it still verifies, marked as
          expired. A certificate is deleted with your account, and its link then says the credential is not available. We may withdraw a
          certificate that was obtained by copying, sharing answers, letting someone else do the work, or any other breach of these terms.
        </p>
      </>
    ),
  },
  {
    id: "rules",
    title: "The detection rule library",
    body: (
      <p>
        The detection rules in the app are study material and are marked experimental. They have not been tuned for any real environment. If
        you use one outside the programme, you do so at your own risk, and you are responsible for testing it first.
      </p>
    ),
  },
  {
    id: "use",
    title: "Acceptable use",
    body: (
      <>
        <p>You agree not to:</p>
        <ul>
          <li>submit work that is not your own, share answers, or publish the programme&apos;s answer keys;</li>
          <li>share, resell or lend your account;</li>
          <li>copy, scrape or redistribute the programme&apos;s content, or use it to build a competing product or to train AI models;</li>
          <li>probe, overload or work around the security of the service or its rate limits;</li>
          <li>use what you learn here against systems you do not own or have no written permission to test;</li>
          <li>try to make the study assistant produce harmful, unlawful or abusive content;</li>
          <li>upload anything unlawful or malicious, or any real incident data, or personal or confidential data about other people.</li>
        </ul>
      </>
    ),
  },
  {
    id: "ip",
    title: "Intellectual property",
    body: (
      <>
        <p>
          <strong>Our content is ours.</strong>{" "}The programme, its chapters, tasks, answer keys, guides, software and design belong to us or
          our licensors. We give you a personal, non-transferable licence to use them for your own training while you have an account.
        </p>
        <p>
          <strong>Other people&apos;s names belong to them.</strong>{" "}Product names, log formats and frameworks named in the programme, such
          as MITRE ATT&amp;CK and Sigma, belong to their owners. We are not affiliated with, or endorsed by, any of them.
        </p>
        <p>
          <strong>Your work is yours.</strong>{" "}You keep the rights in what you write. You give us a licence to store, process, check and
          display it to run the service for you, including in your CV section, badges and certificate.
        </p>
      </>
    ),
  },
  {
    id: "availability",
    title: "Availability and changes to the service",
    body: (
      <p>
        We work to keep {PRODUCT} available but do not promise it will be uninterrupted or error-free. The service is new. We may change, add
        or remove features and content, including task content and marking, to improve the programme or keep it accurate.
      </p>
    ),
  },
  {
    id: "termination",
    title: "Suspension and closing your account",
    body: (
      <>
        <p>
          You can stop using {PRODUCT} at any time and delete your account from Settings. Deleting it deletes your work as the{" "}
          <Link href="/privacy">Privacy Policy</Link> describes and cannot be undone.
        </p>
        <p>We may suspend or close an account that breaches these terms, after warning you where that is reasonable.</p>
      </>
    ),
  },
  {
    id: "liability",
    title: "Our liability",
    body: (
      <>
        <p>
          The service is provided &ldquo;as is&rdquo; and free of charge. To the extent the law allows, we are not liable for indirect or
          consequential loss, lost opportunities or earnings, or decisions you or others make based on the programme, its results, the study
          assistant, the detection rules or a certificate.
        </p>
        <p>
          Nothing in these terms limits liability for death or personal injury caused by negligence, for fraud, or for anything else the law
          does not allow to be limited.
        </p>
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes to these terms",
    body: (
      <p>
        We may update these terms and will change the date at the top. If a change materially affects you, we will tell you by email or in the
        app before it takes effect. If you do not accept it, you can delete your account before then.
      </p>
    ),
  },
  {
    id: "law",
    title: "Governing law and disputes",
    body: (
      <p>
        These terms are governed by <Fill v={LEGAL.governingLaw} />, and disputes go to <Fill v={LEGAL.jurisdiction} />. Nothing in these terms
        removes a right you have as a consumer under the law of your own country: if that law lets you bring a claim in your local courts, or
        gives you protection these terms cannot exclude, you keep it. Please write to <Mail to={CONTACT.support} /> first. Most problems can be
        settled without a dispute.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    body: (
      <p>
        {PRODUCT} is operated by <Fill v={LEGAL.entityName} />, <Fill v={LEGAL.entityDescription} />, registered office{" "}
        <Fill v={LEGAL.registeredOffice} />. Support: <Mail to={CONTACT.support} />.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalShell
      path="/terms"
      title="Terms of Service"
      intro={<p>The rules for using {PRODUCT}: your account, how your work is checked and the limits of that, what a certificate is, and what each of us is responsible for.</p>}
      sections={sections}
    />
  );
}
