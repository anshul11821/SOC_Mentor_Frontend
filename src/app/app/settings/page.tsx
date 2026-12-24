"use client";

import { useState } from "react";
import Link from "next/link";
import { Notice, PasswordChecklist, PasswordInput } from "@/components/auth/fields";
import { ProfileForm } from "@/components/auth/profile-form";
import { Field, PrimaryBtn, TextInput } from "@/components/ui/forms";
import { Icon } from "@/components/ui/icon";
import { CountUp } from "@/components/app/page-bits";
import { BandFact, Block, Leaf, PageBand, btnBand } from "@/components/app/page-band";
import { initialsOf } from "@/components/app/nav";
import { token } from "@/lib/api";
import { authApi, errorText, passwordRules, useAuth, type User } from "@/lib/auth";
import { fmtDate } from "@/lib/record";

const TABS: { id: string; label: string; desc: string }[] = [
  { id: "profile", label: "My profile", desc: "Name, contact and public details" },
  { id: "password", label: "Change password", desc: "Your password and other devices" },
  { id: "data", label: "Your data", desc: "Download it or delete your account" },
];

/** The eight fields of the profile and what is in each. The badge on the band and the table beside the form both read this. */
const fieldsOf = (u: User): [string, string | null][] => [
  ["First name", u.firstName], ["Last name", u.lastName], ["Country", u.country], ["City", u.city],
  ["Phone", u.phone], ["Time zone", u.timezone], ["Qualification", u.qualification], ["LinkedIn", u.linkedin],
];
const has = (v: string | null) => !!v?.trim();
/** The fields a complete profile needs that are still empty. */
const missingOf = (u: User) => ([["first name", u.firstName], ["last name", u.lastName], ["country", u.country]] as const).filter(([, v]) => !has(v)).map(([k]) => k);

/** One settings surface. `aside` is what the learner needs to know while filling it in: beside the form where there is room, under it where there is not. */
function SettingsCard({ title, desc, aside, children }: { title: string; desc: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-label={title} data-block className="@container overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className={aside ? "@[860px]:grid @[860px]:grid-cols-[minmax(0,1fr)_minmax(340px,38%)]" : ""}>
        <div className="px-4 py-5 sm:px-6 sm:py-6">
          <h2 className="text-[18px] font-semibold tracking-[-0.01em] text-slate-900">{title}</h2>
          <p className="mb-5 mt-1 max-w-[72ch] text-[14px] leading-[1.55] text-slate-600">{desc}</p>
          {children}
        </div>
        {aside && <div className="border-slate-200 bg-slate-50 px-4 py-5 border-t @[860px]:border-t-0 sm:px-6 sm:py-6 @[860px]:border-l">{aside}</div>}
      </div>
    </section>
  );
}

const ASIDE_HEAD = "text-[15px] font-semibold text-slate-900";

/** A plain list of facts, each with a tick or a cross that is also said in words by the list's own heading. */
function Points({ items, icon = "check", className = "" }: { items: React.ReactNode[]; icon?: "check" | "x" | "minus"; className?: string }) {
  return (
    <ul className={`space-y-2 text-[14px] leading-[1.5] text-slate-700 ${className}`}>
      {items.map((x, i) => <li key={i} className="flex gap-2.5"><Icon name={icon} size={15} strokeWidth={2.2} className="mt-[3px] shrink-0 text-slate-500" /><span className="min-w-0">{x}</span></li>)}
    </ul>
  );
}

/** Which details a reader of the CV or the certificate sees. From `cv()` and `verify()` in backend/app/programme.py. */
const SHOWN: { label: string; keys: string[]; cv: boolean; cert: boolean }[] = [
  { label: "First and last name", keys: ["First name", "Last name"], cv: true, cert: true },
  { label: "City and country", keys: ["City", "Country"], cv: true, cert: false },
  { label: "Qualification", keys: ["Qualification"], cv: true, cert: false },
  { label: "LinkedIn", keys: ["LinkedIn"], cv: true, cert: false },
  { label: "Phone", keys: ["Phone"], cv: false, cert: false },
  { label: "Time zone", keys: ["Time zone"], cv: false, cert: false },
  { label: "Email address", keys: [], cv: false, cert: false },
];

function WhereShown({ user }: { user: User }) {
  const got = Object.fromEntries(fieldsOf(user));
  const yes = (on: boolean) => <td className="py-2.5 pl-3 text-center">{on ? <><Icon name="check" size={16} strokeWidth={2.4} className="mx-auto text-sky-700" /><span className="sr-only">Shown</span></> : <span className="text-slate-500">No</span>}</td>;
  return (
    <>
      <h3 id="where-shown" className={ASIDE_HEAD}>Where each detail shows</h3>
      <table aria-labelledby="where-shown" className="mt-2 w-full border-collapse text-left text-[14px] text-slate-700">
        <thead><tr className="text-[13px] text-slate-600"><th scope="col" className="py-2 font-normal">Detail</th><th scope="col" className="py-2 pl-3 text-center font-normal">CV</th><th scope="col" className="py-2 pl-3 text-center font-normal">Certificate</th></tr></thead>
        <tbody>
          {SHOWN.map((r) => {
            const empty = r.keys.filter((k) => !has(got[k]));
            return (
              <tr key={r.label} className="border-t border-slate-200">
                <th scope="row" className="py-2.5 font-normal text-slate-900">{r.label}{empty.length > 0 && <span className="block text-[13px] text-slate-500">{r.label === "Time zone" ? "Not saved yet" : r.keys.length === 1 || empty.length === r.keys.length ? "Empty" : `${empty[0]} is empty`}</span>}</th>
                {yes(r.cv)}{yes(r.cert)}
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

function ProfilePanel() {
  const { user } = useAuth();
  if (!user) return null;
  const missing = missingOf(user);
  return (
    <SettingsCard title="Personal information" desc="Your name appears on your certificate and your CV as you enter it here. Your email and phone number are never shown on the public CV." aside={<WhereShown user={user} />}>
      {!user.isProfileComplete && (
        <p role="status" className="mb-5 flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-[14px] leading-[1.5] text-amber-900">
          <Icon name="clock" size={16} className="mt-[3px] shrink-0" />
          <span className="min-w-0">Your profile is not complete yet. {missing.length ? `Add your ${missing.join(", ").replace(/, ([^,]*)$/, " and $1")}, then save.` : "Check the details below, then save."}</span>
        </p>
      )}
      <Field label="Email address" hint={user.emailVerified ? "Confirmed" : "Not confirmed"} className="mb-4">
        <TextInput icon="mail" type="email" value={user.email} disabled readOnly autoComplete="email" />
      </Field>
      <ProfileForm wide />
    </SettingsCard>
  );
}

function PasswordPanel() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const passOk = passwordRules(next).every((r) => r.ok);
  const match = next.length > 0 && next === confirm;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!current || !passOk || !match) return;
    setBusy(true);
    setMsg(null);
    try {
      const { accessToken } = await authApi.changePassword(current, next);
      token.set(accessToken); // the old token stopped working with this request: this one carries the session on
      setMsg({ kind: "ok", text: "Password changed. You are still signed in here, and every other device has been signed out." });
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (err) {
      setMsg({ kind: "err", text: errorText(err, "Your password could not be changed. Try again.") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <SettingsCard title="Change password" desc="Use a password you do not use anywhere else."
      aside={<>
        <h3 className={ASIDE_HEAD}>What happens when you change it</h3>
        <Points className="mt-3" items={["You stay signed in on this device."]} />
        <Points className="mt-2" icon="x" items={["Every other device is signed out."]} />
        <h3 className={`${ASIDE_HEAD} mt-6`}>Forgotten your current password?</h3>
        <p className="mt-1.5 text-[14px] leading-[1.55] text-slate-700">Sign out, then reset it from the sign-in page.</p>
      </>}>
      <form onSubmit={submit} className="grid grid-cols-1 gap-4">
        <Field label="Current password">
          <PasswordInput name="current-password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
        </Field>
        <Field label="New password">
          <PasswordInput name="new-password" autoComplete="new-password" required value={next} onChange={(e) => setNext(e.target.value)} />
        </Field>
        <PasswordChecklist value={next} />
        <Field label="Confirm new password">
          <PasswordInput name="confirm-password" autoComplete="new-password" required aria-invalid={confirm.length > 0 && !match} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </Field>
        {confirm.length > 0 && !match && <p role="alert" className="text-[13px] text-rose-700">The two passwords do not match.</p>}
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
        <div>
          <PrimaryBtn type="submit" disabled={busy || !current || !passOk || !match} className="max-sm:w-full">{busy ? "Changing…" : "Change password"}</PrimaryBtn>
        </div>
      </form>
    </SettingsCard>
  );
}

/** Download what is held, and the danger zone: the email typed out and the password, then gone for good. */
function DataPanel() {
  const { user, signOut } = useAuth();
  const [downloading, setDownloading] = useState(false);
  const [dl, setDl] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [typed, setTyped] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ready = !!user && typed.trim().toLowerCase() === user.email.toLowerCase() && password.length > 0;

  const download = async () => {
    setDownloading(true);
    setDl(null);
    try {
      const url = URL.createObjectURL(new Blob([JSON.stringify(await authApi.exportData(), null, 2)], { type: "application/json" }));
      const a = Object.assign(document.createElement("a"), { href: url, download: "socmentor-my-data.json" });
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setDl({ kind: "ok", text: "Your data was downloaded." });
    } catch (err) {
      setDl({ kind: "err", text: errorText(err, "The download failed. Try again.") });
    } finally {
      setDownloading(false);
    }
  };

  const remove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError("");
    try {
      await authApi.deleteAccount(typed.trim(), password);
    } catch (err) {
      setError(errorText(err, "Your account could not be deleted. Nothing was removed."));
      setBusy(false);
      return;
    }
    await signOut("/"); // the account is gone: forget it in this browser and leave the app
  };

  const emailTyped = typed.trim().length > 0, emailOk = !!user && typed.trim().toLowerCase() === user.email.toLowerCase();
  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <SettingsCard title="Download my data" desc="A JSON file of everything we hold about you.">
        <h3 className={ASIDE_HEAD}>In the file</h3>
        <Points className="mt-2.5" items={["Your profile", "Your record, task by task", "Every answer you gave", "Your certificates", "The problems you reported, without their pictures", "Your questions to the study assistant"]} />
        <h3 className={`${ASIDE_HEAD} mt-5`}>Not in the file</h3>
        <Points className="mt-2.5" icon="x" items={["Your password", "Any answer key"]} />
        {dl && <Notice kind={dl.kind} className="mt-5">{dl.text}</Notice>}
        <PrimaryBtn type="button" onClick={download} disabled={downloading} className="mt-5 max-sm:w-full"><Icon name="download" size={16} />{downloading ? "Preparing…" : "Download my data"}</PrimaryBtn>
      </SettingsCard>

      <form onSubmit={remove} aria-labelledby="delete-account-title" data-block className="overflow-hidden rounded-xl border border-rose-200 bg-white">
        <div className="border-b border-rose-200 bg-rose-50 px-4 py-4 sm:px-6">
          <h2 id="delete-account-title" className="text-[18px] font-semibold tracking-[-0.01em] text-rose-800">Delete my account</h2>
          <p className="mt-1 text-[14px] text-rose-700">Permanent. This cannot be undone.</p>
        </div>
        <div className="space-y-4 px-4 py-5 sm:px-6">
          <div>
            <h3 className={ASIDE_HEAD}>Removed at once</h3>
            <Points className="mt-2.5 sm:grid sm:grid-cols-2 sm:gap-x-6 sm:gap-y-2 sm:space-y-0" icon="x" items={["Your profile", "Every answer you gave", "Your record", "Your certificates", "Your public CV", "Your problem reports", "Your questions to the study assistant"]} />
          </div>
          <p className="max-w-[76ch] text-[14px] leading-[1.55] text-slate-600">
            A certificate&apos;s verification link will then say the credential is not available. You are signed out
            on every device, and we email you to confirm. Download your data first if you want a copy.
          </p>
          <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2">
            {error && <Notice className="sm:col-span-2">{error}</Notice>}
            <Field label="Type your email to confirm" hint={emailTyped ? (emailOk ? "Matches" : "Does not match yet") : undefined}>
              <TextInput icon="mail" type="email" name="confirm-email" autoComplete="off" required placeholder={user?.email} value={typed} onChange={(e) => setTyped(e.target.value)} />
            </Field>
            <Field label="Your password">
              <PasswordInput name="delete-password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
          </div>
          <p className="text-[14px] leading-[1.55] text-slate-600">Forgotten your password? Sign out, reset it from the sign-in page, then come back here.</p>
          <button type="submit" disabled={!ready || busy} className="pressable focus-ring inline-flex h-11 items-center justify-center rounded-md bg-rose-600 px-4 text-[14px] font-medium text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50 max-sm:w-full md:h-9">
            {busy ? "Deleting…" : "Delete my account permanently"}
          </button>
        </div>
      </form>
    </div>
  );
}

/** The band's object: the learner's own badge on its stand. Their initials and name, and a tick for each profile field filled in. */
function BadgeCard({ user }: { user: User }) {
  const fields = fieldsOf(user);
  return (
    <>
      <Block x={26} z={0} w={292} h={14} d={104} tone="cobalt" i={0} />
      <Leaf x={64} y={14} z={-26} w={254} h={168} tone="blank" i={2} turn={-5} />
      <Leaf x={36} y={14} z={18} w={268} h={176} tone="light" i={4} lean={4}>
        <span className="flex h-full flex-col">
          <span className="mx-auto mt-1.5 h-[7px] w-11 shrink-0 rounded-full bg-[#1b2c66]" />
          <span className="mt-2 flex items-center gap-2.5 px-3.5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-[var(--accent)] font-display text-[17px] font-semibold text-white">{initialsOf(user.name, user.email)}</span>
            <span className="min-w-0 truncate font-display text-[15px] font-semibold tracking-[-0.01em]">{user.name}</span>
          </span>
          <span className="mt-2.5 grid flex-1 grid-cols-2 content-center gap-x-2 gap-y-[5px] border-t border-[#b4c3ec] px-3.5 text-[12px] leading-none">
            {fields.map(([k, v]) => (
              <span key={k} className="flex items-center gap-1.5">
                {has(v) ? <span className="grid h-3 w-3 place-items-center rounded-full bg-[var(--accent)] text-white"><Icon name="check" size={8} strokeWidth={4} /></span> : <span className="h-3 w-3 rounded-full border border-dashed border-[#6b7fb8]" />}{k}
              </span>
            ))}
          </span>
        </span>
      </Leaf>
    </>
  );
}

/** A word on the band where a number would be: a size down on a phone, so it stays on one line. */
const WORD = "whitespace-nowrap max-sm:text-[18px]";

export default function SettingsPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState("profile");
  const fields = user ? fieldsOf(user) : [];
  const missing = user ? missingOf(user) : [];
  return (
    <div className="page-shell !pb-36">
      <PageBand title="Account Settings"
        action={<Link href="/app" className={btnBand}><Icon name="chevronLeft" size={16} />Back to dashboard</Link>}
        object={user && <BadgeCard user={user} />}
        facts={user && <>
          <BandFact label={missing.length ? `profile fields, ${missing.join(" and ")} missing` : "profile fields filled in"} value={<CountUp value={fields.filter(([, v]) => has(v)).length} />} of={fields.length} />
          <BandFact label="started" value={<span className={WORD}>{fmtDate(user.startedAt)}</span>} />
        </>}>
        Your profile, your password and your data.
        {user?.termsAcceptedAt ? ` You accepted the terms on ${fmtDate(user.termsAcceptedAt)}.` : ""}
      </PageBand>

      <div className="mt-6 grid grid-cols-1 items-start gap-x-8 gap-y-5 lg:grid-cols-[220px_minmax(0,1fr)]">
        {/* A row of three on a phone, a list down the side from `lg`. */}
        <nav aria-label="Settings sections" className="flex gap-1 max-lg:gap-5 max-lg:overflow-x-auto max-lg:border-b max-lg:border-slate-200 lg:sticky lg:top-6 lg:flex-col lg:border-l lg:border-slate-200">
          {TABS.map((t) => {
            const on = t.id === tab;
            return (
              <button
                key={t.id}
                type="button"
                aria-current={on ? "page" : undefined}
                onClick={() => setTab(t.id)}
                className={`focus-ring min-h-11 text-left transition-colors duration-150 max-lg:shrink-0 max-lg:whitespace-nowrap max-lg:border-b-2 max-lg:py-2 lg:-ml-px lg:border-l-2 lg:py-2.5 lg:pl-4 lg:pr-2 ${on ? "border-sky-700" : "border-transparent hover:border-slate-300"}`}
              >
                <span className={`block text-[15px] ${on ? "font-semibold text-slate-900" : "font-medium text-slate-600"}`}>{t.label}</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-slate-600 max-lg:hidden">{t.desc}</span>
              </button>
            );
          })}
        </nav>

        <div className="min-w-0">
          {tab === "profile" && <ProfilePanel />}
          {tab === "password" && <PasswordPanel />}
          {tab === "data" && <DataPanel />}
        </div>
      </div>
    </div>
  );
}
