"use client";

import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { TextInput } from "@/components/ui/forms";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import { passwordRules } from "@/lib/auth";

/** The block every sign-in screen's form sits in. No card: the auth frame's white column is the surface. */
export const AUTH_CARD = "w-full";
export const AUTH_LINK = "focus-ring rounded-sm font-medium text-sky-700 underline decoration-sky-300 underline-offset-[3px] hover:decoration-sky-700";
export const AUTH_TITLE = "font-display text-[30px] font-semibold leading-[1.12] tracking-[-0.02em] text-slate-900";
export const AUTH_SUB = "mt-2 text-[15px] leading-[1.55] text-slate-600";

/** An error (announced at once) or a confirmation (announced politely). Renders nothing when empty. */
export function Notice({ kind = "err", children, className = "" }: { kind?: "err" | "ok"; children: ReactNode; className?: string }) {
  if (!children) return null;
  return (
    <div
      role={kind === "err" ? "alert" : "status"}
      className={`flex animate-[popIn_180ms_cubic-bezier(0.23,1,0.32,1)] items-start gap-2.5 rounded-md border px-3 py-2.5 text-[14px] leading-[1.5] motion-reduce:animate-none ${kind === "err" ? "border-rose-200 bg-rose-50 text-rose-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"} ${className}`}
    >
      <Icon name={kind === "err" ? "alertTriangle" : "checkCircle"} size={16} className="mt-[3px] shrink-0" />
      <span className="min-w-0">{children}</span>
    </div>
  );
}

/** Console mode only: the server has no mail provider and returned the code it would have emailed. Never in production. */
export function DevCode({ code }: { code?: string }) {
  if (!code) return null;
  return (
    <p data-dev-code className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-[14px] leading-[1.5] text-amber-900">
      <strong>Testing only.</strong> Email is switched off on this server, so no message was sent. Your code is{" "}
      <code className="font-mono font-semibold tracking-wider">{code}</code>.
    </p>
  );
}

/** A password box with its own show and hide button. */
export function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <TextInput icon="lock" type={show ? "text" : "password"} maxLength={200} {...props} className="pr-11" />
      <button
        type="button"
        aria-label={show ? "Hide password" : "Show password"}
        aria-pressed={show}
        onClick={(e) => { e.preventDefault(); setShow((s) => !s); }}
        className={`focus-ring absolute right-0.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-md transition-colors duration-150 hover:text-slate-900 max-sm:h-11 max-sm:w-11 ${show ? "text-sky-700" : "text-slate-500"}`}
      >
        <Icon name="eye" size={17} />
      </button>
    </div>
  );
}

/** The server's password rule, ticked off as the learner types. */
export function PasswordChecklist({ value, min }: { value: string; min?: number }) {
  return (
    <ul aria-label="Password rules" className="grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2">
      {passwordRules(value, min).map((r) => (
        <li key={r.label} className={`flex items-center gap-2 text-[13px] ${r.ok ? "text-emerald-700" : "text-slate-600"}`}>
          <span aria-hidden="true" className={`grid h-4 w-4 shrink-0 place-items-center rounded-full ${r.ok ? "bg-emerald-600 text-white" : ""}`}>
            {r.ok ? <Icon name="check" size={10} strokeWidth={3} /> : <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />}
          </span>
          <span>
            {r.label}
            <span className="sr-only">{r.ok ? " (met)" : " (not met)"}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The form's shape while the page finds out who is signed in: a title, labelled boxes, a button. */
export function AuthSkeleton({ fields = 3 }: { fields?: number }) {
  return (
    <div className="w-full animate-pulse space-y-5" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-4 w-full" />
      {Array.from({ length: fields }, (_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-11 w-full" />
        </div>
      ))}
      <Skeleton className="h-11 w-full" />
    </div>
  );
}
