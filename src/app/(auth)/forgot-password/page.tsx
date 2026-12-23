"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AUTH_CARD, AUTH_LINK, AUTH_SUB, AUTH_TITLE, DevCode, Notice, PasswordChecklist, PasswordInput } from "@/components/auth/fields";
import { Field, PrimaryBtn, TextInput } from "@/components/ui/forms";
import { AuthProvider, authApi, errorText, passwordRules, useAuth } from "@/lib/auth";

function ForgotPassword() {
  const { signIn } = useAuth();
  const router = useRouter();
  const [stage, setStage] = useState<"request" | "reset">("request");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [sent, setSent] = useState<{ message: string; devCode?: string } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const passOk = passwordRules(password).every((r) => r.ok);
  const match = password.length > 0 && password === confirm;

  const run = async (fn: () => Promise<void>) => {
    setError("");
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  const request = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      // The server answers the same way whether or not the account exists, and so does this page.
      setSent(await authApi.forgot(email.trim()));
      setStage("reset");
      setBusy(false);
    });
  };

  const reset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!passOk || !match) return;
    run(async () => {
      const { accessToken } = await authApi.reset(email.trim(), code.trim(), password);
      await signIn(accessToken);
      router.replace("/app");
    });
  };

  return (
    <div className={AUTH_CARD}>
      <h1 className={AUTH_TITLE}>Reset your password</h1>
      <p className={AUTH_SUB}>
        {stage === "request" ? "Enter your email and we will send you a reset code." : "Enter the 6-digit code and choose a new password. The code works for 10 minutes."}
      </p>

      {stage === "reset" && sent && <Notice kind="ok" className="mt-4">{sent.message}</Notice>}
      {stage === "reset" && <div className="mt-3"><DevCode code={sent?.devCode} /></div>}
      <Notice className="mt-4">{error}</Notice>

      {stage === "request" ? (
        <form onSubmit={request} className="mt-6 space-y-4">
          <Field label="Email address">
            <TextInput icon="mail" type="email" name="email" autoComplete="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <PrimaryBtn type="submit" busy={busy} className="focus-ring w-full">{busy ? "Sending…" : "Send reset code"}</PrimaryBtn>
        </form>
      ) : (
        <form onSubmit={reset} className="mt-6 space-y-4">
          <Field label="Reset code">
            <TextInput name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} title="The 6 digits from the email" required value={code} onChange={(e) => setCode(e.target.value)} />
          </Field>
          <Field label="New password">
            <PasswordInput name="new-password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <PasswordChecklist value={password} />
          <Field label="Confirm new password">
            <PasswordInput name="confirm-password" autoComplete="new-password" aria-invalid={(confirm.length > 0 && !match) || undefined} required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </Field>
          {confirm.length > 0 && !match && <p role="alert" className="text-[13px] text-rose-700">The two passwords do not match.</p>}
          <PrimaryBtn type="submit" busy={busy} disabled={!passOk || !match} className="focus-ring w-full">{busy ? "Resetting…" : "Reset password and sign in"}</PrimaryBtn>
          <p className="text-[13px] text-slate-600">Signing in here signs you out on every other device.</p>
          <button type="button" disabled={busy} onClick={() => { setStage("request"); setError(""); setCode(""); }} className="focus-ring block rounded-sm text-[14px] font-medium text-slate-700 underline decoration-slate-300 underline-offset-[3px] hover:text-slate-900 max-sm:min-h-11">
            Ask for a new code
          </button>
        </form>
      )}

      <p className="mt-6 text-[14px] text-slate-600">
        <Link href="/signin" className={AUTH_LINK}>Back to sign in</Link>
      </p>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return <AuthProvider><ForgotPassword /></AuthProvider>;
}
