import { readdirSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import tokens from "../tokens.json" with { type: "json" };

const read = (name: string) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");

/** The custom properties declared in the first block that `selector` opens. */
const declared = (css: string, selector: string) => {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) {
    throw new Error(`no \`${selector} {\` block`);
  }
  const body = css.slice(start, css.indexOf("\n}", start));
  return new Set([...body.matchAll(/^\s*(--[\w-]+):/gm)].map((match) => match[1] ?? ""));
};

describe("fonts.css", () => {
  it("names every shipped font file, and only shipped files", () => {
    const named = new Set(
      [...read("fonts.css").matchAll(/url\("\.\/fonts\/([^"]+)"\)/g)].map(
        (match) => match[1] ?? "",
      ),
    );
    const shipped = new Set(readdirSync(new URL("../fonts", import.meta.url)));
    const sorted = (names: Set<string>) => [...names].toSorted((a, b) => a.localeCompare(b));
    expect(sorted(named)).toEqual(sorted(shipped));
  });
});

describe("ttf/", () => {
  // Satori, canvaskit and Rune read TrueType only; a woff2 or CFF file renamed .ttf loads nowhere.
  it("holds only TrueType fonts, each a family with its licence in LICENSES/", () => {
    // OFL-1.1-IBM-Plex-Sans.txt licenses IBMPlexSans-*.ttf.
    const families = new Set(
      readdirSync(new URL("../LICENSES", import.meta.url)).map((name) =>
        name
          .replace(/^OFL-1\.1-/, "")
          .replace(/\.txt$/, "")
          .replaceAll("-", ""),
      ),
    );
    const wrong = readdirSync(new URL("../ttf", import.meta.url)).flatMap((name) => {
      const bytes = readFileSync(new URL(`../ttf/${name}`, import.meta.url));
      const licensed = families.has(name.split("-")[0] ?? "");
      return bytes.readUInt32BE(0) === 0x00_01_00_00 && licensed ? [] : [name];
    });
    expect(wrong).toEqual([]);
  });
});

describe("tokens.css", () => {
  it("only overrides light tokens in dark mode, so no token exists in one mode alone", () => {
    const css = read("tokens.css");
    const light = declared(css, ":root");
    const missing = [...declared(css, '.dark,\n[data-mode="dark"]')].filter(
      (name) => !light.has(name),
    );
    expect(missing).toEqual([]);
  });
});

describe("tailwind.css", () => {
  it("reads every token tokens.css declares, and no other", () => {
    const tokens = declared(read("tokens.css"), ":root");
    const used = new Set(
      [...read("tailwind.css").matchAll(/var\((--jfa-[\w-]+)\)/g)].map((match) => match[1] ?? ""),
    );
    const sorted = (names: Set<string>) => [...names].toSorted((a, b) => a.localeCompare(b));
    expect(sorted(used)).toEqual(sorted(tokens));
  });
});

describe("plain CSS", () => {
  it("only reads tokens that tokens.css declares", () => {
    const tokens = declared(read("tokens.css"), ":root");
    const unknown = ["base.css", "classes.css"].flatMap((name) =>
      [...read(name).matchAll(/var\((--jfa-[\w-]+)\)/g)].flatMap((match) => {
        const token = match[1] ?? "";
        return tokens.has(token) ? [] : [`${name}: ${token}`];
      }),
    );
    expect(unknown).toEqual([]);
  });
});

describe("tokens.json", () => {
  // Expected hexes come from outside this package: Tailwind's palette publishes the same oklch
  // values with these sRGB hexes (indigo-600, indigo-400, neutral-900), and the docs sites' web
  // manifests carry #4f39f6 as the brand's theme colour.
  it("converts oklch to the sRGB hex other tools publish for it", () => {
    expect(tokens.color.light.primary.hex).toBe("#4f39f6");
    expect(tokens.color.dark.primary.hex).toBe("#7c86ff");
    expect(tokens.color.light.foreground.hex).toBe("#171717");
    expect(tokens.color.light.background.hex).toBe("#ffffff");
  });

  it("keeps alpha as a fourth byte and hex values as they are", () => {
    expect(tokens.color.dark.border).toEqual({ css: "oklch(1 0 0 / 12%)", hex: "#ffffff1f" });
    expect(tokens.color.dark.stage.hex).toBe("#0e1116");
  });

  it("gives dark mode every colour light mode has", () => {
    expect(Object.keys(tokens.color.dark)).toEqual(Object.keys(tokens.color.light));
  });
});
