import { readdirSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { compile } from "tailwindcss";
import { beforeAll, describe, expect, it } from "vitest";

const look = fileURLToPath(new URL("..", import.meta.url));
const modules = resolve(look, "node_modules");
const effectUiSource = fileURLToPath(new URL("../../effect-ui/src/", import.meta.url));

/** Where an `@import` lands: Tailwind's and the brand's packages on disk, or a relative path. */
const resolveImport = (id: string, base: string) => {
  if (id === "tailwindcss") {
    return resolve(modules, "tailwindcss/index.css");
  }
  if (id.startsWith("tailwindcss/") || id.startsWith("@jfalava/ui-brand/")) {
    return resolve(modules, id);
  }
  if (id.startsWith(".")) {
    return resolve(base, id);
  }
  throw new Error(`look.css imports ${id}, which the test does not resolve`);
};

/** look.css after Tailwind, as an app imports it, built with no utilities of the app's own. */
const build = async () => {
  const compiler = await compile(`@import "tailwindcss";\n@import "./look.css";`, {
    base: look,
    loadStylesheet: async (id, base) => {
      const path = resolveImport(id, base);
      return { path, base: dirname(path), content: await readFile(path, "utf8") };
    },
  });
  return compiler.build([]);
};

/**
 * Every `ui-*` class effect-ui's source sets, comments left out. A class reaches the page as a
 * call's argument, `.class("ui-…")` or `Icon(h, icon, "ui-…")`, so only string and template
 * literals right after `(` or `,` count: a `ui-*` default such as a storage key (`key = "ui-rail"`)
 * is no class.
 */
const emittedClasses = () => {
  const names = new Set<string>();
  for (const file of readdirSync(effectUiSource).filter((name) => name.endsWith(".ts"))) {
    const code = readFileSync(resolve(effectUiSource, file), "utf8")
      .replaceAll(/\/\*[\s\S]*?\*\//g, "")
      .replaceAll(/^\s*\/\/.*$/gm, "");
    for (const [literal] of code.matchAll(/(?<=[(,]\s*)(?:"[^"\n]*"|`[^`]*`)/g)) {
      for (const [name] of literal.matchAll(/(?<![\w-])ui-[a-z0-9]+(?:-[a-z0-9]+)*/g)) {
        names.add(name);
      }
    }
  }
  return names;
};

/** Parts that need no look of their own, each with why. */
const exempt = new Map([
  // display: contents wrappers in layout.css: they draw no box to style.
  ["ui-contents", "the strip's menu and tab list wrappers use display: contents in layout.css"],
  ["ui-stage", "the measured area around tab panels, sized in layout.css"],
  ["ui-pane-content", "the app's page inside the scrolling pane body"],
  ["ui-toast-host", "wraps the app around the toasts; display: contents in layout.css"],
  ["ui-side-layout", "wraps the sidebar and the page; display: contents in layout.css"],
  ["ui-palette", "wraps the palette's dialog; display: contents in layout.css"],
  ["ui-settings", "wraps the settings window's dialog; display: contents in layout.css"],
  ["ui-folio-discard", "wraps the discard dialog; display: contents in layout.css"],
  // Placed by layout.css and invisible by design.
  [
    "ui-omnibar-dismiss",
    "the transparent press-outside catcher layout.css spreads over the window",
  ],
  // Plain blocks whose children carry the look.
  ["ui-toast-content", "the title and description's block, placed by the toast's grid"],
  ["ui-side-group", "a section around a group's heading and links, which carry the look"],
  [
    "ui-folio",
    "the form around the bar, body and phone bar, which carry the look; data-writing is the app's",
  ],
  [
    "ui-folio-lead",
    "the lead's block around its hidden label and textarea, which carries the look",
  ],
  [
    "ui-menu-trigger",
    "SidebarMenu's footer row, drawn as every .ui-side-foot button and its .ui-side-label",
  ],
]);

const hasRule = (css: string, name: string) => new RegExp(`\\.${name}(?![\\w-])`).test(css);

it("exposes control colors without loading the brand or requiring Tailwind", async () => {
  const controls = await readFile(resolve(look, "controls.css"), "utf8");
  expect(controls).not.toMatch(/@import|@apply|--jfa-|--(?:primary|background|foreground):/);
  for (const token of ["primary", "background", "foreground"]) {
    expect(controls).toContain(`var(--${token})`);
  }
  // Apps draw it on selects of their own.
  expect(controls).toContain("--control-chevron: url(");
});

describe("look.css", () => {
  let css = "";
  beforeAll(async () => {
    // An unknown utility in an @apply throws here.
    css = await build();
  });

  it("compiles on Tailwind and the brand's theme", () => {
    expect(css).toContain(".ui-side-panel");
    expect(css).toContain("--control-selected:");
    expect(css).not.toContain("@apply");
  });

  it("draws every part effect-ui's blocks emit", () => {
    const names = emittedClasses();
    // The regex found the blocks' parts at all, not an empty or comment-only set.
    expect(names.has("ui-omnibar-row")).toBe(true);
    expect(names.has("ui-frame-main")).toBe(true);
    const missing = [...names].filter((name) => !exempt.has(name) && !hasRule(css, name));
    expect(missing).toEqual([]);
  });

  it("exempts only parts effect-ui still emits", () => {
    const names = emittedClasses();
    expect([...exempt.keys()].filter((name) => !names.has(name))).toEqual([]);
  });

  it("draws the controls it adds and their states", () => {
    for (const selector of [
      ".ui-button",
      ".ui-card .ui-button",
      '.ui-button[data-variant="primary"]',
      '.ui-button[data-variant="danger"]',
      '.ui-button[data-variant="destructive"]',
      '.ui-button[data-size="sm"]',
      ".ui-card",
      ".ui-field",
      ".ui-field[data-changed]",
      ".ui-field[data-invalid]",
      '[aria-invalid="true"]',
      '.ui-tone-select[data-tone="plain"]',
      '.ui-tone-select[data-tone="red"]',
      '.ui-tone-select[data-tone="orange"]',
      '.ui-tone-select[data-tone="green"]',
      '.ui-tone-select[data-tone="blue"]',
      '.ui-tone-select[data-tone="purple"]',
    ]) {
      expect(css, selector).toContain(selector);
    }
  });
});
