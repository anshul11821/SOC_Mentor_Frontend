"use client";

import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { applyTheme, chooseTheme, onTheme, savedTheme, type Theme } from "@/lib/theme";

/** In the root layout: keeps <html> right across client-side navigations and other tabs. */
export function ThemeSync() {
  const path = usePathname();
  useLayoutEffect(() => applyTheme(path), [path]);
  useEffect(() => onTheme(() => applyTheme(location.pathname)), []);
  return null;
}

/** The top bar's switch: a moon in light, a sun in dark. `row`: the same switch with its words, for the account menu under 900px. */
export function ThemeToggle({ className, row }: { className: string; row?: boolean }) {
  const theme = useSyncExternalStore(onTheme, savedTheme, (): Theme => "light");
  const [turned, setTurned] = useState(false); // the icon turns in only after a press, not on every page load
  const dark = theme === "dark";
  const label = dark ? "Switch to light theme" : "Switch to dark theme";
  return (
    <button type="button" onClick={() => { setTurned(true); chooseTheme(dark ? "light" : "dark"); }} aria-label={label} title={label} className={className}>
      <span key={theme} className={turned ? "theme-turn flex" : "flex"}>
        <Icon name={dark ? "sun" : "moon"} size={row ? 16 : 18} className={row ? "text-slate-500" : ""} />
      </span>
      {row && (dark ? "Light theme" : "Dark theme")}
    </button>
  );
}
