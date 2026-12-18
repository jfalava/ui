// Writes tokens.json and tailwind-merge.json from tokens.css, the single source of the brand's
// values, for consumers that cannot read CSS: web manifests, OG image renderers, terminals and
// other languages. Colours carry their CSS value and an sRGB hex (#rrggbb, or #rrggbbaa with
// alpha), clipped to sRGB as browsers do. Dark colours are the full set: light values with the
// dark overrides applied.
//
// Usage: bun run tokens         (rewrite both files)
//        bun run tokens:check   (fail when either file is out of date)

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const packageRoot = join(import.meta.dirname, "..");
const css = readFileSync(join(packageRoot, "tokens.css"), "utf8");

/** `--jfa-*` declarations in the block that `selector` opens, without the prefix. */
const declarations = (selector: string): Map<string, string> => {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) {
    throw new Error(`tokens.css has no \`${selector} {\` block`);
  }
  const body = css.slice(start, css.indexOf("\n}", start));
  return new Map(
    [...body.matchAll(/--jfa-([\w-]+):\s*([^;]+);/g)].map(([, name = "", value = ""]) => [
      name,
      value.replaceAll(/\s+/g, " ").trim(),
    ]),
  );
};

const toByte = (channel: number) => Math.round(Math.min(1, Math.max(0, channel)) * 255);
const hexByte = (byte: number) => byte.toString(16).padStart(2, "0");

/** sRGB gamma encoding of a linear channel. */
const encode = (linear: number) =>
  linear <= 0.0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055;

/** OKLCH to sRGB channels in 0..1, unclipped (Björn Ottosson's OKLab matrices). */
const oklchToRgb = (lightness: number, chroma: number, hue: number): number[] => {
  const radians = (hue * Math.PI) / 180;
  const [a, b] = [chroma * Math.cos(radians), chroma * Math.sin(radians)];
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map(encode);
};

const parseAlpha = (alpha: string | undefined): number => {
  if (alpha === undefined) {
    return 1;
  }
  return alpha.endsWith("%") ? Number.parseFloat(alpha) / 100 : Number.parseFloat(alpha);
};

/** `#rrggbb` (or `#rrggbbaa`) for an `oklch(...)` or hex value; undefined for anything else. */
const toHex = (value: string): string | undefined => {
  if (/^#[\da-f]{6}$/i.test(value)) {
    return value.toLowerCase();
  }
  const match = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*(?:\/\s*([\d.]+%?))?\s*\)$/.exec(
    value,
  );
  if (match === null) {
    return undefined;
  }
  const [, lightness = "", chroma = "", hue = "", alpha] = match;
  const rgb = oklchToRgb(Number(lightness), Number(chroma), Number(hue)).map(toByte);
  const opacity = parseAlpha(alpha);
  const bytes = opacity < 1 ? [...rgb, toByte(opacity)] : rgb;
  return `#${bytes.map(hexByte).join("")}`;
};

const light = declarations(":root");
const dark = new Map([...light, ...declarations('.dark,\n[data-mode="dark"]')]);

const colours = (tokens: Map<string, string>) =>
  Object.fromEntries(
    [...tokens].flatMap(([name, value]) => {
      const hex = toHex(value);
      return hex === undefined ? [] : [[name, { css: value, hex }]];
    }),
  );

const withPrefix = (prefix: string) =>
  [...light].flatMap(([name, value]) =>
    name.startsWith(prefix) ? [[name.slice(prefix.length), value] as const] : [],
  );

const fonts = Object.fromEntries(
  withPrefix("font-").map(([name, stack]) => [
    name,
    { family: stack.split(",")[0]?.replaceAll('"', "").trim() ?? "", stack },
  ]),
);
const sizes = withPrefix("text-");
const spacing = withPrefix("spacing-");

const unclassified = [...light.keys()].filter(
  (name) =>
    toHex(light.get(name) ?? "") === undefined &&
    !name.startsWith("font-") &&
    !name.startsWith("text-") &&
    !name.startsWith("spacing-") &&
    name !== "radius",
);
if (unclassified.length > 0) {
  throw new Error(`tokens.css has tokens this script does not place: ${unclassified.join(", ")}`);
}

const files = {
  "tokens.json": {
    color: { light: colours(light), dark: colours(dark) },
    font: fonts,
    text: Object.fromEntries(sizes),
    radius: light.get("radius"),
    spacing: Object.fromEntries(spacing),
  },
  // The brand's custom text sizes, so tailwind-merge or cn treats `text-kbd` as a font size
  // instead of a colour, and its spacing names, so `h-8 h-control` keeps only the last. Pass it to
  // extendTailwindMerge (tailwind-merge) or createCn (cn/config).
  "tailwind-merge.json": {
    extend: {
      theme: { spacing: spacing.map(([name]) => name) },
      classGroups: { "font-size": [{ text: sizes.map(([name]) => name) }] },
    },
  },
};

const check = process.argv.includes("--check");
const stale = Object.entries(files).flatMap(([name, content]) => {
  const path = join(packageRoot, name);
  const text = `${JSON.stringify(content, undefined, 2)}\n`;
  if (check) {
    return readFileSync(path, "utf8") === text ? [] : [name];
  }
  writeFileSync(path, text);
  return [];
});
if (stale.length > 0) {
  process.stderr.write(`${stale.join(", ")} out of date with tokens.css: run bun run tokens\n`);
  process.exitCode = 1;
}
