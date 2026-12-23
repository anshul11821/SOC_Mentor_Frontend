"use client";

import { useState } from "react";
import { Field, PrimaryBtn, Select, TextInput } from "@/components/ui/forms";
import { authApi, errorText, useAuth, type ProfileBody } from "@/lib/auth";
import { Notice } from "./fields";

// The browser's own list of time zones: no data file to ship. The server takes any IANA name.
const ZONES: string[] = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
const browserZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
};

/**
 * The profile, the same form wherever it is filled: the last step of sign-up, /complete-profile and Settings. The
 * profile is optional (docs/API.md never refuses a learner for lacking one), so nothing forces this form on anyone.
 * Until the profile has been completed once it is sent to POST /auth/signup/profile, which marks it complete; after
 * that to POST /me/profile.
 */
export function ProfileForm({ submitLabel = "Save changes", onSaved, wide = false }: {
  submitLabel?: string;
  onSaved?: () => void;
  /** Settings has the room for two columns from the small breakpoint up; the sign-up card always uses two. */
  wide?: boolean;
}) {
  const { user, setUser } = useAuth();
  const [f, setF] = useState<ProfileBody>(() => {
    // An account made by the one-step sign-up has a name and no first or last name yet: offer the name, split at its
    // first space. One made with an emailed code is named after its email until the profile is sent, which is no name.
    const typed = user && !user.firstName && user.name !== user.email.split("@")[0] ? user.name : "";
    const [first, ...rest] = typed.split(" ");
    return {
      first_name: user?.firstName ?? first,
      last_name: user?.lastName ?? rest.join(" "),
      country: user?.country ?? "",
      city: user?.city ?? "",
      phone: user?.phone ?? "",
      qualification: user?.qualification ?? "",
      linkedin: user?.linkedin ?? "",
      timezone: user?.timezone || browserZone(),
    };
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const set = (k: keyof ProfileBody) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const zones = ZONES.includes(f.timezone) ? ZONES : [f.timezone, ...ZONES];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim()])) as unknown as ProfileBody;
    // The server's own phone rule, checked here first so the learner is told before a round trip.
    const digits = body.phone.replace(/\D/g, "").length;
    if (body.phone && (!/^\+?[0-9][0-9 -]*$/.test(body.phone) || digits < 6 || digits > 20)) {
      setMsg({ kind: "err", text: "Enter a phone number of 6 to 20 digits." });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      setUser(await (user?.isProfileComplete ? authApi.saveProfile(body) : authApi.completeProfile(body)));
      setMsg({ kind: "ok", text: "Profile saved." });
      onSaved?.();
    } catch (err) {
      setMsg({ kind: "err", text: errorText(err, "Your profile could not be saved. Try again.") });
    } finally {
      setBusy(false);
    }
  };

  const span = wide ? "sm:col-span-2" : "col-span-2";
  return (
    <form onSubmit={submit} className={`grid gap-4 ${wide ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-2"}`}>
      <Field label="First name"><TextInput required maxLength={80} autoComplete="given-name" value={f.first_name} onChange={set("first_name")} /></Field>
      <Field label="Last name"><TextInput required maxLength={80} autoComplete="family-name" value={f.last_name} onChange={set("last_name")} /></Field>
      <Field label="Country"><TextInput icon="globe" required maxLength={100} autoComplete="country-name" value={f.country} onChange={set("country")} /></Field>
      <Field label="City" hint="Optional"><TextInput icon="mapPin" maxLength={100} autoComplete="address-level2" value={f.city} onChange={set("city")} /></Field>
      <Field label="Phone" hint="Optional"><TextInput icon="phone" type="tel" inputMode="tel" maxLength={32} autoComplete="tel" value={f.phone} onChange={set("phone")} /></Field>
      <Field label="Time zone">
        <Select icon="clock" autoComplete="off" value={f.timezone} onChange={set("timezone")}>
          {zones.map((z) => <option key={z} value={z}>{z.replace(/_/g, " ")}</option>)}
        </Select>
      </Field>
      <Field label="Qualification" hint="Optional" className={span}><TextInput maxLength={128} autoComplete="off" value={f.qualification} onChange={set("qualification")} /></Field>
      <Field label="LinkedIn profile address" hint="Optional" className={span}><TextInput icon="linkedin" type="url" inputMode="url" maxLength={300} autoComplete="url" value={f.linkedin} onChange={set("linkedin")} /></Field>
      {msg && <Notice kind={msg.kind} className={span}>{msg.text}</Notice>}
      <div className={span}>
        <PrimaryBtn type="submit" busy={busy} className={wide ? "focus-ring" : "focus-ring w-full"}>{busy ? "Saving…" : submitLabel}</PrimaryBtn>
      </div>
    </form>
  );
}
