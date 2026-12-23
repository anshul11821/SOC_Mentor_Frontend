"use client";

import { useState } from "react";
import Link from "next/link";
import { Notice, PasswordChecklist, PasswordInput } from "@/components/auth/fields";
import { ProfileForm } from "@/components/auth/profile-form";
import { Field, PrimaryBtn, TextInput } from "@/components/ui/forms";
import { Icon } from "@/components/ui/icon";
import { PageHead } from "@/components/app/page-bits";
import { Card } from "@/components/ui/primitives";
import { token } from "@/lib/api";
import { authApi, errorText, passwordRules, useAuth } from "@/lib/auth";

const TABS: { id: string; label: string; desc: string }[] = [
  { id: "profile", label: "My profile", desc: "Name, contact and public details" },
  { id: "password", label: "Change password", desc: "Your password and other devices" },
  { id: "data", label: "Your data", desc: "Download it or delete your account" },
];

function SettingsCard({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
        <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-slate-900">{title}</h2>
        <p className="mt-1 max-w-[72ch] text-[13px] leading-[1.55] text-slate-600">{desc}</p>
      </div>
      <div className="px-5 py-5 sm:px-6">{children}</div>
    </section>
  );
}

function ProfilePanel() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <SettingsCard title="Personal information" desc="Your name appears on your certificate and your CV as you enter it here. Your email and phone number are never shown on the public CV.">
      {!user.isProfileComplete && (
        <Notice kind="ok" className="mb-4">Your profile is not complete yet. Add your first name, last name and country.</Notice>
      )}
      <Field label="Email address" hint={user.emailVerified ? "Confirmed" : "Not confirmed"} className="mb-4 max-w-[420px]">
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
    <SettingsCard title="Change password" desc="Use a password you do not use anywhere else. Changing it signs you out on every other device.">
      <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Current password" className="max-w-[420px] sm:col-span-2">
          <PasswordInput name="current-password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
        </Field>
        <Field label="New password">
          <PasswordInput name="new-password" autoComplete="new-password" required value={next} onChange={(e) => setNext(e.target.value)} />
        </Field>
        <Field label="Confirm new password">
          <PasswordInput name="confirm-password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </Field>
        <div className="sm:col-span-2"><PasswordChecklist value={next} /></div>
        {confirm.length > 0 && !match && <p role="alert" className="text-[13px] text-rose-700 sm:col-span-2">The two passwords do not match.</p>}
        {msg && <Notice kind={msg.kind} className="sm:col-span-2">{msg.text}</Notice>}
        <div className="sm:col-span-2">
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

  return (
    <div className="space-y-5">
      <SettingsCard title="Download my data" desc="A JSON file of everything we hold about you.">
        <p className="max-w-[72ch] text-[14px] leading-[1.55] text-slate-600">
          Your profile, your record task by task, every answer you gave, your certificates, the problems you reported
          (without their pictures) and your questions to the study assistant. It does not include your password or any
          answer key.
        </p>
        {dl && <Notice kind={dl.kind} className="mt-3">{dl.text}</Notice>}
        <PrimaryBtn type="button" onClick={download} disabled={downloading} className="mt-4 max-sm:w-full">{downloading ? "Preparing…" : "Download my data"}</PrimaryBtn>
      </SettingsCard>

      <form onSubmit={remove} aria-labelledby="delete-account-title" className="rounded-xl border border-rose-200 bg-white">
        <div className="border-b border-rose-200 px-5 py-4 sm:px-6">
          <h2 id="delete-account-title" className="text-[16px] font-semibold tracking-[-0.01em] text-rose-800">Delete my account</h2>
          <p className="mt-1 text-[13px] text-rose-700">Permanent. This cannot be undone.</p>
        </div>
        <div className="space-y-4 px-5 py-5 sm:px-6">
          <p className="max-w-[72ch] text-[14px] leading-[1.55] text-slate-600">
            Deleting your account removes everything at once: your profile, every answer you gave, your record, your
            certificates, your public CV, your problem reports and your questions to the study assistant. A
            certificate&apos;s verification link will then say the credential is not available. You are signed out
            on every device, and we email you to confirm. Download your data first if you want a copy.
          </p>
          <Notice>{error}</Notice>
          <Field label={`Type your email (${user?.email ?? ""}) to confirm`} className="max-w-[420px]">
            <TextInput icon="mail" type="email" name="confirm-email" autoComplete="off" required value={typed} onChange={(e) => setTyped(e.target.value)} />
          </Field>
          <Field label="Your password" className="max-w-[420px]">
            <PasswordInput name="delete-password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <p className="text-[13px] text-slate-600">Forgotten your password? Sign out, reset it from the sign-in page, then come back here.</p>
          <button type="submit" disabled={!ready || busy} className="pressable focus-ring inline-flex h-11 items-center justify-center rounded-md bg-rose-600 px-4 text-[14px] font-medium text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50 max-sm:w-full md:h-9">
            {busy ? "Deleting…" : "Delete my account permanently"}
          </button>
        </div>
      </form>
    </div>
  );
}

const longDate = (seconds: number) => new Date(seconds * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** What the account holds, read from the signed-in user: who it is, what is confirmed, and which profile fields are filled in. */
function AccountSummary() {
  const { user } = useAuth();
  if (!user) return null;
  const fields: [string, string | null][] = [
    ["First name", user.firstName], ["Last name", user.lastName], ["Country", user.country], ["City", user.city],
    ["Phone", user.phone], ["Qualification", user.qualification], ["LinkedIn", user.linkedin], ["Time zone", user.timezone],
  ];
  const done = fields.filter(([, v]) => !!v?.trim()).length;
  return (
    <Card className="space-y-5">
      <div>
        <p className="text-[16px] font-semibold tracking-[-0.01em] text-slate-900 [overflow-wrap:anywhere]">{user.name}</p>
        <p className="mt-0.5 font-mono text-[13px] text-slate-600 [overflow-wrap:anywhere]">{user.email}</p>
      </div>
      <dl className="divide-y divide-slate-100 text-[13px]">
        {([
          ["Email", user.emailVerified ? "Confirmed" : "Not confirmed"],
          ["Profile", user.isProfileComplete ? "Complete" : "Not complete"],
          ["Started", longDate(user.startedAt)],
          ...(user.termsAcceptedAt ? [["Terms accepted", longDate(user.termsAcceptedAt)]] : []),
        ] as [string, string][]).map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-4 py-2">
            <dt className="text-slate-600">{k}</dt>
            <dd className="text-right font-mono tabular-nums text-slate-900">{v}</dd>
          </div>
        ))}
      </dl>
      <div>
        <p className="flex items-baseline justify-between text-[13px] text-slate-600">
          <span>Profile fields filled in</span>
          <span className="font-mono tabular-nums text-slate-900">{done} of {fields.length}</span>
        </p>
        <ul className="mt-2.5 flex flex-wrap gap-1.5">
          {fields.map(([k, v]) => {
            const on = !!v?.trim();
            return (
              <li key={k} className={`rounded-md border px-1.5 py-px text-[12px] ${on ? "border-slate-200 text-slate-700" : "border-dashed border-slate-300 text-slate-500"}`}>
                <span className="sr-only">{on ? "Filled in: " : "Empty: "}</span>{k}
              </li>
            );
          })}
        </ul>
      </div>
    </Card>
  );
}

export default function SettingsPage() {
  const [tab, setTab] = useState("profile");
  return (
    <div className="page-shell !pb-36">
      <Link href="/app" className="focus-ring -ml-1 mb-2 inline-flex min-h-8 items-center gap-1 rounded-sm text-[13px] text-slate-600 no-underline hover:text-slate-900">
        <Icon name="chevronLeft" size={14} />Back to dashboard
      </Link>
      <PageHead title="Account Settings">Your profile, your password and your data.</PageHead>

      <div className="mt-6 grid grid-cols-1 items-start gap-x-10 gap-y-5 lg:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[220px_minmax(0,1fr)_320px]">
        {/* A row of three on a phone, a list down the side from `lg`. */}
        <nav aria-label="Settings sections" className="flex gap-1 max-lg:gap-5 max-lg:overflow-x-auto max-lg:border-b max-lg:border-slate-200 lg:flex-col lg:border-l lg:border-slate-200">
          {TABS.map((t) => {
            const on = t.id === tab;
            return (
              <button
                key={t.id}
                type="button"
                aria-current={on ? "page" : undefined}
                onClick={() => setTab(t.id)}
                className={`focus-ring min-h-11 text-left transition-colors duration-150 max-lg:shrink-0 max-lg:whitespace-nowrap max-lg:border-b-2 max-lg:py-2 lg:-ml-px lg:border-l-2 lg:py-2 lg:pl-4 lg:pr-2 ${on ? "border-sky-700" : "border-transparent hover:border-slate-300"}`}
              >
                <span className={`block text-[14px] ${on ? "font-semibold text-slate-900" : "font-medium text-slate-600"}`}>{t.label}</span>
                <span className="mt-0.5 block text-[12px] leading-snug text-slate-500 max-lg:hidden">{t.desc}</span>
              </button>
            );
          })}
        </nav>

        <div className="min-w-0">
          {tab === "profile" && <ProfilePanel />}
          {tab === "password" && <PasswordPanel />}
          {tab === "data" && <DataPanel />}
        </div>
        <div data-block className="min-w-0 lg:sticky lg:top-6 lg:col-start-2 xl:col-start-3 xl:row-start-1"><AccountSummary /></div>
      </div>
    </div>
  );
}
