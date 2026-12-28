"use client";

/**
 * The session: who is signed in, and the calls that start, change and end it (docs/API.md). The backend keeps a
 * bearer token on purpose, so there is no refresh cookie: the token is stored by lib/api.ts and a 401 ends the session.
 */
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { ApiError, api, onSessionEnded, token } from "./api";
import type { YourClient } from "./soc";
import { clearQueryCache, hydrateQueryCache, userKey } from "./use-query";

/** GET /me, and what the profile and sign-in calls answer with. Unset profile fields are null. */
export interface User {
  id: number;
  email: string;
  name: string;
  role: "user" | "admin";
  firstName: string | null;
  lastName: string | null;
  country: string | null;
  city: string | null;
  phone: string | null;
  qualification: string | null;
  linkedin: string | null;
  timezone: string | null;
  isProfileComplete: boolean;
  emailVerified: boolean;
  termsVersion: string | null;
  termsAcceptedAt: number | null;
  startedAt: number;
  tutor: boolean;
  /** The learner's two clients, enterprise first (docs/orgs/ORG_PLAN.md E5). Absent from an older server: show nothing. */
  clients?: YourClient[];
  /** True when the pool holds more than one pair, so other learners have other clients. */
  drawn?: boolean;
}

/** GET /config: what the server has switched on. */
export interface Config {
  emailVerification: boolean;
  emailConsole: boolean;
  termsVersion: string;
  passwordMin: number;
  supportEmail: string | null;
}

/** The profile as the API takes it (snake_case, sent as written). An empty string clears an optional field. */
export interface ProfileBody {
  first_name: string;
  last_name: string;
  country: string;
  city: string;
  phone: string;
  qualification: string;
  linkedin: string;
  timezone: string;
}

interface Token { accessToken: string }
/** `devCode` is present only when the server has no mail provider (console mode, never production). */
export interface CodeSent { message: string; devCode?: string }

const open = { token: null } as const; // calls made signed out

export const authApi = {
  config: () => api.get<Config>("/config", open),
  signup: (b: { email: string; name: string; password: string; terms_version: string }) => api.post<Token>("/auth/signup", b, open),
  signupStart: (b: { email: string; password: string; terms_version: string }) => api.post<CodeSent>("/auth/signup/start", b, open),
  signupResend: (email: string) => api.post<CodeSent>("/auth/signup/resend", { email }, open),
  signupVerify: (email: string, code: string) => api.post<Token>("/auth/signup/verify", { email, code }, open),
  /** Completes the profile: first name, last name and country are required. */
  completeProfile: (b: ProfileBody) => api.post<User>("/auth/signup/profile", b),
  saveProfile: (b: Partial<ProfileBody>) => api.post<User>("/me/profile", b),
  login: (email: string, password: string) => api.post<Token>("/auth/login", { email, password }, open),
  forgot: (email: string) => api.post<CodeSent>("/auth/password/forgot", { email }, open),
  reset: (email: string, code: string, newPassword: string) => api.post<Token>("/auth/password/reset", { email, code, new_password: newPassword }, open),
  me: () => api.get<User>("/me"),
  /** Every other token of the account stops working, this request's included: the caller must store the new one. */
  changePassword: (current: string, next: string) => api.post<Token>("/me/password", { current, new: next }),
  exportData: () => api.get<unknown>("/me/export"),
  deleteAccount: (email: string, password: string) => api.post<{ ok: true }>("/me/delete", { email, password }),
};

/** The server's rule for a password being set (docs/API.md, "Password rules"), one line per part for the live checklist. */
export function passwordRules(v: string, min = 10) {
  return [
    { ok: v.length >= min && v.length <= 200, label: `At least ${min} characters` },
    { ok: /[A-Z]/.test(v) && /[a-z]/.test(v), label: "An upper-case and a lower-case letter" },
    { ok: /\d/.test(v), label: "At least one digit" },
    { ok: /[^A-Za-z0-9]/.test(v), label: "At least one symbol" },
  ];
}

export const errorText = (e: unknown, fallback = "Something went wrong. Try again.") => (e instanceof Error && e.message ? e.message : fallback);

/**
 * The signed-in user, mirrored into the tab's own storage so a refresh has something to paint before GET /me answers.
 * Keyed by the token's subject, so a second account in the same browser gets its own slot. A display seed only: the
 * server decides on every request.
 */
const userSlot = () => `socu:${userKey()}`;
function cachedUser(): User | null {
  try {
    const raw = sessionStorage.getItem(userSlot());
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}
function cacheUser(u: User): void {
  try {
    sessionStorage.setItem(userSlot(), JSON.stringify(u));
  } catch {
    /* storage unavailable: the loader path still works */
  }
}
function forgetUser(): void {
  try {
    for (const k of Object.keys(sessionStorage)) if (k.startsWith("socu:")) sessionStorage.removeItem(k);
  } catch {
    /* nothing was written either */
  }
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  /** Store a fresh token and load its user. `remember` picks localStorage (true) or sessionStorage (false). */
  signIn: (accessToken: string, remember?: boolean) => Promise<User>;
  /** Ends the session on the server and in this browser, then loads `to` afresh. */
  signOut: (to?: string) => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (u: User) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const setUser = useCallback((u: User) => {
    setUserState(u);
    cacheUser(u);
  }, []);

  useEffect(() => {
    let off = false;
    hydrateQueryCache();
    onSessionEnded(() => {
      forgetUser();
      clearQueryCache();
      setUserState(null);
    });
    const known = token.get() ? cachedUser() : null;
    if (known) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- shows the cached user at once; it is checked with the server just below
      setUserState(known);
      setLoading(false);
    }
    (async () => {
      if (token.get()) {
        try {
          const me = await authApi.me();
          if (!off) setUser(me);
        } catch (e) {
          // A 401 has already ended the session (lib/api.ts). Anything else is a server or network fault: a user
          // already on screen stays, since one failed request must not sign a learner out.
          if (!off && (!known || (e instanceof ApiError && e.status === 401))) setUserState(null);
        }
      }
      if (!off) setLoading(false);
    })();
    return () => {
      off = true;
      onSessionEnded(null);
    };
  }, [setUser]);

  const signIn = useCallback(async (accessToken: string, remember = true) => {
    // The query cache is keyed by data, not by user: anything left from an earlier session would show under this one.
    clearQueryCache();
    forgetUser();
    token.set(accessToken, remember);
    const me = await authApi.me();
    setUser(me);
    return me;
  }, [setUser]);

  const signOut = useCallback(async (to = "/signin") => {
    const t = token.get();
    token.clear();
    forgetUser();
    clearQueryCache();
    // The token is revoked on the server too. A failure here changes nothing for this browser, which has forgotten it.
    if (t) await api.post("/auth/logout", {}, { token: t }).catch(() => {});
    // A full load, not a route change: every module-level cache of this account goes with the page.
    window.location.replace(to);
  }, []);

  const refreshUser = useCallback(async () => setUser(await authApi.me()), [setUser]);

  return <AuthContext.Provider value={{ user, loading, signIn, signOut, refreshUser, setUser }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
