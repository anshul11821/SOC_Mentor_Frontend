"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AUTH_CARD, AUTH_LINK, AUTH_SUB, AUTH_TITLE, Notice, PasswordInput } from "@/components/auth/fields";
import { Field, PrimaryBtn, TextInput } from "@/components/ui/forms";
import { safeNext } from "@/lib/api";
import { AuthProvider, authApi, errorText, useAuth } from "@/lib/auth";

/** Where to go once signed in: the page the learner was sent here from, when it is one of ours. */
const destination = () => safeNext(new URLSearchParams(window.location.search).get("next")) ?? "/app";

function SignIn() {
  const { user, loading, signIn } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Already signed in (or just signed in below): there is nothing to do here.
  useEffect(() => {
    if (!loading && user) router.replace(destination());
  }, [loading, user, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { accessToken } = await authApi.login(email.trim(), password);
      await signIn(accessToken, remember); // the effect above moves on once the user is loaded
    } catch (err) {
      // The server's sentence: a wrong email or password, or the 15-minute lock after 10 wrong tries.
      setError(errorText(err, "Sign in failed. Try again."));
      setBusy(false);
    }
  };

  return (
    <div className={AUTH_CARD}>
      <h1 className={AUTH_TITLE}>Sign in</h1>
      <p className={AUTH_SUB}>Sign in to carry on where you left off.</p>

      <Notice className="mt-4">{error}</Notice>

      <form onSubmit={submit} className="mt-6 space-y-4">
        <Field label="Email address">
          <TextInput icon="mail" type="email" name="email" autoComplete="email" aria-invalid={!!error || undefined} required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password" hint={<Link href="/forgot-password" className={AUTH_LINK}>Forgot?</Link>}>
          <PasswordInput name="password" autoComplete="current-password" aria-invalid={!!error || undefined} required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <label className="flex min-h-11 cursor-pointer select-none items-center gap-2.5 sm:min-h-0">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="focus-ring h-[18px] w-[18px] shrink-0 cursor-pointer rounded border-slate-300 accent-sky-700" />
          <span className="text-[14px] text-slate-700">Remember me on this device</span>
        </label>
        <PrimaryBtn type="submit" busy={busy} className="focus-ring w-full">{busy ? "Signing in…" : "Sign in"}</PrimaryBtn>
      </form>

      <p className="mt-6 text-[14px] text-slate-600">
        New here? <Link href="/signup" className={AUTH_LINK}>Create an account</Link>
      </p>
    </div>
  );
}

export default function SignInPage() {
  return <AuthProvider><SignIn /></AuthProvider>;
}
