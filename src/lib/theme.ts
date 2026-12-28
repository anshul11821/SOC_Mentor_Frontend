// Light or dark, on the signed-in platform only. The choice is kept on this device; the public site, sign-in and the
// public CV and verify pages are always drawn as they are (no attribute on <html>).

export const THEME_KEY = "soc.theme";
export const THEME_EVENT = "soc-theme";
export type Theme = "light" | "dark";

export const isPlatformPath = (path: string) => path === "/app" || path.startsWith("/app/");
export const toTheme = (stored: unknown): Theme => (stored === "dark" ? "dark" : "light");

let memory: Theme = "light"; // what was chosen in this tab, for when storage is blocked (private mode)
export function savedTheme(): Theme {
  try {
    return toTheme(localStorage.getItem(THEME_KEY));
  } catch {
    return memory;
  }
}

export function applyTheme(path: string) {
  const root = document.documentElement;
  if (isPlatformPath(path)) root.dataset.theme = savedTheme();
  else delete root.dataset.theme;
}

export function chooseTheme(theme: Theme) {
  memory = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {}
  // The whole page switches at once: no transitions on hundreds of elements while the colours change.
  const root = document.documentElement;
  root.dataset.themeSwitching = "";
  applyTheme(location.pathname);
  requestAnimationFrame(() => requestAnimationFrame(() => delete root.dataset.themeSwitching));
  window.dispatchEvent(new Event(THEME_EVENT));
}

/** The choice changed: here, or in another tab. */
export function onTheme(fn: () => void) {
  const stored = (e: StorageEvent) => (e.key === THEME_KEY || e.key === null) && fn();
  window.addEventListener(THEME_EVENT, fn);
  window.addEventListener("storage", stored);
  return () => {
    window.removeEventListener(THEME_EVENT, fn);
    window.removeEventListener("storage", stored);
  };
}

/** Runs in <head> before the first paint, so a platform page never flashes the other colours. Keep it in step with the above. */
export const THEME_SCRIPT = `try{var p=location.pathname;if(p==="/app"||p.indexOf("/app/")===0){var t="light";try{if(localStorage.getItem("${THEME_KEY}")==="dark")t="dark"}catch(e){}document.documentElement.setAttribute("data-theme",t)}}catch(e){}`;
