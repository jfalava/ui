import { Window } from "happy-dom";
import { expect, it } from "vitest";

import { nextThemeMode, themeModeScript } from "../src/preferences.ts";

/** Runs the inline script in a page whose OS prefers `os` and whose storage holds `stored`. */
const paint = (script: string, stored: Record<string, string>, os: "light" | "dark") => {
  const window = new Window({
    settings: { enableJavaScriptEvaluation: true, device: { prefersColorScheme: os } },
  });
  for (const [key, value] of Object.entries(stored)) {
    window.localStorage.setItem(key, value);
  }
  // As in the page's <head>: an inline script, run when it is inserted.
  const element = window.document.createElement("script");
  element.textContent = script;
  window.document.head.append(element);
  const root = window.document.documentElement;
  return { mode: root.dataset.mode, scheme: root.style.colorScheme };
};

it("paints the stored mode under the app's key before first paint, else the OS's", () => {
  expect(paint(themeModeScript(), { "theme-mode": "dark" }, "light")).toEqual({
    mode: "dark",
    scheme: "dark",
  });
  // Another key's value is not this app's choice.
  expect(paint(themeModeScript("admin-theme"), { "theme-mode": "light" }, "dark")).toEqual({
    mode: "dark",
    scheme: "dark",
  });
  expect(paint(themeModeScript("admin-theme"), { "admin-theme": "light" }, "dark").mode).toBe(
    "light",
  );
  // "system" and anything unknown follow the OS.
  expect(paint(themeModeScript(), { "theme-mode": "system" }, "dark").mode).toBe("dark");
  expect(paint(themeModeScript(), { "theme-mode": "sepia" }, "light").mode).toBe("light");
});

it("cycles the theme button through every mode", () => {
  expect([nextThemeMode("system"), nextThemeMode("light"), nextThemeMode("dark")]).toEqual([
    "light",
    "dark",
    "system",
  ]);
});
