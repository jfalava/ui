// Bakes src/card.bin, everything that makes a share card jfalava's: the colours and fonts of
// ui-brand, the sizes and places of the texts, and the art. The page's section, title and
// description sit on paper on the left; a 440px panel of blurred brand colours sits on the right,
// behind a sine edge, with the site's name.
//
// The file isn't in git. The tests and builds that use it bake it first, so it always has the
// brand's current values.
//
// Usage: bun run bake

import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

import { bake } from "@jfalava/og/bake";
import tokens from "@jfalava/ui-brand/tokens.json" with { type: "json" };
import { Resvg } from "@resvg/resvg-js";

const WIDTH = 1200;
const HEIGHT = 630;
/** Where the art panel starts; the paper's edge waves between here and 8px to the right. */
const PANEL = 760;

const { light, dark } = tokens.color;

const grain = (id: string, width: number, opacity: number) =>
  `<filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="${width}" height="${HEIGHT}" filter="url(#${id})" opacity="${opacity}"/>`;

// One continuous sine edge, 40 whole periods down the card, between PANEL and PANEL + 8, so a
// trough never shows a straight cut.
let edge = "M0 0";
for (let y = 0; y <= HEIGHT; y++) {
  const x = PANEL + 4 + 4 * Math.sin((y / HEIGHT) * 40 * 2 * Math.PI);
  edge += ` L${x.toFixed(2)} ${y}`;
}
const paper = `${edge} L0 ${HEIGHT} Z`;

/** The card without its texts, with one colour where the mesh goes. */
const art = (mesh: string): Uint8Array => {
  const width = WIDTH - PANEL;
  const panel = `<svg x="${PANEL}" width="${width}" height="${HEIGHT}" viewBox="0 0 ${width} ${HEIGHT}"><rect width="${width}" height="${HEIGHT}" fill="${mesh}"/>${grain("art-grain", width, 0.13)}</svg>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">${panel}<clipPath id="paper"><path d="${paper}"/></clipPath><path d="${paper}" fill="${light.background.hex}"/><g clip-path="url(#paper)">${grain("paper-grain", PANEL + 8, 0.07)}</g></svg>`;
  return new Resvg(svg, { font: { loadSystemFonts: false } }).render().pixels;
};

const require = createRequire(import.meta.url);
const font = (file: string) => readFileSync(require.resolve(`@jfalava/ui-brand/ttf/${file}`));

const muted = light["muted-foreground"].hex;
/** The paper's texts share a column, from the crumb at its top to the description at its bottom. */
const column = { left: 72, width: 620 };
const signature = { size: 30, spacing: -0.02, color: dark.foreground.hex, bottom: HEIGHT - 56 };

const template = bake({
  width: WIDTH,
  height: HEIGHT,
  art: { black: art("#000"), white: art("#fff") },
  mesh: {
    x: PANEL,
    y: 0,
    width: WIDTH - PANEL,
    height: HEIGHT,
    background: dark.background.hex,
    // All brand tokens: its purples, its bronze, and the dark background for depth. Any can land
    // behind the site's name, so none is as light as dark mode's primary or the action gold.
    colors: [light.primary.hex, light.ring.hex, dark.accent.hex, dark.background.hex],
    circles: 5,
    radius: [0.25 * HEIGHT, 0.35 * HEIGHT],
    opacity: [0.55, 0.4],
    // What resvg made of the 57px that cards had when it drew them.
    blur: 56.83,
  },
  fonts: {
    regular: font("IBMPlexSans-Regular.ttf"),
    semibold: font("IBMPlexSans-SemiBold.ttf"),
  },
  texts: {
    place: {
      ...column,
      font: "regular",
      size: 20,
      spacing: 0.04,
      leading: 1.2,
      color: muted,
      lines: 1,
      top: 64,
    },
    title: {
      ...column,
      font: "semibold",
      size: [120, 108, 96, 84, 72, 64, 56, 48, 40],
      spacing: -0.05,
      leading: 0.95,
      color: light.foreground.hex,
      lines: 3,
      // A line has to have room for a space after its last word.
      slack: 32,
      top: { next: "place", gap: 28 },
      bottom: { next: "description", gap: 28 },
      vertical: "center",
    },
    description: {
      ...column,
      font: "regular",
      size: 28,
      leading: 1.35,
      color: muted,
      lines: 2,
      bottom: HEIGHT - 60,
    },
    name: { ...signature, font: "semibold", left: PANEL + 48 },
    byline: { ...signature, font: "regular", opacity: 0.8, left: { next: "name", gap: 8 } },
  },
});
writeFileSync(new URL("../src/card.bin", import.meta.url), template);
