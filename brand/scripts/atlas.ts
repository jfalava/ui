// The original Night SVGs own the geometry. Day is a standalone recolouring, including
// the rim that keeps the paper discs distinct from a light page.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import tokens from "../tokens.json" with { type: "json" };

const root = join(import.meta.dirname, "..");
const day = join(root, "day");
const check = process.argv.includes("--check");
const { light } = tokens.color;
const palette = new Map([
  ["#1f1f2a", light.background.hex],
  ["#f5d18e", light.heading.hex],
  ["#c1985f", light.input.hex],
  ["#131217", light.sidebar.hex],
  ["#0e0b12", light.secondary.hex],
]);
const rim = `<circle cx="64" cy="64" r="63" fill="none" stroke="${light["sidebar-border"].hex}" stroke-width="2"/>`;
const icons = readdirSync(join(root, "atlas")).filter((file) => file.endsWith(".svg"));
const output = join(day, "atlas");
if (!check) {
  mkdirSync(output, { recursive: true });
}
const stale = [];
for (const file of ["symbol.svg", ...icons.map((name) => `atlas/${name}`)]) {
  const source = readFileSync(join(root, file), "utf8");
  const svg = source
    .replaceAll(/(stop-color|fill|stroke)="(#[\da-f]{6})"/gu, (_, attr: string, hex: string) => {
      // The two sun gradients share the same stops. Keep the disc gold instead of ink.
      const color =
        attr === "stop-color"
          ? hex === "#f5d18e"
            ? light.action.hex
            : light.ring.hex
          : palette.get(hex);
      if (color === undefined) {
        throw new Error(`${file}: no Day colour for ${hex}`);
      }
      return `${attr}="${color}"`;
    })
    .replace("</svg>", `  ${rim}\n</svg>`);
  const target = join(day, file);
  if (!check) {
    writeFileSync(target, svg);
  } else if (!existsSync(target) || readFileSync(target, "utf8") !== svg) {
    stale.push(file);
  }
}
if (stale.length > 0) {
  throw new Error(`Stale Atlas Day artwork: ${stale.join(", ")}. Run bun run atlas.`);
}
for (const file of readdirSync(output)) {
  if (file.endsWith(".svg") && !icons.includes(file)) {
    throw new Error(`Remove day/atlas/${file}: there is no matching Night icon.`);
  }
}
