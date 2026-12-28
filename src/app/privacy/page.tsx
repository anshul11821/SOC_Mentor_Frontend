import type { Metadata } from "next";
import Link from "next/link";
import { Fill, LegalTable, Mail, type LegalSection } from "@/components/landing/legal-page";
import { LegalShell } from "@/components/public/legal-shell";
import { CONTACT, LEGAL, PROCESSORS, PRODUCT, SITE } from "@/lib/legal";

// Written by the platform from what the product does on 8 Dec 2026. Not reviewed by a lawyer: see
// docs/LEGAL_DETAILS_NEEDED.md. Every fact about the operator comes from lib/legal.ts.

export const metadata: Metadata = {
  title: "Privacy Policy | SOC Mentor",
  description: "What personal data SOC Mentor holds, why, who processes it, how long it is kept and how to use your rights.",
};

const sections: LegalSection[] = [
  {
    id: "who",
    title: "Who we are",
    body: (
      <>
        <p>
          {PRODUCT} ({SITE}) is operated by <Fill v={LEGAL.entityName} />, <Fill v={LEGAL.entityDescription} />, registered office{" "}
          <Fill v={LEGAL.registeredOffice} />. It decides why and how your personal data is used. The GDPR calls that role the
          &ldquo;controller&rdquo;. Other countries&apos; laws have their own names for it.
        </p>
        <p>Privacy questions and requests: <Mail to={CONTACT.privacy} />.</p>
      </>
    ),
  },
  {
    id: "data",
    title: "What we hold about you",
    body: (
      <>
        <p>We collect only what the programme needs. Almost all of it comes from you. The rest is created as you use the service.</p>
        <LegalTable
          head={["What", "Includes"]}
          rows={[
            ["Account", "Your name, your email address and your password. The password is stored only as a one-way scrypt hash, so we cannot read it. Also whether your email is confirmed, and which version of the terms you accepted and when."],
            ["Profile", "Your country, and the fields you choose to give: city, phone number, qualification, LinkedIn profile link and timezone. You can change them in Settings, and clear the optional ones."],
            ["Task answers and results", "Every answer you give to a task step, your reply to the task's message in Mail, when you gave them, the result worked out from them, when you submitted the task, and how many times you started a task again."],
            ["Certificates", "When you pass every task of a tier (for SOC 101, also the capstone shift and the L1 triage exam): your name, the tier, summary figures from your record, a credential id, and the issue and expiry dates. See section 8."],
            ["Public CV link", "Only if you switch it on: a link that shows your CV page to anyone who has it. See section 8."],
            ["Problem reports", "Only if you send one: the note you write, the page you were on, and a screenshot if you choose to add one."],
            ["Study assistant questions", "Only if the study assistant is switched on and you use it: each question you ask and the chapter you asked it on. See section 4."],
            ["Page-visit counts", "A daily total of visits to our public pages. It holds the page and the day and nothing about you. No cookie is used."],
            ["Security signals", "Your IP address, held in the server's memory for a short time to limit repeated sign-in attempts."],
          ]}
        />
        <p>
          We do not ask for, and ask you not to give us, payment details, government identity numbers or special-category data (health, religion,
          ethnicity, sexual life, biometrics). The organisations, people and incidents in the tasks are invented. Do not paste real incident data
          or other people&apos;s personal data into an answer or a report.
        </p>
      </>
    ),
  },
  {
    id: "use",
    title: "Why we use it, and our lawful basis",
    body: (
      <>
        <p>
          Where the GDPR or UK GDPR applies, each use rests on one of these bases. Where another country&apos;s law asks for consent, we rely on
          the consent you give at sign-up and on the other grounds that law allows, such as performing our agreement with you.
        </p>
        <LegalTable
          head={["Purpose", "Lawful basis (GDPR / UK GDPR)"]}
          rows={[
            ["Create and run your account, give you the programme, save your answers, check them and build your record, CV section, badges and certificate", "Contract (Art. 6(1)(b))"],
            ["Publish a certificate's verification page", "Contract: verification is part of what a certificate is (Art. 6(1)(b))"],
            ["Answer a question you put to the study assistant", "Contract (Art. 6(1)(b))"],
            ["Send you sign-up codes, password reset codes and the confirmation that your account was deleted", "Contract (Art. 6(1)(b))"],
            ["Publish your CV page, when you switch its public link on", "Your choice. You can switch it off at any time"],
            ["Limit repeated sign-in attempts and keep the service secure", "Legitimate interest in preventing abuse (Art. 6(1)(f))"],
            ["Fix problems you report, count page visits and improve the programme", "Legitimate interest (Art. 6(1)(f))"],
          ]}
        />
        <p>
          We do not sell your personal data. We do not share it for advertising. We do not use it to profile you for marketing, and we send no
          marketing email.
        </p>
      </>
    ),
  },
  {
    id: "automated",
    title: "Automated checking and the study assistant",
    body: (
      <>
        <p>
          <strong>Your work is checked by software alone.</strong>{" "}Each answer is compared with an answer key held on our server, the moment
          you submit it. A written answer may be marked by an AI model, and the mark is labelled as the model&apos;s. Everything else is marked
          against the key. When the model is off or cannot be reached, a written answer is checked for the facts it must name, not for its
          quality. No person reviews or marks your work.
        </p>
        <p>
          The results decide whether you pass a task and whether a certificate is issued. If you think a result is wrong, send a problem report
          from the app or write to <Mail to={CONTACT.support} />, and a person will look into it. You can also ask us how a result was reached
          (see section 9).
        </p>
        <p>
          <strong>The study assistant is optional and is software.</strong>{" "}It may be switched off. When it is on and you ask it something,
          your question and the text of the chapter you have open are sent to an AI model provider, Groq, to produce the reply. Your email
          address is never sent. We keep a record of the questions asked, to count them against your allowance and to see how the assistant
          is used. The assistant does not mark your work and its replies can be wrong.
        </p>
      </>
    ),
  },
  {
    id: "processors",
    title: "Who processes it for us",
    body: (
      <>
        <p>These service providers process personal data on our behalf, or will once they are in use:</p>
        <LegalTable head={["Provider", "Role", "What it handles", "When"]} rows={PROCESSORS.map((p) => [<Fill key="n" v={p.name} />, p.does, p.data, p.when])} />
        <p>
          The people who run {PRODUCT} can see your account, your record, the problem reports you send and the questions you put to the study
          assistant, in order to run and support the service. They cannot see your password.
        </p>
        <p>
          We may also disclose data when the law requires it, to protect our rights or the safety of others, or to a buyer if the service is
          sold, in which case this policy continues to apply to your data.
        </p>
      </>
    ),
  },
  {
    id: "transfers",
    title: "Where your data is kept, and transfers abroad",
    body: (
      <>
        <p>
          Your data is stored in <Fill v={LEGAL.hostingLocation} />. {PRODUCT} is offered online, so your data may be stored or processed
          outside the country you live in, including where our providers in section 5 operate.
        </p>
        <p>
          When data leaves the European Economic Area, the UK or another country with transfer rules, we rely on an adequacy decision where one
          exists, and otherwise on the European Commission&apos;s Standard Contractual Clauses (with the UK Addendum) or the provider&apos;s
          equivalent safeguards. You can ask us for a copy of the safeguards that apply.
        </p>
      </>
    ),
  },
  {
    id: "retention",
    title: "How long we keep it",
    body: (
      <ul>
        <li><strong>Account, profile, answers and results:</strong>{" "}for as long as your account exists. Delete your account and they are deleted at once.</li>
        <li><strong>Answers to a task you start again:</strong>{" "}deleted when you start it again. The number of attempts is kept.</li>
        <li><strong>Certificates:</strong>{" "}valid for 3 years from issue, and still verifiable after that, marked as expired. A certificate is deleted with your account, and its public link then says the credential is not available.</li>
        <li><strong>Problem reports, screenshots and study assistant questions:</strong>{" "}for as long as your account exists, unless we delete a report sooner.</li>
        <li><strong>Sign-up and password reset codes:</strong>{" "}a code stops working after a short time or once it is used.</li>
        <li><strong>Page-visit counts:</strong>{" "}kept as daily totals. They hold nothing about you.</li>
        <li><strong>Sign-in:</strong>{" "}the sign-in token is kept in your browser. It stops working after 7 days, when you sign out, or when you change your password.</li>
      </ul>
    ),
  },
  {
    id: "certificates",
    title: "What is public: certificates and the CV link",
    body: (
      <>
        <p>
          <strong>A certificate is public by design.</strong>{" "}It has a verification link so that an employer can check it. Anyone with the
          link can see the holder&apos;s name, the tier, the number of tasks, the credential id, whether it was passed with distinction, and
          the issue and expiry dates. Nothing else about you is shown: not your email address, not your scores for each task and not your
          answers. You decide who you give the link to. An expired certificate still verifies, marked as expired.
        </p>
        <p>
          <strong>Your CV page is private unless you switch its public link on.</strong>{" "}When it is on, anyone with the link can see your
          name, your city and country, your qualification, your LinkedIn link, the tasks you passed with their scores, and your certificates.
          It never shows your email address or phone number. Switch it off in the app and the link stops working.
        </p>
      </>
    ),
  },
  {
    id: "rights",
    title: "Your rights, and how to use them",
    body: (
      <>
        <p>
          <strong>In the app:</strong>{" "}in Settings you can correct your name and profile, download your data as a file, and delete your
          account. Deletion needs your email address and password, happens at once and cannot be undone. We send one email to confirm it.
        </p>
        <p>
          <strong>By email:</strong>{" "}write to <Mail to={CONTACT.privacy} /> from the address on your account. We may ask you to confirm who
          you are. We answer within one month, and tell you if we need longer and why. Using your rights is free and never affects how you are
          treated.
        </p>
        <p>
          <strong>Wherever you live:</strong>{" "}you can ask what data we hold about you and why, get a copy of it, have it corrected or
          deleted, object to a use of it, withdraw a consent you gave, and ask how an automated result about you was reached. You can also
          complain to the data protection authority of the country you live in. The laws below add to this. They do not limit it.
        </p>
        <p>
          <strong>EU and UK (GDPR, UK GDPR):</strong>{" "}access, rectification, erasure, restriction, data portability, objection (including to
          processing based on legitimate interests), and not to be subject to a decision based solely on automated processing that
          significantly affects you, with the right to human intervention, to express your view and to contest it. Where we rely on consent,
          you can withdraw it at any time. You can complain to your local supervisory authority, or in the UK to the ICO.
        </p>
        <p>
          <strong>United States (California and other states with a privacy law):</strong>{" "}section 2 lists the categories of personal
          information we collect, section 3 our purposes, and section 5 who receives it. We do not sell or share personal information. You can
          ask to know, correct or delete your personal information, and we will not treat you differently for asking.
        </p>
        <p>
          <strong>Every other country:</strong>{" "}you have the rights your own data protection law gives you. Send any request or complaint
          to <Mail to={CONTACT.privacy} /> and we will handle it under that law. If we do not resolve it, you can take it to your national
          authority.
        </p>
      </>
    ),
  },
  {
    id: "children",
    title: "Children",
    body: (
      <p>
        {PRODUCT} is not for children. You must be <Fill v={LEGAL.minimumAge} /> or over to create an account. We do not knowingly collect data
        from anyone younger. If you believe a child has given us data, write to <Mail to={CONTACT.privacy} /> and we will delete it.
      </p>
    ),
  },
  {
    id: "security",
    title: "Security",
    body: (
      <p>
        Passwords are stored only as one-way scrypt hashes. Sign-in tokens are signed and expire. Repeated sign-in attempts are limited. On the
        live service, connections are encrypted in transit. No system is perfectly secure. If a breach affects your data, we will tell you and
        the regulators the law requires us to tell.
      </p>
    ),
  },
  {
    id: "cookies",
    title: "Cookies and browser storage",
    body: (
      <p>
        We set no cookies. Your sign-in token is kept in your browser&apos;s local storage, and there are no analytics or advertising cookies.
        We count visits to our public pages as a daily total on our own server: the count holds the page and the day, and nothing about you.
        The full list is in the <Link href="/cookies">Cookie Policy</Link>.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: (
      <p>
        We will update this page when what we do with your data changes, and change the date at the top. If a change is significant, we will
        also tell you by email or in the app before it takes effect.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    body: (
      <p>
        Privacy requests and questions: <Mail to={CONTACT.privacy} />. Everything else: <Mail to={CONTACT.support} />.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalShell
      path="/privacy"
      title="Privacy Policy"
      intro={
        <p>
          This policy explains what personal data {PRODUCT} holds, why, who processes it for us, how long we keep it and how you use your
          rights, wherever you live. It applies to {SITE} and the {PRODUCT} app.
        </p>
      }
      sections={sections}
    />
  );
}
