// Bakes src/card.bin and src/night.bin, everything that makes a share card jfalava's: the colours and fonts of
// ui-brand, the sizes and places of the texts, and the art. The page's section, title and
// description sit on paper on the left. The Atlas illustration and site name sit on the right.
//
// Neither file is in git. The tests and builds bake them first, so they always have the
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

const gold = dark.action.hex;
const lit = dark.heading.hex;
const slate = dark.background.hex;
const stage = dark.stage.hex;
const width = WIDTH - PANEL;
const repeat = (count: number, draw: (i: number) => string) =>
  Array.from({ length: count }, (_, i) => draw(i)).join("");
const diamond = (x: number, y: number, r: number, fill = gold) =>
  `<path fill="${fill}" d="M${x} ${y - r}l${r} ${r} -${r} ${r} -${r} -${r}Z"/>`;

// The stars stay fixed across builds. Only the sky behind them varies by page.
let seed = 726;
const random = () => {
  seed = (seed * 16_807) % 2_147_483_647;
  return seed / 2_147_483_647;
};
const stars = repeat(
  410,
  () =>
    `<circle cx="${random() * width}" cy="${random() * width}" r="${random() ** 4 * 1.3 + 0.25}" opacity="${random() * 0.57 + 0.08}" fill="${lit}"/>`,
);
const sun = `<defs>
  <linearGradient id="disc" x2="0" y2="1"><stop stop-color="${lit}"/><stop offset="1" stop-color="${gold}"/></linearGradient>
  <clipPath id="sun"><circle cx="221" cy="216" r="85"/></clipPath>
</defs>
<g stroke="${gold}" fill="none">
  <circle cx="221" cy="216" r="147" opacity=".58"/><circle cx="221" cy="216" r="152" opacity=".32"/>
  <circle cx="221" cy="216" r="112" stroke-dasharray="1 5"/>
  <path d="M221 38L400 216 221 394 42 216Z" opacity=".55"/>
  <path d="M221 0V376M0 216H440" opacity=".4"/>
  ${repeat(72, (i) => `<path d="M221 80v${i % 6 ? 4 : 12}" transform="rotate(${i * 5} 221 216)" opacity="${i % 6 ? 0.44 : 0.95}"/>`)}
</g>
${diamond(221, 38, 5, lit)}${diamond(42, 216, 4)}${diamond(400, 216, 4)}
<circle cx="221" cy="216" r="85" fill="url(#disc)"/>
<g clip-path="url(#sun)">${repeat(21, (i) => `<path d="M120 ${214 + i * 4}H326" stroke="#32242a" stroke-width="${0.5 + i * 0.154}"/>`)}</g>
<circle cx="289" cy="157" r="26" fill="${slate}" stroke="${gold}" stroke-width="1.7"/>`;

const dunes = `<path d="M0 278C160 410 218 234 440 268V630H0Z" fill="${slate}"/>
<g stroke="${gold}" fill="none">${repeat(32, (i) => `<path d="M0 ${278 + i * 3.8}C160 ${410 + i * 4.5} ${218 + i * 3} ${234 + i * 3.6} 440 ${268 + i * 2.8}" stroke-width="${i === 0 ? 2 : 1}" opacity="${1 - i * 0.027}"/>`)}</g>
<path d="M0 297C173 285 217 434 440 372V630H0Z" fill="${stage}"/>
<g stroke="${lit}" fill="none">${repeat(32, (i) => `<path d="M0 ${297 + i * 4}C${173 - i * 3} ${285 + i * 6.2} ${217 + i * 1.7} ${434 + i * 1.4} 440 ${372 + i * 3.4}" opacity="${1 - i * 0.026}" stroke-width="${i === 0 ? 2 : 0.95}"/>`)}</g>
<path d="M0 460C184 487 275 316 440 312V630H0Z" fill="${stage}"/>
<g stroke="${gold}" fill="none">${repeat(33, (i) => `<path d="M0 ${460 + i * 1.75}C${184 + i * 2} ${487 + i * 1.6} ${275 - i * 3} ${316 + i * 6} 440 ${312 + i * 5.7}" opacity="${1 - (i / 33) ** 1.25}" stroke-width="${i === 0 ? 2 : 1.15}"/>`)}</g>`;

const require = createRequire(import.meta.url);
const font = (file: string) => readFileSync(require.resolve(`@jfalava/ui-brand/ttf/${file}`));
const fonts = {
  regular: font("IBMPlexSans-Regular.ttf"),
  semibold: font("IBMPlexSans-SemiBold.ttf"),
};
/** The paper's texts share a column, from the crumb at its top to the description at its bottom. */
const column = { left: 72, width: 620 };
const signature = { size: 30, spacing: -0.02, color: lit, bottom: HEIGHT - 56 };

for (const { file, palette, title } of [
  { file: "card.bin", palette: light, title: light.foreground.hex },
  { file: "night.bin", palette: dark, title: lit },
]) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
  <svg x="${PANEL}" width="${width}" height="${HEIGHT}">
    <g opacity=".75">${stars}</g>${sun}${dunes}${grain("art-grain", width, 0.13)}
  </svg>
  <clipPath id="paper"><path d="${paper}"/></clipPath>
  <path d="${paper}" fill="${palette.background.hex}"/>
  <g clip-path="url(#paper)">${grain("paper-grain", PANEL + 8, 0.07)}</g>
</svg>`;

  // Bake needs the same coverage on black and white. Rasterizing twice rounds translucent
  // layers differently, so composite both from resvg's single premultiplied RGBA buffer.
  const black = new Resvg(svg, { font: { loadSystemFonts: false } }).render().pixels;
  const white = new Uint8Array(black.length);
  for (let i = 0; i < black.length; i += 4) {
    const uncovered = 255 - black.readUInt8(i + 3);
    white[i] = black.readUInt8(i) + uncovered;
    white[i + 1] = black.readUInt8(i + 1) + uncovered;
    white[i + 2] = black.readUInt8(i + 2) + uncovered;
    black[i + 3] = 255;
    white[i + 3] = 255;
  }

  const muted = palette["muted-foreground"].hex;
  const template = bake({
    width: WIDTH,
    height: HEIGHT,
    art: { black, white },
    mesh: {
      x: PANEL,
      y: 0,
      width,
      height: HEIGHT,
      background: stage,
      colors: [slate, stage, dark.accent.hex, dark.card.hex],
      circles: 5,
      radius: [0.25 * HEIGHT, 0.35 * HEIGHT],
      opacity: [0.55, 0.4],
      // What resvg made of the 57px that cards had when it drew them.
      blur: 56.83,
    },
    fonts,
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
        color: title,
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
  writeFileSync(new URL(`../src/${file}`, import.meta.url), template);
}
