"use client";

import { AppShell } from "@/components/app/app-shell";
import { RouteGuard } from "@/components/app/route-guard";
import { AuthProvider, useAuth } from "@/lib/auth";

/** The shell shows whoever the session says is signed in, so a name saved in Settings appears at once. */
function Frame({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  return user ? <AppShell me={user}>{children}</AppShell> : null;
}

/** The signed-in frame: nothing inside renders signed out. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <RouteGuard>
        <Frame>{children}</Frame>
      </RouteGuard>
    </AuthProvider>
  );
}
