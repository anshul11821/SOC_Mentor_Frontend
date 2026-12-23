"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AUTH_CARD, AUTH_LINK, AUTH_SUB, AUTH_TITLE, AuthSkeleton } from "@/components/auth/fields";
import { ProfileForm } from "@/components/auth/profile-form";
import { signInPath } from "@/lib/api";
import { AuthProvider, useAuth } from "@/lib/auth";

/**
 * The profile on its own page, for a signed-in learner who has not completed it. Nothing sends a learner here: the
 * profile is optional (see RouteGuard), and it can be filled in Settings just as well. Signed out → /signin; already
 * complete → /app.
 */
function CompleteProfile() {
  const { user, loading, signOut } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace(signInPath("/complete-profile"));
    else if (user.isProfileComplete) router.replace("/app");
  }, [loading, user, router]);

  if (loading || !user || user.isProfileComplete) return <AuthSkeleton fields={4} />;

  return (
    <div className={AUTH_CARD}>
      <h1 className={AUTH_TITLE}>Complete your profile</h1>
      <p className={`${AUTH_SUB} mb-6`}>Your name appears on your certificate and your CV as you enter it here.</p>
      <ProfileForm submitLabel="Save and continue" />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 text-[14px]">
        <Link href="/app" className={AUTH_LINK}>Skip for now</Link>
        <button type="button" onClick={() => signOut("/signin")} className="focus-ring rounded-sm font-medium text-slate-700 underline decoration-slate-300 underline-offset-[3px] hover:text-slate-900 max-sm:min-h-11">Sign out</button>
      </div>
    </div>
  );
}

export default function CompleteProfilePage() {
  return <AuthProvider><CompleteProfile /></AuthProvider>;
}
