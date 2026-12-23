"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AUTH_CARD, AUTH_LINK, AUTH_SUB, AUTH_TITLE, AuthSkeleton, DevCode, Notice, PasswordChecklist, PasswordInput } from "@/components/auth/fields";
import { ProfileForm } from "@/components/auth/profile-form";
import { TermsModal } from "@/components/auth/terms-modal";
import { Field, PrimaryBtn, TextInput } from "@/components/ui/forms";
import { AuthProvider, authApi, errorText, passwordRules, useAuth, type Config } from "@/lib/auth";

type Step = "account" | "verify" | "profile";

// Where the wizard is, kept for this tab so a reload on the code step does not start again. Never the password.
const STEP_KEY = "soc_signup_step";
const EMAIL_KEY = "soc_signup_email";
const forgetStep = () => {
  sessionStorage.removeItem(STEP_KEY);
  sessionStorage.removeItem(EMAIL_KEY);
};

/**
 * Sign-up. GET /config says which flow the server wants:
 *  - email verification on: account → the 6-digit code sent to the email → profile;
 *  - off: account (with a name) → profile.
 * The profile step is optional in both, and Settings is where it is filled later.
 */
function SignUp() {
  const { user, loading, signIn } = useAuth();
  const router = useRouter();

  const [config, setConfig] = useState<Config | null>(null);
  const [configError, setConfigError] = useState("");
  const [step, setStep] = useState<Step>("account");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState("");

  const verified = !!config?.emailVerification;
  const rules = passwordRules(password, config?.passwordMin);
  const passOk = rules.every((r) => r.ok);
  const match = password.length > 0 && password === confirm;

  useEffect(() => {
    authApi.config().then(setConfig, (e) => setConfigError(errorText(e)));
  }, []);

  // A reload on the code step comes back to it. The server still holds the sign-up that is waiting.
  useEffect(() => {
    const savedEmail = sessionStorage.getItem(EMAIL_KEY);
    if (sessionStorage.getItem(STEP_KEY) === "verify" && savedEmail) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restored after mount, so the first render matches the server's
      setEmail(savedEmail);
      setStep("verify");
    }
  }, []);

  // A session already exists (just created below, or a reload after it): a complete profile goes to the app, an
  // incomplete one is offered the profile step.
  useEffect(() => {
    if (loading || !user) return;
    forgetStep();
    if (user.isProfileComplete) {
      router.replace("/app");
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- moves to the profile step once the signed-in user has loaded
    setStep("profile");
  }, [loading, user, router]);

  const run = async (fn: () => Promise<void>) => {
    setError("");
    setNote("");
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const submitAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!config || !passOk || !match || !agreed) return;
    // The version agreed to is the server's (GET /config), not the web's own constant.
    const base = { email: email.trim(), password, terms_version: config.termsVersion };
    run(async () => {
      if (verified) {
        const sent = await authApi.signupStart(base);
        setDevCode(sent.devCode ?? "");
        sessionStorage.setItem(STEP_KEY, "verify");
        sessionStorage.setItem(EMAIL_KEY, base.email);
        setEmail(base.email);
        setStep("verify");
      } else {
        const { accessToken } = await authApi.signup({ ...base, name: name.trim() });
        await signIn(accessToken); // the effect above moves to the profile step
      }
    });
  };

  const submitCode = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      const { accessToken } = await authApi.signupVerify(email, code.trim());
      // signIn, not a bare token write: the profile form below must be seeded from this account's user.
      await signIn(accessToken);
    });
  };

  const resend = () =>
    run(async () => {
      const sent = await authApi.signupResend(email);
      setDevCode(sent.devCode ?? "");
      setCode("");
      setNote("We sent a new code. The old one no longer works.");
    });

  const startAgain = () => {
    forgetStep();
    setStep("account");
    setError("");
    setNote("");
    setCode("");
    setDevCode("");
  };

  if (configError) {
    return (
      <div className={AUTH_CARD}>
        <h1 className={AUTH_TITLE}>Create your account</h1>
        <Notice className="mt-4">{configError}</Notice>
        <PrimaryBtn type="button" onClick={() => window.location.reload()} className="focus-ring mt-4 w-full">Try again</PrimaryBtn>
      </div>
    );
  }
  if (!config || loading) return <AuthSkeleton fields={4} />;

  const missing = [
    ...rules.filter((r) => !r.ok).map((r) => `the password needs ${r.label.toLowerCase()}`),
    passOk && !match ? "the two passwords must match" : "",
    !agreed ? "accept the terms" : "",
  ].filter(Boolean);
  const steps: Step[] = verified ? ["account", "verify", "profile"] : ["account", "profile"];

  return (
    <div className={AUTH_CARD}>
      <p className="mb-3 font-mono text-[13px] text-slate-600">Step {steps.indexOf(step) + 1} of {steps.length}</p>

      <Notice className="mb-4">{error}</Notice>
      <Notice kind="ok" className="mb-4">{note}</Notice>

      {step === "account" && (
        <>
          <h1 className={AUTH_TITLE}>Create your account</h1>
          <p className={AUTH_SUB}>Learn alert triage by working alerts, logs and tickets. It is free.</p>
          <form onSubmit={submitAccount} className="mt-6 space-y-4">
            {!verified && (
              <Field label="Your name">
                <TextInput icon="user" name="name" autoComplete="name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
            )}
            <Field label="Email address">
              <TextInput icon="mail" type="email" name="email" autoComplete="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label="Password">
              <PasswordInput name="new-password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
            <PasswordChecklist value={password} min={config.passwordMin} />
            <Field label="Confirm password">
              <PasswordInput name="confirm-password" autoComplete="new-password" aria-invalid={(confirm.length > 0 && !match) || undefined} required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </Field>
            {confirm.length > 0 && !match && <p role="alert" className="text-[13px] text-rose-700">The two passwords do not match.</p>}

            <div className="flex items-start gap-2.5 py-1">
              {/* Ticking it opens the key terms: the box is ticked by accepting them there. */}
              <input
                id="agree-terms"
                type="checkbox"
                checked={agreed}
                readOnly
                onClick={(e) => {
                  e.preventDefault();
                  if (agreed) setAgreed(false);
                  else setShowTerms(true);
                }}
                className="focus-ring mt-0.5 h-[18px] w-[18px] shrink-0 cursor-pointer rounded border-slate-300 accent-sky-700"
              />
              <label htmlFor="agree-terms" className="text-[14px] leading-[1.5] text-slate-700">
                I agree to the <Link href="/terms" target="_blank" className={AUTH_LINK}>Terms of Service</Link> and have read the{" "}
                <Link href="/privacy" target="_blank" className={AUTH_LINK}>Privacy Policy</Link>.
              </label>
            </div>

            <PrimaryBtn type="submit" busy={busy} disabled={!passOk || !match || !agreed} className="focus-ring w-full">
              {busy ? (verified ? "Sending code…" : "Creating account…") : verified ? "Continue" : "Create account"}
            </PrimaryBtn>
            {/* A greyed button with no reason reads as a broken page. */}
            {!busy && (email || password) && missing.length > 0 && (
              <p data-signup-missing className="text-[13px] leading-[1.5] text-slate-600">To continue: {missing.join("; ")}.</p>
            )}
          </form>
          <p className="mt-6 text-[14px] text-slate-600">
            Already have an account? <Link href="/signin" className={AUTH_LINK}>Sign in</Link>
          </p>
        </>
      )}

      {step === "verify" && (
        <>
          <h1 className={AUTH_TITLE}>Confirm your email</h1>
          <p className={AUTH_SUB}>
            We sent a 6-digit code to <span className="font-medium text-slate-700">{email}</span>. It works for 10 minutes.
          </p>
          <div className="mt-3"><DevCode code={devCode} /></div>
          <form onSubmit={submitCode} className="mt-6 space-y-4">
            <Field label="6-digit code">
              <TextInput name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} title="The 6 digits from the email" required value={code} onChange={(e) => setCode(e.target.value)} />
            </Field>
            <PrimaryBtn type="submit" busy={busy} className="focus-ring w-full">{busy ? "Checking…" : "Confirm and continue"}</PrimaryBtn>
          </form>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 text-[14px]">
            <button type="button" onClick={resend} disabled={busy} className="focus-ring rounded-sm font-medium text-slate-700 underline decoration-slate-300 underline-offset-[3px] hover:text-slate-900 disabled:opacity-50 max-sm:min-h-11">Send a new code</button>
            <button type="button" onClick={startAgain} disabled={busy} className="focus-ring rounded-sm font-medium text-slate-700 underline decoration-slate-300 underline-offset-[3px] hover:text-slate-900 disabled:opacity-50 max-sm:min-h-11">Use a different email</button>
          </div>
        </>
      )}

      {step === "profile" && (
        <>
          <h1 className={AUTH_TITLE}>Your profile</h1>
          <p className={`${AUTH_SUB} mb-6`}>
            Your account is ready. Your name appears on your certificate and your CV as you enter it here.
          </p>
          <ProfileForm submitLabel="Save and open my dashboard" onSaved={() => router.replace("/app")} />
          <p className="mt-6 text-[14px] text-slate-600">
            <Link href="/app" className={AUTH_LINK}>Skip for now</Link>. You can fill this in later in Settings.
          </p>
        </>
      )}

      {showTerms && <TermsModal onClose={() => setShowTerms(false)} onAccept={() => { setAgreed(true); setShowTerms(false); }} />}
    </div>
  );
}

export default function SignUpPage() {
  return <AuthProvider><SignUp /></AuthProvider>;
}
