import { Schema, Stream } from "effect";

/**
 * The preferences an app's chrome keeps in localStorage: the colour mode and the Sidebar's
 * collapsed rail. The mode is painted as `data-mode` and `color-scheme` on `<html>`, which
 * `@jfalava/ui-brand` reads; "system" follows the OS. Put `themeModeScript()` inline in the
 * page's `<head>` so the stored mode is painted before first paint, with the same key the app
 * reads and saves.
 */

export const ThemeMode = Schema.Literals(["light", "dark", "system"]);
export type ThemeMode = typeof ThemeMode.Type;

const darkQuery = "(prefers-color-scheme: dark)";

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private browsing: the choice lasts this visit.
  }
};

/** The stored mode, or "system" when none is stored or it can't be read. */
export const readThemeMode = (key = "theme-mode"): ThemeMode => {
  const stored = read(key);
  return stored === "light" || stored === "dark" ? stored : "system";
};

/** Paint `mode` on `<html>`, resolving "system" against the OS now. */
export const applyThemeMode = (mode: ThemeMode) => {
  const resolved =
    mode === "system" ? (window.matchMedia(darkQuery).matches ? "dark" : "light") : mode;
  document.documentElement.dataset.mode = resolved;
  document.documentElement.style.colorScheme = resolved;
};

/** Store `mode` and paint it. */
export const saveThemeMode = (mode: ThemeMode, key = "theme-mode") => {
  write(key, mode);
  applyThemeMode(mode);
};

/** Every time the OS switches between light and dark, for a Subscription while in "system". */
export const systemThemeChanges = Stream.suspend(() =>
  Stream.fromEventListener(window.matchMedia(darkQuery), "change"),
);

const nextModes: Record<ThemeMode, ThemeMode> = { system: "light", light: "dark", dark: "system" };

/** The mode a theme button switches to next: system, light, dark, then system again. */
export const nextThemeMode = (mode: ThemeMode) => nextModes[mode];

/**
 * The inline script that paints the stored mode before first paint, as `applyThemeMode` does.
 * The key is written into the script as JSON, so any key is safe to pass.
 */
export const themeModeScript = (key = "theme-mode") =>
  `(()=>{let m=null;try{m=localStorage.getItem(${JSON.stringify(key)})}catch{}` +
  `const r=m==="light"||m==="dark"?m:matchMedia(${JSON.stringify(darkQuery)}).matches?"dark":"light";` +
  `document.documentElement.dataset.mode=r;document.documentElement.style.colorScheme=r})()`;

/** Whether the Sidebar was left collapsed to its rail. */
export const readRailCollapsed = (key = "ui-rail") => read(key) === "collapsed";

export const saveRailCollapsed = (isCollapsed: boolean, key = "ui-rail") =>
  write(key, isCollapsed ? "collapsed" : "expanded");
