"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader } from "@/components/ui/loader";
import { signInPath } from "@/lib/api";
import { useAuth } from "@/lib/auth";

/**
 * Nothing inside renders signed out: a signed-out visit goes to /signin and comes back here afterwards.
 * An incomplete profile does not send anyone away. docs/API.md refuses no learner for lacking one, so the profile is
 * optional and Settings is where it is filled.
 */
export function RouteGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) router.replace(signInPath(pathname + window.location.search));
  }, [loading, user, pathname, router]);

  if (!user) return <Loader label="Opening your workspace…" className="h-screen" />;
  return <>{children}</>;
}
