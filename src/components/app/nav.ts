import type { IconName } from "@/components/icon";

export interface NavItem { id: string; label: string; icon: IconName; href: string; /** The menu section it sits under. No group = the top of the menu. */ group?: string }

/** The left menu: the work first, then what the work has earned, then what to read. Settings is reached from the account menu. */
export const DASH_NAV: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: "home", href: "/app" },
  { id: "desk", label: "Working Desk", icon: "desk", href: "/app/desk" },
  { id: "calendar", label: "Calendar", icon: "calendar", href: "/app/calendar" },
  { id: "submissions", label: "My Submissions", icon: "inbox", href: "/app/submissions", group: "Your record" },
  { id: "reports", label: "Reports", icon: "chart", href: "/app/reports", group: "Your record" },
  { id: "badges", label: "Badges", icon: "star", href: "/app/badges", group: "Your record" },
  { id: "certificate", label: "Certificate", icon: "ribbon", href: "/app/certificate", group: "Your record" },
  { id: "cv", label: "My CV", icon: "file", href: "/app/cv", group: "Your record" },
  { id: "library", label: "Detection Library", icon: "book", href: "/app/library", group: "Reference" },
  { id: "career", label: "Career", icon: "rocket", href: "/app/career", group: "Reference" },
  { id: "certification", label: "Certification", icon: "shield", href: "/app/certification", group: "Reference" },
  { id: "jobs", label: "Matching Jobs", icon: "briefcase", href: "/app/jobs", group: "Reference" },
  { id: "lab", label: "Home Lab", icon: "cube", href: "/app/lab", group: "Reference" },
  { id: "guide", label: "User Guide", icon: "help", href: "/app/guide", group: "Reference" },
];

/** The legal pages, linked from the account menu. */
export const LEGAL_LINKS: [string, string][] = [["Privacy", "/privacy"], ["Terms", "/terms"], ["Cookies", "/cookies"]];

/** "Test Learner" → "TL"; no name → the first letter of the email. */
export function initialsOf(name?: string | null, email?: string): string {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length) return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
  return (email?.[0] ?? "?").toUpperCase();
}
